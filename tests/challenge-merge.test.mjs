import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {validState} from '../supabase/functions/sol-api/validate.mjs';

const src = ['vocab','modules','sets','phrases','study','merge']
  .map(file => readFileSync(new URL('../web/'+file+'.js', import.meta.url), 'utf8')).join('\n;');
const {fresh, today, record, credit, mergeStudy, basics} =
  new Function(src + '\nreturn {fresh, today, record, credit, mergeStudy, basics}')();
const blank = () => fresh(false);
const add = (s, es) => record(s, {es, ru:'слово', manual:true}, 0);
const run = (s, ids, answers) => {
  s.challenge = {day:s.last, cards:ids.map((id,i)=>[id,i%2===1]), answers, newCount:0};
  answers.forEach((_,i) => credit(s,'challenge:'+i,2));
};
const merge = (base, local, remote) => {
  const snapshot = structuredClone([base, local, remote]);
  const m = mergeStudy(base, local, remote);
  assert.ok(validState(m));
  assert.deepEqual(mergeStudy(base, local, m),m);
  assert.deepEqual([base, local, remote],snapshot);
  return m;
};

test('a longer run wins intact, even if a different device chose different directions or words', () => {
  const b = blank(), l = blank(), r = blank();
  run(l,['m0-2','m0-1','v0'],[1,2]);
  run(r,['v0','m0-1','m0-2'],[0]);
  credit(r,'phrase:0-2',5);
  for (const result of [merge(b,l,r),merge(b,r,l)]) {
    assert.deepEqual(result.challenge,l.challenge);
    assert.deepEqual(result.earned,{'challenge:0':2,'challenge:1':2,'phrase:0-2':5});
    assert.equal(result.history[today()],9);
    assert.equal(result.xp,9);
    result.challenge.cards[0][1] = true;
    result.challenge.answers.push(1);
    assert.equal(l.challenge.cards[0][1],false);
    assert.equal(l.challenge.answers.length,2);
  }
});

test('server wins ties, completed days stay closed, and tomorrow supersedes yesterday', () => {
  const b = blank(), l = blank(), r = blank();
  run(l,['v0','v1','v2'],[1]);
  run(r,['m0-0','m0-1'],[2]);
  assert.deepEqual(merge(b,l,r).challenge,r.challenge);
  run(r,['m0-0'],[2]);
  run(l,['v0','v1','v2'],[1,0]);
  assert.deepEqual(merge(b,l,r).challenge,r.challenge);
  assert.deepEqual(merge(b,r,l).challenge,r.challenge);
  const yesterday = structuredClone(r);
  yesterday.last = yesterday.challenge.day = today()-1;
  yesterday.history = {[yesterday.last]:2};
  for (const m of [merge(b,l,yesterday),merge(b,yesterday,l)]) {
    assert.deepEqual(m.challenge,l.challenge);
    assert.equal(m.xp,6);
    assert.deepEqual(m.earned,l.earned);
  }
});

test('two completed 20-word challenges earn only 40 XP, including after redelivery', () => {
  const l = blank(), r = blank();
  const ids = basics.map(w=>w.id);
  run(l,ids,Array(20).fill(0));
  run(r,ids.slice().reverse(),Array(20).fill(2));
  const m = merge(blank(),l,r);
  assert.deepEqual(m.challenge,r.challenge);
  assert.equal(m.xp,40);
  assert.equal(m.history[today()],40);
});

test('local challenge IDs follow dictionary remaps and never alias unrelated entries', () => {
  const l = blank(), r = blank();
  const w = add(l,'ayer');
  w.review = [today()+1,0,false];
  add(l,'ahora');
  add(l,'después');
  l.lex.pop();
  run(l,['d1','d2','d3','m0-1'],[0]);
  add(r,'esta noche');
  add(r,'ayer');
  add(r,'mañana');
  const m = merge(blank(),l,r);
  const [first,second,deleted,course] = m.challenge.cards;
  const resolve = card=>m.lex.find(w=>w.id===card[0]);
  assert.equal(resolve(first).es,'ayer');
  assert.deepEqual(resolve(first).review,w.review);
  assert.notEqual(resolve(first).review,w.review);
  assert.equal(resolve(second).es,'ahora');
  assert.equal(resolve(deleted),undefined);
  assert.equal(course[0],'m0-1');
  assert.equal(m.xp,2);
});

test('a challenge rating wins a conflicting challenge review as a whole, including placement marks', () => {
  const b = blank();
  b.marks = Array(20).fill(0);
  add(b,basics[0].es);
  const l = structuredClone(b), r = structuredClone(b);
  run(l,['d1','v2','v1'],[1,2]);
  l.lex[0].status = l.marks[0] = 1;
  l.lex[0].review = [today()+7,2,false];
  run(r,['v0','v1','v2'],[2]);
  r.lex[0].status = r.marks[0] = 2;
  for (const m of [merge(b,l,r), merge(b,r,l)]) {
    assert.equal(m.lex[0].status,1);
    assert.equal(m.marks[0],1);
    assert.deepEqual(m.lex[0].review,l.lex[0].review);
    assert.notEqual(m.lex[0].review,l.lex[0].review);
  }
  const sameScore = structuredClone(r);
  sameScore.challenge.answers[0] = sameScore.marks[0] = sameScore.lex[0].status = 1;
  sameScore.lex[0].review = [today()+3,1,true];
  assert.deepEqual(merge(b,l,sameScore).lex[0].review,l.lex[0].review);
  run(r,['v0','v1','v2'],[2,0]);
  const m = merge(b,l,r);
  assert.equal(m.lex[0].status,2);
  assert.equal(m.marks[0],2);
  assert.ok(!('review' in m.lex[0]));
});

test('known and independent translation edits survive legacy clients, reset discards the old run', () => {
  const b = blank(), w = add(b,'la llave');
  w.review = [today(),0,true];
  const l = structuredClone(b), r = structuredClone(b);
  run(l,['d1'],[2]);
  l.lex[0].status = 2;
  delete l.lex[0].review;
  r.lex[0].ru = 'ключ';
  const m = merge(b,l,r);
  assert.deepEqual(m.challenge,l.challenge);
  assert.equal(m.lex[0].ru,'ключ');
  assert.equal(m.lex[0].status,2);
  assert.ok(!('review' in m.lex[0]));
  const reset = {...blank(),resetId:crypto.randomUUID()};
  assert.deepEqual(merge(b,m,reset),reset);
  assert.deepEqual(merge(b,reset,m),reset);
});
