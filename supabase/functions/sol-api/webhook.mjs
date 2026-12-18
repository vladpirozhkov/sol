import {achievements, awardGroups} from './progress.mjs';
import {validState} from './validate.mjs';
import {botCommands} from './commands.mjs';
import {dailyPayload} from './telegram-send.mjs';
import {dailyCard} from './daily-word.mjs';

// A distinct, deterministic secret lets the deployment and CLI agree without
// putting the Bot API credential into a webhook URL or a request header.
export async function webhookSecret(token,botId,override){
 if(override)return /^[A-Za-z0-9_-]{32,256}$/.test(override)?override:'';
 token=token?.trim();
 if(!token?.startsWith(botId+':')||!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token))return '';
 const utf8=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',utf8.encode(token),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=await crypto.subtle.sign('HMAC',key,utf8.encode('sol:telegram:webhook:v1:'+botId));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
}

export const welcome=[
 '¡Hola! ☀️',
 'Я Sol — твой помощник в изучении испанского языка.',
 'Учи новые слова, запоминай выражения, составляй предложения и закрепляй знания на практике. Следи за своим прогрессом и открывай достижения.',
 'Всего несколько минут в день — и испанский становится ближе.',
 '¿Empezamos? — Начнём?'
].join('\n\n');

const help = ['Команды Sol', '', ...botCommands.map(({command,description}) =>
 '/'+command+' — '+description)].join('\n');
const testHelp = [
 'Проверка сообщений',
 '/test_word — Слово дня на ближайшие 10:00',
 '/test_reminder — Напоминание о занятии в 19:00',
 'Проверка не влияет на расписание.'
].join('\n');
const awardCount = awardGroups.reduce((n,group)=>n+group.items.length,0);

function progressText(command,row){
 // A missing profile is distinct from a failed or incomplete read.
 const empty=row?.rev===0 && row.state===null;
 if(!empty && !(Number.isSafeInteger(row?.rev) && row.rev>0 && validState(row.state)))throw Error();
 if(command==='/words'){
  const words=empty?[]:row.state.lex;
  const known=words.filter(w=>w.status===2).length;
  return '📚 Изучено слов — '+known+'\nВсего в словаре — '+words.length+'\n\nУчитываются слова с отметкой «Знаю».'
 }
 const earned=empty?0:achievements(row.state).filter(a=>a.unlocked).length;
 return '🏆 Получено достижений — '+earned+' из '+awardCount
}

// Telegram executes the sendMessage returned in the webhook response.
export function webhook(origin,secret,readProfile,preview,bindPreview){
 return async request=>{
  if(!secret||secret.length<32||!origin||request.method!=='POST'||
     request.headers.get('x-telegram-bot-api-secret-token')!==secret)return new Response(null,{status:403});
  if(Number(request.headers.get('content-length'))>65536)return new Response(null,{status:413});
  let message;
  try{message=(await request.json()).message}catch{return new Response(null,{status:400})}
  if(!message||message.chat?.type!=='private'||!Number.isSafeInteger(message.chat.id)||message.chat.id<=0||
    message.from?.id!==message.chat.id||typeof message.text!=='string')return new Response(null,{status:204});
  const command=message.text.trim().split(/[\s@]/)[0].toLowerCase();
  // The trusted Telegram sender is the only possible recipient. No target,
  // word, date or URL can be supplied through the command or quoted message.
  const direct=!message.from.is_bot&&!message.forward_origin&&!message.forward_date&&!message.via_bot;
  const invite=/^\/start(?:@Sol_bot_app)? preview_([a-f0-9]{48})$/.exec(message.text.trim());
  if(invite){
   if(!direct||!bindPreview)return new Response(null,{status:204});
   const bytes=new TextEncoder().encode(invite[1]);
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
   const digest=Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
   try{
    if(await bindPreview(message.from.id,digest)===true){
     return Response.json({method:'sendMessage',chat_id:message.chat.id,
      text:'Тестовые команды подключены к этому аккаунту.\n\n'+testHelp})
    }
   }catch{
    return Response.json({method:'sendMessage',chat_id:message.chat.id,
     text:'Не удалось проверить ссылку. Попробуй ещё раз позже.'})
   }
   return Response.json({method:'sendMessage',chat_id:message.chat.id,
    text:'Ссылка недоступна. Если доступ уже подключён, отправь /help.'})
  }
  const test=/^\/test_(word|reminder)(?:@Sol_bot_app)?$/i.exec(message.text.trim());
  let privateHelp=false;
  if(test||command==='/help'){
   const word=command==='/test_word';
   let access;
   if(direct&&preview){
    try{access=await preview(message.from.id,word)}catch{ /* Fail closed. Public help still works. */ }
   }
   if(test){
    if(access?.authorized!==true)return new Response(null,{status:204});
    try{
     const payload=dailyPayload(message.chat.id,origin,word?dailyCard(access):null);
     if(!payload)throw Error();
     return Response.json({method:'sendMessage',...payload})
    }catch{
     return Response.json({method:'sendMessage',chat_id:message.chat.id,
      text:'Не удалось подготовить сообщение. Попробуй ещё раз позже.'})
    }
   }
   privateHelp=access?.authorized===true;
  }
  const texts={
   '/start':welcome,
   '/help':privateHelp?help+'\n\n'+testHelp:help,
   '/privacy':'Sol хранит прогресс, даты занятий и словарь под идентификатором, вычисленным из номера бота и Telegram ID. Копия остаётся на устройстве. Имя используется для приветствия. Для ежедневного напоминания Sol хранит номер личного чата и часовой пояс. Отключить его и удалить эти данные можно в «Прогресс → Настройки». Сброс занятий доступен в настройках прогресса. Свои слова можно удалить в словаре.'
  };
  let text;
  if(command==='/words'||command==='/achievements'){
   try{text=progressText(command,await readProfile(message.from.id))}
   catch{text='Не удалось загрузить прогресс. Попробуй ещё раз чуть позже.'}
  }else if(Object.hasOwn(texts,command))text=texts[command];
  else return new Response(null,{status:204});
  return Response.json({method:'sendMessage',chat_id:message.chat.id,text,
   reply_markup:{inline_keyboard:[[{text:command==='/start'?'¡Vamos!':'Открыть Sol',web_app:{url:origin.replace(/\/$/,'')+'/'}}]]}})
 }
}
