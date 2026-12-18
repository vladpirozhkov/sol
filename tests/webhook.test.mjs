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
