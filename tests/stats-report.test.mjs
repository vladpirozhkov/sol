import test from 'node:test';
import assert from 'node:assert/strict';
import {formatStats} from '../supabase/functions/sol-api/stats.mjs';

const counts={launch:3,session:5,course:1,lesson_start:2,lesson_finish:1,phrase_finish:1,word_open:2};
const row={code:'a1f02e38',activeDays:2,counts};
const base={
 registered:3,days:7,page:1,active:1,today:1,week:1,month:3,newUsers:0,totals:counts,rows:[row]
};

test('The report shows usage, normalizes codes, omits zero metrics and never infers an error rate',()=>{
 const before=structuredClone(base);
 const report=formatStats(base);
 assert.deepEqual(base,before);
 assert.match(report,/Всего профилей — 3/);
 assert.match(report,/Активных сегодня 1 · за 7 дней 1 · за 30 дней 3/);
 assert.match(report,/Активных за период 1 · впервые в статистике 0/);
 assert.match(report,/A1F02E38 · активных дней 2/);
 for(const label of ['Запуски 3 · Сессии 5','Уроки 2\/1 · Фразы 0\/1','Слово дня · открытия 2']){
  assert.equal(report.split(label).length,3);
 }
 assert(!/ошиб|%|без конца|сохранения|подсказки|входной тест|тест модуля|дальше|назад/i.test(report));
});

test('After rollout, no new events does not imply zero registered accounts',()=>{
 const empty=formatStats({...base,registered:14,days:1,active:0,today:0,totals:{},rows:[]});
 assert.match(empty,/Всего профилей — 14/);
 assert.match(empty,/действий пока нет/);
 assert.match(empty,/момента запуска аналитики/);
 assert(!empty.includes('A1F02E38'));
});

test('Navigation preserves the period and handles requests past the last page',()=>{
 const middle=formatStats({...base,days:30,page:2,active:19});
 assert.match(middle,/стр. 2 из 4/);
 assert.match(middle,/Назад \/stats 30d 1 · Дальше \/stats 30d 3/);
 const end=formatStats({...base,days:30,page:5,active:19,rows:[]});
 assert.match(end,/Последняя страница — \/stats 30d 4/);
 assert(!end.includes('A1F02E38'));
});

test('Unexpected metadata, labels and non-numeric payloads are never printed',()=>{
 const attack='<a href="x">private</a> /start';
 const dirty={...counts,username:attack,chat_id:9344555666,lex:[attack]};
 const result=formatStats({...base,secret:attack,totals:dirty,rows:[{...row,name:attack,counts:dirty}]});
 assert.equal(result,formatStats(base));
 for(const payload of [
  {rows:[{...row,code:attack}]},{page:-1},{days:14},{rows:[{...row,activeDays:8}]},
  {rows:[{...row,counts:{word_open:attack}}]},{totals:{lesson_start:-1}},
  {rows:[{}]},{rows:Array(6).fill(row)},{registered:'123'},{active:Infinity},{newUsers:0.1},
  {totals:{session:[1]}},{rows:[{...row,counts:{dictionary:NaN}}]}
 ])assert.throws(()=>formatStats({...base,...payload}),/invalid_stats_report/);
});

test('Each metric appears in both totals and details, safely within a single Telegram message',()=>{
 const events='launch session course lesson_start lesson_finish loop_start loop_card dictionary add_word phrase_start phrase_finish hint quiz_start quiz_finish placement_start placement_finish word_open word_save audio examples awards'.split(' ');
 for(const n of [1,999999,99999999999,Number.MAX_SAFE_INTEGER]){
  const all=Object.fromEntries(events.map(e=>[e,n]));
  const rows=Array.from({length:5},(_,i)=>({code:'ABCDEF0'+i,activeDays:30,counts:all}));
  const full=formatStats({days:30,page:99,active:1000,registered:1000,week:1000,month:1000,today:1000,newUsers:1000,totals:all,rows});
  assert(full.length<4000);
  for(const name of ['Запуски','Сессии','курс','словарь','достижения','вручную','Уроки',
      'Входной тест','Тест модуля','Фразы','Подсказки','Озвучка','Смена примера','Без конца','карточки','Слово дня','сохранения']){
   assert.equal(full.split(name).length,7,name);
  }
  assert(full.includes('ABCDEF04'));
 }
});
