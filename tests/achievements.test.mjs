import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validState} from '../supabase/functions/sol-api/validate.mjs';

const source = ['vocab','modules','sets','phrases','ui','study','achievements']
  .map(name => readFileSync(new URL('../web/'+name+'.js', import.meta.url), 'utf8')).join('\n;');
const {fresh, course, basics, markStudy, record, rememberBests, achievements, achievementStats, icons} =
  new Function(source + '\nreturn {fresh, course, basics, markStudy, record, rememberBests, achievements, achievementStats, icons}')();
const blank = () => fresh(false);
const award = (d, id) => achievements(d).find(a => a.id === id);
const earned = d => achievements(d).filter(a => a.unlocked).map(a => a.id);

test('A fresh learner sees 30 distinct, locked goals in five collections', () => {
  const d = blank(), before = structuredClone(d), all = achievements(d);
  assert.equal(all.length, 30);
  assert.equal(new Set(all.map(a => a.id)).size, 30);
  assert.equal(new Set(all.map(a => a.title)).size, 30);
  assert.equal(new Set(all.map(a => a.group)).size, 5);
  for (const a of all) {
    assert.ok(a.title && a.goal && icons[a.icon] && a.target > 0, a.id);
    assert.equal(a.value, 0);
    assert.equal(a.unlocked, false);
  }
  rememberBests(d);
  assert.deepEqual(d, before);
});

test('Prior profiles earn historical streaks and targets even after a break', () => {
  const d = blank();
  // Deliberately nonchronological insertion and a zero-XP day between streaks.
  d.history = {100: 30, 99: 29, 96: 5, 97: 0, 98: 2, 95: 2, 125: 2};
  d.xp = 70;
  const before = structuredClone(d);
  assert.deepEqual(earned(d).sort(), ['bestDay-30', 'longest-3']);
  assert.equal(achievementStats(d).days, 6);
  assert.equal(award(d, 'goals-10').value, 1);
  assert.equal(award(d, 'longest-7').value, 3);
  assert.deepEqual(d, before);
  for (let n = 0; n < 8; n++) d.history[200+n*2] = 35;
  assert.equal(award(d, 'goals-10').unlocked, false);
  d.history[220] = 30;
  assert.equal(award(d, 'goals-10').unlocked, true);
  assert.equal(achievementStats(d).longest, 3);
  d.history[250] = 1;
  assert.equal(award(d, 'longest-3').unlocked, true);
});

test('A placement test, a single full deck, a passed module and a perfect score are different goals', () => {
  const d = blank();
  d.attempt = basics.slice(1).map(() => 2);
  assert.deepEqual(earned(d), []);
  d.marks = basics.map(() => 0);
  d.attempt = [];
  assert.deepEqual(earned(d), ['placement-1']);
  const words = course[0].words;
  for (const w of [...words.slice(0,4),words[5]]) markStudy(d,w,1,true);
  assert.equal(award(d, 'packs-1').unlocked, false);
  markStudy(d,words[4],1,true);
  assert.equal(award(d, 'packs-1').unlocked, true);
  for (const w of words) markStudy(d,w,1,true);
  assert.equal(achievementStats(d).cards, words.length);
  course[0].phrases.forEach((_,i) => { d.solved['0-'+i] = true; });
  assert.equal(award(d, 'phrases-6').unlocked, true);
  d.quiz[0] = 1;
  assert.equal(award(d, 'modules-1').unlocked, false);
  d.quiz[0] = 2;
  assert.equal(award(d, 'modules-1').unlocked, true);
  assert.equal(award(d, 'perfect-1').unlocked, false);
  d.quiz[0] = 3;
  assert.equal(award(d, 'perfect-1').unlocked, true);
  assert.equal(achievementStats(d).perfect, 1);
});

test('Manual and known word goals survive editing, demotion, deletion and reloading a profile', () => {
  const d = blank();
  const addWord = i => record(d,{es:'palabra '+i,ru:'слово '+i,manual:i<10},2);
  for (let i=0; i<24; i++) addWord(i);
  addWord(0);
  assert.equal(achievementStats(d).personal, 10);
  assert.equal(award(d, 'known-25').value, 24);
  assert.equal(award(d, 'known-25').unlocked, false);
  addWord(24);
  rememberBests(d);
  assert.deepEqual(d.records, {personal:10, dictionary:25, known:25});
  d.lex.forEach(w => { w.status = 0; });
  d.lex.splice(0,10);
  rememberBests(d);
  const restored = JSON.parse(JSON.stringify(d));
  assert.ok(validState(restored));
  assert.deepEqual(earned(restored).sort(), ['dictionary-20','known-25','personal-1','personal-10']);
});

test('Each infinite practice record is a maximum, never a sum or a cross-account value', () => {
  const a = blank(), b = blank();
  rememberBests(a,9,4);
  rememberBests(a,8,3);
  assert.deepEqual(earned(a), []);
  rememberBests(a,10,3);
  assert.deepEqual(earned(a), ['round-10']);
  rememberBests(a,49,5);
  assert.deepEqual(earned(a).sort(), ['round-10','written-5']);
  rememberBests(a,50,0);
  assert.equal(award(a, 'round-50').unlocked, true);
  assert.equal(a.records.written, 5);
  rememberBests(a,1000001,1000001);
  assert.equal(a.records.round, 1000000);
  assert.equal(a.records.written, 1000000);
  assert.ok(validState(a));
  rememberBests(b,2,0);
  assert.deepEqual(earned(b), []);
  const reset = {...blank(),resetId:crypto.randomUUID()};
  assert.deepEqual(earned(reset), []);
});

test('XP achievements unlock exactly at the threshold and cap the display at the goal', () => {
  const d = blank();
  for (const threshold of [100,500,1000]) {
    const id = 'xp-'+threshold;
    d.xp = threshold-1;
    assert.equal(award(d,id).unlocked,false);
    d.xp++;
    assert.equal(award(d,id).unlocked,true);
    d.xp++;
    assert.equal(award(d,id).value,threshold);
  }
});

test('All 30 achievements are attainable on one valid course profile', () => {
  const d = blank();
  d.marks = basics.map(() => 2);
  course.forEach((m,u) => {
    m.words.forEach(w => markStudy(d,w,2,true));
    m.phrases.forEach((_,i) => { d.solved[u+'-'+i] = true; });
    d.quiz[u] = 3;
  });
  for (let i=0; i<10; i++) record(d,{es:'mi palabra '+i,ru:'слово '+i,manual:true},2);
  for (let i=0; i<50; i++) d.history[10000+i] = 30;
  d.xp = 1500;
  rememberBests(d,50,5);
  assert.ok(validState(d));
  assert.equal(earned(d).length,30);
  assert.ok(achievements(d).every(a => a.value === a.target));
});
