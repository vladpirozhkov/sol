import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cards} from '../supabase/functions/sol-api/daily-cards.mjs';
import {chooseWord,formatWord} from '../supabase/functions/sol-api/daily-word.mjs';
import {isCourseCard} from '../supabase/functions/sol-api/progress.mjs';
import {wordWorker,reminderWorker} from '../supabase/functions/sol-api/reminder-job.mjs';

const day=n=>new Date(Date.UTC(2026,11,19+n)).toISOString().slice(0,10);
const idToCard=new Map(cards.map(w=>[w.id,w]));
const normalize=w=>w.es.toLowerCase().replace(/[¡¿.!,?…]/g,'').trim();
const progressFor=unit=>({legacy:Array.from({length:unit},(_,i)=>i),courseVersion:2});

test('All daily cards resolve to the course, have a translated exercise and fit one Telegram message',()=>{
 execFileSync(process.execPath,['scripts/daily-words.mjs','--check'],{cwd:new URL('../',import.meta.url)});
 assert.equal(idToCard.size,cards.length);
 for(const w of cards){
  assert(isCourseCard(w.id));
  assert.deepEqual(w.id[1],String(w.unit));
  if(w.kind==='noun')assert.match(w.es,/^(el|la|los|las) /);
  if(['entender','tener','hacer','poder','ir','querer','saber','traducir'].includes(w.es))assert(w.hints);
  assert.notEqual(w.task,w.tr);
  assert.notEqual(w.ex,w.answer);
  const msg=formatWord(w);
  assert(msg.length<4096);
  assert(msg.includes('☀️ <b>Palabra del día — Слово дня</b>'));
  assert(msg.includes('🇪🇸 <b>'+w.es+'</b> — '+w.ru));
  assert(msg.includes('💬 <b>Ejemplo — Пример</b>\n<i>'+w.ex+'</i>\n'+w.tr));
  assert(msg.includes('🧠 <b>Practica — Практика</b>'));
  assert(msg.includes(w.task+'\n<tg-spoiler>'+w.answer+'</tg-spoiler>'));
  assert(msg.endsWith('¿Seguimos? Продолжим изучать испанский в Sol!'));
  assert(!msg.includes('Самое время'));
 }
 const msg=formatWord({...cards[0],es:'<b>&'});
 assert(msg.includes('&lt;b&gt;&amp;'));
});

test('The module follows Sol progression and calendar review recycles known cards without breaking the cooldown',()=>{
 for(let unit=0;unit<10;unit++){
  const progress=progressFor(unit);
  const fresh=chooseWord({day:day(0),progress});
  assert.equal(fresh.unit,unit);
  progress.seen={[fresh.id]:true};
  assert.notEqual(chooseWord({day:day(0),progress}).id,fresh.id);
  assert.equal(chooseWord({day:day(6),progress}).id,fresh.id);
  assert.notEqual(chooseWord({day:day(6),progress,recent:[fresh.id]}).id,fresh.id);
 }
 assert.throws(()=>chooseWord({day:'invalid'}));
});

test('The four categories rotate without repeating Spanish text in 45 deliveries across every module',()=>{
 for(let unit=0;unit<10;unit++){
  const recent=[];
  const progress=progressFor(unit);
  for(let n=0;n<150;n++){
   const w=chooseWord({day:day(n),progress,recent});
   assert.equal(w.kind,['verb','noun','adj','phrase'][n%4]);
   assert(!recent.some(id=>normalize(idToCard.get(id))===normalize(w)),w.es);
   recent.unshift(w.id);
   recent.splice(45);
  }
 }
});

function setup(mode){
 const calls=[],messages=[],reports=[],ticket=crypto.randomUUID();
 const origin='https://sol.example';
 const token='9156294085:'+'x'.repeat(32);
 let used=false;
 const rpc=async(name,args)=>{
  calls.push(name);
  if(name==='sol_reminder_ticket_v1')return null;
  if(name==='sol_word_ticket_v1'){
   if(used||args.p_ticket!==ticket)return null;
   used=true;return mode
  }
  if(name==='sol_word_claim_v1')return [0,1,7,9].map(n=>({
   chatId:100+n,day:day(0),attempt:'a'+n,progress:progressFor(n),recent:[]
  }));
  if(name==='sol_word_result_v1'){reports.push(...args.p_results);return reports.length}
  throw Error('Wrong worker')
 };
 const transport=async(url,{body})=>{
  if(url.endsWith('/getMe'))return Response.json({ok:true,result:{id:9156294085}});
  assert(url.endsWith('/sendMessage'));
  const m=JSON.parse(body);messages.push(m);
  if(m.chat_id===101)return Response.json({ok:false,error_code:403},{status:403});
  if(m.chat_id===107)return Response.json({ok:false,error_code:429,parameters:{retry_after:27}},{status:429});
  if(m.chat_id===109)throw Error('uncertain');
  return Response.json({ok:true,result:{message_id:123}})
 };
 const config={rpc,transport,origin,token,botId:'9156294085'};
 const request=()=>new Request(origin+'/word-job',{method:'POST',headers:{'X-Sol-Job':ticket},
  body:JSON.stringify({chatId:444,url:'https://other.invalid/',text:'untrusted',day:day(3)})});
 return {calls,messages,reports,request,word:wordWorker(config),evening:reminderWorker(config)}
}

test('Morning probe only verifies the bot and does not send or consume evening jobs',async()=>{
 const x=setup('probe');
 assert.equal((await x.evening(x.request())).status,403);
 assert.deepEqual(await (await x.word(x.request())).json(),{bot:'ok'});
 assert.equal(x.messages.length,0);
 assert.deepEqual(x.calls,['sol_reminder_ticket_v1','sol_word_ticket_v1']);
 assert.equal((await x.word(x.request())).status,403);
});

test('Morning sends one matching web_app card per recipient using only database claims, with independent reports',async()=>{
 const x=setup('send');
 assert.deepEqual(await (await x.word(x.request())).json(),{bot:'ok',sent:1,attempted:4});
 assert.deepEqual(x.calls,['sol_word_ticket_v1','sol_word_claim_v1','sol_word_result_v1']);
 assert.deepEqual(x.reports.map(r=>r.status),['sent','blocked','retry','unknown']);
 assert.equal(x.reports[2].delay,27);
 assert.equal(x.messages.length,4);
 for(const [i,m] of x.messages.entries()){
  const w=idToCard.get(x.reports[i].cardId);
  assert.equal(w.unit,m.chat_id-100);
  assert.equal(m.text,formatWord(w));
  assert.equal(m.parse_mode,'HTML');
  assert.deepEqual(m.reply_markup,{inline_keyboard:[[{text:'+ добавить в словарь',callback_data:'save_word:'+w.id}]]});
 }
 assert.equal((await x.word(x.request())).status,403);
 assert.equal(x.messages.length,4);
});

test('Every practice link has a third translated sentence and can be solved even with repeated words',async()=>{
 const {readFileSync}=await import('node:fs');
 const code=['vocab','modules','sets','phrases','study','examples'].map(n=>
  readFileSync(new URL('../web/'+n+'.js',import.meta.url),'utf8')).join('\n;');
 const {byId,dailyPhraseTask,checkPhrase,helpPhrase}=new Function(code+
  '\nreturn {byId,dailyPhraseTask,checkPhrase,helpPhrase}')();
 for(const w of cards){
  const task=dailyPhraseTask(byId.get(w.id));
  assert(task.daily&&task.p.es&&task.p.ru,w.id);
  assert(![w.answer,w.ex].includes(task.p.es),w.id);
  assert(![w.tr,w.task].includes(task.p.ru),w.id);
  assert(task.solution.length>=2,w.id);
  assert.notDeepEqual(task.bank,task.solution,w.id);
  for(let i=0;i<task.solution.length;i++)helpPhrase(task);
  assert.equal(new Set(task.selected).size,task.solution.length,w.id);
  assert(checkPhrase(task),w.id)
 }
});
