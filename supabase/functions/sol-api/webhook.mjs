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

// Telegram executes the sendMessage returned in the webhook response.
export function webhook(origin,secret){
 return async request=>{
  if(!secret||secret.length<32||!origin||request.method!=='POST'||
     request.headers.get('x-telegram-bot-api-secret-token')!==secret)return new Response(null,{status:403});
  if(Number(request.headers.get('content-length'))>65536)return new Response(null,{status:413});
  let message;
  try{message=(await request.json()).message}catch{return new Response(null,{status:400})}
  if(!message||message.chat?.type!=='private'||!Number.isSafeInteger(message.chat.id)||message.chat.id<=0||
    message.from?.id!==message.chat.id||typeof message.text!=='string')return new Response(null,{status:204});
  const command=message.text.trim().split(/[\s@]/)[0];
  const texts={
   '/start':welcome,
   '/help':'В «Курсе» выбери модуль. Переводи карточки и собирай фразы. Во вкладке «Словарь» можно добавить свои слова, а в «Прогрессе» — проверить синхронизацию.',
   '/privacy':'Sol хранит прогресс, даты занятий и словарь под идентификатором, вычисленным из номера бота и Telegram ID. Копия остаётся на устройстве. Имя используется для приветствия. Для ежедневного напоминания Sol хранит номер личного чата и часовой пояс. Отключить его и удалить эти данные можно в «Прогресс → Настройки». Сброс занятий доступен в настройках прогресса. Свои слова можно удалить в словаре.'
  };
  if(!Object.hasOwn(texts,command))return new Response(null,{status:204});
  return Response.json({method:'sendMessage',chat_id:message.chat.id,text:texts[command],
   reply_markup:{inline_keyboard:[[{text:command==='/start'?'¡Vamos!':'Открыть Sol',web_app:{url:origin.replace(/\/$/,'')+'/'}}]]}})
 }
}
