import test from 'node:test';
import assert from 'node:assert/strict';
import {webhook} from '../supabase/functions/sol-api/webhook.mjs';
import {botCommands} from '../supabase/functions/sol-api/commands.mjs';
import {dailyCard} from '../supabase/functions/sol-api/daily-word.mjs';
import {createTelegramSender} from '../supabase/functions/sol-api/telegram-send.mjs';

const origin='https://sol.example',secret='s'.repeat(48);
const owner=5550000111,other=5550000222;
const commands=['/test_word','/test_reminder','/test_return'];

function incoming(text,id=owner,overrides={},key=secret){
 return new Request('https://api.example/telegram',{method:'POST',
  headers:{'x-telegram-bot-api-secret-token':key},
  body:JSON.stringify({message:{from:{id},chat:{id,type:'private'},text,...overrides}})})
}

function fixture(){
 const reads=[],checks=[];
 const row={authorized:true,day:'2026-12-19',progress:{legacy:[0,1],courseVersion:2},recent:['m2-0']};
 const handle=webhook(origin,secret,id=>reads.push(id),async(id,needWord)=>{
  checks.push([id,needWord]);
  if(id!==owner)return null;
  return needWord?row:{authorized:true}
 });
 return {handle,reads,checks,row}
}

// Exercise the real scheduled sender with a fake Bot API. Only the webhook
// response carries "method"; the complete Telegram payload must be identical.
async function scheduled(word,comeback){
 const botId=12345678,requests=[];
 const sender=createTelegramSender({origin,botId,token:botId+':'+'x'.repeat(32),
  async transport(url,{body}){
   if(url.endsWith('/getMe'))return Response.json({ok:true,result:{id:botId,is_bot:true}});
   requests.push(JSON.parse(body));
   return Response.json({ok:true,result:{message_id:7,chat:{id:owner}}})
  }});
 assert.equal(await sender.check(),'ok');
 assert.deepEqual(comeback?await sender.sendComeback(owner):await sender.send(owner,word),{status:'sent'});
 assert.equal(requests.length,1);
 return {method:'sendMessage',...requests[0]}
}

test('Private previews match all scheduled messages and reuse the same unmodified word context',async()=>{
 const {handle,checks,reads,row}=fixture();
 const before=structuredClone(row);
 for(const cmd of commands){
  const morning=cmd==='/test_word';
  const expected=await scheduled(morning?dailyCard(row):null,cmd==='/test_return');
  for(const name of [cmd,cmd+'@Sol_bot_app']){
   const response=await handle(incoming(name));
   assert.equal(response.status,200);
   assert.deepEqual(await response.json(),expected);
  }
 }
 assert.deepEqual(row,before);
 assert.deepEqual(checks,[[owner,true],[owner,true],[owner,false],[owner,false],[owner,false],[owner,false]]);
 assert.deepEqual(reads,[]);
});

test('Help advertises tests only to the owner, never to the public menu or a subsequent user',async()=>{
 const {handle,reads,checks}=fixture();
 for(const user of [other,owner,other]){
  const reply=await (await handle(incoming('/help',user))).json();
  assert.equal(reply.chat_id,user);
  for(const item of botCommands)assert(reply.text.includes('/'+item.command+' — '+item.description));
  for(const cmd of commands){
   assert(!botCommands.some(c=>'/'+c.command===cmd));
   assert.equal(reply.text.includes(cmd),user===owner);
  }
 }
 assert.deepEqual(checks,[[other,false],[owner,false],[other,false]]);
 assert.deepEqual(reads,[]);
});

test('Spoofed, forwarded, non-private and parameterized preview commands do not reach the owner lookup',async()=>{
 const {handle,reads,checks}=fixture();
 for(const cmd of commands){
  assert.equal((await handle(incoming(cmd,owner,{},'incorrect'))).status,403);
  for(const props of [
   {chat:{id:owner,type:'group'}},{chat:{id:owner,type:'supergroup'}},
   {chat:{id:other,type:'private'}},{from:{id:other}},
   {from:{id:owner,is_bot:true}},{via_bot:{id:other,is_bot:true}},
   {forward_date:1700000000},{forward_origin:{type:'user',sender_user:{id:other}}}
  ])assert.equal((await handle(incoming(cmd,owner,props))).status,204);
  for(const suffix of [' '+other,'\n'+owner,'@unknown_bot','@Sol_bot_app '+other]){
   assert.equal((await handle(incoming(cmd+suffix))).status,204);
  }
 }
 assert.deepEqual(checks,[]);
 assert.deepEqual(reads,[]);
});

test('Unauthorized senders cannot preview even when impersonating the owner by display name',async()=>{
 const {handle,reads,checks}=fixture();
 for(const cmd of commands){
  const response=await handle(incoming(cmd,other,{from:{id:other,first_name:'Owner',username:'owner'}}));
  assert.equal(response.status,204);
  assert.equal(await response.text(),'');
 }
 assert.deepEqual(checks,[[other,true],[other,false],[other,false]]);
 assert.deepEqual(reads,[]);
});

test('Missing access configuration and failed authorization are private and fail closed',async()=>{
 for(const lookup of [undefined,async()=>{throw Error('private_internal')},async()=>({authorized:false}),async()=>({authorized:'true'})]){
  const reads=[];
  const handle=webhook(origin,secret,id=>reads.push(id),lookup);
  for(const cmd of commands){
   const response=await handle(incoming(cmd,other));
   assert.equal(response.status,204);
   assert.equal(await response.text(),'');
  }
  const help=await (await handle(incoming('/help',other))).json();
  assert(help.text.includes('/start'));
  assert.doesNotMatch(JSON.stringify(help),/test_word|test_reminder|private_internal/);
  assert.deepEqual(reads,[]);
 }
});

test('A private one-time invite only passes a digest tied to the verified sender, never a target ID',async()=>{
 const code='ab'.repeat(24),text='/start preview_'+code;
 const calls=[];
 const handler=webhook(origin,secret,null,null,async(id,digest)=>{
  calls.push([id,digest]);
  return calls.length===1
 });
 for(const props of [{forward_origin:{}},{via_bot:{}},{from:{id:other}},{chat:{id:owner,type:'group'}}]){
  assert.equal((await handler(incoming(text,owner,props))).status,204)
 }
 assert.equal((await handler(incoming(text,owner,{},'incorrect'))).status,403);
 assert(!calls.length);
 const r=await (await handler(incoming(text))).json();
 assert.equal(r.chat_id,owner);
 assert.equal(r.method,'sendMessage');
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
 assert.deepEqual(calls,[[owner,Buffer.from(hash).toString('hex')]]);
 assert(!JSON.stringify(r).includes(code));
 for(const cmd of commands)assert(r.text.includes(cmd));
 const again=await (await handler(incoming(text,other))).json();
 assert.equal(again.chat_id,other);
 assert.doesNotMatch(again.text,/test_word|test_reminder/);
 for(const arg of [' '+other,'more',' '+code]){
  const normal=await (await handler(incoming(text+arg))).json();
  assert(!normal.text.includes('test_word'));
 }
 assert.equal(calls.length,2)
});
