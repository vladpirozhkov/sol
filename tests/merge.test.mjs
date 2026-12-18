import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';

const source = ['vocab','modules','sets','phrases','study','merge']
  .map(name => readFileSync(new URL('../web/'+name+'.js',import.meta.url),'utf8'))
  .join('\n;');
const {mergeStudy, today, fresh, record, markStudy, credit, course} =
  new Function(source + '\nreturn {mergeStudy, today, fresh, record, markStudy, credit, course}')();
const blank = () => fresh(false);
const branches = base => [structuredClone(base), structuredClone(base)];
const add = (s, es, ru = 'перевод') => record(s,{es,ru,manual:true},2);
function study(s, w, status = 2) {
  const item = markStudy(s,w,status,true);
  credit(s, 'card:'+item.id, 2);
  return item;
}

test('simultaneous words allocated d1 on two devices, repeated sync does not double XP', () => {
  const b = blank(), [l,r] = branches(b);
  study(l,course[0].words[0]);
  study(r,course[0].words[1]);
  const prev = structuredClone([b,l,r]);
  const m = mergeStudy(b,l,r);
  assert.deepEqual(m.seen,{'m0-0':true,'m0-1':true});
  assert.equal(m.lex[0].id,'d1');
  assert.equal(m.lex[0].es, r.lex[0].es);
  assert.equal(m.lex[1].id,'d2');
  assert.equal(m.lex[1].es, l.lex[0].es);
  assert.deepEqual(m.earned,{'card:d1':2,'card:d2':2});
  assert.equal(m.history[today()],4);
  assert.equal(m.xp,4);
  assert.deepEqual(mergeStudy(b,l,m),m);
  assert.deepEqual(mergeStudy(m,m,m),m);
  assert.deepEqual([b,l,r],prev);
  m.lex[0].origins.push('u1');
  assert.deepEqual([b,l,r],prev);
});

test('one Spanish word with different IDs is one dictionary entry and one daily credit', () => {
  const b = blank(), [l,r] = branches(b);
  add(l,'¡HOLA!', 'приветствую');
  study(l,l.lex[0],1);
  add(r,'la sal');
  study(r,course[0].words[0],2);
  const m = mergeStudy(b,l,r);
  assert.equal(m.lex.length,2);
  const word = m.lex[1];
  assert.equal(word.id,'d2');
  assert.equal(word.ru,'приветствую');
  assert.equal(word.manual,true);
  assert.equal(word.status,2);
  assert.deepEqual(word.origins,['u0']);
  assert.equal(m.xp,2);
  assert.deepEqual(m.earned,{'card:d2':2});
});

test('field-level edits, same-field conflict and deliberate deletion', () => {
  const b = blank();
  add(b,'el cielo','небо');
  add(b,'el bosque','лес');
  add(b,'la planta','растение');
  const [l,r] = branches(b);
  l.lex[0].ru = 'небосвод';
  l.lex[0].status = 0;
  r.lex[0].ex = 'El cielo es azul.';
  r.lex[0].tr = 'Небо голубое.';
  r.lex[0].status = 1;
  l.lex.splice(1,1);
  r.lex.splice(2,1);
  const m = mergeStudy(b,l,r);
  assert.equal(m.lex.length,1);
  assert.equal(m.lex[0].ru,'небосвод');
  assert.equal(m.lex[0].ex,'El cielo es azul.');
  assert.equal(m.lex[0].status,1);
  assert.equal(m.serial,3);
});

test('deleting a personal word keeps vocabulary learned separately on another device', () => {
  const b = blank();
  add(b,'hola','здравствуй');
  const [l,r] = branches(b);
  study(l,course[0].words[0],1);
  r.lex = [];
  for (const m of [mergeStudy(b,l,r),mergeStudy(b,r,l)]) {
    assert.equal(m.lex.length,1);
    assert.equal(m.lex[0].manual,undefined);
    assert.deepEqual(m.lex[0].origins,['u0']);
    assert.equal(m.lex[0].ru,'привет');
  }
});

test('best quiz scores and distinct phrases survive, identical tasks earn experience only once', () => {
  const b = blank();
  b.quiz = {0:2};
  credit(b,'q:0-0',5);
  const [l,r] = branches(b);
  l.quiz = {0:3,1:1};
  r.quiz = {0:2,2:2};
  l.solved = {'0-1':true};
  r.solved = {'1-1':true};
  credit(l,'phrase:0-1',5);
  credit(r,'phrase:1-1',5);
  for (const s of [l,r]) credit(s,'q:0-1',5);
  const m = mergeStudy(b,l,r);
  assert.deepEqual(m.quiz,{0:3,1:1,2:2});
  assert.deepEqual(m.solved,{'0-1':true,'1-1':true});
  assert.equal(m.history[today()],20);
  assert.equal(m.xp,20);
});

test('old sessions merge without reopening expired daily credits', () => {
  const b = blank(), [l,r] = branches(b);
  l.last = today()-1;
  l.xp = l.history[l.last] = 10;
  l.earned = {'q:0-0':5,'q:0-1':5};
  credit(r,'q:0-0',5);
  const m = mergeStudy(b,l,r);
  assert.equal(m.last,today());
  assert.equal(m.xp,15);
  assert.deepEqual(m.earned,{'q:0-0':5});
  assert.equal(credit(m,'q:0-1',5),5);
});

test('independent ratings, longer in-progress tests and completed tests', () => {
  const b = blank();
  b.marks = Array(20).fill(0);
  b.attempt = [0];
  const [l,r] = branches(b);
  l.marks[0] = 2;
  r.marks[1] = 1;
  l.attempt.push(1,2);
  r.attempt.push(1);
  const m = mergeStudy(b,l,r);
  assert.deepEqual(m.marks.slice(0,2),[2,1]);
  assert.deepEqual(m.attempt,[0,1,2]);
  assert.equal(m.lex[0].es,'querer');
  r.attempt = [];
  assert.deepEqual(mergeStudy(b,l,r).attempt,[]);
  assert.deepEqual(mergeStudy(b,r,l).attempt,[]);
});

test('an explicit reset wins over a stale device, but its subsequent work is kept', () => {
  const b = blank();
  study(b,course[1].words[1]);
  const l = blank(), r = structuredClone(b);
  l.resetId = '4a4b3356-911a-4151-b86f-f7ddd1bc22ec';
  add(l,'el sol');
  study(r,course[2].words[1]);
  assert.deepEqual(mergeStudy(b,l,r),l);
  assert.deepEqual(mergeStudy(b,r,l),l);
  const [a,c] = branches(l);
  study(a,course[0].words[1]);
  study(c,course[0].words[2]);
  assert.equal(mergeStudy(l,a,c).lex.length,3);
});

test('no cache and no server snapshot produce a fresh account without demo words', () => {
  assert.deepEqual(mergeStudy(null,null,null),blank());
  const l = blank();
  add(l,'lunes');
  assert.deepEqual(mergeStudy(null,l,null),l);
  assert.deepEqual(mergeStudy(null,null,l),l);
});

test('deleting and editing example pairs concurrently keeps a valid pair', () => {
  const b = blank();
  const w = add(b,'el café','кофе');
  w.ex = 'Tomo café.';
  w.tr = 'Я пью кофе.';
  const [l,r] = branches(b);
  l.lex[0].ex = l.lex[0].tr = '';
  r.lex[0].ex = 'Bebo café.';
  const m = mergeStudy(b,l,r);
  assert.equal(m.lex[0].ex,r.lex[0].ex);
  assert.equal(m.lex[0].tr,r.lex[0].tr);
});

test('a removed word credit cannot claim a live card or be counted again on retry', () => {
  const b = blank(), [l,r] = branches(b);
  study(l,add(l,'el papel'));
  l.lex = [];
  study(r,add(r,'la mano'));
  const m = mergeStudy(b,l,r);
  assert.deepEqual(m.earned,{'card:d1':2,'card:d2':2});
  assert.deepEqual(mergeStudy(b,l,m),m);
});

test('Personal example pairs merge as a single edit and are removed with the personal word', () => {
  const b=blank()
  add(b,'hola','привет')
  const base=b.lex[0]
  Object.assign(base,{ex:'Hola, Ana.',tr:'Привет, Ана.',extraExamples:[['Hola, Juan.','Привет, Хуан.']]})
  const [l,r]=branches(b)
  l.lex[0].extraExamples.push(['Hola, Lola.','Привет, Лола.'])
  r.lex[0].status=0
  const m=mergeStudy(b,l,r)
  assert.deepEqual(m.lex[0].extraExamples,l.lex[0].extraExamples)
  assert.equal(m.lex[0].status,0)
  assert.notEqual(m.lex[0].extraExamples,l.lex[0].extraExamples)
  delete r.lex[0].extraExamples
  assert.equal(mergeStudy(b,l,r).lex[0].extraExamples,undefined)
  r.lex=[]
  study(l,course[0].words[0],1)
  for(const state of [mergeStudy(b,l,r),mergeStudy(b,r,l)]){
    assert.equal(state.lex[0].extraExamples,undefined)
    assert.equal(state.lex[0].manual,undefined)
  }
})
