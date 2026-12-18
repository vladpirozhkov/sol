import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validState,maxDictionary } from '../supabase/functions/sol-api/validate.mjs';

const src = ['vocab', 'modules', 'sets', 'phrases', 'study']
  .map(id => readFileSync(new URL('../web/' + id + '.js', import.meta.url), 'utf8'))
  .join('\n;');
const { fresh, basics, course, credit, markStudy, record, clean } =
  new Function(src + '\nreturn {fresh, basics, course, credit, markStudy, record, clean}')();

function ownWord() {
  const state = fresh(false);
  const word = record(state, { es: 'el águila', ru: 'орёл', manual: true }, 2);
  credit(state, 'card:' + word.id, 2);
  return state;
}

test('accepts fresh, in-progress, reset and deleted-word snapshots', () => {
  const s = fresh(false);
  assert.ok(validState(s));
  s.attempt = Array(19).fill(0);
  s.resetId = '';
  assert.ok(validState(s));
  s.resetId = crypto.randomUUID();
  assert.ok(validState(s));
  const custom = ownWord();
  assert.ok(validState(custom));
  custom.lex = [];
  assert.ok(validState(custom));
});

test('round trips all course cards, 20 placement words, phrase and quiz XP, and manual entries', () => {
  const s = ownWord();
  s.marks = basics.map((_, i) => i % 3);
  for (const w of basics) markStudy(s, w, 2);
  for (const [u, unit] of course.entries()) {
    for (const w of unit.words) {
      const item = markStudy(s, w, 1, true);
      credit(s, 'card:' + item.id, 2);
    }
    unit.phrases.forEach((_, i) => {
      const key = u + '-' + i;
      s.solved[key] = true;
      credit(s, 'phrase:' + key, 5);
    });
    unit.quiz.forEach((_, i) => credit(s, 'q:' + u + '-' + i, 5));
    s.quiz[u] = unit.quiz.length;
    assert.ok(validState(JSON.parse(JSON.stringify(s))), 'unit ' + u);
  }
  assert.equal(Object.keys(s.seen).length,course.flatMap(m=>m.words).length);
  assert.equal(Object.keys(s.solved).length, 60);
  assert.equal(s.lex.length,new Set([ownWord().lex[0],...basics,...course.flatMap(m=>m.words)].map(w=>clean(w.es))).size);
  assert.ok(s.lex.some(w => w.origins.length === 2));
});

test('accepts field-length boundaries and punctuation in legitimate examples', () => {
  const s = ownWord();
  Object.assign(s.lex[0], { es: 'ñ'.repeat(90), ru: 'я'.repeat(90),
    ex: '¿Qué tal?'.padEnd(180, 'a'), tr: '«Как дела?»'.padEnd(180, 'б') });
  assert.ok(validState(s));
});

test('rejects invalid fields, malicious keys, unknown account data, and numeric overflows', () => {
  for (const field of Object.keys(fresh(false))) {
    const s = fresh(false);
    delete s[field];
    if (field !== 'resetId' && field !== 'courseVersion') assert.equal(validState(s), false, field);
  }
  for (const bad of [null, false, [], 0, {}, 'test', Object.create(fresh(false)),
    ...[
      { demo: true }, { schema: 1 }, { user_id: 1 }, { resetId: 'bogus' },
      { xp: -1 }, { xp: Infinity }, { xp: 3.5 }, { xp: 1e10 }, { serial: -1 },
      { marks: [0] }, { marks: Array(20).fill(3) }, { attempt: Array(20).fill(1) },
      { last: 'today' }, { courseVersion: 3 }, { seen: { ['m0-'+course[0].words.length]: true } }, {seen:{'m8-02':true}}, { seen: { 'm0-1': 1 } },
      { solved: { '1-6': true } }, { quiz: { 0: 4 } }, { legacy: [2, 2] },
      { history: { '20301': -1 } }, { earned: { 'phrase:1-2': 6 } },
      { earned: { 'card:d2': 2 } }, { history: { constructor: 2 } },
      { solved: { prototype: true } }, { quiz: JSON.parse('{"__proto__":1}') },
      JSON.parse('{"__proto__":{"uid":1}}')
    ].map(patch => ({ ...fresh(false), ...patch }))
  ]) assert.equal(validState(bad), false);
});

test('rejects duplicate IDs, dictionary keys, invalid HTML and malformed entries', () => {
  for (const patch of [
    { id: 'd1" onclick="' }, { id: 'd2' }, { id: 'd0' }, { es: ' ' }, { es: '¿?' },
    { es: '\u0000' }, { es: '\ud800' }, { es: 'a'.repeat(91) }, { ru: 'б'.repeat(91) },
    { ru: '<script>' }, { ex: 'hola' }, { ex: '<b>b</b>', tr: 'б' },
    { origins: ['u1<img src=a>'] }, { origins: ['test', 'test'] }, { origins: [[0]] },
    { added: -1 }, { status: '2' }, { manual: 1 }, { forms: ['x'] },
    { accept: Array(17).fill('x') }, { forms: Array(6).fill('<svg>') },
    { accept: ['<iframe>'] }, { constructor: 'a' }, { extra: true }
  ]) {
    const s = ownWord();
    Object.assign(s.lex[0], patch);
    assert.equal(validState(s), false, JSON.stringify(patch));
  }
  const s = ownWord();
  s.serial = 2;
  s.lex.push({ ...s.lex[0], es: 'el sol' });
  assert.equal(validState(s), false);
  Object.assign(s.lex[1], {id: 'd2', es: '¡EL ÁGUILA!'});
  assert.equal(validState(s), false);
  s.lex = Array(maxDictionary+1).fill(s.lex[0]);
  assert.equal(validState(s), false);
});

test('Personal examples require up to two extra translated pairs with a primary example',()=>{
  const state=ownWord(),w=state.lex[0],pair=['Es un águila.','Это орёл.']
  w.extraExamples=[pair]
  assert.equal(validState(state),false)
  w.ex='El águila vuela.';w.tr='Орёл летит.'
  assert(validState(state))
  w.extraExamples=[pair,['¿Ves el águila?','Видишь орла?']]
  assert(validState(state))
  delete w.manual
  assert.equal(validState(state),false)
  w.manual=true
  for(const bad of [false,null,{},[],[pair,pair,pair],['Hola'],[['a','']],[[1,'b']],[[null,'b']],[['<b>','текст']],[['a','b'.repeat(181)]],[['a','b','c']]]){
    w.extraExamples=bad
    assert.equal(validState(state),false,JSON.stringify(bad))
  }
})
