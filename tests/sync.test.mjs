import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {handler} from '../supabase/functions/sol-api/handler.mjs';
const src=['vocab','modules','sets','phrases','study','merge','sync'].map(f=>readFileSync(new URL('../web/'+f+'.js',import.meta.url),'utf8')).join('\n;');
const {solSync,fresh,record,credit}=new Function('setTimeout','clearTimeout',src+'\nreturn {solSync,fresh,record,credit}')((cb,d)=>{const t=setTimeout(cb,d);t.unref();return t},clearTimeout);
const add=(s,es)=>{const entry=record(s,{es,ru:'перевод',manual:true},2);credit(s,'card:'+entry.id,2)};
const profiles=new Map();
const storage=()=>{const m=new Map();return {m,getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}};
function device(id,store=storage()){
 const self={online:true,loseNext:false,store,requests:0};
 const verify=async raw=>raw===id?{key:id.repeat(64),name:'Test'}:null;
 const api=handler({verify,origin:'https://sol.test',sync:async(key,rev,state)=>{
   const current=profiles.get(key)||{rev:0,state:null};
   if(rev===null)return current;
   if(rev!==current.rev)return {...current,conflict:true};
   profiles.set(key,{rev:rev+1,state});return {saved:true,rev:rev+1}
 }});
 const fetcher=async(url,options)=>{
  self.requests++;
  if(!self.online)throw Error('no connection');
  const response=await api(new Request(url,options));
  if(self.loseNext){self.loseNext=false;throw Error('lost reply')}
  return response
 };
 const s=solSync({raw:id,endpoint:'https://sol.test/api',storage:store,fetcher,onState:state=>self.state=state,onStatus:v=>self.status=v});
 return Object.assign(self,{s,open:()=>s.open(verify),learn(es){add(self.state,es);s.save(self.state)}})
}
test('First visit starts empty. Switching accounts on the same device cannot expose a word or XP',async()=>{
 profiles.clear();const store=storage(),a=device('a',store);await a.open();
 assert.equal(a.state.xp,0);assert.equal(a.state.demo,false);assert.deepEqual(a.state.lex,[]);
 a.learn('luna');await a.s.flush();assert.equal(a.status,'synced');
 const b=device('b',store);await b.open();assert.deepEqual(b.state.lex,[]);b.learn('sol');await b.s.flush();
 const other=device('a');await other.open();assert.deepEqual(other.state.lex.map(w=>w.es),['luna']);
 const g=device('',store);await g.open();assert.equal(g.state.xp,0);g.learn('guest');assert.equal(g.requests,0);
 assert.equal(profiles.size,2);
});
test('Two disconnected devices learn different words with the same local id, then converge',async()=>{
 profiles.clear();const a=device('a'),b=device('a');await Promise.all([a.open(),b.open()]);
 a.learn('luna');b.learn('sol');await a.s.flush();await b.s.flush();await a.s.retry();
 assert.equal(a.state.lex.length,2);assert.equal(a.state.xp,4);assert.deepEqual(a.state.lex,b.state.lex);
 assert.equal(a.s.dirty,false);assert.equal(b.s.dirty,false)
});
test('A lost ack, closing and reopening offline, then reconnection does not duplicate a credit',async()=>{
 profiles.clear();const a=device('a');await a.open();a.learn('té');a.loseNext=true;await a.s.flush();
 assert.equal(a.status,'offline');assert.equal(a.s.dirty,true);
 const b=device('a',a.store);b.online=false;await b.open();assert.equal(b.state.xp,2);
 b.learn('leche');b.online=true;await b.s.retry();
 const c=device('a');await c.open();assert.equal(c.state.lex.length,2);assert.equal(c.state.xp,4);assert.equal(b.s.dirty,false);
});
test('Rapid progress changes while a request is in flight reach the next login',async()=>{
 profiles.clear();const a=device('a');await a.open();
 a.learn('hola');const pending=a.s.flush();a.learn('adiós');await pending;
 const b=device('a');await b.open();assert.deepEqual(b.state.lex.map(e=>e.es),['hola','adiós']);
});
test('Expired auth never replaces a previous profile or silently falls back to guest storage',async()=>{
 const store=storage(),s=solSync({raw:'bad',endpoint:'https://sol.test',storage:store,
  onState(){throw Error('untrusted data exposed')},onStatus(){},fetcher:async()=>new Response(null,{status:401})});
 await s.open(async()=>null);assert.equal(s.status,'expired');assert.equal(s.account,'');assert.equal(store.m.size,0);
});
test('Backend validation failure is visible and remains queued',async()=>{
 profiles.clear();const a=device('a');await a.open();const bad=fresh(false);bad.demo=true;a.s.save(bad);await a.s.flush();
 assert.equal(a.status,'invalid');assert(a.s.dirty);assert.equal(profiles.size,0)
});
test('A new device waits for the real snapshot, a returning device can start immediately',async()=>{
 const store=storage(),key='b'.repeat(64),state=fresh(false);
 state.resetId=crypto.randomUUID();add(state,'ayer');
 for(const cached of [false,true]){
  const waiting=Promise.withResolvers(),states=[];
  const client=solSync({raw:'ok',endpoint:'https://test',storage:store,
   onState:current=>states.push(current),onStatus(){},fetcher:()=>waiting.promise});
  const opening=client.open(async()=>({key,name:'Ана'}));
  await new Promise(setImmediate);
  assert.deepEqual(states,cached?[state]:[]);
  waiting.resolve(Response.json({rev:7,state,account:key,firstName:'Ана'}));
  await opening;
  assert.deepEqual(states,[state]);assert.equal(client.status,'synced');
 }
});
test('Readiness checks storage without returning private fields or allowing arbitrary reads',async()=>{
 let count=0;
 const api=handler({origin:'https://sol.test',verify:async()=>null,sync:async(key,rev,state)=>{
  assert.equal(key,'0'.repeat(64));assert.equal(rev,null);assert.equal(state,null);
  count++;return {rev:0,state:null}
 }});
 for(let i=0;i<2;i++){
  const result=await api(new Request('https://api.test/ready?key=other'));
  assert.deepEqual(await result.json(),{storage:'ok'});
 }
 assert.equal(count,1);
 const broken=handler({origin:'https://sol.test',verify:async()=>null,sync:async()=>{throw Error('private')}});
 const down=await broken(new Request('https://api.test/ready'));
 assert.equal(down.status,503);assert.deepEqual(await down.json(),{error:'temporarily_unavailable'});
});
