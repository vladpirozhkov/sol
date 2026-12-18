import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { telegramVerifier } from '../supabase/functions/sol-api/auth.mjs';
import { handler, supabaseStore } from '../supabase/functions/sol-api/handler.mjs';

const bot = '1234567890', origin = 'https://sol.example', api = 'https://api.example/functions/v1/sol-api';
const alice = 4321000001, bob = 4321000002;
const now = Math.floor(Date.now() / 1000);
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const publicHex = Buffer.from(publicKey.export({format:'jwk'}).x, 'base64url').toString('hex');
const verify = telegramVerifier(bot, publicHex);
const account = id => createHash('sha256').update('sol:v1:' + bot + ':' + id).digest('hex');

// The fixture signs the decoded values in Telegram's canonical order. Its
// transport order differs and exercises URL escapes, Unicode and '=' in values.
function launch(id, date = now, botId = bot, key = privateKey, writeAccess = undefined) {
  const user = JSON.stringify({id, allows_write_to_pm:writeAccess, first_name:id === alice ? 'Аня + ñ' : 'Даниэль'});
  const query = 'demo+abc=';
  const message = [botId + ':WebAppData', 'auth_date=' + date, 'query_id=' + query, 'user=' + user].join('\n');
  const signature = sign(null, Buffer.from(message), key).toString('base64url');
  return new URLSearchParams({user, query_id:query, hash:'f'.repeat(64), auth_date:String(date), signature}).toString();
}
const read = id => ({op:'read', initData:launch(id)});
const write = (id, rev, state) => ({op:'write', initData:launch(id), rev, state});
function snapshot(es, ru, xp = 2) {
  return {demo:false, schema:2, marks:[], attempt:[1,2], seen:{}, solved:{}, quiz:{},
    xp, last:21000, history:{21000:xp}, earned:{'card:d1':2}, legacy:[], serial:1,
    lex:[{id:'d1', es, ru, ex:'', tr:'', origins:[], added:21000, status:2, manual:true}]};
}

// SQL's compare-and-swap operation, with no await between checking and writing.
function database(){
  const rows = new Map();
  const calls = [];
  async function sync(key, expected, state) {
    calls.push({key, expected, state});
    const row = rows.get(key) ?? {rev:0, state:null};
    if (expected === null || row.rev !== expected)
      return {...structuredClone(row), conflict:expected !== null};
    const rev = expected + 1;
    rows.set(key, {rev, state:structuredClone(state)});
    return {saved:true, rev};
  }
  return {serve:handler({verify, origin, sync}), rows, calls};
}
function send(serve, body, method = 'POST', headers = {}) {
  return serve(new Request(api, {method, headers:{Origin:origin, 'Content-Type':'application/json; charset=utf-8', ...headers},
    body:typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body)}));
}
async function error(request, status, code) {
  const res = await request;
  assert.equal(res.status, status);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await res.json(), {error:code});
}

test('verified account reads, writes and reloads across devices without exposing another dictionary', async () => {
  const {serve, rows, calls} = database();
  const a = snapshot('el sol','солнце'), b = snapshot('la luna','луна',12);
  const initial = await send(serve, read(alice));
  assert.equal(initial.status, 200);
  assert.deepEqual(await initial.json(), {rev:0, state:null, conflict:false, account:account(alice), firstName:'Аня + ñ'});
  assert.equal(rows.size, 0);
  assert.deepEqual(calls[0], {key:account(alice), expected:null, state:null});
  assert.deepEqual(await (await send(serve, write(alice,0,a))).json(),
    {rev:1, saved:true, account:account(alice), firstName:'Аня + ñ'});
  assert.equal((await (await send(serve, read(bob))).json()).state, null);
  assert.equal((await send(serve, write(bob,0,b))).status, 200);
  assert.deepEqual([...rows.keys()], [account(alice), account(bob)]);
  for(const [id, expected] of [[alice,a],[bob,b]]) {
    const res = await send(serve, {op:'read', initData:launch(id,now-30)});
    const body = await res.json();
    assert.equal(body.rev, 1);
    assert.equal(body.account, account(id));
    assert.deepEqual(body.state, expected);
  }
});

test('compare-and-swap handles concurrent updates, stale creates, retry and absent rows', async () => {
  const {serve} = database();
  const base = snapshot('el sol','солнце'), one = snapshot('la casa','дом'), two = snapshot('el río','река');
  const absent = await send(serve, write(alice,10,base));
  assert.equal(absent.status,409);
  assert.equal((await absent.json()).state,null);
  assert.equal((await send(serve, write(alice,0,base))).status,200);
  const duplicate = await send(serve, write(alice,0,two));
  assert.equal(duplicate.status,409);
  assert.deepEqual((await duplicate.json()).state,base);
  const pair = [one,two];
  const replies = await Promise.all(pair.map(s => send(serve,write(alice,1,s))));
  assert.deepEqual(replies.map(r=>r.status).sort(), [200,409]);
  const winner = pair[replies.findIndex(r=>r.status===200)];
  const conflict = await replies.find(r=>r.status===409).json();
  assert.equal(conflict.conflict,true);
  assert.equal(conflict.rev,2);
  assert.deepEqual(conflict.state,winner);
  assert.deepEqual((await (await send(serve,read(alice))).json()).state,winner);
  const retry = await send(serve,write(alice,conflict.rev,base));
  assert.equal((await retry.json()).rev,3);
});

test('invalid, tampered, expired, wrong-bot, wrong-signing-key and ambiguous launches never reach storage', async () => {
  const {serve, calls} = database();
  const correct = launch(alice);
  const wrongKey = generateKeyPairSync('ed25519').privateKey;
  for(const initData of [
    '', null, 123, undefined, 'x'.repeat(16385), launch(alice,now-21610), launch(alice,now+180),
    launch(alice,now,'99999999'), launch(alice,now,bot,wrongKey), launch(-2), launch('1'), launch(0),
    launch(Number.MAX_SAFE_INTEGER+1), correct.replace(String(alice),String(bob)),
    correct + '&user=%7B%7D', correct + '&hash=abc', correct + '&a=%0Ainjected',
    correct.split('&signature=')[0], correct.replace('signature=','signature=!')
  ]) await error(send(serve,{op:'read',initData}),401,'telegram_login_required');
  await error(send(serve,{...write(alice,0,snapshot('sí','да')),initData:launch(alice,now-24000)}),401,'telegram_login_required');
  assert.equal(calls.length,0);
  assert.equal(await telegramVerifier(bot)(correct),null);
  assert.throws(()=>telegramVerifier('invalid',publicHex));
  const padded = await verify(correct+'%3D%3D');
  assert.equal(padded.key,account(alice));
});

test('client fields cannot select the storage key or inject extra state', async () => {
  const {serve, calls} = database();
  const word = snapshot('hola','привет');
  for(const prop of ['user','user_id','userId','account','key','id','p_key','state','rev']) {
    await error(send(serve,{...read(alice),[prop]:account(bob)}),400,'unexpected_key');
  }
  await error(send(serve,{...write(alice,0,word),key:account(bob)}),400,'unexpected_key');
  await error(send(serve,{...read(alice),op:'delete'}),400,'bad_operation');
  for(const rev of [-1, '0', 0.5, null, Number.MAX_SAFE_INTEGER+1])
    await error(send(serve,write(alice,rev,word)),422,'invalid_state');
  for(const invalid of [null, { ...word, demo:true }, { ...word, userId:bob }, { ...word, lex:[{}] }])
    await error(send(serve,write(alice,0,invalid)),422,'invalid_state');
  assert.equal(calls.length,0);
});

test('preflight, health, origin, HTTP method, content type, JSON syntax and byte limits', async () => {
  const {serve,calls} = database();
  const options = await send(serve,undefined,'OPTIONS');
  assert.equal(options.status,204);
  assert.equal(options.headers.get('access-control-allow-origin'),origin);
  assert.equal(options.headers.get('vary'),'Origin');
  assert.match(options.headers.get('access-control-allow-methods'), /POST/);
  assert.match(options.headers.get('access-control-allow-headers'), /content-type/i);
  const health = await send(serve,undefined,'GET');
  assert.deepEqual(await health.json(),{service:'sol-api',version:1});
  for(const method of ['OPTIONS','GET','POST']) {
    const res = await send(serve,undefined,method,{Origin:origin+'.invalid'});
    assert.equal(res.headers.has('access-control-allow-origin'), false);
    await error(res,403,'origin');
  }
  await error(send(serve,undefined,'DELETE'),405,'method');
  await error(send(serve,read(alice),'POST',{'Content-Type':'text/plain'}),415,'json_required');
  for(const body of ['{',new Uint8Array([0xc0,0xaf]),undefined]) await error(send(serve,body),400,'bad_json');
  for(const body of ['null','[]','123']) await error(send(serve,body),400,'bad_request');
  await error(send(serve,'{}','POST',{'content-length':'2000000'}),413,'too_large');
  await error(send(serve,'ñ'.repeat(1000000)),413,'too_large');
  assert.equal(calls.length,0);
});

test('missing config, invalid or unavailable storage returns safe errors', async () => {
  await error(send(handler({origin,verify:null}),read(alice)),503,'configuration_required');
  for(const sync of [async ()=>null, async ()=>({rev:-1}), async ()=>{throw Error('private storage details')}])
    await error(send(handler({origin,verify,sync}),read(alice)),503,'temporarily_unavailable');
});

test('RPC adapter uses service headers, exact read/write parameters, no redirects, timeout and generic errors', async ()=>{
  const url='https://db.example', key=account(alice), s=snapshot('correr','бежать');
  for(const secret of ['sb_secret_fixture','legacy.fixture.jwt']){
    for(const [rev,state,result] of [[null,null,{rev:2,state:s,conflict:false}],[2,s,{rev:3,saved:true}]]){
      let called = 0;
      const store=supabaseStore(url,secret,async (endpoint,options)=>{
        called++;
        assert.equal(endpoint,url+'/rest/v1/rpc/sol_sync_v1');
        assert.equal(options.method,'POST');
        assert.equal(options.redirect,'error');
        assert.ok(options.signal instanceof AbortSignal);
        const h=new Headers(options.headers);
        assert.equal(h.get('content-type'),'application/json');
        assert.equal(h.get('apikey'),secret);
        assert.equal(h.get('authorization'),secret.startsWith('sb_secret_')?null:'Bearer '+secret);
        assert.deepEqual(JSON.parse(options.body),{p_key:key,p_expected:rev,p_state:state});
        return Response.json(result);
      });
      assert.deepEqual(await store(key,rev,state),result);
      assert.equal(called,1);
    }
  }
  const fail=supabaseStore(url,'sb_secret_fixture',async ()=>new Response('private',{status:500}));
  await assert.rejects(fail(key,null,null),{message:'storage_unavailable'});
});

test('Write access and chat ID come from signed user data only',async()=>{
 const raw=launch(alice,now,bot,privateKey,true);
 assert.equal((await verify(raw)).chatId,alice);
 assert.equal((await verify(raw)).allowsWrite,true);
 assert.equal((await verify(launch(alice))).allowsWrite,false);
 assert.equal(await verify(raw.replace('true','false')),null)
});
