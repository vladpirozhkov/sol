import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {validState,maxDictionary} from '../supabase/functions/sol-api/validate.mjs';

const source = ['vocab', 'modules', 'sets', 'phrases', 'study', 'merge']
  .map(name => readFileSync(new URL('../web/' + name + '.js', import.meta.url), 'utf8'))
  .join('\n;');
const {fresh, mergeStudy} = new Function(source + '\nreturn {fresh, mergeStudy}')();
const blank = () => fresh(false);

test('records are optional in v2 and each personal best has an inclusive bound', () => {
  const check = records => validState({...blank(), records});
  const limits = {personal: 2000, known: maxDictionary, dictionary: maxDictionary, round: 1000000, written: 1000000};
  assert.ok(validState(blank()));
  assert.ok(check({}));
  assert.ok(check(limits));
  for (const [key, max] of Object.entries(limits)) {
    assert.ok(check({[key]: 0}));
    assert.ok(check({[key]: max}));
    for (const value of [max + 1, -1, 0.25, Infinity, NaN, '1', null, {}, true]) {
      assert.equal(check({[key]: value}), false, key + ' ' + value);
    }
  }
  for (const invalid of [null, [], true, 1, 'stats', {unknown: 1}, {constructor: 1},
    JSON.parse('{"__proto__":1}'), {round: 2, written: 10, extra: 5}]) {
    assert.equal(check(invalid), false);
  }
});

test('personal bests converge per key on retries, across devices and with legacy snapshots', () => {
  const base = {...blank(), records: {personal: 7}};
  const local = {...blank(), records: {known: 11, round: 35, written: 3}};
  const remote = {...blank(), records: {dictionary: 19, round: 30, written: 9}};
  const inputs = structuredClone([base, local, remote]);
  const merged = mergeStudy(base, local, remote);
  assert.deepEqual(merged.records, {personal: 7, known: 11, dictionary: 19, round: 35, written: 9});
  assert.ok(validState(merged));
  assert.deepEqual(mergeStudy(base, remote, local), merged);
  assert.deepEqual(mergeStudy(base, local, merged), merged);
  assert.deepEqual(mergeStudy(merged, blank(), blank()), merged);
  assert.deepEqual(mergeStudy(blank(), blank(), blank()), blank());
  merged.records.known++;
  assert.deepEqual([base, local, remote], inputs);
});

test('a confirmed reset prevents old personal bests from returning in either direction', () => {
  const before = {...blank(), records: {round: 82, written: 19}};
  const reset = {...blank(), resetId: crypto.randomUUID()};
  assert.deepEqual(mergeStudy(before, before, reset), reset);
  assert.deepEqual(mergeStudy(before, reset, before), reset);
  const after = {...reset, records: {round: 1}};
  assert.deepEqual(mergeStudy(before, after, reset), after);
  assert.deepEqual(mergeStudy(before, reset, after), after);
});
