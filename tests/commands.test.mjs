import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webhook} from '../supabase/functions/sol-api/webhook.mjs';
import {botCommands} from '../supabase/functions/sol-api/commands.mjs';

const source=['vocab','modules','sets','phrases','study','achievements']
 .map(name=>readFileSync(new URL('../web/'+name+'.js',import.meta.url),'utf8')).join('\n;');
const {fresh,record,rememberBests}=new Function(source+'\nreturn {fresh,record,rememberBests}')();
const secret='s'.repeat(40),origin='https://sol.example';
function request(text,from=12,chat=from,type='private',key=secret){
 return new Request('https://api.example/telegram',{method:'POST',
  headers:{'x-telegram-bot-api-secret-token':key},
  body:JSON.stringify({message:{text,from:{id:from},chat:{id:chat,type}}})})
}
const reply=async(handle,...args)=>(await handle(request(...args))).json();

test('Help lists all five Telegram commands and needs no profile',async()=>{
 let reads=0;
 const handle=webhook(origin,secret,()=>{reads++});
 const r=await reply(handle,'/help@Sol_bot_app');
 assert.deepEqual([...r.text.matchAll(/^\/(\w+) — .+$/gm)].map(m=>m[1]),
  ['start','words','achievements','help','privacy']);
 for(const c of botCommands)assert.ok(r.text.includes('/'+c.command+' — '+c.description));
 for(const cmd of ['/privacy','/start','/unknown'])await handle(request(cmd));
 assert.equal(reads,0)
});

test('Commands use the sender only, counting current words and historical awards separately',async()=>{
 const d=fresh(false);
 for(let i=0;i<25;i++)record(d,{es:'palabra '+i,ru:'слово '+i,manual:i===0},2,i===0?null:'u0');
 rememberBests(d);
 for(let i=2;i<25;i++)d.lex[i].status=i%2;
 const before=structuredClone(d);
 const reads=[];
 const handle=webhook(origin,secret,async id=>{
  reads.push(id);
  return id===12?{rev:3,state:d}:{rev:0,state:null}
 });
 const words=await reply(handle,'/words 42');
 assert.equal(words.chat_id,12);
 assert.match(words.text,/Изучено слов — 2\nВсего в словаре — 25/);
 assert.ok(words.text.includes('«Знаю»'));
 assert.equal(words.reply_markup.inline_keyboard[0][0].web_app.url,origin+'/');
 const awards=await reply(handle,'/achievements@Sol_bot_app');
 assert.match(awards.text,/Получено достижений — 3 из 30$/);
 for(const r of [words,awards])assert.doesNotMatch(JSON.stringify(r),/palabra|слово 1/);
 const empty=await reply(handle,'/words 12',42);
 assert.equal(empty.chat_id,42);
 assert.match(empty.text,/Изучено слов — 0\nВсего в словаре — 0/);
 assert.match((await reply(handle,'/achievements',42)).text,/— 0 из 30$/);
 assert.deepEqual(reads,[12,12,42,42]);
 assert.deepEqual(d,before)
});

test('A forged webhook, group or mismatched sender cannot look up a profile',async()=>{
 let reads=0;
 const handle=webhook(origin,secret,()=>{reads++});
 for(const cmd of ['/words','/achievements']){
  assert.equal((await handle(request(cmd,1,1,'private','invalid'))).status,403);
  assert.equal((await handle(request(cmd,1,1,'group'))).status,204);
  assert.equal((await handle(request(cmd,1,2))).status,204)
 }
 assert.equal(reads,0)
});

test('Storage failures never appear as zero progress or expose internals',async()=>{
 for(const load of [async()=>{throw Error('private_internal')},()=>null,()=>({rev:1,state:null}),
   ()=>({rev:1,state:{lex:[]}}),()=>({rev:0,state:fresh(true)})]){
  const handle=webhook(origin,secret,load);
  for(const cmd of ['/words','/achievements']){
   const r=await reply(handle,cmd);
   assert.match(r.text,/Не удалось загрузить прогресс/);
   assert.doesNotMatch(r.text,/private_internal|\d/)
  }
 }
});
