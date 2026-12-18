// Render only whitelisted counters. No HTML, user-supplied labels or raw events.
const pageSize=5;
const compact=new Intl.NumberFormat('ru-RU',{notation:'compact',maximumSignificantDigits:3});
function requireValid(value){
 if(!value)throw Error('invalid_stats_report')
}
function number(n){
 requireValid(Number.isSafeInteger(n)&&n>=0);
 return n>=1_000_000?'≈'+compact.format(n):String(n)
}
const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
const line=(...fields)=>fields.filter(Boolean).join(' · ');

// Starts and finishes are independent counts in the time window. A lesson
// begun yesterday and finished today contributes 0/1 to today's report.
function actions(counts){
 requireValid(record(counts));
 const count=k=>number(Object.hasOwn(counts,k)?counts[k]:0);
 const field=(k,name)=>{
  const n=count(k);
  return n==='0'?'':name+' '+n
 };
 const pair=(k,name)=>{
  const start=count(k+'_start'),finish=count(k+'_finish');
  return start==='0'&&finish==='0'?'':name+' '+start+'/'+finish
 };
 const group=(name,...fields)=>fields.some(Boolean)?line(name,...fields):'';
 return [
  line(field('launch','Запуски'),field('session','Сессии')),
  group('Открытия',field('course','курс'),field('dictionary','словарь'),field('awards','достижения')),
  line(pair('lesson','Уроки'),pair('phrase','Фразы')),
  line(pair('placement','Входной тест'),pair('quiz','Тест модуля')),
  line(field('hint','Подсказки'),field('audio','Озвучка'),field('examples','Смена примера')),
  field('add_word','Слов добавлено вручную'),
  group('Без конца',field('loop_start','запуски'),field('loop_card','карточки')),
  group('Слово дня',field('word_open','открытия'),field('word_save','сохранения'))
 ].filter(Boolean).join('\n')
}

export function formatStats(report){
 requireValid(record(report));
 const {registered,days,page,active,today,week,month,newUsers,totals,rows}=report;
 requireValid([1,7,30].includes(days)&&Number.isSafeInteger(page)&&page>=1);
 requireValid(Array.isArray(rows)&&rows.length<=pageSize);
 const period=days===1?'сегодня':days+' дней';
 const blocks=[
  ['📊 Sol · '+period+' · время Перми',
   'Всего профилей — '+number(registered),
   line('Активных сегодня '+number(today),'за 7 дней '+number(week),'за 30 дней '+number(month)),
   line('Активных за период '+number(active),'впервые в статистике '+number(newUsers))].join('\n')
 ];
 const pages=Math.ceil(active/pageSize);
 const command=p=>'/stats '+days+'d '+p;
 if(!active){
  requireValid(!rows.length);
  blocks.push('За этот период действий пока нет. Статистика собирается с момента запуска аналитики.')
 }else if(page>pages){
  requireValid(!rows.length);
  blocks.push('Такой страницы нет. Последняя страница — '+command(pages))
 }else{
  requireValid(rows.length>0);
  blocks.push('Действия всех пользователей\nВ парах чисел — начато / завершено.\n'+actions(totals));
  const people=rows.map(row=>{
   requireValid(record(row));
   const {code,activeDays,counts}=row;
   requireValid(typeof code==='string'&&/^[0-9a-f]{8}$/i.test(code)&&Number.isSafeInteger(activeDays)&&activeDays>0&&activeDays<=days);
   return code.toUpperCase()+' · активных дней '+number(activeDays)+'\n'+actions(counts)
  });
  blocks.push('По пользователям · стр. '+page+' из '+pages+'\n'+people.join('\n\n'));
  if(pages>1)blocks.push(line(page>1&&'Назад '+command(page-1),page<pages&&'Дальше '+command(page+1)))
 }
 blocks.push('Сегодня /stats 1d · Неделя /stats 7d · 30 дней /stats');
 const text=blocks.join('\n\n');
 requireValid(text.length<4000);
 return text
}
