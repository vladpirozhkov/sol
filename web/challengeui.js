'use strict';

Object.assign(icons,{
 challengeInfo:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.7v.2" stroke-width="2.3"/>',
 challengeCalendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2"/>',
 challengeClock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 challengeList:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1"/>'
});

function challengeHero(){
 const {total,done,finished,newCount}=challengeView(db);
 const date=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'}).format(today()*86400000);
 const dateLabel=ico('challengeCalendar',16)+date;
 const clock=ico('challengeClock',16)+(finished?'Следующий — завтра в 00:00':'Обновление в 00:00');
 const head=btn('challengeHelp',ico('trophy',21)+'Ежедневный челлендж'+ico('challengeInfo',19),
  'challengeTitle','aria-label="Ежедневный челлендж. Как это работает?"');
 let title,detail,action;
 if(finished){
  title='<span class="challengeCheck">'+ico('check',16)+'</span>Пройдено';
  detail=done+' из '+total+' · +'+(2*done)+' XP';
  action=btn('challengeResult',ico('challengeList',17)+'Итоги','challengeButton');
 }else if(!total){
  title='Пока всё';
  detail='Нет слов на сегодня';
  action=btn('loop:0',ico('loop',18)+'Без конца','challengeButton');
 }else if(done){
  title=done+' из '+total;
  detail=bar(done/total);
  action=btn('challenge',ico('play',17)+'Продолжить','challengeButton resume');
 }else{
  title=wordCount(total);
  detail=newCount===total?'Все слова из курса':newCount===0?'Все из словаря':
   (total-newCount)+' из словаря · '+newCount+(newCount===1?' новое':' новых');
  action=btn('challenge',ico('play',17)+'Начать','challengeButton');
 }
 return '<section class="challengeDaily'+(finished?' complete':'')+'" aria-label="Ежедневный челлендж">'+
  '<div class="challengePanel"><div class="challengeArt" aria-hidden="true"></div>'+head+
  '<strong class="challengeCount">'+title+'</strong><div class="challengeDetail">'+detail+'</div>'+action+'</div>'+
  '<div class="challengeWhen"><span>'+dateLabel+'</span><span>'+clock+'</span></div></section>'
}

function challengeResults(){
 const {done,total,finished}=challengeView(db);
 if(!finished)return main(backLine('Челлендж','home')+challengeHero(),'narrow');
 const scores=ratings.map((r,i)=>'<div class="s'+i+'"><b>'+db.challenge.answers.filter(v=>v===i).length+'</b>'+r+'</div>').join('');
 const tomorrow=btn('cards',coin('challengeCalendar','rose')+
  '<span class="desc"><small>Следующий челлендж</small><strong>Завтра в 00:00</strong></span>'+ico('next',19),'row');
 return main(backLine('Итоги за сегодня','home',iconBtn('challengeHelp','challengeInfo','Как устроен челлендж'))+
  '<div class="challengeSuccess"><div class="challengeRest" aria-hidden="true"><span class="challengeCheck">'+ico('check',20)+'</span></div>'+
  '<h1 lang="es">¡Muy bien!</h1><p>Ежедневный челлендж пройден!</p><b>'+done+' из '+wordCount(total)+' · +'+(2*done)+' XP</b></div>'+
  '<div class="challengeScores">'+scores+'</div>'+tomorrow+
  '<p>На сегодня всё! До завтра можно заниматься в режиме «Без конца».</p>'+
  '<div>'+btn('home','На главную')+btn('loop:0',ico('loop',18)+'Без конца','simple')+'</div>','narrow challengeResults')
}

function challengeHelp(){
 const hints=['С завтрашнего дня. Интервал начнётся заново.','Через 3, 7, 14 и затем каждые 30 дней.','Слово останется в словаре, но больше не попадёт в челлендж.'];
 modal('Ежедневный челлендж',
  '<div class="challengeHelp"><h3>20 слов каждый день</h3>'+
  '<p>Начнём со слов из уроков и добавленных вручную со статусами «Учить» и «Повторить». Первыми идут те, что дольше всего ждут повторения.</p>'+
  '<p>Если слов меньше 20, добавим новые из курса. Если больше, остальные останутся в очереди.</p>'+
  '<h3>Когда слово вернётся</h3>'+
  ratings.map((r,i)=>'<div class="s'+i+'"><b>'+r+'</b><span>'+hints[i]+'</span></div>').join('')+
  '<p>Переводи в обе стороны. Можно сделать паузу и вернуться к той же карточке в течение дня.</p>'+
  '<p>Один челлендж в день. Новый набор откроется в 00:00 по твоему времени.</p></div>'+btn('close','Понятно'))
}
