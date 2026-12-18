'use strict';
// Each number is the original five-card set index. Display order may change,
// but card IDs, saved ratings, achievements and the server stay in sync.
const deckPlans = [
 [
  ['Приветствия и знакомство',0,4,5,6,7,8,9],
  ['В классе',1,10,11,12,13,30],
  ['Как проходит урок',29,14,2,22,23,26],
  ['Буквы и слова',15,16,17,18,19,24,25],
  ['Вопросы и просьбы',3,20,21,27,31,28]
 ],
 [
  ['Числа',14,15,1,16,17,18,19,20],
  ['Знакомство',0,4,7,3,49,8,9],
  ['Обращения и контакты',5,6,10,11,12,13,46],
  ['Страны и национальности',21,22,23,24,25,26,27,48],
  ['Профессии',2,28,29,30,31,32,33,34],
  ['Место работы',35,36,37,38,39,47],
  ['Досуг и культура',40,41,42,43,44,45]
 ],
 [
  ['Языки мира',0,1,4,5,11,29,37],
  ['На занятиях',6,7,8,9,10,41,43],
  ['Цели и планы',3,12,13,35,36,42],
  ['Свободное время',2,14,15,16,17,22,23],
  ['Книги и медиа',18,19,20,21,28],
  ['Путешествия',24,25,26,27,39],
  ['Общение и практика',30,31,32,33,34,38,40]
 ],
 [
  ['На карте мира',0,4,5,6,7,8,9,10,64],
  ['Природа и рельеф',1,2,11,12,13,38,65,67],
  ['Погода и календарь',3,14,15,16,17,18,19,20,21,22],
  ['Города и история',23,24,26,27,28,52,53,54,68],
  ['Испания и мир',32,33,34,35,36,37,39,40],
  ['Животные и ресурсы',41,42,43,44,45],
  ['Местные традиции',46,47,48,49,50,51],
  ['В поездке',29,30,31,55,56,57,58,66],
  ['Сравнения и описание',25,59,60,61,62,63]
 ],
 [
  ['Гардероб',0,1,4,5,6,7,8,11],
  ['Цвета и аксессуары',2,9,10,12,13,14,15],
  ['Материалы и стиль',16,17,18,19,20,21,41,42],
  ['В магазине',3,22,23,24,25,44,50],
  ['Цены и расчёт',26,27,28,46,47,48],
  ['Выбор и примерка',29,30,31,49,32,33,43,45],
  ['Багаж и поездки',34,35,36,37,38,39,40]
 ],
 [
  ['Родственники',0,1,4,5,6,7,8,9],
  ['История семьи',10,11,12,13,14,15,47],
  ['Внешность',17,18,19,20,44,45],
  ['Характер и чувства',2,21,22,23,24,43],
  ['Вкусы и увлечения',3,25,26,27,33,34],
  ['Музыка',28,29,30,31,32],
  ['Дружба и встречи',16,39,40,41,42,35,36,37,38,46]
 ],
 [
  ['Неделя и время',0,1,3,4,5,6,7,8,9,10],
  ['Повседневные дела',2,11,12,13,14,15,16,17,18,19],
  ['Привычки и здоровье',20,21,22,23,24,25,40,41],
  ['Люди и расписание',26,27,28,29,42,43],
  ['Встречи и планы',30,31,32,33,34],
  ['Особые дни',35,36,37,38,39]
 ],
 [
  ['В ресторане',0,1,2,3,4,43,45,46,49],
  ['Фрукты и овощи',8,9,10,11,12,13],
  ['Покупаем продукты',47,48,14,15,16,17,18,20,21],
  ['Напитки и десерты',5,25,26,27,44,28,29],
  ['Готовим дома',53,52,22,23,24,31,32,33],
  ['Блюда разных стран',19,34,35,36,37,38,39,40],
  ['Вкусы и предпочтения',6,7,30,41,42,50,51]
 ],
 [
  ['Улицы и ориентиры',0,1,4,5,6,7,41],
  ['Что есть в районе',8,9,10,11,12,13],
  ['Транспорт',2,14,15,16,17,40],
  ['Как пройти',3,18,19,20,21,38,39],
  ['Дом и окрестности',22,23,24,25,26,27,28],
  ['Выбираем город',29,30,31,32,33,34,35,36,37]
 ],
 [
  ['Умения и увлечения',0,1,4,5,6,7,8,9],
  ['Учёба и повседневные дела',10,11,12,13,20,21,22],
  ['Личные качества',14,15,16,17,18,19],
  ['Работа и профессии',23,24,25,26,27,44],
  ['Вместе за городом',28,29,30,31,32,33],
  ['События и поездки',3,34,35,36,37,38,45],
  ['Как рассказать об опыте',2,39,40,41,42,43]
 ]
];

const syllabus=course.map((m,u)=>{
 const topics=deckPlans[u].map(([title,...keys],index)=>({
  title,index,lessons:keys.map((k,i)=>({
   ...m.sets[k],k,topic:index,number:i+1,code:(index+1)+'.'+(i+1)
  }))
 }));
 const order=topics.flatMap(t=>t.lessons.map(l=>l.k));
 const byKey=new Map(topics.flatMap(t=>t.lessons.map(l=>[l.k,l])));
 return {topics,order,byKey}
});
const courseDecks=syllabus.reduce((sum,m)=>sum+m.topics.length,0);
const lessonCount=n=>n+' '+plural(n,'урок','урока','уроков');
const deckCount=n=>n+' '+plural(n,'колода','колоды','колод');
function topicProgress(d,u,topic){
 let studied=0,done=0,total=0;
 for(const {k,words} of topic.lessons){
  const n=packCount(d,u,k);
  studied+=n;total+=words.length;
  if(n===words.length)done++
 }
 return {studied,done,total,finished:done===topic.lessons.length}
}
function nextLesson(d,u,after=-1){
 const {topics,byKey}=syllabus[u],previous=byKey.get(after);
 const start=previous?.topic??0;
 // Finish earlier gaps in this deck before moving to another theme.
 for(let i=0;i<topics.length;i++){
  const t=topics[(start+i)%topics.length];
  const offset=i===0&&previous?previous.number:0;
  for(let j=0;j<t.lessons.length;j++){
   const lesson=t.lessons[(offset+j)%t.lessons.length];
   if(packCount(d,u,lesson.k)<lesson.words.length)return lesson.k
  }
 }
 return -1
}
function lessonCards(d,u,k){
 const mixed=k===-1,lesson=syllabus[u].byKey.get(k);
 const first=!mixed&&lesson.number===1;
 const last=!mixed&&lesson.number===syllabus[u].topics[lesson.topic].lessons.length;
 const words=shuffle(mixed?course[u].words:course[u].sets[k].words);
 // Rotate through the full module before the mixed practice starts repeating.
 words.sort((a,b)=>Number(!!d.seen[a.id])-Number(!!d.seen[b.id]));
 if(mixed)words.splice(10);
 // First recognition, then alternating recall, finally independent recall.
 return words.map((w,i)=>({
  w,reverse:mixed?(i+u)%2===0:!first&&(last||i%2===1)
 }))
}
