import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cards} from '../supabase/functions/sol-api/daily-cards.mjs';
import {saveDailyWord,hasDailyWord} from '../supabase/functions/sol-api/daily-save.mjs';
import {validState} from '../supabase/functions/sol-api/validate.mjs';

const source=['vocab','modules','sets','phrases','study','achievements']
 .map(n=>readFileSync(new URL('../web/'+n+'.js',import.meta.url),'utf8')).join('\n;');
const {byId,fresh,record,rememberBests,today}=new Function(source+
 '\nreturn {byId,fresh,record,rememberBests,today}')();
const key='a'.repeat(64),day=today()-1;
const word=cards.find(w=>w.es==='tener');

function store(state=null){
 let snapshot={state,rev:state?1:0},writes=0;
 async function sync(id,rev,next){
  assert.equal(id,key);
  if(rev===null){assert.equal(next,null);return snapshot}
  if(rev!==snapshot.rev)return {...snapshot,conflict:true};
  assert(validState(next));
  snapshot={state:next,rev:rev+1};
  writes++;
  return {saved:true,rev:snapshot.rev}
 }
 return {sync,get state(){return snapshot.state},get writes(){return writes}}
}

test('Every Telegram add matches the Mini App, including forms, accepted answers and the local day',async()=>{
 for(const card of cards){
  const db=store(),expected=fresh(false),w=byId.get(card.id);
  expected.last=day;
  record(expected,w,0,'u'+w.u).added=day;
  rememberBests(expected);
  assert.equal(await saveDailyWord(db.sync,key,card,day),'added');
  assert.deepEqual(db.state,expected,card.id);
  assert(hasDailyWord(db.state,card))
 }
});

test('Custom dictionary entries of any rating keep their translation, examples and rating',async()=>{
 for(const status of [0,1,2]){
  const state=fresh(false);
  record(state,{es:'  «¿TENER?!» ',ru:'мой перевод',ex:'Tengo un gato.',tr:'У меня есть кот.',manual:true},status);
  const db=store(state),before=structuredClone(state);
  assert(hasDailyWord(state,word));
  assert.equal(await saveDailyWord(db.sync,key,word,day),'exists');
  assert.equal(db.writes,0);
  assert.deepEqual(db.state,before)
 }
 const accented=cards.find(w=>w.es.includes('í'));
 const es=accented.es.normalize('NFD');
 assert(hasDailyWord({lex:[{es}]},accented));
 assert(!hasDailyWord({lex:[{es:es.replaceAll('\u0301','')}]},accented));
 const phrase=cards.find(w=>w.es.includes(' '));
 assert(hasDailyWord({lex:[{es:phrase.es.replaceAll(' ','    ')}]},phrase))
});

test('Presence includes restored placement words and all lesson aliases',()=>{
 assert(!hasDailyWord(null,word));
 assert(!hasDailyWord({marks:[0,1]},word));
 assert(hasDailyWord({marks:[0,2]},word));
 assert(hasDailyWord({seen:{[word.id]:true}},word));
 const other=cards.find(w=>w.es==='traducir');
 assert(hasDailyWord({seen:{'m2-44':true}},other));
 assert(!hasDailyWord({seen:{'m2-43':true}},other))
});

test('Repeated and concurrent taps cause one write and no progress or rating changes',async()=>{
 const state=fresh(false);
 state.records={round:9,written:5,dictionary:7};
 state.xp=5;state.history[state.last]=5;state.earned['phrase:1-0']=5;state.solved['1-0']=true;
 record(state,{es:'sol',ru:'солнце',manual:true},2);
 const original=structuredClone(state),db=store(state);
 const add=()=>saveDailyWord(db.sync,key,{...word,ru:'forged'},day);
 assert.deepEqual((await Promise.all([add(),add()])).sort(),['added','exists']);
 assert.equal(await add(),'exists');
 assert.equal(db.writes,1);
 assert.deepEqual(state,original);
 assert.equal(db.state.lex[1].ru,word.ru);
 assert.deepEqual(db.state.records,{round:9,written:5,dictionary:7,personal:1,known:1});
 assert.deepEqual({...db.state,lex:state.lex,serial:state.serial,records:state.records},original);
 assert.deepEqual(db.state.lex[0],state.lex[0])
});

test('Concurrent different words rebase on a fresh dictionary ID even on first profile creation',async()=>{
 const db=store();
 assert.deepEqual(await Promise.all([word,cards[0]].map(w=>saveDailyWord(db.sync,key,w,day))),['added','added']);
 assert.equal(db.writes,2);
 assert.deepEqual(db.state.lex.map(w=>w.id),['d1','d2']);
 assert.deepEqual(db.state.lex.map(w=>w.es).sort(),[word.es,cards[0].es].sort());
 assert.equal(db.state.records.dictionary,2)
});

test('Invalid data, profile resets, ambiguous responses and permanent write conflicts fail safely',async()=>{
 const db=store();
 await assert.rejects(saveDailyWord(db.sync,key,{id:'d1'},day));
 await assert.rejects(saveDailyWord(db.sync,key,word,NaN));
 assert.equal(db.writes,0);
 const bad=store({demo:true});
 await assert.rejects(saveDailyWord(bad.sync,key,word,day));
 assert.equal(bad.writes,0);
 const state=fresh(false);
 for(const response of [null,{}, {rev:9,saved:true},{rev:2,state:{...state,resetId:crypto.randomUUID()},conflict:true}]){
  let writes=0;
  const sync=async(k,rev)=>rev===null?{rev:1,state}:(++writes,response);
  await assert.rejects(saveDailyWord(sync,key,word,day));
  assert.equal(writes,1)
 }
 let writes=0;
 const busy=async(k,rev)=>rev===null?{rev:1,state}:{rev:1+(++writes),state,conflict:true};
 await assert.rejects(saveDailyWord(busy,key,word,day));
 assert.equal(writes,3);
 writes=0;
 const raced=async(k,rev,next)=>rev===null?{rev:1,state}:
  {rev:1+(++writes),state:writes===3?next:state,conflict:true};
 assert.equal(await saveDailyWord(raced,key,word,day),'exists');
 assert.equal(writes,3)
});
