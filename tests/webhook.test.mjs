import {webhook} from '../supabase/functions/sol-api/webhook.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const secret='s'.repeat(45),origin='https://sol.example',handle=webhook(origin,secret);
const req=(text,key=secret,type='private')=>new Request('https://api.example/telegram',{method:'POST',headers:{'x-telegram-bot-api-secret-token':key},body:JSON.stringify({message:{text,from:{id:12},chat:{id:12,type}}})});
test('Webhook is off until a secret is configured and verified',async()=>{
 assert.equal((await webhook(origin,'')(req('/start'))).status,403);
 assert.equal((await handle(req('/start','invalid'))).status,403);
 assert.equal((await handle(req('/start',secret,'group'))).status,204);
 assert.equal((await handle(req('/other'))).status,204)
});
test('Commands return a private launch button with configured URL',async()=>{
 for(const c of ['/start ref','/help','/privacy']){
 const r=await (await handle(req(c))).json();
 assert.equal(r.method,'sendMessage');assert.equal(r.chat_id,12);assert.equal(r.reply_markup.inline_keyboard[0][0].web_app.url,origin+'/')
 }
});
test('The opening reply repeats the Sol welcome and launches the app with a single ¡Vamos! button',async()=>{
 const start=webhook('https://sol-es.onrender.com/',secret);
 for(const cmd of ['/start','/start onboarding','/start@Sol_bot_app']){
  const payload=await (await start(req(cmd))).json();
  assert.equal(payload.method,'sendMessage');
  assert.equal(payload.chat_id,12);
  assert.equal(payload.text,[
   '¡Hola! ☀️',
   'Я Sol — твой помощник в изучении испанского языка.',
   'Учи новые слова, запоминай выражения, составляй предложения и закрепляй знания на практике. Следи за своим прогрессом и открывай достижения.',
   'Всего несколько минут в день — и испанский становится ближе.',
   '¿Empezamos? — Начнём?'
  ].join('\n\n'));
  assert.deepEqual(payload.reply_markup,{inline_keyboard:[[{text:'¡Vamos!',web_app:{url:'https://sol-es.onrender.com/'}}]]})
 }
 for(const cmd of ['/help','/privacy']){
  const payload=await (await start(req(cmd))).json();
  assert.equal(payload.reply_markup.inline_keyboard[0][0].text,'Открыть Sol')
 }
});
test('The server and setup derive the same webhook credential and support a configured override',async()=>{
 const {webhookSecret}=await import('../supabase/functions/sol-api/webhook.mjs');
 const id='123456789',token=id+':'+'z'.repeat(35);
 const first=await webhookSecret(token,id);
 assert.match(first,/^[a-f0-9]{64}$/);
 assert.equal(first,await webhookSecret(token,id));
 assert.notEqual(first,await webhookSecret(token+'x',id));
 assert.equal(await webhookSecret(token,'199999999'),'');
 assert.equal(await webhookSecret(undefined,id),'');
 assert.equal(await webhookSecret(token,id,secret),secret);
 assert.equal((await webhook(origin,first)(req('/start',token))).status,403);
 assert.equal((await webhook(origin,first)(req('/start',first))).status,200)
});
