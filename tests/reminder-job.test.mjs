import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reminderWorker,reminderPreferences} from '../supabase/functions/sol-api/reminder-job.mjs';
import {handler} from '../supabase/functions/sol-api/handler.mjs';
const botId='9156294085',token=botId+':'+'x'.repeat(32),origin='https://sol.example';
const ticket=crypto.randomUUID();
function request(job=ticket){
 return new Request('https://example.org/reminder-job',{method:'POST',headers:{'X-Sol-Job':job},
   body:JSON.stringify({op:'send',chatId:7777,text:'not the signed recipient'})})
}
function worker(mode){
 const calls=[],messages=[],reports=[];
 let allowed=true;
 const rpc=async(name,args)=>{
  calls.push(name);
  if(name==='sol_reminder_ticket_v1'){
   assert.equal(args.p_ticket,ticket);
   if(!allowed)return null;
   allowed=false;return mode
  }
  if(name==='sol_reminder_claim_v1')return [100,200,300].map(chatId=>({chatId,attempt:'claim-'+chatId}));
  if(name==='sol_reminder_result_v1'){reports.push(...args.p_results);return reports.length}
  throw Error('unexpected operation')
 };
 const transport=async(url,{body})=>{
  if(url.endsWith('/getMe'))return Response.json({ok:true,result:{id:+botId,is_bot:true}});
  const item=JSON.parse(body);messages.push(item);
  if(item.chat_id===100)return Response.json({ok:true,result:{message_id:17}});
  if(item.chat_id===200)return Response.json({ok:false,error_code:403},{status:403});
  return Response.json({ok:false,error_code:429,parameters:{retry_after:33}},{status:429})
 };
 return {run:reminderWorker({rpc,origin,botId,token,transport}),calls,messages,reports}
}
test('A credential probe cannot trigger any message or claim and tickets cannot be replayed',async()=>{
 const w=worker('probe');
 assert.equal((await w.run(request('invalid'))).status,403);
 assert.equal(w.calls.length,0);
 assert.deepEqual(await (await w.run(request())).json(),{bot:'ok'});
 assert.deepEqual(w.calls,['sol_reminder_ticket_v1']);
 assert.equal((await w.run(request())).status,403);
 assert.equal(w.messages.length,0)
});
test('The worker only contacts claimed users and returns aggregates regardless of incoming body',async()=>{
 const w=worker('send');
 assert.deepEqual(await (await w.run(request())).json(),{bot:'ok',sent:1,attempted:3});
 assert.deepEqual(w.messages.map(m=>m.chat_id),[100,200,300]);
 assert.deepEqual(w.reports,[{attempt:'claim-100',status:'sent',delay:null},
  {attempt:'claim-200',status:'blocked',delay:null},{attempt:'claim-300',status:'retry',delay:33}]);
 assert.equal((await w.run(request())).status,403);assert.equal(w.messages.length,3)
});
test('Reminder preference updates are bound to the verified Telegram identity',async()=>{
 const requests=[];
 const post=handler({origin,verify:async raw=>raw==='signed'?{key:'k',chatId:123,allowsWrite:true}:null,
  reminder:reminderPreferences(async (name,args)=>{
   requests.push({name,args});
   if(args.p_zone==='Wrong/Zone')return {error:'invalid_time_zone'};
   return {enabled:args.p_enabled??args.p_allowed,timeZone:args.p_zone,chatId:999}
  })});
 const send=(body={})=>post(new Request('https://example.org/sol-api',{method:'POST',
  headers:{'Content-Type':'application/json',origin},body:JSON.stringify({op:'reminder',initData:'signed',timeZone:'Asia/Yekaterinburg',...body})}));
 assert.equal((await send({initData:'bad'})).status,401);
 for (const key of ['account','chatId','user','allowsWrite','p_chat','text','time','key'])assert.equal((await send({[key]:'bad'})).status,400);
 assert.equal((await send({enabled:'true'})).status,422);
 assert.equal(requests.length,0);
 assert.deepEqual(await (await send()).json(),{enabled:true,timeZone:'Asia/Yekaterinburg'});
 assert.deepEqual(requests[0],{name:'sol_reminder_pref_v1',args:{p_key:'k',p_chat:123,p_allowed:true,p_enabled:null,p_zone:'Asia/Yekaterinburg'}});
 assert.deepEqual(await (await send({enabled:false})).json(),{enabled:false,timeZone:'Asia/Yekaterinburg'});
 assert.equal((await send({timeZone:'Wrong/Zone'})).status,422)
});
