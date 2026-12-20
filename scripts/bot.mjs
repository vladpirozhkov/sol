import {setPrivateCommands} from '../supabase/functions/sol-api/commands.mjs';
import { BOT_ID,WEB_ORIGIN } from '../supabase/functions/sol-api/config.mjs';
import {webhookSecret} from '../supabase/functions/sol-api/webhook.mjs';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {stdin,stdout} from 'node:process';

async function secretInput(hint){
 if(!stdin.isTTY)throw Error('Используй терминал или переменные окружения.');
 stdout.write(hint+' ');
 const muted=new Writable({write(b,e,done){done()}});
 const rl=createInterface({input:stdin,output:muted,terminal:true,historySize:0});
 try{return (await rl.question('')).trim()}finally{rl.close();stdout.write('\n')}
}
async function main(){
 if(!BOT_ID||!WEB_ORIGIN)throw Error('Сначала выполни npm run setup.');
 const cfg=JSON.parse(readFileSync(new URL('../web/config.js',import.meta.url),'utf8').match(/freeze\((.+)\);/)[1]);
 const onlyHook=process.argv.includes('--webhook-only');
 const token=process.env.TELEGRAM_BOT_TOKEN||await secretInput('Токен @BotFather, ввод скрыт');
 if(!token.startsWith(BOT_ID+':')||!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token))throw Error('Проверь номер и токен бота Sol.');
 const secret=onlyHook?await webhookSecret(token,BOT_ID,process.env.SOL_WEBHOOK_SECRET):process.env.SOL_WEBHOOK_SECRET||'';
 if(onlyHook&&!secret)throw Error('Проверь SOL_WEBHOOK_SECRET.');
 async function call(method,payload={}){
  let result;
  try{
   const r=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
   result=await r.json();
  }catch{throw Error('Ошибка подключения к Telegram ('+method+').')}
  if(!result.ok)throw Error('Telegram отклонил запрос '+method);
  return result.result
 }
 const me=await call('getMe');
 if(String(me.id)!==BOT_ID||me.username.toLowerCase()!==cfg.botName.toLowerCase())throw Error('Бот не совпадает с конфигурацией Sol.');
 if(process.argv.includes('--commands-only')){
  await setPrivateCommands(call);
  console.log('Список команд @'+me.username+' обновлён.');
  return
 }
 const hook=cfg.endpoint+'/telegram';
 if(secret){
  if(!/^[A-Za-z0-9_-]{32,256}$/.test(secret))throw Error('Неверный формат SOL_WEBHOOK_SECRET.');
  const current=await call('getWebhookInfo');
  if(current.url&&current.url!==hook)throw Error('У бота уже подключён другой webhook. Ничего не изменено.');
  await call('setWebhook',{url:hook,secret_token:secret,allowed_updates:['message','callback_query']});
  if(!onlyHook)await setPrivateCommands(call);
  const saved=await call('getWebhookInfo');
  if(saved.url!==hook||!['message','callback_query'].every(type=>saved.allowed_updates?.includes(type)))
   throw Error('Проверь webhook в Telegram.');
 }
 if(onlyHook){console.log('Обработчик команд @'+me.username+' подключён.');return}
 const target=WEB_ORIGIN+'/';
 await call('setChatMenuButton',{menu_button:{type:'web_app',text:'Открыть Sol',web_app:{url:target}}});
 if((await call('getChatMenuButton')).web_app?.url!==target)throw Error('Telegram не подтвердил адрес меню.');
 console.log('Меню @'+me.username+' настроено.'+(secret?' Обработчик команд подключён.':' Обработчик команд не настраивался.'));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
