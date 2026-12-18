'use strict';
// Only the signed Telegram launch takes the cloud path. A normal browser never
// sees a Telegram cache, even if another tab already has an active session.
function solSync({raw,endpoint,onState,onStatus,storage,fetcher=fetch}){
 const clone=v=>JSON.parse(JSON.stringify(v));
 const matches=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 let user='',firstName='',slot=null,cacheKey='',timer,running=false,reload=false;
 let retries=0,hasStorage=true,stopped=false,mode='starting',lastRead=0;
 const announce=value=>{mode=value;onStatus(value)};
 function read(key=cacheKey){
  try{return JSON.parse(storage.getItem(key))}catch{return null}
 }
 function persist(){
  try{storage.setItem(cacheKey,JSON.stringify(slot));hasStorage=true}
  catch{hasStorage=false}
  return hasStorage;
 }
 function receive(next){
  if(!next||next.state?.schema!==2||next.state.demo!==false||!Number.isSafeInteger(next.rev)||next.rev<slot.rev||matches(next,slot))return;
  if(slot.dirty&&raw){
   const combined=mergeStudy(slot.base,slot.state,next.state);
   slot={...next,state:combined,dirty:next.dirty||!matches(combined,next.state)};
   if(!matches(slot,next))persist()
  }else slot=next;
  onState(clone(slot.state));
  if(slot.dirty&&raw)queue(100);else announce(raw?'synced':'guest')
 }
 function start(account,name,onlyCached=false){
  if(user){if(user!==account)throw Error('identity');return}
  const key=raw?'sol.tg.v1.'+account:'sol.guest.v1';
  const v=read(key);
  const previous=v?.state?.schema===2&&v.state.demo===false&&Number.isSafeInteger(v.rev)&&v.rev>=0;
  if(onlyCached&&!previous)return;
  user=account;firstName=name;cacheKey=key;
  slot=previous?v:{rev:0,state:fresh(false),base:null,dirty:false};
  if(previous||!raw)onState(clone(slot.state))
 }
 function save(data){
  if(!slot)return false;
  slot={...slot,state:clone(data),dirty:!!raw};
  const cached=persist();
  if(!raw){announce(cached?'guest':'quota');return cached}
  if(mode==="invalid")stopped=false;
  if(!stopped){announce(cached?'pending':'memory');queue(180)}
  return true
 }
 async function request(payload,closing=false){
  const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),14000);
  try{
   const body=JSON.stringify({...payload,initData:raw});
   const response=await fetcher(endpoint,{
    method:'POST',headers:{'Content-Type':'application/json'},body,
    signal:ctl.signal,credentials:'omit',cache:'no-store',redirect:'error',
    keepalive:closing&&new TextEncoder().encode(body).length<61000
   });
   if(!response.ok&&response.status!==409)throw Error(String(response.status));
   const obj=await response.json();
   if(!Number.isSafeInteger(obj.rev)||obj.rev<0||!/^[a-f0-9]{64}$/.test(obj.account))throw Error('bad_response');
   if(user&&obj.account!==user)throw Error('identity');
   if(!obj.saved&&((obj.rev>0&&obj.state?.schema!==2)||(obj.rev===0&&obj.state!==null)))throw Error('bad_state');
   return obj
  }finally{clearTimeout(timeout)}
 }
 function queue(delay){
  if(!raw||stopped)return;
  clearTimeout(timer);timer=setTimeout(()=>pump(),delay)
 }
 async function pump(closing=false){
  if(!raw||!endpoint||stopped)return;
  clearTimeout(timer);
  if(running)return;
  running=true;
  let wait=0;
  try{
   let forceRead=reload;reload=false;
   for(let i=0;i<5;i++){
    const writing=!!slot?.dirty&&!forceRead;forceRead=false;
    const rev=slot?.rev||0, sent=writing?slot.state:null;
    const res=await request(writing?{op:'write',rev,state:sent}:{op:'read'},closing);
    lastRead=Date.now();retries=0;
    const first=!user;
    if(first)start(res.account,res.firstName);
    if(slot.rev>res.rev){if(!slot.dirty)break;continue}
    if(res.saved){
     if(!sent||res.rev!==rev+1)throw Error('bad_response');
     slot={rev:res.rev,base:sent,state:slot.state,dirty:!matches(sent,slot.state)};
     persist()
    }else{
     // A read is also the initial handshake. Never upload an empty default on opening.
     const prev=slot.state;
     const dirty=slot.dirty;
     const state=dirty?mergeStudy(slot.base,prev,res.state):(res.state||fresh(false));
     slot={rev:res.rev,base:res.state,state,dirty:dirty&&!matches(state,res.state)};
     persist();
     if(first||!matches(state,prev))onState(clone(state))
    }
    if(!slot.dirty)break
   }
   if(slot?.dirty){announce('pending');wait=800}
   else announce(hasStorage?'synced':'nocache')
  }catch(error){
   if(['401','403','identity'].includes(error.message)){
    stopped=true;announce('expired')
   }else if(['422','413','400'].includes(error.message)){
    stopped=true;announce('invalid')
   }else{
    wait=Math.min(60000,1500*2**Math.min(6,retries++));
    announce(hasStorage?'offline':'memory')
   }
  }finally{
   running=false;
   if(reload||wait)queue(reload?0:wait)
  }
 }
 async function open(verify){
  if(!raw){start('guest','');announce('guest');return}
  if(!endpoint){announce('unconfigured');return}
  // Read-through is always authenticated server-side. Browser signature validation
  // is only for the fast path on devices with a previous authenticated snapshot.
  const task=pump();
  if(verify){
   try{
    const identity=await verify(raw);
    if(identity&&!user&&!stopped)start(identity.key,identity.name,true);
   }catch{/* Older WebViews rely on server verification. */}
  }
  return task
 }
 function retry(){
  if(!raw)return;
  if(stopped&&mode==='expired')return;
  stopped=false;reload=true;announce('pending');return pump()
 }
 return {open,save,retry,receiveEvent(event){if(cacheKey&&event.key===cacheKey&&event.newValue)receive(read())},
  flush(){if(slot?.dirty)return pump(true)},
  resume(){if(!stopped&&raw&&(mode==='offline'||Date.now()-lastRead>15000||slot?.dirty))return retry()},
  get name(){return firstName},get status(){return mode},get signed(){return !!raw},get dirty(){return !!slot?.dirty},
  get cached(){return hasStorage}, get account(){return user}
 }
}
