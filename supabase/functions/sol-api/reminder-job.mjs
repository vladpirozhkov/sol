import {dailyCard} from './daily-word.mjs';
import {createTelegramSender} from './telegram-send.mjs';

export function reminderPreferences(rpc){
 return (user,zone,enabled)=>rpc('sol_reminder_pref_v1',{
  p_key:user.key,p_chat:user.chatId,p_zone:zone,p_allowed:user.allowsWrite,p_enabled:enabled
 })
}

const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// The route binds both the queue and the content. A morning ticket never
// authorizes the evening worker (or vice versa), even with a forged body.
export const reminderWorker=options=>worker(options,'reminder');
export const wordWorker=options=>worker(options,'word');
export const comebackWorker=options=>worker(options,'comeback');

function worker({rpc,token,botId,origin,words,transport=fetch,sleep=pause,now=Date.now},channel){
 const queue=(name,args)=>rpc('sol_'+channel+'_'+name+'_v1',args);
 return async request=>{
  const ticket=request.headers.get('x-sol-job')||'';
  const respond=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
  if(request.method!=='POST'||request.headers.has('origin')||
    !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ticket))return respond({error:'forbidden'},403);
  try{
   // Postgres consumes each ticket exactly once and chooses the operation.
   // No recipient, URL or text is ever taken from the HTTP request.
   const job=await queue('ticket',{p_ticket:ticket});
   if(job!=='send'&&job!=='probe')return respond({error:'forbidden'},403);
   const sender=createTelegramSender({token,botId,origin,transport});
   const status=await sender.check();
   if(status!=='ok'||job==='probe')return respond({bot:status},status==='ok'?200:503);
   const deadline=now()+35000;
   let sent=0,attempted=0;
   // Up to twelve requests per wave with at least a second between waves.
   // Do not retry an uncertain delivery. The DB handles explicit retry_after.
   while(now()<deadline&&attempted<420){
    const batch=await queue('claim',{});
    if(!batch.length)break;
    const results=await Promise.all(batch.map(async row=>{
     const card=channel==='word'?(words?await words.prepare(row.chatId,row):dailyCard(row)):null;
     const outcome=channel==='comeback'?await sender.sendComeback(row.chatId):await sender.send(row.chatId,card);
     return {attempt:row.attempt,status:outcome.status,delay:outcome.retryAfter??null,
      ...(card?{cardId:card.id}:{})}
    }));
    await queue('result',{p_results:results});
    attempted+=results.length;
    sent+=results.filter(r=>r.status==='sent').length;
    if(batch.length<12||results.some(r=>r.status==='retry'))break;
    await sleep(1050)
   }
   return respond({bot:'ok',attempted,sent})
  }catch{return respond({error:channel+'_unavailable'},503)}
 }
}
