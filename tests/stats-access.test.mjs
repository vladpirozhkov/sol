import test from 'node:test';
import assert from 'node:assert/strict';
import {handler} from '../supabase/functions/sol-api/handler.mjs';
import {webhook} from '../supabase/functions/sol-api/webhook.mjs';
import {usageRecorder} from '../supabase/functions/sol-api/usage.mjs';
import {botCommands} from '../supabase/functions/sol-api/commands.mjs';

const origin='https://sol.test',secret='s'.repeat(48),owner=9900000001;
const command=(text,id=owner,overrides={},token=secret)=>new Request(origin+'/telegram',{
 method:'POST',headers:{'x-telegram-bot-api-secret-token':token},
 body:JSON.stringify({message:{chat:{type:'private',id},from:{id},text,...overrides}})
});
const report=(days,page)=>({registered:3,days,page,active:0,today:0,week:0,month:0,newUsers:0,totals:{},rows:[]});
test('Only the owner can request /stats and the command never accepts a recipient',async()=>{
 const access=[],reports=[];
 const handle=webhook(origin,secret,()=>assert.fail('profile read'),async(id,needWord)=>{
  access.push(id);assert.equal(needWord,false);return {authorized:id===owner}
 },null,async (id,days,page)=>{
  reports.push([id,days,page]);return report(days,page)
 });
 assert(!botCommands.some(c=>c.command==='stats'));
 assert.equal((await handle(command('/stats',owner,{},'bad'))).status,403);
 for(const props of [{from:{id:owner+1}},{from:{id:owner,is_bot:true}},{chat:{type:'group',id:owner}},
    {forward_origin:{}},{forward_date:500},{sender_chat:{}},{via_bot:{}},{business_connection_id:'fake'}]){
  assert.equal((await handle(command('/stats',owner,props))).status,204)
 }
 for(const s of ['@other','@Sol_bot_app 0',' 2 3',' 7d 0',' 60d',' all',' -1',' '+owner,' 1d 3 more',' 30d\n5']){
  assert.equal((await handle(command('/stats'+s))).status,204)
 }
 assert.deepEqual(access,[]);
 for(const id of [owner+1,owner,owner+1]){
  const h=await (await handle(command('/help',id))).json();
  assert.equal(h.text.includes('/stats'),id===owner)
 }
 assert.equal((await handle(command('/stats 7d',owner+1))).status,204);
 assert.deepEqual(reports,[]);
 for(const [name,days,page] of [['/stats',30,1],['/stats 1d',1,1],['/stats 7d',7,1],['/stats 30d 3',30,3],['/stats@Sol_bot_app 2',30,2]]){
  const payload=await (await handle(command(name))).json();
  assert.equal(payload.chat_id,owner);
  assert.equal(payload.protect_content,true);
  assert.equal(payload.method,'sendMessage');
  assert.match(payload.text,/Всего профилей — 3/);
  assert.deepEqual(reports.at(-1),[owner,days,page])
 }
 const privacy=await (await handle(command('/privacy',owner+1))).json();
 assert.match(privacy.text,/90 дней/);
 assert(!privacy.text.includes('/stats'))
});
test('The second authorization check, malformed reports and storage errors fail closed',async()=>{
 const allowed=async()=>({authorized:true});
 const request=fn=>webhook(origin,secret,null,allowed,null,fn)(command('/stats'));
 assert.equal((await request(async()=>null)).status,204);
 for(const bad of [async()=>{throw Error('sensitive')}, async()=>({...report(30,1),active:1,rows:[{code:'sensitive'}]}),async()=>report(1,1)]){
  const res=await (await request(bad)).json();
  assert.match(res.text,/Не удалось/);assert(!res.text.includes('sensitive'))
 }
});
test('Usage ingestion needs a valid signed identity. Only separate, keyed pseudonyms and bounded event counts reach SQL',async()=>{
 const rows=[],key='a'.repeat(64),other='b'.repeat(64);
 const verify=async raw=>raw==='signed'?{key,chatId:owner,name:'personal-name'}:raw==='second'?{key:other}:null;
 const usage=usageRecorder(async(name,args)=>rows.push({name,args}),secret);
 const receive=handler({verify,origin,usage});
 const data={op:'usage',batch:crypto.randomUUID(),initData:'signed',counts:{session:1,lesson_finish:2}};
 const post=(patch={})=>receive(new Request(origin,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({...data,...patch})}));
 assert.equal((await post({initData:'wrong'})).status,401);
 assert.equal((await post({op:'stats'})).status,400);
 for(const patch of [{user:owner},{subject:key},{text:'hola'},{id:1},{batch:'bad'},...[null,[],{}, {word:1},{name:1},{__proto__:null,session:true},{audio:1.2},{launch:0},{hint:101},{hint:'1'},{lesson_start:-1}].map(counts=>({counts}))]){
  assert.equal((await post(patch)).status,422)
 }
 assert.equal(rows.length,0);
 for(const initData of ['signed','signed','second']){
  const res=await post({initData});assert.equal(res.status,204);assert.equal(await res.text(),'')
 }
 for(const {name,args} of rows){
  assert.equal(name,'sol_usage_v1');
  assert.deepEqual(Object.keys(args).sort(),['p_batch','p_counts','p_subject']);
  assert.match(args.p_subject,/^[a-f0-9]{64}$/);assert.notEqual(args.p_subject,key);
  assert.notEqual(args.p_subject,other);assert.deepEqual(args.p_counts,data.counts);
  assert.equal(args.p_batch,data.batch)
 }
 assert.equal(rows[0].args.p_subject,rows[1].args.p_subject);
 assert.notEqual(rows[1].args.p_subject,rows[2].args.p_subject);
 assert.equal(usageRecorder(()=>{},''),null)
});
