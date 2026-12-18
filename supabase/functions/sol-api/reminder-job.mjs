import {createTelegramSender} from './telegram-send.mjs';

export function reminderPreferences(rpc){
 return (user,zone,enabled)=>rpc('sol_reminder_pref_v1',{
  p_key:user.key,p_chat:user.chatId,p_zone:zone,p_allowed:user.allowsWrite,p_enabled:enabled
 })
}

const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function reminderWorker({rpc,token,botId,origin,transport=fetch,sleep=pause,now=Date.now}){
 return async request=>{
  const ticket=request.headers.get('x-sol-job')||'';
  const respond=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
  if(request.method!=='POST'||request.headers.has('origin')||
    !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ticket))return respond({error:'forbidden'},403);
  try{
   // Postgres consumes each ticket exactly once and chooses the operation.
   // No recipient, URL or text is ever taken from the HTTP request.
   const job=await rpc('sol_reminder_ticket_v1',{p_ticket:ticket});
   if(job!=='send'&&job!=='probe')return respond({error:'forbidden'},403);
   const sender=createTelegramSender({token,botId,origin,transport});
   const status=await sender.check();
   if(status!=='ok'||job==='probe')return respond({bot:status},status==='ok'?200:503);
   const deadline=now()+35000;
   let sent=0,attempted=0;
   // Up to twelve requests per wave with at least a second between waves.
   // Do not retry an uncertain delivery. The DB handles explicit retry_after.
   while(now()<deadline&&attempted<420){
    const batch=await rpc('sol_reminder_claim_v1',{});
    if(!batch.length)break;
    const results=await Promise.all(batch.map(async row=>{
     const outcome=await sender.send(row.chatId);
     return {attempt:row.attempt,status:outcome.status,delay:outcome.retryAfter??null}
    }));
    await rpc('sol_reminder_result_v1',{p_results:results});
    attempted+=results.length;
    sent+=results.filter(r=>r.status==='sent').length;
    if(batch.length<12||results.some(r=>r.status==='retry'))break;
    await sleep(1050)
   }
   return respond({bot:'ok',attempted,sent})
  }catch{return respond({error:'reminder_unavailable'},503)}
 }
}
