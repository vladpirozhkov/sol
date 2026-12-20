import {achievements, awardGroups} from './progress.mjs';
import {validState} from './validate.mjs';
import {botCommands} from './commands.mjs';
import {formatStats} from './stats.mjs';
import {dailyPayload,comebackPayload} from './telegram-send.mjs';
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
 '/test_return — Разминка после перерыва в 15:00',
 'Проверка не влияет на расписание.'
].join('\n');
const statsHelp='/stats — Использование Sol за 30 дней\n/stats 1d — Сегодня\n/stats 7d — За неделю';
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
export function webhook(origin,secret,readProfile,preview,bindPreview,stats,words){
 return async request=>{
  if(!secret||secret.length<32||!origin||request.method!=='POST'||
     request.headers.get('x-telegram-bot-api-secret-token')!==secret)return new Response(null,{status:403});
  if(Number(request.headers.get('content-length'))>65536)return new Response(null,{status:413});
  let update;
  try{update=await request.json()}catch{return new Response(null,{status:400})}
  if(words&&update?.callback_query)return words.callback(update.callback_query);
  const message=update?.message;
  if(!message||message.chat?.type!=='private'||!Number.isSafeInteger(message.chat.id)||message.chat.id<=0||
    message.from?.id!==message.chat.id||typeof message.text!=='string')return new Response(null,{status:204});
  const command=message.text.trim().split(/[\s@]/)[0].toLowerCase();
  // The trusted Telegram sender is the only possible recipient. No target,
  // word, date or URL can be supplied through the command or quoted message.
  const direct=!message.from.is_bot&&!message.forward_origin&&!message.forward_date&&!message.via_bot&&
    !message.sender_chat&&!message.business_connection_id&&!message.is_automatic_forward;
  if(command==='/stats'){
   // No report through the Mini App, public command list, groups or forwarded commands.
   const args=/^\/stats(?:@Sol_bot_app)?(?: +(1|7|30)d)?(?: +([1-9][0-9]{0,5}))?$/i.exec(message.text.trim());
   if(!direct||!args||!preview||!stats)return new Response(null,{status:204});
   const id=message.from.id;
   let access;
   try{access=await preview(id,false)}catch{return new Response(null,{status:204})}
   if(access?.authorized!==true)return new Response(null,{status:204});
   const days=Number(args[1]||30),page=Number(args[2]||1);
   const answer=text=>Response.json({method:'sendMessage',chat_id:id,protect_content:true,text});
   try{
    const report=await stats(id,days,page);
    if(!report)return new Response(null,{status:204});
    if(report.days!==days||report.page!==page)throw Error('report_mismatch');
    return answer(formatStats(report))
   }catch{return answer('Не удалось получить статистику. Попробуй ещё раз позже.')}
  }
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
  const test=/^\/test_(word|reminder|return)(?:@Sol_bot_app)?$/i.exec(message.text.trim());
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
     const card=word?(words?await words.prepare(message.chat.id,access):dailyCard(access)):null;
     const payload=command==='/test_return'?comebackPayload(message.chat.id,origin):dailyPayload(message.chat.id,origin,card);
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
   '/help':privateHelp?[help,testHelp,stats&&statsHelp].filter(Boolean).join('\n\n'):help,
   '/privacy':[
    'Sol хранит прогресс и словарь под ключом профиля. Копия остаётся на устройстве. Имя используется для приветствия.',
    'Для «Слова дня» в 10:00 и напоминаний Sol хранит номер личного чата, часовой пояс и время следующей отправки. Напоминания приходят в 19:00 ежедневно и один раз в 15:00 после 48 часов без входа в Sol. Оба напоминания можно отключить в разделе «Прогресс → Настройки». Чтобы прекратить все сообщения, заблокируй бота в Telegram.',
    'Чтобы улучшать Sol, мы считаем запуски и действия в разделах приложения. Владелец видит число действий за выбранный период по постоянному случайному коду. Эти счётчики хранятся до 90 дней. В отчёт не попадают имена, Telegram ID, личные слова, ответы и время посещений.',
    'Сброс занятий доступен в настройках прогресса. Свои слова можно удалить в словаре.'
   ].join('\n\n')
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
