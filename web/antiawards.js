'use strict';
// Temporary prompts are derived from current progress, never awarded or saved.
function antiAchievements(d,day=today()){
 // Exclude both the last study day and today. Opening the app alone earns no XP.
 let last=null;
 for(const [date,xp] of Object.entries(d.history)){
  if(xp>0&&Number(date)<=day&&(last===null||Number(date)>last))last=Number(date)
 }
 const missed=last===null?0:Math.max(0,day-last-1);
 const review=d.lex.filter(w=>w.status===1).length;
 let drafts=0,closest=null;
 course.forEach((m,unit)=>m.sets.forEach((set,k)=>{
  const seen=packCount(d,unit,k);
  if(seen===0||seen===set.words.length)return;
  drafts++;
  const left=set.words.length-seen;
  if(!closest||left<closest.left)closest={unit,k,left}
 }));
 // Only finished quizzes have a score, including attempts with zero correct answers.
 const retake=course.findIndex((_,u)=>d.quiz[u]===0||d.quiz[u]===1);
 return [
  {id:'siesta',title:'Сиеста',icon:'moon',active:missed>=2&&missed<7,
   goal:'От 2 до 6 полных дней без XP.',fix:'Оцени одну карточку, чтобы снова получить XP.',cta:'Размяться'},
  {id:'vacation',title:'Каникулы',icon:'wave',active:missed>=7,
   goal:'Неделя или дольше без XP.',fix:'Вернись к занятиям и получи XP хотя бы за одну карточку.',cta:'Вернуться к карточкам'},
  {id:'manana',title:'Mañana',icon:'repeat',active:review>=10,
   goal:'10 и более слов с отметкой «Повторить».',fix:'Разбери очередь, пока в ней не останется меньше 10 слов.',cta:'Повторить слова · '+review},
  {id:'drafts',title:'Вечный черновик',icon:'pencil',active:drafts>=3,...closest,
   goal:'Три и более незаконченных урока.',fix:'Заверши начатые уроки, чтобы осталось не больше двух.',cta:'Продолжить урок'},
  {id:'retake',title:'Пересдача',icon:'test',active:retake!==-1,unit:retake,
   goal:'Лучший результат в тесте модуля ниже 2 из 3.',fix:'Ответь верно хотя бы на два вопроса в каждом таком тесте.',cta:'Пересдать тест · Модуль '+retake}
 ]
}
