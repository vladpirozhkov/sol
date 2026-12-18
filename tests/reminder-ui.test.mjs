import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../web/reminders.js',import.meta.url),'utf8');
const solReminders=new Function(source+'\nreturn solReminders')();
function setup({allowed=false,stored,grant=true,custom}={}){
 const raw=new URLSearchParams({user:JSON.stringify({id:1234,allows_write_to_pm:allowed})}).toString();
 const log={zone:'Asia/Yekaterinburg',clock:0,requests:[],permissions:0,stored};
 const telegram={requestWriteAccess(callback){log.permissions++;callback(grant)}};
 const endpoint='https://example.test/sol-api';
 const client=solReminders({raw,endpoint,telegram,onChange(){},zone:()=>log.zone,now:()=>log.clock,
  fetcher:async(url,opts)=>{
   assert.equal(url,endpoint);
   assert.equal(opts.method,'POST');
   assert.equal(opts.credentials,'omit');
   assert.equal(opts.redirect,'error');
   const req=JSON.parse(opts.body);
   log.requests.push(req);
   if(custom)return custom(req,log);
   if('enabled' in req)log.stored=req.enabled;
   return Response.json({enabled:log.stored??allowed,timeZone:req.timeZone})
  }});
 return {raw,log,client,telegram}
}
test('Only after a verified profile response do we register timezone and ask for the saved choice',async()=>{
 const {client,log,raw}=setup({allowed:true});
 for(const status of ['guest','offline','starting','pending','expired'])await client.onSync(status);
 await client.refresh();await client.toggle();
 assert.equal(log.requests.length,0);
 await client.onSync('synced');
 assert.deepEqual(log.requests,[{op:'reminder',initData:raw,timeZone:'Asia/Yekaterinburg'}]);
 assert.equal(log.permissions,0);assert.equal(client.state.enabled,true);
 log.clock+=4000;
 await client.onSync('synced');
 assert.equal(log.requests.length,1,'sync after each answer should not re-register');
 await client.refresh();await client.refresh();
 assert.equal(log.requests.length,2,'focus and visibility changes coalesce');
 log.zone='Europe/Madrid';await client.refresh();
 assert.equal(log.requests.at(-1).timeZone,'Europe/Madrid');
 assert.equal(log.requests.length,3);
});
test('Opting out is explicit and takes precedence over Telegram write permission on return',async()=>{
 const {client,log}=setup({allowed:true});
 await client.onSync('nocache');await client.toggle();
 assert.equal(log.requests[1].enabled,false);
 log.clock+=5000;await client.refresh();
 assert(!('enabled' in log.requests[2]));
 assert.equal(client.state.enabled,false);
 await client.toggle();assert.equal(log.requests[3].enabled,true);
 assert.equal(log.permissions,0);
});
test('Missing permission causes no prompt before a tap, then writes that user choice',async()=>{
 for(const grant of [true,false]){
  const {client,log}=setup({grant});
  await client.onSync('synced');
  assert.equal(log.permissions,0);
  assert.equal(client.state.enabled,false);
  await client.toggle();
  assert.equal(log.permissions,1);
  assert.equal(log.requests[1].enabled,grant);
  assert.equal(client.state.enabled,grant);
  log.clock+=9000;await client.refresh();
  assert.equal(log.permissions,1);
  assert(!('enabled' in log.requests[2]));
  assert.equal(client.state.enabled,grant)
 }
});
test('Unsupported clients cannot opt in by accident, a delayed native popup only opens once',async()=>{
 const {client,log,telegram}=setup();
 await client.onSync('synced');
 telegram.isVersionAtLeast=()=>false;
 await client.toggle();
 assert.equal(log.requests.length,1);assert.equal(log.permissions,0);
 assert.equal(client.state.enabled,false);
 telegram.isVersionAtLeast=()=>true;
 let close,opened=0;
 telegram.requestWriteAccess=fn=>{close=fn;opened++};
 const write=client.toggle();
 await client.toggle();await client.refresh();
 assert.equal(opened,1);assert.equal(log.requests.length,1);
 close(true);await write;
 assert.equal(log.requests.length,2);assert.equal(client.state.enabled,true)
});
test('Timeouts, invalid responses and missing device timezone do not enable reminders',async()=>{
 const {client,log}=setup({custom:async(req,log)=>{
  if(log.requests.length===1)throw Error('offline');
  if(log.requests.length===2)return Response.json({error:'unavailable'});
  return Response.json({enabled:false,timeZone:req.timeZone})
 }});
 log.zone='';await client.onSync('synced');
 assert.equal(log.requests.length,0);assert.equal(client.state.retry,true);
 log.zone='Asia/Kathmandu';
 for(let i=0;i<2;i++){
  await client.refresh('retry');assert.equal(client.state.retry,true);
  assert.equal(client.state.enabled,null)
 }
 await client.refresh('retry');assert.equal(client.state.enabled,false);
 assert.equal(client.state.retry,false);
 assert(log.requests.every(req=>!('enabled' in req)));
});
test('An expired launch cannot be reactivated by an earlier reply or a pending consent dialog',async()=>{
 const waiting=Promise.withResolvers();
 const initial=setup({custom:()=>waiting.promise});
 const read=initial.client.onSync('synced');
 initial.client.onSync('expired');
 waiting.resolve(Response.json({enabled:true,timeZone:initial.log.zone}));await read;
 assert.equal(initial.client.state.enabled,null);
 assert(!initial.client.state.busy);
 const {client,log,telegram}=setup();
 await client.onSync('synced');
 let close;telegram.requestWriteAccess=fn=>close=fn;
 const enabling=client.toggle();
 client.onSync('expired');close(true);await enabling;
 assert.equal(client.state.enabled,null);assert.equal(log.requests.length,1)
});
test('Changing the device timezone while a request is pending refreshes the schedule once',async()=>{
 const waiting=Promise.withResolvers();
 const {client,log}=setup({custom:(req,log)=>log.requests.length===1?waiting.promise:
   Response.json({enabled:true,timeZone:req.timeZone})});
 const read=client.onSync('synced');
 log.zone='Pacific/Chatham';client.refresh();
 waiting.resolve(Response.json({enabled:true,timeZone:'Asia/Yekaterinburg'}));await read;
 await new Promise(setImmediate);
 assert.deepEqual(log.requests.map(req=>req.timeZone),['Asia/Yekaterinburg','Pacific/Chatham']);
 assert(log.requests.every(req=>!('enabled' in req)));
 assert.equal(client.state.enabled,true)
});
