'use strict';
// Only personal bests that cannot be recovered from the regular course history
// need storage. A profile from an earlier app version has no records yet.
function rememberBests(d,round=0,written=0){
 const values={
  personal:d.lex.filter(w=>w.manual).length,
  dictionary:d.lex.length,
  known:d.lex.filter(w=>w.status===2).length,
  round:Math.min(round,1000000),
  written:Math.min(written,1000000)
 };
 for(const [key,value] of Object.entries(values)){
  if(value>(d.records?.[key]||0))(d.records??={})[key]=value
 }
}
function achievementStats(d){
 const active=Object.keys(d.history).filter(day=>d.history[day]>0);
 let run=0,longest=0,previous=-2,bestDay=0,goals=0;
 // Day keys are non-negative integer indices, enumerated in date order.
 for(const key of active){
  const day=Number(key);
  run=day===previous+1?run+1:1;previous=day;
  longest=Math.max(longest,run);
  bestDay=Math.max(bestDay,d.history[key]);
  if(d.history[key]>=30)goals++
 }
 const r=d.records||{};
 return {
  placement:Number(d.marks.length===basics.length),
  packs:course.reduce((n,m,u)=>n+m.sets.filter((_,k)=>packCount(d,u,k)===5).length,0),
  modules:passed(d),cards:Object.keys(d.seen).length,phrases:Object.keys(d.solved).length,
  perfect:Object.values(d.quiz).filter(score=>score===3).length,
  personal:Math.max(r.personal||0,d.lex.filter(w=>w.manual).length),
  dictionary:Math.max(r.dictionary||0,d.lex.length),
  known:Math.max(r.known||0,d.lex.filter(w=>w.status===2).length),
  longest,bestDay,goals,days:active.length,xp:d.xp,round:r.round||0,written:r.written||0
 }
}
const awardGroups=[
 {label:'Курс',tone:'gold',items:[
  ['placement',1,'test','На старте','Пройди словарный тест из 20 слов.'],
  ['packs',1,'cards','Первая колода','Оцени все пять карточек одной колоды в уроке.'],
  ['modules',1,'book','Первый модуль','Заверши один модуль курса.'],
  ['modules',5,'chart','Полпути','Заверши пять модулей.'],
  ['cards',200,'shuffle','Двести карточек','Оцени 200 разных карточек в уроках.'],
  ['modules',10,'trophy','¡Bravo!','Заверши все десять модулей курса A1.']
 ]},
 {label:'Слова',tone:'green',items:[
  ['personal',1,'pencil','Свои слова','Добавь своё первое слово в словарь.'],
  ['personal',10,'dict','Мой разговорник','Собери в словаре десять своих слов.'],
  ['dictionary',20,'book','Словарный запас','Собери в словаре 20 слов из любых источников.'],
  ['dictionary',100,'compare','Сотня слов','Собери в словаре 100 слов.'],
  ['known',25,'check','Без подсказки','Отметь «Знаю» у 25 слов в словаре.'],
  ['known',100,'star','Всё помню','Отметь «Знаю» у 100 слов в словаре.']
 ]},
 {label:'Задания',tone:'lilac',items:[
  ['phrases',1,'talk','Первая фраза','Составь первое предложение на испанском.'],
  ['phrases',6,'wave','Диалог','Собери шесть разных предложений.'],
  ['phrases',30,'sun','Рассказчик','Собери 30 разных предложений.'],
  ['phrases',60,'trophy','¡Qué bien!','Собери все 60 предложений курса.'],
  ['perfect',1,'target','Три из трёх','Ответь верно на все три вопроса в тесте одного модуля.'],
  ['perfect',10,'test','Без ошибок','Пройди тесты всех десяти модулей с результатом 3 из 3.']
 ]},
 {label:'Ритм',tone:'coral',items:[
  ['bestDay',30,'target','Цель дня','Набери 30 XP за один день.'],
  ['longest',3,'fire','Три дня подряд','Получай XP три дня подряд.'],
  ['longest',7,'sun','Вся неделя','Получай XP семь дней подряд.'],
  ['longest',30,'moon','Месяц в ритме','Получай XP 30 дней подряд.'],
  ['goals',10,'check','Десять целей','Выполни дневную цель в 30 XP десять раз. Дни можно пропускать.'],
  ['days',50,'chart','50 дней с Sol','Занимайся и получай XP в течение 50 дней. Дни можно пропускать.']
 ]},
 {label:'Рекорды',tone:'blue',items:[
  ['round',10,'loop','Разминка','Оцени десять карточек за один раунд в режиме «Без конца».'],
  ['round',50,'repeat','Марафон','Оцени 50 карточек за один раунд в режиме «Без конца».'],
  ['written',5,'keyboard','Точный перевод','В режиме «Без конца» с первой попытки введи пять верных переводов подряд и оцени каждую карточку.'],
  ['xp',100,'bolt','Первые 100 XP','Набери 100 XP за все занятия.'],
  ['xp',500,'star','На высоте','Набери 500 XP за все занятия.'],
  ['xp',1000,'trophy','Тысяча XP','Набери 1 000 XP за все занятия.']
 ]}
];
function achievements(d){
 const totals=achievementStats(d);
 return awardGroups.flatMap(({items,tone},group)=>items.map(([metric,target,icon,title,goal])=>{
  const value=Math.min(totals[metric],target);
  return {id:metric+'-'+target,group,tone,metric,target,value,icon,title,goal,unlocked:value===target}
 }))
}
