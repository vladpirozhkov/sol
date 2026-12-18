'use strict';
// Reminder preferences are independent of the offline study snapshot. Only the
// server can choose a recipient or decide the default from a verified launch.
function solReminders({raw,endpoint,telegram,onChange,fetcher=fetch,
 zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone,now=Date.now}){
 let verified=false,lastZone='',lastCheck=-Infinity,permission=false,session=0;
 const state={enabled:null,busy:false,retry:false,note:''};
 function update(patch){Object.assign(state,patch);onChange()}
 function currentZone(){
  try{return zone()||''}catch{return ''}
 }
 function requestAccess(){
  if(permission)return true;
  if(!telegram?.requestWriteAccess||telegram.isVersionAtLeast&&!telegram.isVersionAtLeast('6.9'))throw Error('unsupported');
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('timeout')),90000);
   try{
    telegram.requestWriteAccess(granted=>{
     clearTimeout(timer);resolve(granted===true)
    })
   }catch{clearTimeout(timer);reject(Error('unsupported'))}
  })
 }
 async function post(timeZone,enabled,note=''){
  const current=session;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),14000);
  try{
   const response=await fetcher(endpoint,{
    method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',redirect:'error',
    cache:'no-store',signal:controller.signal,
    body:JSON.stringify({op:'reminder',initData:raw,timeZone,enabled})
   });
   if(!response.ok)throw Error(String(response.status));
   const data=await response.json();
   if(current!==session)return;
   if(typeof data.enabled!=='boolean'||!data.timeZone||typeof data.timeZone!=='string'||
      (enabled!==undefined&&enabled!==data.enabled))throw Error('response');
   lastZone=timeZone;lastCheck=now();
   update({enabled:data.enabled,busy:false,retry:false,note})
  }catch(error){
   if(current!==session)return;
   const expired=['401','403'].includes(error.message);
   lastZone=timeZone;lastCheck=now();
   update({enabled:null,busy:false,retry:!expired,note:expired?'Открой Sol в Telegram заново.':
    enabled===undefined?'Не удалось проверить настройку.':'Не удалось подтвердить изменение.'})
  }finally{
   clearTimeout(timer);
   if(current===session&&timeZone!==currentZone())refresh()
  }
 }
 function refresh(reason='resume'){
  if(!verified||state.busy||!raw||!endpoint)return;
  const timeZone=currentZone();
  if(!timeZone)return update({enabled:null,retry:true,note:'Часовой пояс устройства недоступен.'});
  // A progress save reports "synced" after every card. Recheck only after a
  // time zone change, on returning to the app, or when explicitly retrying.
  if(reason!=='retry'&&timeZone===lastZone){
   const age=now()-lastCheck;
   if(age<3000||reason==='sync'&&(!state.retry||age<30000))return
  }
  update({busy:true,retry:false,note:''});
  return post(timeZone)
 }
 function onSync(status){
  if(status==='expired'){
   verified=false;permission=false;session++;lastZone='';
   return update({enabled:null,busy:false,retry:false,note:'Открой Sol в Telegram заново.'})
  }
  if(status!=='synced'&&status!=='nocache')return;
  if(!verified){
   verified=true;
   // This flag only skips a redundant Telegram dialog, never authorizes the
   // server operation. No user ID is read or persisted in the client.
   try{permission=JSON.parse(new URLSearchParams(raw).get('user'))?.allows_write_to_pm===true}catch{}
  }
  return refresh('sync')
 }
 async function toggle(){
  if(!verified||state.busy)return;
  if(state.enabled===null)return refresh('retry');
  const timeZone=currentZone();
  if(!timeZone)return refresh('retry');
  const desired=!state.enabled;
  const current=session;
  update({busy:true,note:''});
  if(desired){
   try{
    const granted=await requestAccess();
    if(current!==session)return;
    permission=granted
   }catch(error){
    if(current!==session)return;
    return update({busy:false,note:error.message==='unsupported'?'Обнови Telegram и открой Sol заново.':'Telegram не подтвердил доступ. Попробуй ещё раз.'})
   }
   if(!permission)return post(timeZone,false,'Telegram не разрешил боту присылать сообщения.')
  }
  return post(timeZone,desired)
 }
 return {state,onSync,refresh,toggle}
}
