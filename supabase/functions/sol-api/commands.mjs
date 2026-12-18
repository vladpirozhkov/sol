export const botCommands = [
  {command:'start',description:'Открыть Sol'},
  {command:'words',description:'Сколько слов изучено'},
  {command:'achievements',description:'Сколько достижений получено'},
  {command:'help',description:'Список команд'},
  {command:'privacy',description:'Как Sol хранит данные'}
];

// The same list powers /help and Telegram's slash suggestions in private chats.
// Existing language-specific lists take priority over the private default.
export async function setPrivateCommands(call){
  const scope={type:'all_private_chats'};
  const lists=[];
  for(const language_code of ['', 'ru', 'en']){
    const target=language_code?{scope,language_code}:{scope};
    const current=await call('getMyCommands',target);
    if(language_code&&!current.length)continue;
    if(current.some(c=>!botCommands.some(item=>item.command===c.command)))
      throw Error('В Telegram найдены дополнительные команды. Проверь список перед обновлением.');
    lists.push(target);
  }
  for(const target of lists){
    await call('setMyCommands',{...target,commands:botCommands});
    const saved=await call('getMyCommands',target);
    if(saved.length!==botCommands.length||botCommands.some(({command,description},i)=>
      saved[i].command!==command || saved[i].description!==description))
      throw Error('Telegram не подтвердил список команд.');
  }
  return lists.length;
}
