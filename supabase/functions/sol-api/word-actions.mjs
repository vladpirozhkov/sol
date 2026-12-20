import {profileKey} from './auth.mjs';
import {dailyCard,dailyWordById} from './daily-word.mjs';
import {hasDailyWord,saveDailyWord} from './daily-save.mjs';
import {createTelegramSender} from './telegram-send.mjs';

// Both the scheduled delivery and /test_word use the last synced dictionary.
// No dictionary entry, account key or chat ID is put into a button.
export function wordActions({botId,token,origin,sync,usage,transport,waitUntil}){
 const sender=createTelegramSender({botId,token,origin,transport});
 async function prepare(chatId,row){
  let state;
  try{
   const key=await profileKey(botId,chatId);
   state=(await sync(key,null,null))?.state;
  }catch{
   // A temporary read error must not lose a reserved morning delivery.
   // The Add action always checks the latest revision again.
   state=row.progress;
  }
  return dailyCard(row,card=>hasDailyWord(state,card))
 }

 async function callback(q){
  const message=q.message,id=q.from?.id;
  if(typeof q.id!=='string'||!q.id||q.id.length>128||q.from?.is_bot!==false||
     !Number.isSafeInteger(id)||id<=0||message?.chat?.type!=='private'||message.chat.id!==id||
     message.from?.id!==Number(botId)||!message.from.is_bot||!Number.isSafeInteger(message.message_id)||
     message.message_id<=0||message.forward_origin||message.forward_date||message.via_bot||
     message.business_connection_id||q.inline_message_id)return new Response(null,{status:204});
  const answer=(text,alert=false)=>Response.json({
   method:'answerCallbackQuery',callback_query_id:q.id,text,show_alert:alert
  });
  const match=typeof q.data==='string'&&/^save_word:(m[0-9]-[0-9]{1,3})$/.exec(q.data);
  const card=match&&dailyWordById(match[1]);
  // Telegram clients can send arbitrary callback_data. Match the actual
  // keyboard on this message before accepting a canonical course card.
  if(!card||message.reply_markup?.inline_keyboard?.[0]?.[0]?.callback_data!==q.data){
   return answer('Кнопка уже изменилась. Открой слово дня ещё раз.')
  }
  let key,result;
  try{
   key=await profileKey(botId,id);
   result=await saveDailyWord(sync,key,card,Math.floor(Date.now()/86400000));
  }catch{
   return answer('Не удалось сохранить слово. Нажми «+ добавить в словарь» ещё раз.',true)
  }
  // Acknowledge only after the dictionary write. The keyboard and anonymous
  // counter are best-effort and must never cause a duplicate write.
  const updates=[sender.showPractice(id,message.message_id,card.id)];
  if(result==='added'&&usage)updates.push(Promise.resolve().then(()=>usage(key,crypto.randomUUID(),{word_save:1})));
  const pending=Promise.allSettled(updates);
  if(waitUntil)waitUntil(pending);else await pending;
  return answer(result==='added'?'Слово добавлено в словарь ✓':'Слово уже в словаре')
 }
 return {prepare,callback};
}
