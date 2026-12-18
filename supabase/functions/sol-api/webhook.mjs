import {achievements, awardGroups} from './progress.mjs';
import {validState} from './validate.mjs';
import {botCommands} from './commands.mjs';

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
export function webhook(origin,secret,readProfile){
 return async request=>{
  if(!secret||secret.length<32||!origin||request.method!=='POST'||
     request.headers.get('x-telegram-bot-api-secret-token')!==secret)return new Response(null,{status:403});
  if(Number(request.headers.get('content-length'))>65536)return new Response(null,{status:413});
  let message;
  try{message=(await request.json()).message}catch{return new Response(null,{status:400})}
  if(!message||message.chat?.type!=='private'||!Number.isSafeInteger(message.chat.id)||message.chat.id<=0||
    message.from?.id!==message.chat.id||typeof message.text!=='string')return new Response(null,{status:204});
  const command=message.text.trim().split(/[\s@]/)[0].toLowerCase();
  const texts={
   '/start':welcome,
   '/help':help,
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
