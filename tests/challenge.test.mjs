import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validState} from '../supabase/functions/sol-api/validate.mjs';

// Use the browser's script list and order. Each boot gets fresh UI globals and
// shares only the guest localStorage snapshot with the previous session.
const read = file => readFileSync(new URL('../web/' + file, import.meta.url), 'utf8');
const source = [...read('index.html').matchAll(/<script\b[^>]*\bsrc="([\w.-]+\.js)"/g)]
  .map(([, file]) => read(file)).join('\n;');
const launch = new Function('window', 'document', 'location', 'localStorage', 'FormData',
  'setTimeout', 'clearTimeout', 'fetch', source + `
  return {
    act, saveWord, clean, get db(){return db}, get deck(){return deck},
    get screen(){return screen}, get modal(){return dialog},
    get html(){return document.getElementById('app').innerHTML}
  };
`);

function session() {
  const store = new Map();
  const storage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value)
  };
  class FormFields {
    constructor(form) { return Object.entries(form); }
  }
  function boot() {
    const nodes = new Map();
    const noop = () => {};
    const document = {
      addEventListener: noop,
      getElementById(id) { return this.querySelector('#' + id); },
      querySelector(selector) {
        if (!nodes.has(selector)) nodes.set(selector, {
          classList: {add: noop, remove: noop, toggle: noop},
          insertAdjacentHTML: noop,
          close() {this.open = false;},
          showModal() {this.open = true;}
        });
        return nodes.get(selector);
      }
    };
    return launch({addEventListener: noop, scrollTo: noop}, document,
      {hash: '', search: ''}, storage, FormFields, noop, noop,
      () => assert.fail('Unexpected network request from a guest session'));
  }
  function saved() {
    const {state} = JSON.parse(storage.getItem('sol.guest.v1'));
    assert.ok(validState(state), 'Supabase must accept each stored guest state');
    return state;
  }
  return {boot, saved};
}

function answer(app, rating) {
  assert.equal(app.screen, 'flash');
  app.act('flip');
  assert.match(app.html, new RegExp('data-do="rate:' + rating + '"'));
  app.act('rate:' + rating);
}

test('Daily challenge starts before placement, survives a restart and grants exactly 40 XP once', () => {
  const {boot, saved} = session();
  let app = boot();
  assert.equal(app.screen, 'home');
  assert.match(app.html, /Ежедневный челлендж/);
  assert.match(app.html, /data-do="challenge"/);
  assert.doesNotMatch(app.html, /Моя колода|Расписание/);
  app.act('challengeHelp');
  assert.ok(app.modal.open);
  assert.match(app.modal.innerHTML, /20/);
  app.act('close');
  app.act('challenge');
  assert.equal(app.deck.kind, 'challenge');
  assert.equal(app.db.challenge.cards.length, 20);
  assert.equal(app.db.challenge.newCount, 20);
  const cards = structuredClone(app.db.challenge.cards);
  const words = new Set(), directions = new Set();
  for (let i = 0; i < 20; i++) {
    if (i === 6) {
      const current = app.deck.card;
      app.act('deckback');
      assert.equal(app.screen, 'home');
      assert.match(app.html, /Продолжить/);
      app.act('dict');
      app.act('new');
      app.saveWord({es: 'una tarjeta añadida en la pausa', ru: 'карточка после паузы', ex: '', tr: ''});
      assert.deepEqual(saved().challenge.cards, cards);
      app = boot();
      app.act('challenge');
      assert.equal(app.deck.card.w.es, current.w.es);
      assert.equal(app.deck.card.reverse, current.reverse);
      assert.deepEqual(app.db.challenge.cards, cards);
    }
    assert.equal(app.deck.i, i);
    const {w, reverse} = app.deck.card;
    words.add(app.clean(w.es));
    directions.add(reverse);
    answer(app, i % 3);
    if (i === 0) app.act('rate:0'); // A duplicate tap cannot grade an unrevealed card.
    const state = saved();
    assert.equal(state.challenge.answers.length, i + 1);
    assert.equal(state.xp, (i + 1) * 2);
    const entry = state.lex.find(item => app.clean(item.es) === app.clean(w.es));
    assert.equal(entry.status, i % 3);
    if (i % 3 === 2) assert.equal(entry.review, undefined);
    else {
      assert.equal(entry.review[0], state.challenge.day + (i % 3 ? 3 : 1));
      assert.equal(entry.review[2], reverse);
    }
  }
  assert.equal(words.size, 20);
  assert.ok(!words.has('una tarjeta añadida en la pausa'));
  assert.deepEqual(directions, new Set([true, false]));
  assert.equal(app.screen, 'challengeResult');
  const done = saved();
  assert.equal(done.history[done.challenge.day], 40);
  assert.deepEqual(done.seen, {});
  assert.deepEqual(done.marks, []);
  app = boot();
  assert.match(app.html, /Пройдено/);
  assert.match(app.html, /data-do="challengeResult"/);
  assert.doesNotMatch(app.html, /data-do="challenge"/);
  app.act('challengeResult');
  assert.equal(app.screen, 'challengeResult');
  app.act('home');
  app.act('challenge');
  assert.equal(app.screen, 'challengeResult');
  assert.deepEqual(saved(), done);
});

test('Manual and lesson words enter the challenge once, without redoing lesson progress', () => {
  const {boot, saved} = session();
  const app = boot();
  app.act('dict');
  app.act('new');
  const manual = 'mi tarjeta personal de hoy';
  app.saveWord({es: manual, ru: 'моя личная карточка на сегодня', ex: '', tr: ''});
  assert.equal(saved().lex.find(w => w.es === manual).status, 0);
  app.act('home');
  app.act('unit:0');
  app.act('topic:0');
  app.act('set:0');
  const review = app.deck.card.w.es;
  answer(app, 1);
  const known = app.deck.card.w.es;
  answer(app, 2);
  app.act('deckback');
  app.act('home');
  const before = saved();
  assert.equal(before.lex.find(w => w.es === review).status, 1);
  app.act('challenge');
  const words = [];
  for (let i = 0; i < 20; i++) {
    words.push(app.clean(app.deck.card.w.es));
    answer(app, 0);
  }
  assert.equal(new Set(words).size, 20);
  assert.ok(words.includes(app.clean(manual)));
  assert.ok(words.includes(app.clean(review)));
  assert.ok(!words.includes(app.clean(known)));
  const after = saved();
  assert.deepEqual(after.seen, before.seen);
  assert.equal(after.xp, before.xp + 40);
  assert.equal(after.lex.find(w => w.es === known).status, 2);
});
