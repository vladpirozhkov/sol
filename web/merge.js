'use strict';

// Rebase offline work onto a newer account snapshot. Input objects may still be
// in use by the UI or its retry queue, so never return a reference into them.
function mergeStudy(base, local, remote) {
  const copy = value => JSON.parse(JSON.stringify(value));
  if (!local || !remote) return copy(remote || local || base || fresh(false));
  base = base || fresh(false);
  const reset = state => state.resetId || '';
  if (reset(local) !== reset(remote)) {
    // A confirmed reset supersedes all progress from an earlier generation.
    return copy(reset(remote) !== reset(base) ? remote : local);
  }

  const equal = (x, y) => x === y || (Array.isArray(x) && Array.isArray(y)
    && x.length === y.length && x.every((v, i) => equal(v,y[i])));
  // Edits only on this device win. The server wins concurrent same-field edits.
  const pick = (b, l, r) => equal(b, r) ? l : r;
  const union = (a, b) => Array.from(new Set([...a, ...b]));
  const out = copy(remote);
  // Personal bests never decrease within one reset generation. A legacy
  // device may send a snapshot without the optional records object.
  for (const source of [base, local]) {
    if (!source.records || reset(source) !== reset(remote)) continue;
    out.records ??= {};
    for (const key of ['personal', 'known', 'dictionary', 'round', 'written']) {
      if (Object.hasOwn(source.records, key)) {
        out.records[key] = Math.max(out.records[key] ?? 0, source.records[key]);
      }
    }
  }
  out.seen = {...local.seen, ...remote.seen};
  out.solved = {...local.solved, ...remote.solved};
  // Check legacy completions before unioning cards from two different devices.
  out.legacy = union(migrate(remote).legacy, migrate(local).legacy);
  out.courseVersion = 2;
  for (const [unit, score] of Object.entries(local.quiz)) {
    out.quiz[unit] = Math.max(score, remote.quiz[unit] || 0);
  }

  if (local.marks.length) {
    out.marks = remote.marks.length
      ? remote.marks.map((v, i) => pick(base.marks[i], local.marks[i], v))
      : [...local.marks];
  }
  const finished = s => s.marks.length && !s.attempt.length
    && (base.attempt.length || !base.marks.length);
  if (finished(local) || finished(remote)) out.attempt = [];
  else if (equal(base.attempt, remote.attempt)
        || (!equal(base.attempt, local.attempt) && local.attempt.length > remote.attempt.length)) {
    out.attempt = [...local.attempt];
  }

  // Only IDs in the common ancestor have a shared meaning. Both devices
  // may have assigned d42 to unrelated cards or added the same word twice.
  const index = list => new Map(list.map(w => [w.id, w]));
  const old = index(base.lex), ours = index(local.lex), theirs = index(remote.lex);
  const remoteNames = new Map(remote.lex.map(w => [clean(w.es), w.id]));
  const byName = new Map();
  const remap = new Map();
  out.lex = [];
  out.serial = Math.max(base.serial, local.serial, remote.serial);
  const add = item => {
    out.lex.push(item);
    byName.set(clean(item.es), item);
  };

  for (const r of remote.lex) {
    const b = old.get(r.id), l = ours.get(r.id);
    if (!b) { add(copy(r)); continue; }
    if (!l) {
      // A manual word deleted here may now also be a course word elsewhere.
      if (r.origins.length) add(courseOnly(r));
      continue;
    }
    const item = copy(r);
    for (const key of ['es','ru','forms','accept','manual','status']) {
      const value = pick(b[key], l[key], r[key]);
      if (value === undefined) delete item[key];
      else item[key] = copy(value);
    }
    // Pick the whole edited set. Never mix a translation with examples
    // for a different word after a rename, deletion or offline edit.
    const samples = w => [w.ex,w.tr,w.extraExamples];
    const [ex,tr,extra] = pick(samples(b),samples(l),samples(r));
    item.ex = ex; item.tr = tr;
    if (item.manual && extra) item.extraExamples = copy(extra);
    else delete item.extraExamples;
    item.origins = union(r.origins, l.origins);
    // A rename must not alias another live server ID or rename a course entry.
    if (!same(r.es, item.es) && (item.origins.length || remoteNames.has(clean(item.es)))) {
      add(copy(r));
    } else add(item);
  }

  function courseOnly(w) {
    const known = allWords.find(t => same(t.es, w.es));
    const item = copy(w);
    delete item.manual;
    delete item.extraExamples;
    if (known) {
      item.es = known.es;
      item.ru = known.ru;
      item.ex = known.ex || '';
      item.tr = known.tr || '';
    }
    return item;
  }

  for (const l of local.lex) {
    if (old.has(l.id) && (theirs.has(l.id) || !l.origins.length)) continue;
    const item = old.has(l.id) ? courseOnly(l) : copy(l);
    const already = byName.get(clean(item.es));
    if (already) {
      remap.set(l.id, already.id);
      already.origins = union(already.origins, item.origins);
      if (item.manual && !already.manual) {
        already.manual = true;
        already.ru = item.ru;
        if (item.ex) { already.ex = item.ex; already.tr = item.tr; }
        if (item.extraExamples) already.extraExamples = copy(item.extraExamples);
      }
      if (!already.ex && item.ex) { already.ex = item.ex; already.tr = item.tr; }
      if (!already.forms && item.forms) already.forms = item.forms;
      if (!already.accept && item.accept) already.accept = item.accept;
      continue;
    }
    if (!old.has(l.id) && Number(l.id.slice(1)) <= remote.serial) {
      item.id = 'd' + (++out.serial);
      remap.set(l.id, item.id);
    }
    add(item);
  }

  // Cards removed on this device can still have earned XP today. Their old
  // credit must never be mistaken for another device's newly created card.
  out.last = Math.max(remote.last, local.last);
  const credits = s => s.last === out.last ? s.earned : {};
  out.earned = {...credits(remote)};
  const orphanIds = Object.keys(out.earned).filter(k => k.startsWith('card:'))
    .map(k => k.slice(5)).filter(id => !theirs.has(id) && Number(id.slice(1)) > base.serial);
  for (let [k, value] of Object.entries(credits(local))) {
    if (k.startsWith('card:')) {
      const id = k.slice(5), n = Number(id.slice(1));
      if (!remap.has(id) && n > base.serial && n <= remote.serial) {
        // Reuse prior tombstones on retry instead of minting XP again.
        remap.set(id, orphanIds.pop() || 'd' + (++out.serial));
      }
      k = 'card:' + (remap.get(id) || id);
    }
    out.earned[k] = Math.max(value, out.earned[k] || 0);
  }

  // Current-day credits have unique keys, even after retrying an acknowledged
  // write. Prior days have totals only; keep the higher total, never sum twice.
  const sum = entries => Object.values(entries).reduce((a, b) => a + b, 0);
  for (const [day, xp] of Object.entries(local.history)) {
    out.history[day] = Math.max(xp, remote.history[day] || 0);
  }
  const extra = s => (s.history[out.last] || 0) - sum(credits(s));
  const dayXP = sum(out.earned) + Math.max(0, extra(local), extra(remote));
  if (dayXP) out.history[out.last] = dayXP;
  const carried = s => s.xp - sum(s.history);
  out.xp = sum(out.history) + Math.max(0, carried(local), carried(remote));
  return initStudy(out);
}
