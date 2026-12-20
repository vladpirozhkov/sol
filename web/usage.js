'use strict';
// Only feature counts go into memory. The signed launch authenticates this
// request just like profile sync. No study data is read or written here.
function solUsage({raw,endpoint,fetcher=fetch,now=Date.now}){
 const events=new Set([
  'course','lesson_start','lesson_finish','loop_start','loop_card','dictionary','add_word',
  'phrase_start','phrase_finish','hint','quiz_start','quiz_finish','placement_start',
  'placement_finish','word_save','audio','examples','awards'
 ]);
 let verified=false,stopped=false,lastActivity,timer=null,counts={};
 function stop(){
  stopped=true;verified=false;counts={};clearTimeout(timer);timer=null
 }
 async function send(body,closing,retry){
  if(!verified)return;
  try{
   const response=await fetcher(endpoint,{
    method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',
    redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',keepalive:closing,body,
    signal:globalThis.AbortSignal?.timeout?.(10000)
   });
   if(response.status===401||response.status===403)return stop();
   if(response.status<500)return
  }catch{/* Usage reporting never blocks the lesson or retries a profile save. */}
  // A lost response might mean the server counted this batch already.
  if(verified&&retry)setTimeout(()=>send(body,false,false),15000)
 }
 function flush(closing=false){
  clearTimeout(timer);timer=null;
  if(!verified||!Object.keys(counts).length)return;
  const snapshot=counts;counts={};
  try{
   const body=JSON.stringify({op:'usage',initData:raw,batch:crypto.randomUUID(),counts:snapshot});
   return send(body,closing,true)
  }catch{stop()}
 }
 function increment(name){
  counts[name]=(counts[name]||0)+1;
  if(counts[name]>=100)flush();
  else if(timer===null)timer=setTimeout(()=>flush(),12000)
 }
 function activity(){
  if(!verified)return;
  const time=now();
  if(time-lastActivity>=1800000)increment('session');
  lastActivity=time
 }
 function count(name){
  if(verified&&events.has(name)){activity();increment(name)}
 }
 function onSync(status,openedWord=false,openedPractice=false){
  if(status==='expired')return stop();
  if(stopped||verified||!raw||!endpoint||!['synced','nocache'].includes(status))return;
  verified=true;lastActivity=now();
  counts={launch:1,session:1};
  if(openedWord)counts.word_open=1;
  if(openedPractice)counts.phrase_start=1;
  flush()
 }
 return {onSync,activity,count,flush}
}
