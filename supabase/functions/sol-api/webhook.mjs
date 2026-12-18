// Respond directly to Telegram. No bot token in the function or frontend.
export function webhook(origin,secret){
 return async request=>{
  if(!secret||secret.length<32||!origin||request.method!=='POST'||
     request.headers.get('x-telegram-bot-api-secret-token')!==secret)return new Response(null,{status:403});
  if(Number(request.headers.get('content-length'))>65536)return new Response(null,{status:413});
  let message;
  try{message=(await request.json()).message}catch{return new Response(null,{status:400})}
  if(!message||message.chat?.type!=='private'||!Number.isSafeInteger(message.chat.id)||
    message.from?.id!==message.chat.id||typeof message.text!=='string')return new Response(null,{status:204});
  const command=message.text.trim().split(/[\s@]/)[0];
  const texts={
   '/start':'¡Hola! Я Sol. Начни с теста на 20 слов или выбери первый урок. Твой словарь и прогресс будут доступны с любого устройства в этом аккаунте Telegram.',
   '/help':'В «Курсе» выбери модуль. Переводи карточки и собирай фразы. Во вкладке «Словарь» можно добавить свои слова, а в «Прогрессе» — проверить синхронизацию.',
   '/privacy':'Sol хранит прогресс, даты занятий и словарь под идентификатором, вычисленным из номера бота и Telegram ID. Копия остаётся на устройстве. Имя используется для приветствия. Для ежедневного напоминания Sol хранит номер личного чата и часовой пояс. Отключить его и удалить эти данные можно в «Прогресс → Настройки». Сброс занятий доступен в настройках прогресса. Свои слова можно удалить в словаре.'
  };
  if(!Object.hasOwn(texts,command))return new Response(null,{status:204});
  return Response.json({method:'sendMessage',chat_id:message.chat.id,text:texts[command],
   reply_markup:{inline_keyboard:[[{text:'Открыть Sol',web_app:{url:origin+'/'}}]]}})
 }
}
