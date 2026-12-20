import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../web/'+file,import.meta.url),'utf8');

function client(options={}){
 const timers=new Map(),requests=[];
 let seq=0,clock=1;
 const schedule=(fn,delay)=>{timers.set(++seq,{fn,delay});return seq};
 const make=new Function('setTimeout','clearTimeout','crypto',read('usage.js')+'\nreturn solUsage')(
  schedule,id=>timers.delete(id),options.crypto||crypto);
 const raw='signed_init_data',endpoint='https://sol.test/api';
 const usage=make({endpoint,raw,now:()=>clock,fetcher:async(url,params)=>{
  requests.push({url,...params,data:JSON.parse(params.body)});
  return options.respond?options.respond():{status:200}
 },...options.settings});
 async function runTimer(){
  const [id,{fn}]=timers.entries().next().value;
  timers.delete(id);await fn()
 }
 return {usage,timers,requests,raw,endpoint,runTimer,advance:ms=>clock+=ms}
}

test('Usage starts once after verified Telegram sync and stops on expiry',async()=>{
 for(const settings of [{raw:''},{endpoint:''}]){
  const c=client({settings});
  c.usage.onSync('synced');c.usage.count('course');c.usage.flush();
  assert.equal(c.requests.length,0);
 }
 const {usage,requests,timers,endpoint,raw}=client();
 for(const status of ['guest','pending','unconfigured','offline','memory','invalid']){
  usage.onSync(status);usage.count('audio');usage.flush()
 }
 assert.equal(requests.length,0);
 usage.onSync('nocache',true);
 usage.onSync('synced',true);
 assert.equal(requests.length,1);
 const r=requests[0];
 assert.equal(r.url,endpoint);
 assert.equal(r.credentials,'omit');
 assert.equal(r.redirect,'error');
 assert.equal(r.method,'POST');
 assert.match(r.data.batch,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
 assert.deepEqual(r.data,{op:'usage',batch:r.data.batch,initData:raw,counts:{launch:1,session:1,word_open:1}});
 usage.count('examples');usage.onSync('expired');usage.flush(true);usage.onSync('synced');
 assert.equal(timers.size,0);
 assert.equal(requests.length,1)
});

test('Only allowed feature counters are batched, with bounded values and one flush per change',async()=>{
 const {usage,timers,requests,runTimer,advance}=client();
 usage.onSync('synced');
 for(const name of ['chatId','__proto__','answer','stats','launch','session','word_open','lesson_start:5','hola'])usage.count(name);
 assert.equal(timers.size,0);
 usage.count('audio');usage.count('audio');usage.count('course');
 assert.equal(timers.size,1);
 await runTimer();
 assert.deepEqual(requests[1].data.counts,{audio:2,course:1});
 advance(1799999);usage.activity();
 advance(1800000);usage.activity();usage.activity();
 usage.count('examples');usage.flush(true);usage.flush(true);
 assert.deepEqual(requests[2].data.counts,{session:1,examples:1});
 assert(requests[2].keepalive);
 for(let i=0;i<101;i++)usage.count('loop_card');
 usage.flush();
 assert.deepEqual(requests.slice(3).map(x=>x.data.counts.loop_card),[100,1]);
 assert.equal(new Set(requests.map(r=>r.data.batch)).size,5);
 assert.equal(timers.size,0)
});

test('Temporary failures retry once under the original UUID, without mixing later activity',async()=>{
 const {usage,runTimer,requests,timers}=client({respond(){throw Error('offline')}});
 usage.onSync('synced');
 await new Promise(resolve=>setImmediate(resolve));
 usage.count('lesson_start');
 await runTimer();
 assert.equal(requests[0].body,requests[1].body);
 await runTimer();
 assert.deepEqual(requests[2].data.counts,{lesson_start:1});
 usage.onSync('expired');
 await runTimer();
 assert.equal(requests.length,3);assert.equal(timers.size,0);
 const unsupported=client({crypto:{}});
 unsupported.usage.onSync('synced');unsupported.usage.count('session');unsupported.usage.flush();
 assert.equal(unsupported.requests.length,0)
});

test('Activity hooks count feature use without content, lesson identifiers, answers, or input fields',()=>{
 const scripts=[...read('index.html').matchAll(/<script defer src="([a-z]+\.js)"/g)].map(m=>m[1]);
 assert(scripts.includes('usage.js')&&scripts.indexOf('usage.js')<scripts.indexOf('app.js'));
 const source=scripts.filter(name=>!['sync.js','launch.js','reminders.js'].includes(name)).map(read).join('\n;');
 const handlers={},seen=[],dom={};
 const document={addEventListener(){},querySelector(id){
  return dom[id]??={classList:{add(){},remove(){},toggle(){}},insertAdjacentHTML(){},focus(){},close(){}}
 }};
 const args={
  document,window:{addEventListener(name,fn){handlers[name]=fn}},location:{search:'?word=m0-10'},
  setTimeout(){return 1},clearTimeout(){},FormData:class{constructor(data){return Object.entries(data)}},
  fetch:async(url,opts)=>{seen.push(JSON.parse(opts.body));return {status:200}},
  inTelegram:true,launchRaw:'signed',tg:{},uiVersion:()=>false,backButton(){},syncStatus(){},syncInfo:()=>"",solReminders:()=>({onSync(){}}),
  solSync:({onState,onStatus})=>({open(state){onState(state);onStatus('synced')},save:()=>true,flush(){}}),
  beginSol(){},assert
 };
 new Function(...Object.keys(args),source+`
  sync.open(fresh(false))
  act('saveDaily');act('saveDaily');act('hearDaily');act('home')
  act('dict');act('dict');act('new')
  saveWord({es:'el dato',ru:'сведение',ex:'',tr:''})
  act('detail:'+db.lex.at(-1).id);act('edit')
  saveWord({es:'el dato',ru:'факт',ex:'',tr:''})
  act('book');act('unit:0');act('set:-1')
  for(let i=0;i<10;i++){act('flip');act('rate:2')}
  act('set:0');act('example:1')
  for(let i=0;i<5;i++){act('flip');act('rate:1')}
  act('home');act('loop:0');act('flip');act('rate:1');act('quit')
  act('phrases:0');act('hint')
  task.selected=task.solution.map(word=>task.bank.indexOf(word))
  act('verify');act('verify');act('nextphrase')
  act('quiz');for(let i=0;i<3;i++){act('answer:0');act('next')}
  act('test');for(let i=0;i<20;i++)act('pass')
  act('chart');act('awards')
 `)(...Object.values(args));
 handlers.pagehide();handlers.pagehide();
 assert.deepEqual(seen.map(x=>x.counts),[
  {launch:1,session:1,word_open:1},
  {word_save:1,audio:1,dictionary:1,add_word:1,course:1,lesson_start:1,lesson_finish:1,examples:1,loop_start:1,loop_card:1,
   phrase_start:2,hint:1,phrase_finish:1,quiz_start:1,quiz_finish:1,placement_start:1,placement_finish:1,awards:1}
 ]);
});

test('A direct daily sentence launch counts one start after sync, without the word or answer',()=>{
 const {usage,requests}=client();
 for(const status of ['offline','pending','synced','synced'])usage.onSync(status,true,true);
 usage.count('phrase_finish');usage.flush();
 assert.deepEqual(requests.map(r=>r.data.counts),[
  {launch:1,session:1,word_open:1,phrase_start:1},{phrase_finish:1}
 ]);
});
