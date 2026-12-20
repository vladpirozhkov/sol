import test from 'node:test';
import assert from 'node:assert/strict';
import {profiles} from '../scripts/sqlite.mjs';
import {profileKey} from '../supabase/functions/sol-api/auth.mjs';
import {wordActions} from '../supabase/functions/sol-api/word-actions.mjs';
import {wordWorker} from '../supabase/functions/sol-api/reminder-job.mjs';
import {webhook} from '../supabase/functions/sol-api/webhook.mjs';

const origin='https://sol.example',secret='s'.repeat(48);
const botId='9156294085',token=botId+':'+'z'.repeat(32);
const owner=5550000111,other=5550000222;
const context={authorized:true,day:'2026-12-21',progress:{},recent:[]};
const add={text:'+ добавить в словарь',callback_data:'save_word:m1-214'};
const practice={text:'Составить предложение',web_app:{url:origin+'/?word=m1-214&practice=1'}};
const button=body=>body.reply_markup.inline_keyboard[0][0];
const request=(update,auth=secret)=>new Request(origin+'/telegram',{method:'POST',
 headers:{'x-telegram-bot-api-secret-token':auth},body:JSON.stringify(update)});
const chat=id=>({id,type:'private'});
function query(){
 return {id:'1234567890123456789',from:{id:owner,is_bot:false},data:add.callback_data,
  message:{message_id:123,chat:chat(owner),from:{id:Number(botId),is_bot:true},
   reply_markup:{inline_keyboard:[[{...add}]]}}}
}
function fixture(t,overrides={}){
 const db=profiles(':memory:'),edits=[],events=[],sent=[],reads=[],tasks=[];
 t.after(()=>db.close());
 function sync(...args){reads.push(args);return db.sync(...args)}
 const transport=async(url,{body})=>{
  const data=JSON.parse(body);
  if(url.endsWith('/getMe'))return Response.json({ok:true,result:{id:+botId,is_bot:true}});
  if(url.endsWith('/editMessageReplyMarkup'))edits.push(data);
  else if(url.endsWith('/sendMessage'))sent.push(data);
  else throw Error('unexpected Telegram method');
  return Response.json({ok:true,result:{message_id:123,chat:chat(data.chat_id)}})
 };
 const words=wordActions({origin,botId,token,transport,sync,usage:(...args)=>events.push(args),
  waitUntil:task=>tasks.push(task),...overrides});
 const preview=async id=>id===owner?context:null;
 const read=async id=>sync(await profileKey(botId,id),null,null);
 const handle=webhook(origin,secret,read,preview,null,null,words);
 async function send(){
  const worker=wordWorker({origin,token,botId,transport,words,rpc:async name=>{
   if(name==='sol_word_ticket_v1')return 'send';
   if(name==='sol_word_claim_v1')return [owner,other].map(chatId=>({...context,chatId,attempt:'a'+chatId}));
   if(name==='sol_word_result_v1')return 2;
   throw Error('unexpected RPC')
  }});
  const reply=await worker(new Request(origin+'/word-job',{method:'POST',headers:{'X-Sol-Job':crypto.randomUUID()}}));
  assert.deepEqual(await reply.json(),{bot:'ok',attempted:2,sent:2});
 }
 const command=async(text,id=owner)=>handle(request({message:{chat:chat(id),from:{id},text}}));
 const tap=async(q=query(),auth)=>handle(request({callback_query:q},auth));
 return {db,edits,events,sent,reads,tasks,send,tap,command,read}
}

test('A real morning payload and /test_word add once, then offer the same exercise to the right account',async t=>{
 const x=fixture(t);
 await x.send();
 const preview=await (await x.command('/test_word')).json();
 assert.deepEqual(preview,{method:'sendMessage',...x.sent.find(m=>m.chat_id===owner)});
 assert.deepEqual(button(preview),add);
 assert.match(preview.text,/<b>ideal<\/b>/);
 assert.equal((await x.read(owner)).rev,0);
 const ack=await (await x.tap()).json();
 assert.deepEqual(ack,{method:'answerCallbackQuery',callback_query_id:query().id,
  text:'Слово добавлено в словарь ✓',show_alert:false});
 await Promise.all(x.tasks);
 assert.deepEqual(x.edits,[{chat_id:owner,message_id:123,reply_markup:{inline_keyboard:[[practice]]}}]);
 assert.equal(x.events.length,1);
 assert.equal(x.events[0][0],await profileKey(botId,owner));
 assert.deepEqual(x.events[0][2],{word_save:1});
 const {state,rev}=await x.read(owner);
 assert.equal(rev,1);assert.equal(state.lex.length,1);assert.equal(state.lex[0].es,'ideal');
 assert.equal(state.lex[0].status,0);assert.equal(state.xp,0);assert.deepEqual(state.seen,{});
 assert.match((await (await x.command('/words')).json()).text,/Изучено слов — 0\nВсего в словаре — 1/);
 const again=await (await x.tap()).json();
 assert.match(again.text,/уже в словаре/);
 await Promise.all(x.tasks);
 assert.equal(x.events.length,1);
 assert.equal((await x.read(owner)).rev,1);
 assert.equal((await x.read(other)).rev,0);
 await x.send();
 const next=await (await x.command('/test_word')).json();
 assert.deepEqual(next,{method:'sendMessage',...x.sent.slice(2).find(m=>m.chat_id===owner)});
 assert.match(next.text,/уже в твоём словаре/);
 assert.deepEqual(button(next),practice);
 assert.deepEqual(button(x.sent.slice(2).find(m=>m.chat_id===other)),add);
 assert.equal((await x.command('/test_word',other)).status,204);
 assert.deepEqual(button(await (await x.command('/test_reminder')).json()),{text:'¡Vamos!',web_app:{url:origin+'/'}});
});

test('Private chat, webhook secret, bot identity, original keyboard and public card are required',async t=>{
 const x=fixture(t);
 assert.equal((await x.tap(query(),'wrong')).status,403);
 for(const change of [
  q=>q.from.id=other,q=>q.message.chat.type='group',q=>q.from.is_bot=true,
  q=>q.message.from.id=other,q=>q.message.forward_origin={},q=>q.message.message_id=-1,
  q=>q.inline_message_id='in_group',q=>q.message.via_bot={},
  q=>q.data='save_word:m0-14',q=>q.message.reply_markup=undefined,
  q=>q.data=q.message.reply_markup.inline_keyboard[0][0].callback_data='save_word:d1',
  q=>q.data=q.message.reply_markup.inline_keyboard[0][0].callback_data='save_word:m0-999',
  q=>q.data+=':'+other
 ]){
  const q=query();change(q);const reply=await x.tap(q);
  if(reply.status!==204)assert.match((await reply.json()).text,/Кнопка уже изменилась/)
 }
 assert.deepEqual([x.reads,x.edits,x.events],[[],[],[]])
});

test('A failed save is retryable, while an edit or counter outage cannot undo a confirmed save',async t=>{
 const broken=()=>{throw Error('private-error')};
 const x=fixture(t,{sync:broken});
 await x.send();assert.deepEqual(button(x.sent[0]),add);
 const retry=await (await x.tap()).json();
 assert.equal(retry.show_alert,true);assert.match(retry.text,/ещё раз/);
 assert(!JSON.stringify(retry).includes('private-error'));
 assert.deepEqual([x.edits,x.events],[[],[]]);
 const other=fixture(t,{usage:broken,transport:broken});
 assert.match((await (await other.tap()).json()).text,/добавлено/);
 await Promise.all(other.tasks);assert.equal((await other.read(owner)).rev,1)
});
