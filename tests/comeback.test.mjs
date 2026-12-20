import {test} from 'node:test';
import assert from 'node:assert/strict';
import {comebackWorker,wordWorker,reminderWorker} from '../supabase/functions/sol-api/reminder-job.mjs';
import {comebackPayload} from '../supabase/functions/sol-api/telegram-send.mjs';

const origin='https://sol.example',botId=99900011,token=botId+':'+'x'.repeat(32);
test('Comeback accepts only a private chat and the configured application origin',()=>{
 assert.equal(comebackPayload(-42,origin),null);
 assert.equal(comebackPayload(42,origin+'/?target=111'),null);
 assert.equal(comebackPayload(42,'http://sol.example'),null);
 const payload=comebackPayload('42',origin+'/');
 assert.equal(payload.chat_id,42);
 assert.match(payload.text,/потренироваться/);
 assert.match(payload.text,/пяти карточек/);
 assert.deepEqual(payload.reply_markup.inline_keyboard,[[{text:'¡Vamos!',web_app:{url:origin+'/?warmup=1'}}]]);
});

test('The 15:00 worker isolates tickets, previews, recipients and reports from both daily jobs',async()=>{
 const ticket=crypto.randomUUID(),probe=crypto.randomUUID(),attempt=crypto.randomUUID();
 const jobs=new Map([[ticket,'send'],[probe,'probe']]),messages=[],reports=[];
 const opts={origin,botId,token,
  async rpc(name,args){
   if(name.endsWith('_ticket_v1')){
    if(name!=='sol_comeback_ticket_v1')return null;
    const kind=jobs.get(args.p_ticket); jobs.delete(args.p_ticket);return kind
   }
   if(name==='sol_comeback_claim_v1')return [{attempt,chatId:42}];
   if(name==='sol_comeback_result_v1'){reports.push(...args.p_results);return reports.length}
   throw Error('Unexpected operation')
  },
  async transport(url,{body}){
   if(url.endsWith('/getMe'))return Response.json({ok:true,result:{id:botId,is_bot:true}});
   messages.push(JSON.parse(body));
   return Response.json({ok:true,result:{message_id:1,chat:{id:42}}})
  }};
 function incoming(key){
  return new Request('https://api.example/comeback-job',{method:'POST',headers:{'X-Sol-Job':key},
   body:JSON.stringify({chatId:12345,text:'override',channel:'word',url:'https://unrelated.example'})})
 }
 const run=comebackWorker(opts);
 for(const worker of [wordWorker,reminderWorker])assert.equal((await worker(opts)(incoming(ticket))).status,403);
 assert.equal((await run(incoming('invalid'))).status,403);
 assert.deepEqual(await (await run(incoming(probe))).json(),{bot:'ok'});
 assert.equal(messages.length,0);
 assert.deepEqual(await (await run(incoming(ticket))).json(),{bot:'ok',attempted:1,sent:1});
 assert.equal((await run(incoming(ticket))).status,403);
 assert.deepEqual(messages,[comebackPayload(42,origin)]);
 assert.deepEqual(reports,[{attempt,status:'sent',delay:null}])
});
