'use strict';
const $=s=>document.querySelector(s);
let db=fresh(false),persisted=true,loaded=false;
const reminders=inTelegram?solReminders({
 raw:launchRaw,endpoint:SOL_CONFIG.endpoint,telegram:tg,onChange:paintReminder
}):null;
const usage=inTelegram&&typeof solUsage==='function'?solUsage({raw:launchRaw,endpoint:SOL_CONFIG.endpoint}):null;
const sync=solSync({
 raw:launchRaw,endpoint:SOL_CONFIG.endpoint,
 storage:{getItem:key=>localStorage.getItem(key),setItem:(key,v)=>localStorage.setItem(key,v)},
 onState:applyState,onStatus(status){
  syncStatus(status);
  reminders?.onSync(status);
  usage?.onSync(status,!!dailyWord,!!practiceLink)
 }
});
// A Telegram button can select a public course card, never a profile or a saved word.
function linkedWord(search){
 const ids=new URLSearchParams(search).getAll('word');
 if(ids.length===1&&/^m[0-9]-(0|[1-9][0-9]{0,2})$/.test(ids[0]))return byId.get(ids[0])
}
const dailyWord=linkedWord(location.search);
const practiceLink=dailyWord&&new URLSearchParams(location.search).getAll('practice').join(',')==='1';
const warmupLink=!dailyWord&&new URLSearchParams(location.search).getAll('warmup').join(',')==='1';
let screen=dailyWord?'daily':'home',unit=current(db),from='home',cardsFilter=-1,dictFilter=0,query='',toastTimer;
let detailExit='dict';
let awardGroup=0,unlocked=new Set(),dictPage=0,dictScroll=0,chartScroll=0;
let deck,task,quiz,summary,testChoice=null,typed=false,testText='',backTest='cards',selectedWord=null,editId=null;
const nav=[['home','Сегодня'],['cards','Карточки'],['book','Курс'],['dict','Словарь'],['chart','Прогресс']];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(a,label,cls='primary',attrs='')=>'<button type="button" data-do="'+a+'" class="'+cls+'" '+attrs+'>'+label+'</button>';
const iconBtn=(a,i,label,cls='round')=>btn(a,ico(i,21),cls,'aria-label="'+label+'" title="'+label+'"');
const bar=n=>'<div class="bar"><i style="width:'+Math.max(0,Math.min(n,1))*100+'%"></i></div>';
const line=(a,b,cls='')=>'<div class="line '+cls+'">'+a+b+'</div>';
const heading=(a,b='')=>line('<h1>'+a+'</h1>',b,'heading');
const section=(a,b='')=>line('<h2>'+a+'</h2>',b,'section');
const tag=(text,cls='')=>'<span class="tag '+cls+'">'+text+'</span>';
const desc=(title,sub)=>'<span class="desc"><strong>'+title+'</strong>'+(sub?'<small>'+sub+'</small>':'')+'</span>';
const row=(a,icon,title,sub,end=ico('next',19),cls='')=>btn(a,icon+desc(title,sub)+end,'row '+cls);
const coin=(id,kind='')=>'<span class="coin '+kind+'">'+ico(id,23)+'</span>';
const segment=(labels,a,n)=>'<div class="segment">'+labels.map((v,i)=>btn(a+':'+i,v,n===i?'active':'','aria-pressed="'+(n===i)+'"')).join('')+'</div>';
const numbers=(a)=>'<div class="numbers">'+ratings.map((txt,i)=>btn(a+':'+i,'<b>'+group(i).length+'</b>'+txt,'s'+i)).join('')+'</div>';
const group=f=>basics.filter(w=>db.marks.length&&(f===-1||db.marks[w.base]===f||f===3&&db.marks[w.base]!==2));
const dayXP=()=>db.history[today()]||0;
const turns=(num,total)=>'<div class="counter">'+bar(num/total)+'<b>'+num+' из '+total+'</b></div>';
const backLine=(title,action,extra='')=>'<div class="backline">'+iconBtn(action,'back','Назад')+'<b>'+esc(title)+'</b>'+(extra||'<span></span>')+'</div>';
const plate=(body,cls='')=>'<section class="plate '+cls+'">'+body+'</section>';
const main=(body,cls='')=>'<main class="wrap '+cls+'">'+body+'</main>';
function notify(txt,award=false){
 const el=$('#notice');el.textContent=txt;el.classList.toggle('prize',award);
 if(award)el.insertAdjacentHTML('afterbegin',ico('trophy',21));
 el.classList.add('visible');clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>el.classList.remove('visible'),award?2900:txt.startsWith('+')?1150:2500)
}
function trackAwards(celebrate){
 const earned=achievements(db).filter(a=>a.unlocked);
 const added=earned.filter(a=>!unlocked.has(a.id));
 unlocked=new Set(earned.map(a=>a.id));
 if(!celebrate||!added.length)return;
 // Render and ordinary XP notifications finish in this turn, then show one
 // reward even when several milestones fell on the same answer.
 queueMicrotask(()=>{
  const label=added.length===1?'Открыто достижение «'+added[0].title+'»': 'Новые достижения · '+added.map(a=>a.title).join(' · ');
  notify(label,true);
  if(inTelegram&&uiVersion('6.1'))tgRun(()=>tg.HapticFeedback.notificationOccurred('success'))
 })
}
function save(){
 rememberBests(db);
 persisted=sync.save(db);
 if(persisted)trackAwards(true)
}
function header(){
 const menu=nav.map(([id,title])=>btn(id,ico(id,21)+title,screen===id?'active':'',screen===id?'aria-current="page"':'')).join('');
 return '<header><div class="wrap">'+btn('home',logo(),'logo','aria-label="Sol — на главную"')+
 '<nav>'+menu+'</nav><div class="stats">'+btn('chart',ico('fire',22)+streak(db),'streak','aria-label="Серия '+dayCount(streak(db))+'"')+btn('chart',ico('bolt',21)+db.xp+' XP','total')+'</div></div></header>'
}
function goal(){
 const t=today(),data=Array.from({length:7},(_,i)=>t-6+i);
 return plate(line('<h2>'+(screen==='home'?'Опыт за сегодня':dayXP()>=30?'Цель достигнута!':'Цель на день')+'</h2>','<b class="xp">'+dayXP()+' / 30 XP</b>')+
 '<div class="track">'+bar(dayXP()/30)+ico('star',30)+'</div><div class="calendar">'+
 line('<b>Последние 7 дней</b>','<span>'+ico('fire',19)+dayCount(streak(db))+' подряд</span>')+
 '<div class="days">'+data.map(d=>'<div class="'+(d===t?'now':'')+'"><span title="'+(db.history[d]||0)+' XP" class="'+(db.history[d]?'met':'')+'">'+(db.history[d]?ico('check',20):'·')+'</span>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][(d+3)%7]+'</div>').join('')+'</div></div>','goal')
}
function practice(a,art,title,subtitle){
 return btn(a,'<span class="illustration">'+sticker(art)+'</span>'+desc(title,subtitle)+ico('next',20),'practice '+art)
}
function home(){
 const u=current(db),mo=course[u],hero=challengeHero();
 return main(heading('¡Hola'+(sync.name?', '+esc(Array.from(sync.name.trim().split(/\s+/)[0]).slice(0,14).join('')):'')+'!',tag('Испанский · A1','leveltag'))+
 (!inTelegram&&botURL?'<a class="tgJoin" href="'+botURL+'" rel="noreferrer">Открыть в Telegram и сохранять прогресс '+ico('next',17)+'</a>':'')+
 '<div class="overview">'+hero+goal()+'</div>'+
 section('Практика')+
 '<div class="practicegrid">'+practice('unit:'+u,'book',mo.title,'Модуль '+u+' · '+mo.ru)+practice('phrases:'+u,'talk','Составь фразу','Модуль '+u+' · '+countSolved(db,u)+' из 6')+practice('loop:0','loop','Без конца','Карточки · ES ⇄ RU')+'</div>','dashboard')
}
function book(){
 return main(heading('Курс',tag('A1','leveltag'))+
 plate(line('<div><h2>Aula Internacional Plus 1</h2><p>'+deckCount(courseDecks)+' · '+lessonCount(courseLessons)+' · '+courseCards+' '+plural(courseCards,'карточка','карточки','карточек')+'</p></div>','<b>'+passed(db)+' из '+course.length+'</b>')+bar(passed(db)/course.length),'overviewCourse')+
 levels.map((text,l)=>section(text,tag('Этап '+(l+1)))+'<div class="modulegrid">'+course.map((m,u)=>{
  if(level(u)!==l)return '';
  const finished=complete(db,u),status=finished?'Пройден':Math.floor(100*doneParts(db,u)/(m.sets.length+2))+'%';
  return row('unit:'+u,'<span class="serial">'+(finished?ico('check'):u)+'</span>',m.title,m.ru+' · '+wordCount(m.words.length),tag(status)+ico('next',18),finished?'finished':u===current(db)?'current':'')
 }).join('')+'</div>').join(''),'course')
}
let lessonTab=0,lessonQuery='',lessonPage=0,topicIndex=0,topicPage=0,unitScroll=0;
// Keep short lists on one page. Balance longer lists so the last page
// doesn't contain just a single lesson.
const pageSpan=n=>n<=6?n:Math.ceil(n/2);
function openUnit(u){
 unit=u;lessonTab=0;lessonQuery='';unitScroll=0;
 const {topics,byKey}=syllabus[unit];
 lessonPage=Math.floor((byKey.get(nextLesson(db,unit))?.topic??0)/pageSpan(topics.length));
 go('unit')
}
function pageControls(page,total,size,action,label){
 const pages=Math.ceil(total/size);
 if(pages<2)return '';
 const start=page*size;
 const ranges=Array.from({length:pages},(_,i)=>{
  const begin=i*size,end=Math.min(total,begin+size);
  return '<option value="'+i+'"'+(i===page?' selected':'')+'>'+(begin+1)+'–'+end+' · '+esc(label(begin))+'</option>'
 }).join('');
 return '<div class="pager lessonPager">'+
  btn(action+':'+(page-1),ico('back',19),'round','aria-label="Предыдущая страница" '+(page?'':'disabled'))+
  '<label class="jump">'+(start+1)+'–'+Math.min(start+size,total)+' из '+total+ico('down',15)+
   '<select id="jump" data-action="'+action+'" aria-label="Перейти на страницу">'+ranges+'</select></label>'+
  btn(action+':'+(page+1),ico('next',19),'round','aria-label="Следующая страница" '+(page===pages-1?'disabled':''))+'</div>'
}
const lessonSearch=()=>/^\d+\.\d+$/.test(lessonQuery.trim())?lessonQuery.trim():folded(lessonQuery);
function matchesWord(w,q){
 return [w.es,w.ru,...(w.accept||[])].some(s=>folded(s).includes(q))
}
function lessonHit(lesson,q){
 if(!q)return '';
 if(q.includes('.'))return lesson.code===q?lesson.title:'';
 const w=lesson.words.find(w=>matchesWord(w,q));
 if(w)return w.es+' · '+w.ru;
 return folded(lesson.title).includes(q)?lesson.title:''
}
function topicHit(topic,q){
 if(!q||folded(topic.title).includes(q))return null;
 return topic.lessons.find(l=>lessonHit(l,q))
}
function lessonList(){
 const m=course[unit],q=lessonSearch(),{topics}=syllabus[unit];
 const found=(lessonTab?m.words:topics).flatMap((entry,i)=>{
  const hit=!q||(lessonTab?matchesWord(entry,q):folded(entry.title).includes(q)||topicHit(entry,q));
  return hit?[i]:[]
 });
 if(!found.length)return '<p class="empty">Ничего не нашлось. Попробуй другое слово.</p>';
 const size=lessonTab?10:pageSpan(found.length);
 lessonPage=Math.max(0,Math.min(Math.ceil(found.length/size)-1,lessonPage));
 const start=size*lessonPage,next=syllabus[unit].byKey.get(nextLesson(db,unit));
 const list=found.slice(start,start+size).map(i=>{
  if(lessonTab){
   const w=m.words[i];
   return wordRow(w,'inspect:'+i,dictionaryEntry(db,w.es)?.status)
  }
  const t=topics[i],progress=topicProgress(db,unit,t),hit=topicHit(t,q);
  const preview=hit?lessonHit(hit,q):lessonCount(t.lessons.length)+' · '+wordCount(progress.total);
  const status=progress.finished?'finished':!q&&next?.topic===i?'current':'';
  return row('topic:'+i,'<span class="coin '+(progress.finished?'mint':'sun')+'">'+
   (progress.finished?ico('check',22):i+1)+'</span>',esc(t.title),esc(preview),
   tag(hit?hit.code:progress.done+' / '+t.lessons.length)+ico('next',16),status)
 }).join('');
 const pager=pageControls(lessonPage,found.length,size,'lessonpage',index=>
  lessonTab?m.words[found[index]].es:topics[found[index]].title);
 return pager+'<div class="'+(lessonTab?'glossary lessonWords':'stack')+'">'+list+'</div>'
}
function openTopic(i){
 unitScroll=$('.view').scrollTop;
 topicIndex=i;
 const t=syllabus[unit].topics[i];
 const focus=topicHit(t,lessonSearch())||t.lessons.find(l=>packCount(db,unit,l.k)<l.words.length);
 topicPage=Math.floor(((focus?.number||1)-1)/pageSpan(t.lessons.length));
 go('topic')
}
function topicScreen(){
 const t=syllabus[unit].topics[topicIndex],lessons=t.lessons,progress=topicProgress(db,unit,t);
 const size=pageSpan(lessons.length),start=topicPage*size,q=lessonSearch();
 const focus=topicHit(t,q)||lessons.find(l=>packCount(db,unit,l.k)<l.words.length);
 const rows=lessons.slice(start,start+size).map(l=>{
  const n=packCount(db,unit,l.k),done=n===l.words.length,hit=lessonHit(l,q);
  return row('set:'+l.k,'<span class="coin '+(done?'mint':l===focus?'sun':'')+'">'+l.code+'</span>',
   'Урок '+l.number,esc(hit||l.title),done?coin('check','mint'):tag(n+' / '+l.words.length)+ico('next',16),
   done?'finished':l===focus?'current':'')
 }).join('');
 return main(backLine('Модуль '+unit+' · Колода '+(topicIndex+1),'unitpage')+
  '<div class="topicHeading"><h1>'+esc(t.title)+'</h1>'+
  line('<b>Уроки · '+progress.done+' из '+lessons.length+'</b>',tag(wordCount(progress.total)))+
  bar(progress.studied/progress.total)+'</div>'+
  pageControls(topicPage,lessons.length,size,'topicpage',i=>lessons[i].title)+
  '<div class="stack">'+rows+'</div>','narrow topicScreen')
}
function startLesson(k){
 if(k===-1){
  startDeck(lessonCards(db,unit,k),'set','Микс из 10','unit',{k});return
 }
 const {topics,byKey}=syllabus[unit],lesson=byKey.get(k);
 if(screen==='summary'&&(deck.k===-1||topicIndex!==lesson.topic)){
  lessonTab=0;lessonQuery='';unitScroll=0;
  lessonPage=Math.floor(lesson.topic/pageSpan(topics.length))
 }
 topicIndex=lesson.topic;
 topicPage=Math.floor((lesson.number-1)/pageSpan(topics[topicIndex].lessons.length));
 startDeck(lessonCards(db,unit,k),'set',lesson.code+' · '+lesson.title,'topic',{k})
}
function unitPage(){
 const m=course[unit],q=db.quiz[unit]||0,ph=countSolved(db,unit);
 const seen=m.words.filter(w=>db.seen[w.id]).length,parts=doneParts(db,unit),steps=m.sets.length+2;
 const old=db.legacy.includes(unit)&&parts<steps;
 return main(backLine('Модуль '+unit,'unitback')+heading(m.title,tag('A1 · '+(level(unit)+1),'leveltag'))+
 '<p class="lede">'+m.goal+'</p>'+
 '<div class="unitgrid"><div class="training">'+
 line('<b>Карточки · '+seen+' из '+m.words.length+'</b>',btn('set:-1',ico('shuffle',18)+'Микс из 10','mini'),'lessonCount')+
 bar(seen/m.words.length)+
 segment(['Колоды · '+syllabus[unit].topics.length,'Слова · '+m.words.length],'lessontab',lessonTab)+
 '<label class="search">'+ico('search',19)+'<input id="lessonQuery" type="search" placeholder="'+(lessonTab?'Поиск по словам и переводам':'Найти тему или слово')+'" aria-label="Поиск по модулю" value="'+esc(lessonQuery)+'"></label>'+
 '<div id="lessonList">'+lessonList()+'</div></div>'+
 '<div>'+section('Закрепление',tag(parts+' из '+steps+' шагов'))+'<div class="stack">'+
 row('phrases:'+unit,coin('talk','rose'),'Составь фразу','Из слов на испанском',tag(ph+' / '+m.phrases.length)+ico('next',16),ph===m.phrases.length?'finished':'')+
 row('quiz',coin('test','mint'),'Проверь себя','Нужно 2 верных ответа из 3',tag(q+' / 3')+ico('next',16),q>=2?'finished':'')+'</div>'+
 '<p class="foot">'+(old?'Ранее пройденный модуль уже зачтён. Новые уроки можно пройти в своём темпе.':'Чтобы завершить модуль, пройди все уроки, собери фразы и сдай тест.')+'</p>'+
 '<div class="tip"><b>'+ico('bulb',19)+'Подсказка</b><p>'+m.tip+'</p></div>'+
 (complete(db,unit)&&unit<course.length-1?btn('unit:'+(unit+1),'Следующий модуль','secondary'):'')+
 '<p class="foot">Aula Internacional Plus 1 · стр. '+m.pages+'</p></div></div>','lesson')
}
function wordRow(w,action,n){
 return row(action,'',esc(w.es),esc(w.ru),(n!=null?tag(ratings[n],'s'+n):'')+ico('next',17),'word')
}
function cards(){
 const tested=db.marks.length>0;
 const {done,total,finished}=challengeView(db);
 return main(heading('Карточки',btn('test',ico('test',18)+(db.attempt.length?'Продолжить тест':'Пройти тест'),'mini'))+
 (total?row(finished?'challengeResult':'challenge',coin('trophy','rose'),'Ежедневный челлендж',finished?'Пройдено · Итоги':done?'Продолжить · '+done+' из '+total:wordCount(total)+' на сегодня'):'')+
 '<div class="practicegrid">'+practice('loop:0','loop','Без конца','Карточки · ES ⇄ RU')+practice('book','book','По урокам',deckCount(courseDecks)+' · '+lessonCount(courseLessons))+practice('phrases:'+current(db),'talk','Составь фразу','Изучаем предложения')+'</div>'+
 (tested?section('Слова из теста',btn('learn:'+(cardsFilter===-1?(group(3).length?3:-1):cardsFilter),ico('play',14)+'Тренировать','mini',''+(group(cardsFilter).length?'':'disabled')))+
 segment(['Все 20',...ratings.map((t,n)=>t+' '+group(n).length)],'filter',cardsFilter+1)+
 '<div class="glossary">'+(group(cardsFilter).map(w=>wordRow(w,'one:'+w.base,db.marks[w.base])).join('')||'<p class="empty">Здесь пока нет слов.</p>')+'</div>':
 section('Проверим словарный запас?')+'<p class="lede">Пройди тест из 20 слов. Слова для повторения попадут в челлендж. Можно выбрать вариант или ввести перевод.</p>'+btn('test',db.attempt.length?'Продолжить':'Начать тест')),'collection')
}
function progress(){
 const cardsDone=Object.keys(db.seen).length;
 return main(heading('Прогресс',iconBtn('settings','gear','Настройки'))+syncInfo()+
 awardPreview()+antiPreview()+
 '<div class="metrics">'+goal()+plate('<h2>Мои результаты</h2><div class="results">'+
 [['book','Модулей',passed(db)+' / 10'],['cards','Карточек курса',cardsDone+' / '+courseCards],['talk','Фраз собрано',Object.keys(db.solved).length+' / 60'],['dict','В словаре',db.lex.length]].map(([id,txt,num])=>line('<span>'+ico(id,18)+txt+'</span>','<b>'+num+'</b>')).join('')+'</div>','totalbox')+'</div>'+
 section('Словарный тест',btn('test',db.attempt.length?'Продолжить':'Пройти тест','mini'))+(db.marks.length?numbers('see'):'<p class="lede">Узнай, какие из 20 базовых слов пора повторить.</p>')+
 '<p class="foot">Карточка даёт 2 XP, собранная фраза и верный ответ в тесте модуля дают по 5 XP. За каждое задание баллы начисляются раз в день. Занимайся каждый день, чтобы сохранить серию.</p>','progress')
}
function awardPreview(){
 const all=achievements(db),count=all.filter(a=>a.unlocked).length;
 return btn('awards','<span class="cup">'+ico('trophy',29)+'</span><span class="shelfInfo">'+
 '<span class="line"><strong>Достижения</strong><b>'+count+' из '+all.length+'</b></span>'+
 bar(count/all.length)+'</span>'+ico('next',21),'shelf')
}
function antiPreview(){
 const count=antiAchievements(db).filter(a=>a.active).length;
 return btn('anti',coin('moon','lilac')+'<strong>Антиачивки</strong><b>Активно · '+count+'</b>'+ico('next',21),'antiPreview')
}
function antiGallery(){
 const list=antiAchievements(db).sort((a,b)=>Number(b.active)-Number(a.active));
 return main(backLine('Антиачивки','chartback')+
 '<p class="antiIntro">Любую антиачивку можно снять. Все XP и награды остаются у тебя.</p>'+
 '<div class="stack">'+list.map(a=>plate(
  line(coin(a.icon,a.active?'lilac':'')+'<h3>'+a.title+'</h3>',tag(a.active?'Активна':'Неактивна'))+
  '<p>'+a.goal+' '+a.fix+'</p>'+
  (a.active?btn('recover:'+a.id,a.cta+ico('next',17),'mini'):''),
  'antiCard'+(a.active?' pending':''))).join('')+'</div>','narrow')
}
function recover(id){
 if(screen!=='anti')return;
 const a=antiAchievements(db).find(item=>item.id===id&&item.active);
 if(!a)return render(true);
 if(id==='siesta'||id==='vacation')return startLoop(0);
 if(id==='manana'){
  query='';dictFilter=3;dictPage=0;
  return startLoop(4)
 }
 from='anti';openUnit(a.unit);
 if(id==='retake')return act('quiz');
 startLesson(a.k);deck.exit='anti'
}
function medal(a){
 return '<span class="medal '+a.tone+(a.unlocked?' won':'')+'">'+ico(a.icon,28)+
 (a.unlocked?'<span>'+ico('check',14)+'</span>':'')+'</span>'
}
function awards(){
 const all=achievements(db),count=all.filter(a=>a.unlocked).length;
 const list=all.filter(a=>a.group===awardGroup);
 return main(backLine('Достижения','chartback')+
 '<div class="awardHero"><div><b>'+(count===all.length?'Вся коллекция собрана!':'В коллекции')+'</b>'+
 '<strong>'+count+' из '+all.length+'</strong>'+bar(count/all.length)+'</div>'+
 '<span class="bigCup">'+ico('trophy',52)+ico('star',25)+ico('star',18)+'</span></div>'+
 segment(awardGroups.map(g=>g.label),'awardgroup',awardGroup)+
 '<div class="awards">'+list.map(a=>btn('award:'+a.id,medal(a)+
 '<span class="awardText"><strong>'+a.title+'</strong><small>'+(a.unlocked?'Получено':a.value+' из '+a.target)+'</small></span>'+
 (a.unlocked?'':bar(a.value/a.target)),'awardTile'+(a.unlocked?' got':''),
 'aria-label="'+esc(a.title+'. '+a.goal+' '+(a.unlocked?'Получено':a.value+' из '+a.target))+'"')).join('')+'</div>'+
 '<p class="foot">Нажми на награду, чтобы узнать условия.</p>','gallery')
}
function showAward(id){
 const a=achievements(db).find(item=>item.id===id);
 if(!a)return;
 modal(a.title,'<div class="awardInfo">'+medal(a)+'<p>'+a.goal+'</p>'+
 (a.unlocked?'<strong>'+ico('check',18)+'Награда получена</strong>':bar(a.value/a.target)+'<b>'+a.value+' из '+a.target+'</b>')+'</div>'+
 btn('close','Понятно',a.unlocked?'secondary':'primary'))
}
function filtered(){
 const q=folded(query);
 return db.lex.filter(w=>[true,w.origins.some(k=>k.startsWith('u')),w.manual,w.status===1][dictFilter]&&(!q||[w.es,w.ru].some(v=>folded(v).includes(q)))).reverse()
}
const pageSize=12;
function wordList(){
 const list=filtered();
 if(!list.length)return '<div class="empty">'+(query?'Ничего не нашлось. Попробуй другое слово.':[
 'Когда оценишь карточку, слово появится здесь. Можно добавить и свои слова.',
 'Оцени карточки в уроке, чтобы добавить их сюда.',
 'Добавь слово на испанском и его перевод.',
 'У тебя пока нет слов на повторение.'][dictFilter])+'</div>';
 const pages=Math.ceil(list.length/pageSize);
 dictPage=Math.min(Math.max(0,dictPage),pages-1);
 const start=dictPage*pageSize;
 const pager=pages<=1?'':'<div class="pager">'+
 btn('page:'+(dictPage-1),ico('back',19),'round','aria-label="Предыдущая страница" '+(dictPage?'':'disabled'))+
 '<span>'+(dictPage+1)+' из '+pages+'</span>'+
 btn('page:'+(dictPage+1),ico('next',19),'round','aria-label="Следующая страница" '+(dictPage===pages-1?'disabled':''))+'</div>';
 return line('<b>'+wordCount(list.length)+'</b>',btn('loop:4',ico('loop',21)+'Тренировать','link'),'dictcount')+
 '<div class="glossary">'+list.slice(start,start+pageSize).map(w=>wordRow(w,'detail:'+w.id,w.status)).join('')+'</div>'+pager
}
function dictionary(){
 return main(heading('Словарь',btn('new',ico('plus',18)+'Добавить','mini add'))+
 '<label class="search">'+ico('search',20)+'<input id="query" type="search" placeholder="Поиск на испанском или русском" aria-label="Поиск в словаре" value="'+esc(query)+'"></label>'+
 segment(['Все','Из курса','Свои','Повторить'],'dictfilter',dictFilter)+'<div id="found">'+wordList()+'</div>','dictionary')
}
const subjects=[
 ['yo/я'],['tú/ты'],['él/он','ella/она','usted/Вы'],
 ['nosotros/мы'],['vosotros/вы'],['ellos/они','ellas/они','ustedes/вы']
];
function conjugation(w){
 if(!w.forms)return w.es==='mañana'?'<p class="foot">Mañana — завтра. La mañana с артиклем — утро.</p>':'';
 return '<div class="forms"><h3>Presente</h3>'+w.forms.map((s,i)=>line(
  '<small>'+subjects[i].map(pair=>'<span>'+pair+'</span>').join(' · ')+'</small>','<b lang="es">'+esc(s)+'</b>')).join('')+'</div>'
}
// A dictionary entry keeps its original example, even after an offline merge.
// Resolve the other examples by meaning, never by a user-controlled ID alone.
const examplesByWord=new Map();
for(const w of allWords){
 const key=clean(w.es);
 if(!examplesByWord.has(key))examplesByWord.set(key,[]);
 examplesByWord.get(key).push(w)
}
function cardExamples(w){
 const items=[];
 function add(es,ru){
  if(es&&ru&&items.length<3&&!items.some(pair=>same(pair[0],es)))items.push([es,ru])
 }
 add(w.ex,w.tr);
 for(const pair of w.extraExamples||[])add(...pair);
 const known=byId.get(w.id);
 const options=known?[known]:(examplesByWord.get(clean(w.es))||[]).filter(v=>same(v.ru,w.ru));
 const entry=options.find(v=>v.ex===w.ex)||options[0];
 if(entry){
  add(entry.ex,entry.tr);
  for(const pair of extraExamples[entry.id]||[])add(...pair)
 }
 return items
}
function exampleNav(pairs,index){
 if(pairs.length<2)return '';
 return '<div class="exampleNav">'+iconBtn('example:-1','back','Предыдущий пример')+
  '<span aria-live="polite">Пример '+(index+1)+' из '+pairs.length+'</span>'+
  iconBtn('example:1','next','Следующий пример')+'</div>'
}
function wordDetails(w,action=''){
 return '<div class="worddetail"><h1 lang="es">'+esc(w.es)+'</h1><h2>'+esc(w.ru)+'</h2>'+action+
 cardExamples(w).map(([es,ru])=>'<div class="wordExample"><p lang="es">'+esc(es)+'</p><p>'+esc(ru)+'</p></div>').join('')+'</div>'+conjugation(w)
}
function daily(){
 const w=dailyWord,saved=dictionaryEntry(db,w.es);
 const action=saved?btn('practiceDaily',ico('talk',19)+'Составить предложение','primary wide')+
  btn('detail:'+saved.id,ico('check',19)+'В словаре'+ico('next',17),'secondary wide'):
  btn('saveDaily',ico('plus',19)+'Добавить в словарь','primary wide');
 return main(backLine('Слово дня','home')+
  plate(line(tag(ico('sun',17)+'Модуль '+w.u,'leveltag'),iconBtn('hearDaily','sound','Прослушать'))+
   wordDetails(w,action),'detail'),'narrow daily')
}
function saveDaily(){
 if(screen!=='daily'||dictionaryEntry(db,dailyWord.es))return;
 // Save a new word for study without rating a card, updating the test or earning XP.
 const previous=JSON.stringify(db);
 record(db,dailyWord,0,'u'+dailyWord.u);
 save();
 if(!persisted){db=JSON.parse(previous);return notify('Не удалось сохранить слово в этом браузере.')}
 usage?.count('word_save');render(true);notify('Добавлено в словарь')
}
function detail(){
 const w=db.lex.find(t=>t.id===selectedWord);
 const sources=[...(w.manual?['Своё слово']:[]),...w.origins.map(s=>s==='test'?'Словарный тест':'Модуль '+s.slice(1))];
 return main(backLine('Словарь','dictback',w.manual?iconBtn('edit','pencil','Изменить слово'):'')+
 plate(line(tag(sources.join(' · ')||'Карточки'),iconBtn('readword','sound','Прослушать'))+wordDetails(w),'detail')+
 section('Как помнишь слово?')+'<div class="rates">'+ratings.map((r,i)=>btn('status:'+i,(i===w.status?ico('check',16):'')+r,'s'+i)).join('')+'</div>'+
 btn('loop:2',ico('loop')+'Повторять словарь','secondary wide')+(w.manual?btn('remove',ico('bin',18)+'Удалить своё слово','simple danger'):'') ,'narrow detailpage')
}
function editWord(){
 const w=db.lex.find(w=>w.id===editId)||{};
 const field=(id,title,placeholder,required=false,value=w[id])=>'<label>'+title+'<input name="'+id+'" autocomplete="off" maxlength="'+(required?90:180)+'" value="'+esc(value)+'" placeholder="'+placeholder+'" '+(required?'required':'')+'></label>';
 const pairs=[[w.ex,w.tr],...(w.extraExamples||[])];
 const samples=[['Vamos a la playa.','Пойдём на пляж.'],['La playa está cerca.','Пляж рядом.'],['Me gusta esta playa.','Мне нравится этот пляж.']];
 const rows=samples.map(([es,ru],i)=>'<div class="sampleFields" '+(i>=pairs.length?'hidden':'')+'>'+
  field('ex'+(i||''),'Пример '+(i+1)+' на испанском',es,false,pairs[i]?.[0]||'')+
  field('tr'+(i||''),'Перевод примера '+(i+1),ru,false,pairs[i]?.[1]||'')+'</div>').join('');
 return main(backLine(editId?'Изменить слово':'Новое слово','editback')+
 '<form id="wordform" class="plate"><h2>Своя карточка</h2>'+
 field('es','По-испански','Например, la playa',true)+field('ru','Перевод','Пляж',true)+
 '<details '+(w.ex?'open':'')+'><summary>Примеры с переводом · до 3</summary>'+rows+
 btn('addexample',ico('plus',17)+'Ещё пример','link',pairs.length===3?'hidden':'')+'</details>'+
 '<div id="formerror" role="alert"></div><button class="primary" type="submit">'+(editId?'Сохранить изменения':'Добавить в словарь')+'</button></form>','narrow')
}
function saveWord(form){
 const fields=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim().replace(/\s+/g,' ')]));
 const fail=msg=>$('#formerror').textContent=msg;
 if(!editId&&db.lex.filter(w=>w.manual).length>=1500)return fail('В словаре уже 1500 своих слов. Освободи место для новой записи.');
 if(Object.values(fields).some(x=>/[<>\p{Cc}\p{Cs}]/u.test(x)))return fail('Убери служебные символы и угловые скобки.');
 const data={es:fields.es,ru:fields.ru};
 if(!clean(data.es)||!clean(data.ru))return fail('Заполни слово и перевод.');
 const pairs=['','1','2'].map(i=>[fields['ex'+i],fields['tr'+i]]).filter(([es,ru])=>es||ru);
 if(pairs.some(([es,ru])=>!es||!ru))return fail('Добавь к каждому примеру перевод или очисти оба поля.');
 if(new Set(pairs.map(([es])=>clean(es))).size!==pairs.length)return fail('Примеры должны отличаться.');
 [data.ex,data.tr]=pairs[0]||['',''];
 if(pairs.length>1)data.extraExamples=pairs.slice(1);
 const dupe=dictionaryEntry(db,data.es);if(dupe&&dupe.id!==editId)return fail('Это слово уже есть в словаре.');
 const existing=db.lex.find(w=>w.id===editId);
 if(existing?.origins.length&&!same(existing.es,data.es))return fail('Это слово уже встречалось в приложении. Для другого слова создай отдельную запись.');
 const old=JSON.stringify(db);
 if(existing){
  if(!same(existing.es,data.es)){delete existing.review;delete existing.forms;delete existing.accept}
  delete existing.extraExamples;Object.assign(existing,data)
 }else record(db,{...data,manual:true},0,null);
 save();
 if(!persisted){db=JSON.parse(old);return fail('Не удалось сохранить слово в этом браузере.')}
 if(!editId){usage?.count('add_word');query='';dictFilter=0;dictPage=0}
 go(editId?'detail':'dict');notify(editId?'Слово обновлено':'Добавлено в словарь')
}
function speak(s,ru=false){
 usage?.count('audio');
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return notify('Озвучка недоступна в этом браузере');
 speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(s);
 u.lang=ru?'ru-RU':'es-ES';u.rate=.85;
 const v=speechSynthesis.getVoices().filter(v=>v.lang.startsWith(ru?'ru':'es'));
 if(v.length)u.voice=v.find(v=>v.lang===u.lang)||v[0];
 u.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))notify('Не удалось воспроизвести голос')};
 speechSynthesis.speak(u)
}
function visibleExamples(){
 if((deck.kind==='loop' && !deck.back)||(deck.kind!=='loop' && deck.short))return [];
 return cardExamples(deck.card.w)
}
function flash(){
 const {w,reverse:rev}=deck.card,back=deck.back,loop=deck.kind==='loop',short=deck.short,challenge=deck.kind==='challenge';
 const source=rev?w.ru:w.es,target=rev?w.es:w.ru;
 const pairs=visibleExamples(),index=deck.exampleIndex%Math.max(1,pairs.length);
 const pair=pairs[index],ex=pair?.[rev?1:0],tr=pair?.[rev?0:1];
 const lang=rev?'RU → ES':'ES → RU';
 const header=loop?backLine('Без конца','stop',iconBtn('pool','gear','Выбрать слова'))+
 line(btn('pool',esc(deck.name)+ico('down',15),'mini'),'<b>Карточка '+deck.turn+'</b>','loophead'):
 challenge?backLine(deck.title,'deckback',iconBtn('challengeHelp','challengeInfo','Как устроен челлендж'))+challengeSteps():
 backLine(deck.title,'deckback')+(deck.list.length>1?turns(deck.i+1,deck.list.length):'');
 const prompt=back&&!challenge?(deck.checked==null?'':tag(deck.checked?'Верно!':'Сверь перевод',deck.checked?'s2':'s0')):tag(lang);
 const mode=loop?segment(['Устно','Письменно'],'loopy',Number(deck.writing)):segment(['С примерами','Кратко'],'short',Number(short));
 const html='<div class="paper '+(back?'back':'front')+'">'+
 line(prompt,iconBtn('sound','sound','Прослушать'))+
 '<button type="button" class="face '+(source.length>16?'long':'')+'" data-do="flip" aria-label="'+(back?'К слову':'Показать перевод')+'">'+
 '<strong>'+esc(source)+'</strong>'+(back?'<b>'+esc(target)+'</b>':'')+
 (ex?'<span lang="'+(rev?'ru':'es')+'">'+esc(ex)+'</span>'+(back?'<small lang="'+(rev?'es':'ru')+'">'+esc(tr)+'</small>':''):'')+
 '</button>'+exampleNav(pairs,index)+
 (back&&deck.answer?'<p class="answercopy">Твой ответ · '+esc(deck.answer)+'</p>':'')+
 (back&&(loop||!short)?conjugation(w):'')+
 (!back&&!pairs.length?ico('sun',26):'')+(challenge?challengeSource(w):'')+'</div>';
 let controls;
 if(!back){
  controls=loop&&deck.writing?'<form id="translation"><input name="typed" autocomplete="off" placeholder="'+(rev?'Перевод на испанский':'Перевод на русский')+'" aria-label="Перевод" value="'+esc(deck.answer)+'" maxlength="100"><div class="pair">'+btn('flip','Не знаю','simple')+'<button type="submit" class="primary">Проверить</button></div></form>':btn('flip',ico('flip',21)+'Показать перевод')
 }else if(challenge)controls=challengeRatings(w);
 else controls='<div class="rates">'+ratings.map((r,j)=>btn('rate:'+j,r,'s'+j)).join('')+'</div>';
 return main(header+mode+html+'<div class="controls">'+controls+'</div>','narrow activity flash'+(challenge?' challengeFlash':''))
}
function challengeSteps(){
 const total=deck.list.length;
 return '<div class="counter"><div class="challengeSteps" aria-hidden="true">'+
  deck.list.map((_,i)=>'<i class="'+(i<deck.i?'filled':i===deck.i?'current':'')+'"></i>').join('')+
  '</div><b>'+(deck.i+1)+' из '+total+'</b></div>'
}
function challengeSource(w){
 const status=w.status??(w.base!=null?db.marks[w.base]:undefined);
 const test=w.base!=null||w.origins?.includes('test');
 const source=w.manual?'Вручную':test?'Тест':w.origins?.length?'Уроки':'Из курса';
 return line('<span>'+ico(w.manual?'pencil':test?'test':'book',16)+source+'</span>',
  status==null?tag('Новое','leveltag'):tag(ratings[status],'s'+status),'challengeSource')
}
function challengeRatings(w){
 const timing=['Завтра','Через '+dayCount(challengeInterval(w)),'Не повторять'];
 return '<div class="challengeRatings"><p>Когда повторить слово?</p><div class="rates">'+
  ratings.map((r,j)=>btn('rate:'+j,r+'<small>'+timing[j]+'</small>','s'+j)).join('')+'</div></div>'
}
function openChallenge(){
 const started=!!challengeForToday(db);
 const run=startChallengeDay(db);
 if(!run)return go('home');
 const changed=repairChallenge(db);
 if(!started||changed)save();
 if(!db.challenge)return go('home');
 const session=challengeSession(db);
 if(!session)return go('challengeResult');
 deck={...session,short:compactCards};
 go('flash')
}
function rateChallenge(n){
 if(!answerChallenge(db,deck,n))return openChallenge();
 save();
 const next=challengeSession(db);
 if(!next){
  if(inTelegram&&uiVersion('6.1'))tgRun(()=>tg.HapticFeedback.notificationOccurred('success'));
  return go('challengeResult')
 }
 deck={...next,short:compactCards};
 render()
}
// A backgrounded WebView can skip timers. Recheck before any action as well
// as on foregrounding so yesterday's last answer never counts towards today.
function refreshStudyDay(){
 if(!loaded||db.last===today())return false;
 rollover(db);
 if(screen==='challengeResult'||(screen==='flash'&&deck.kind==='challenge')){
  go('home');notify('Начался новый день. Челлендж обновлён.');return true
 }
 if(['home','cards','chart','anti'].includes(screen))render(true);
 return false
}
function watchStudyDay(){
 const now=new Date(),midnight=new Date(now);
 midnight.setHours(24,0,0,50);
 setTimeout(()=>{refreshStudyDay();watchStudyDay()},Math.max(100,midnight-now))
}

let compactCards=false;
function startWarmup(){
 // Prefer review, then learning, then known words. Fill short dictionaries
 // from the current lesson without changing any lesson completion flags.
 const u=current(db),lesson=course[u].sets[nextLesson(db,u)];
 const choices=new Map();
 function add(words){
  for(const w of shuffle(words)){
   const key=clean(w.es);
   if(!choices.has(key))choices.set(key,w);
   if(choices.size===5)break
  }
 }
 for(const status of [1,0,2])if(choices.size<5)add(db.lex.filter(w=>w.status===status));
 if(choices.size<5&&lesson)add(lesson.words);
 if(choices.size<5)add(course[u].words);
 const cards=[...choices.values()].map((w,i)=>({w,reverse:i%2===1}));
 startDeck(cards,'warmup','Разминка','home')
}
function startDeck(list,kind,title,exit,opts={}){
 if(!list.length)return notify('Пока нет слов для этой тренировки');
 if(kind==='set'&&opts.k>=0)usage?.count('lesson_start');
 deck={kind,title,exit,list,i:0,card:list[0],exampleIndex:0,short:compactCards,gain:0,back:false,answer:'',checked:null,known:0,...opts};go('flash')
}
function pools(){return [...loopPools(db),{name:'Из словаря',items:filtered()}]}
function startLoop(n){
 const pool=pools()[n];
 if(!pool?.items.length)return notify('Сначала добавь слова в словарь');
 const change=screen==='flash',session={kind:'loop',exit:change?deck.exit:screen,name:pool.name,pool:pool.items,source:n,turn:0,known:0,gain:0,exampleIndex:0,short:true,writing:change?deck.writing:false,back:false,bag:[],answer:'',checked:null};
 usage?.count('loop_start');session.card=drawLoop(session);deck=session;go('flash')
}
function rate(n){
 if(!deck.back)return;
 if(deck.kind==='challenge')return rateChallenge(n);
 const {w}=deck.card;
 const item=markStudy(db,w,n,deck.kind==='set'||(deck.kind==='one'&&deck.exit==='unit'));
 if(n===2)deck.known++;
 const gain=credit(db,'card:'+item.id,2);deck.gain+=gain;
 if(deck.kind==='loop'){
  usage?.count('loop_card');
  deck.writtenRun=deck.firstTry===true?(deck.writtenRun||0)+1:0;
  rememberBests(db,deck.turn,deck.writtenRun);
  deck.firstTry=undefined
 }
 save();
 deck.checked=null;deck.answer='';deck.back=false;deck.exampleIndex=0;
 if(deck.kind==='loop')deck.card=drawLoop(deck);
 else if(++deck.i<deck.list.length)deck.card=deck.list[deck.i];
 else{
  if(deck.kind==='one')return go(deck.exit);
  const courseMode=deck.kind==='set',k=deck.k;
  if(courseMode&&k>=0)usage?.count('lesson_finish');
  const next=courseMode?nextLesson(db,unit,k):-1;
  const sameTopic=k>=0&&syllabus[unit].byKey.get(next)?.topic===topicIndex;
  const continueCourse=next>=0?['set:'+next,sameTopic?'Следующий урок':k===-1?'Продолжить курс':'Следующая колода']:
    countSolved(db,unit)<course[unit].phrases.length?['phrases:'+unit,'Составить фразы']:
    !(db.quiz[unit]>=2)?['quiz','Проверь себя']:['book','К курсу'];
  return finish('¡Muy bien!','Карточек пройдено — '+deck.i+'. Знакомых — '+deck.known+'. Все слова этой тренировки есть в словаре.',deck.gain,
    courseMode?continueCourse:['cards','К карточкам'],
    courseMode?(k===-1?['unitpage','К модулю']:['lessons','К урокам колоды']):['dict','Открыть словарь'])
 }
 render();if(gain)notify('+'+gain+' XP')
}
function newPhrase(i=0){
 usage?.count('phrase_start');
 task=phraseTask(unit,i);task.gain=i?(taskGain||0):0;go('sentence')
}
function startDailyPractice(){
 if(screen!=='daily'||!dailyWord)return;
 task=dailyPhraseTask(dailyWord);phraseExit='daily';go('sentence')
}
let taskGain=0;
function sentence(){
 const t=task,full=t.selected.length===t.solution.length;
 const capitals=new Set(t.p.es.split(/\s+/).slice(1).filter(s=>/^[¿¡«"]?\p{Lu}/u.test(s)).map(clean));
 const token=(text,first=false)=>esc(first||capitals.has(text)||/^(ana|pablo|daniel|barcelona|sara|berlín|lima|cuba|argentina|sevilla|españa|madrid)$/.test(text)?text[0].toUpperCase()+text.slice(1):text);
 const picked=t.selected.map((j,i)=>btn('drop:'+i,token(t.bank[j],i===0),'token picked',t.correct?'disabled':'')).join('');
 const pieces=t.bank.map((w,j)=>btn('pick:'+j,token(w),'token '+(t.selected.includes(j)?'gone':''),t.selected.includes(j)||t.correct||full?'disabled':'')).join('');
 const info=['Все слова пригодятся','1 лишнее слово','2 лишних слова'][t.decoys];
 const header=t.daily?backLine('Составь предложение','phraseback'):
  backLine('Составь фразу','phraseback')+turns(t.i+1,6);
 const prompt=t.daily?line('<span><b lang="es">'+esc(dailyWord.es)+'</b> — '+esc(dailyWord.ru)+'</span>',
  iconBtn('hearDaily','sound','Прослушать слово дня'),'dailyPrompt'):
  line(tag('Модуль '+unit),'<small>'+info+'</small>');
 const next=t.daily?'К слову дня':t.i===5?'Результат':'Дальше';
 return main(header+plate(prompt+
 '<h2>'+esc(t.p.ru)+'</h2><div class="tray '+(t.correct?'correct':'')+'">'+(picked||'<span>Нажимай на слова по порядку</span>')+'</div>'+
 (!t.correct?line(btn('hint',ico('bulb',18)+'Подсказать','link'),btn('clear',ico('reset',17)+'Очистить','link',t.selected.length?'':'disabled'),'tools')+'<div class="bank">'+pieces+'</div>':
 '<div class="feedback good">'+line('<b>Верно! '+(t.added?'+'+t.added+' XP':'')+'</b>',iconBtn('listenphrase','sound','Прослушать фразу'))+'<p>'+esc(t.correct)+'</p></div>')+
 (t.wrong?'<div class="feedback bad" role="status"><b>Попробуй ещё раз</b><p>Нажми на слово в ответе, чтобы вернуть его вниз.</p>'+(t.mistakes>=2?'<p>Образец · '+esc(t.p.es)+'</p>':'')+'</div>':''),'phrasebox')+
 '<div class="controls">'+(t.correct?btn('nextphrase',next):btn('verify','Проверить','primary',full?'':'disabled'))+'</div>',t.daily?'narrow activity dailyPractice':'narrow activity')
}
function verify(){
 if(task.selected.length!==task.solution.length||task.correct)return;
 if(checkPhrase(task)){
  usage?.count('phrase_finish');
  if(!task.daily){
   const key=unit+'-'+task.i;
   db.solved[key]=true;task.added=credit(db,'phrase:'+key,5);taskGain+=task.added;save()
  }
 }
 render()
}
function finish(title,text,gain,primary,secondary,showStats=false){
 summary={title,text,gain,primary,secondary,showStats};go('summary')
}
function results(){
 const s=summary;
 return main(plate(ico('star',67)+'<h1>'+s.title+'</h1><p>'+s.text+'</p>'+(s.gain?'<h2>+'+s.gain+' XP</h2>':'')+
 (s.showStats?numbers('see'):'')+btn(...s.primary)+btn(...s.secondary,'simple'),'result'),'narrow centered')
}
function test(){
 const p=db.attempt.length,w=basics[p];
 return main(backLine('Словарный тест','testback')+turns(p+1,20)+segment(['Варианты','Ввести перевод'],'type',Number(typed))+
 plate('<div class="question"><small>'+(typed?'Переведи на русский':'Выбери перевод')+'</small><h1>'+w.es+'</h1>'+iconBtn('hear','sound','Прослушать слово')+'</div>'+
 (typed?'<div class="typing"><input id="typedtest" type="text" maxlength="70" autocomplete="off" aria-label="Перевод" placeholder="Твой перевод" value="'+esc(testText)+'"><p class="foot">Поставь «?» в конце, чтобы отправить слово на повторение.</p></div>':
 '<div class="choices">'+w.choices.map((c,j)=>btn('select:'+j,c,'choice '+(testChoice===j?'chosen':''))).join('')+'</div>'),'testplate')+
 '<div class="controls testacts">'+btn('pass','Не знаю','simple')+(typed?'':btn('unsure','Сомневаюсь','simple'))+btn('confirm',p===19?'Итоги':'Дальше','primary',(typed?!testText.trim():testChoice===null)?'disabled':'')+'</div>','narrow activity')
}
function selectTest(n){
 db.attempt.push(n);testChoice=null;testText='';
 if(db.attempt.length===20){
  usage?.count('placement_finish');
  db.marks=db.attempt;db.attempt=[];db.demo=false;
  basics.forEach((w,j)=>{
   const known=dictionaryEntry(db,w.es);
   if(known&&known.status!==db.marks[j])delete known.review;
   if(db.marks[j]===2)record(db,w,2,'test');
   else if(known)record(db,w,db.marks[j],'test')
  });
  const n=group(3).length;
  save();finish('Тест завершён',n?'Для повторения — '+wordCount(n)+'. Знакомые слова уже в словаре.':'Все слова знакомы! Пора начать урок.',0,n?['learn:3','Учить слова']:['book','Перейти к урокам'],['home','На главную'],true)
 }else{save();render()}
}
function question(){
 const q=course[unit].quiz[quiz.i],done=quiz.sel!==null,ok=quiz.sel===q.correct;
 return main(backLine('Проверь себя','unitpage')+turns(quiz.i+1,3)+plate('<h2>'+q.q+'</h2><div class="choices">'+
 q.choices.map((c,j)=>btn('answer:'+j,c+(done&&j===q.correct?ico('check',20):done&&quiz.sel===j?ico('close',20):''),'choice '+(done&&j===q.correct?'right':done&&j===quiz.sel?'wrong':''),done?'disabled':'')).join('')+'</div>'+
 (done?'<div class="feedback '+(ok?'good':'bad')+'" role="status"><b>'+(ok?'Верно!'+(quiz.added?' +5 XP':''):'Ответ — '+q.choices[q.correct])+'</b><p>'+q.why+'</p></div>':''),'quizbox')+
 (done?'<div class="controls">'+btn('next',quiz.i===2?'Результат':'Дальше')+'</div>':''),'narrow activity')
}
const screens={home,challengeResult:challengeResults,cards,book,unit:unitPage,topic:topicScreen,dict:dictionary,daily,detail,edit:editWord,chart:progress,awards,anti:antiGallery,test,flash,sentence,quiz:question,summary:results};
const dialog=$('#modal');
function modal(title,body){
 dialog.innerHTML=line('<h2 id="modalTitle">'+title+'</h2>',iconBtn('close','close','Закрыть'))+body;
 if(!dialog.open)dialog.showModal()
}
function reminderControl(){
 if(!reminders)return '';
 return '<div class="reminderSetting">'+
  btn('reminder','<span>Напоминания о занятиях<small>Ежедневно в 19:00 и один раз в 15:00 после 48 часов без входа. По твоему времени.</small></span>'+
   '<span class="reminderSwitch" aria-hidden="true"></span>','reminderButton',
   'id="reminderButton" role="switch" aria-checked="false" aria-describedby="reminderNote" disabled')+
  '<small id="reminderNote" role="status"></small>'+btn('reminderRetry','Проверить ещё раз','link','id="reminderRetry" hidden')+'</div>'
}
function paintReminder(){
 const button=$('#reminderButton');
 if(!button||!reminders)return;
 const {enabled,busy,note,retry}=reminders.state;
 button.disabled=busy||enabled===null;
 button.setAttribute('aria-checked',String(enabled===true));
 button.setAttribute('aria-busy',String(busy));
 $('#reminderRetry').hidden=!retry;
 $('#reminderNote').textContent=note||(enabled===null?'Ждём подключения к Sol…':
  busy?'Проверяем настройку…':enabled?'Включено. Отключить можно здесь.':'Выключено.')
}
function settings(mode){
 if(mode)return modal('Сбросить прогресс?','<p>Баллы, история занятий и слова из уроков будут удалены'+(inTelegram?' на всех твоих устройствах':' в этом браузере')+'. Свои слова сохранятся.</p>'+btn('init:fresh','Сбросить прогресс','primary red')+btn('close','Отмена','simple'));
 modal('Настройки','<p>'+esc(authMessages[sync.status])+'</p><p>'+(inTelegram?'Занятия и личные слова привязаны к твоему аккаунту Telegram. Для продолжения на другом устройстве открой этого же бота.':'Для синхронизации между устройствами открой Sol в Telegram. Гостевые занятия хранятся отдельно.')+'</p>'+
 reminderControl()+(inTelegram?btn('sync','Синхронизировать'):'')+btn('test',db.attempt.length?'Продолжить тест':'Пройти свой тест','secondary')+btn('ask:fresh','Начать с нуля','simple'));
 if(reminders){paintReminder();reminders.refresh()}
}
function render(keep=false){
 const y=keep?$('.view')?.scrollTop||0:0;
 $('#app').innerHTML=(nav.some(t=>t[0]===screen)?header():'')+'<div class="view">'+screens[screen]()+'</div>';
 $('.view').scrollTop=y;
 backButton()
}
function go(to){
 if(to==='test')usage?.count('placement_start');
 if(dialog.open)dialog.close();
 $('#notice').classList.remove('visible');screen=to;render()
}
function act(action){
 usage?.activity();
 const [a,p]=action.split(':'),n=Number(p);
 if(refreshStudyDay())return;
 if(nav.some(t=>t[0]===a)){
  if(a==='book'&&screen!==a)usage?.count('course');
  if(a==='dict'&&screen!==a)usage?.count('dictionary');
  cardsFilter=-1;dictFilter=0;dictPage=0;query='';go(a);return
 }
 switch(a){
 case 'challenge':openChallenge();break;
 case 'challengeHelp':challengeHelp();break;
 case 'challengeResult':go(challengeView(db).finished?'challengeResult':'home');break;
 case 'sync':if(dialog.open)dialog.close();sync.retry();break;
 case 'settings':settings();break;
 case 'reminder':reminders?.toggle();break;
 case 'reminderRetry':reminders?.refresh('retry');break;
 case 'awards':usage?.count('awards');chartScroll=$('.view').scrollTop;go('awards');break;
 case 'awardgroup':awardGroup=n;render(true);break;
 case 'award':showAward(p);break;
 case 'anti':chartScroll=$('.view').scrollTop;go('anti');break;
 case 'recover':recover(p);break;
 case 'chartback':go('chart');$('.view').scrollTop=chartScroll;break;
 case 'close':dialog.close();break;
 case 'ask':settings(p);break;
 case 'init':{
  const mine=db.lex.filter(w=>w.manual);
  db=fresh(false);db.resetId=crypto.randomUUID();
  for(const w of mine){const item=record(db,w,w.status);Object.assign(item,{es:w.es,ru:w.ru,ex:w.ex,tr:w.tr})}
  testChoice=null;typed=false;testText='';backTest='home';cardsFilter=-1;query='';dictFilter=0;dictPage=0;awardGroup=0;save();go('test');break
 }
 case 'see':cardsFilter=n;go('cards');break;
 case 'filter':cardsFilter=n-1;render(true);break;
 case 'test':backTest=screen;testChoice=null;testText='';typed=false;go('test');break;
 case 'testback':go(backTest);break;
 case 'type':typed=!!n;testChoice=null;testText='';render();break;
 case 'select':testChoice=n;render(true);break;
 case 'pass':selectTest(0);break;
 case 'unsure':selectTest(1);break;
 case 'confirm':if(typed&&testText.trim())selectTest(testMark(testText,basics[db.attempt.length]));else if(testChoice!==null)selectTest(basics[db.attempt.length].correct===testChoice?2:0);break;
 case 'learn':startDeck(group(n).map(w=>({w,reverse:false})),'personal','Слова из теста',screen==='summary'?'cards':screen);break;
 case 'one':startDeck([{w:basics[n]}],'one','Слова из теста','cards');break;
 case 'unit':if(screen!=='unit')from=screen==='home'?'home':'book';openUnit(n);break;
 case 'unitback':go(from);break;
 case 'unitpage':{const y=screen==='topic'?unitScroll:0;go('unit');$('.view').scrollTop=y;break}
 case 'topic':openTopic(n);break;
 case 'topicpage':topicPage=n;go('topic');break;
 case 'lessons':go('topic');break;
 case 'lessontab':lessonTab=n;lessonPage=0;render(true);break;
 case 'lessonpage':lessonPage=n;$('#lessonList').innerHTML=lessonList();break;
 case 'set':startLesson(n);break;
 case 'inspect':startDeck([{w:course[unit].words[n]}],'one','Модуль '+unit,'unit',{back:true});break;
 case 'sound':{
  const {w,reverse}=deck.card,ru=reverse&&!deck.back;
  const pairs=visibleExamples(),ex=pairs[deck.exampleIndex%Math.max(1,pairs.length)]?.[ru?1:0];
  speak((ru?w.ru:w.es)+(ex?'. '+ex:''),ru);break
 }
 case 'hear':speak(basics[db.attempt.length].es);break;
 case 'short':deck.short=compactCards=!!n;render();break;
 case 'example':{
  const count=visibleExamples().length;
  if(count>1){
   usage?.count('examples');
   deck.exampleIndex=(deck.exampleIndex+n+count)%count;render(true);
   $('[data-do="example:'+p+'"]')?.focus?.({preventScroll:true})
  }
  break
 }
 case 'flip':deck.back=!deck.back;deck.checked=null;if(deck.back){deck.answer='';deck.firstTry??=false}render();break;
 case 'rate':rate(n);break;
 case 'deckback':go(deck.exit);break;
 case 'loop':startLoop(n);break;
 case 'loopy':deck.writing=!!n;render();break;
 case 'pool':modal('Откуда брать слова?',pools().map((r,j)=>j===4&&deck.source!==4?'':btn('loop:'+j,desc(r.name,wordCount(r.items.length))+(j===deck.source?ico('check'):''),'row',r.items.length?'':'disabled')).join('')+'<p class="foot">Смена списка начнёт новый раунд. Словарь и баллы сохранятся.</p>');break;
 case 'stop':{
  const n=deck.turn-1;
  if(!n){go(deck.exit);break}
  modal('Закончить тренировку?','<p>Карточек пройдено — '+n+'. Знакомых — '+deck.known+'. За тренировку набрано '+deck.gain+' XP.</p>'+btn('quit','Завершить')+btn('close','Продолжить','simple'));break
 }
 case 'quit':go(deck.exit);break;
 case 'dictfilter':dictFilter=n;dictPage=0;render();break;
 case 'page':dictPage=n;render();break;
 case 'hearDaily':speak(dailyWord.es);break;
 case 'saveDaily':saveDaily();break;
 case 'practiceDaily':usage?.count('phrase_start');startDailyPractice();break;
 case 'dictback':go(detailExit);$('.view').scrollTop=dictScroll;break;
 case 'detail':detailExit=screen==='daily'?'daily':'dict';dictScroll=$('.view').scrollTop;selectedWord=p;go('detail');break;
 case 'addexample':{
  const next=$('.sampleFields[hidden]');
  if(next){
   next.hidden=false;
   if(!$('.sampleFields[hidden]'))$('[data-do="addexample"]').hidden=true;
   next.querySelector('input').focus()
  }
  break
 }
 case 'new':editId=null;go('edit');break;
 case 'edit':editId=selectedWord;go('edit');break;
 case 'editback':go(editId?'detail':'dict');break;
 case 'readword':speak(db.lex.find(t=>t.id===selectedWord).es);break;
 case 'status':markStudy(db,db.lex.find(w=>w.id===selectedWord),n);save();render(true);notify('Отметка сохранена');break;
 case 'remove':{
  const w=db.lex.find(w=>w.id===selectedWord);
  modal('Удалить своё слово?','<p>'+esc(w.es)+(w.origins.length?' останется в словаре с переводом из курса или теста.':' исчезнет из словаря и тренировок.')+'</p>'+btn('del','Удалить','primary red')+btn('close','Отмена','simple'));break
 }
 case 'del':{
  const w=db.lex.find(t=>t.id===selectedWord);
  if(!w?.manual)return;
  if(w.origins.length){
   const original=allWords.find(t=>same(w.es,t.es));
   if(original){w.es=original.es;w.ru=original.ru;w.ex=original.ex;w.tr=original.tr;w.forms=original.forms}
   delete w.extraExamples;delete w.manual
  }else db.lex=db.lex.filter(t=>t.id!==selectedWord);
  save();go('dict');break
 }
 case 'phrases':{
  unit=n;taskGain=0;
  const next=course[unit].phrases.findIndex((_,i)=>!db.solved[unit+'-'+i]);
  if(screen!=='unit'&&screen!=='summary')from=screen==='home'?'home':'book';
  phraseExit=screen==='summary'?'unit':screen;newPhrase(Math.max(next,0));break
 }
 case 'phraseback':go(phraseExit);break;
 case 'pick':if(!task.correct&&!task.selected.includes(n)&&task.selected.length<task.solution.length){task.selected.push(n);task.wrong=false;render(true)}break;
 case 'drop':if(!task.correct){task.selected.splice(n,1);task.wrong=false;render(true)}break;
 case 'clear':task.selected=[];task.wrong=false;render(true);break;
 case 'hint':usage?.count('hint');helpPhrase(task);render(true);break;
 case 'listenphrase':speak(task.correct);break;
 case 'verify':verify();break;
 case 'nextphrase':if(task.correct){
  if(task.daily)go('daily');
  else if(task.i<5)newPhrase(task.i+1);
  else finish('Все фразы собраны!','Готово 6 предложений из модуля «'+course[unit].title+'».',taskGain,['quiz','Проверь себя'],['unitpage','К модулю'])
 }break;
 case 'quiz':usage?.count('quiz_start');quiz={i:0,sel:null,score:0,gain:0,added:0};go('quiz');break;
 case 'answer':
  if(quiz.sel!==null)break;
  quiz.sel=n;quiz.added=0;
  if(n===course[unit].quiz[quiz.i].correct){quiz.score++;quiz.added=credit(db,'q:'+unit+'-'+quiz.i,5);quiz.gain+=quiz.added;save()}render();break;
 case 'next':
  if(++quiz.i<3){quiz.sel=null;render();break}
  usage?.count('quiz_finish');
  db.quiz[unit]=Math.max(db.quiz[unit]||0,quiz.score);save();
  finish(quiz.score<2?'Ещё раз?':complete(db,unit)?'Модуль пройден!':'Тест пройден!', 'Верных ответов — '+quiz.score+' из 3. '+(quiz.score<2?'Нужно хотя бы два.':complete(db,unit)?'¡Muy bien!':'Осталось закончить тренировки модуля.'),quiz.gain,quiz.score<2?['quiz','Попробовать снова']:complete(db,unit)?['book','К курсу']:['unitpage','К тренировкам'],quiz.score<2?['unitpage','К модулю']:['home','На главную']);break
 }
}
let phraseExit='home';
document.addEventListener('click',e=>{const b=e.target.closest('button[data-do]');if(b&&!b.disabled)act(b.dataset.do)});
document.addEventListener('change',e=>{
 if(e.target.id==='jump')act(e.target.dataset.action+':'+e.target.value)
});
document.addEventListener('input',e=>{
 if(e.target.id==='lessonQuery'){lessonQuery=e.target.value;lessonPage=0;$('#lessonList').innerHTML=lessonList()}
 if(e.target.id==='query'){query=e.target.value;dictPage=0;$('#found').innerHTML=wordList()}
 if(e.target.id==='typedtest'){testText=e.target.value;$('[data-do="confirm"]').disabled=!testText.trim()}
 if(e.target.name==='typed')deck.answer=e.target.value
});
document.addEventListener('submit',e=>{
 e.preventDefault();
 if(e.target.id==='wordform')saveWord(e.target);
 if(e.target.id==='translation'){
  const text=e.target.elements.typed.value.trim();if(!text)return notify('Введи перевод или нажми «Не знаю»');
  deck.answer=text;deck.checked=checkTranslation(text,deck.card.w,deck.card.reverse);deck.firstTry??=deck.checked;deck.back=true;render()
 }
});
document.addEventListener('keydown',e=>{
 if(dialog.open||e.isComposing)return;
 if(e.key==='Enter'&&e.target.id==='typedtest'&&testText.trim()){e.preventDefault();act('confirm');$('#typedtest')?.focus()}
 if(e.key==='Escape')$('.backline button')?.click();
 if(screen==='flash'&&!e.target.closest('input,button')){
  if(e.code==='Space'){e.preventDefault();act('flip')}
  if(deck.back&&['1','2','3'].includes(e.key))act('rate:'+(Number(e.key)-1))
 }
});
function applyState(next){
 const old=db;
 db=initStudy(next);
 rollover(db);rememberBests(db);trackAwards(false);
 if(!loaded){
  unit=current(db);loaded=true;
  if(practiceLink)startDailyPractice();
  else if(warmupLink)startWarmup();
  else render();
  return
 }
 if(db.resetId!==old.resetId){go('home');return}
 if(screen==='flash'&&deck.kind==='challenge'){
  const updated=challengeForToday(db);
  if(!updated)return go('home');
  if(updated.answers.length===updated.cards.length)return go('challengeResult');
  // A different device may have deleted a later card while this one is open.
  if(repairChallenge(db)){
   save();
   if(!db.challenge)return go('home');
   if(updated.answers.length===updated.cards.length)return go('challengeResult')
  }
  const session=challengeSession(db);
  const sameCard=session.i===deck.i&&session.card.reverse===deck.card.reverse&&
   session.card.w?.id===deck.card.w.id&&session.card.w?.es===deck.card.w.es&&session.card.w?.ru===deck.card.w.ru;
  if(sameCard){deck.list=session.list;deck.card=session.card;return}
  return openChallenge()
 }
 if(screen==='challengeResult'&&!challengeView(db).finished)return go('home');
 if(screen==='edit'&&!editId)return;
 if(screen==='edit'||screen==='detail'){
  const before=old.lex.find(w=>w.id===selectedWord),after=db.lex.find(w=>w.id===selectedWord);
  if(!after||before?.es!==after.es||before?.manual!==after.manual){
   go('dict');notify('Словарь обновился на другом устройстве');return
  }
  if(screen==='edit')return
 }
 if(screen==='test'){
  if(JSON.stringify(old.attempt)===JSON.stringify(db.attempt))return;
  testChoice=null;testText='';
  if(!db.attempt.length)return go('cards')
 }
 if(screen==='unit'&&document.activeElement?.id==='lessonQuery'){
  $('#lessonList').innerHTML=lessonList();return
 }
 if(screen==='dict'&&document.activeElement?.id==='query'){
  $('#found').innerHTML=wordList();return
 }
 if(screen==='flash'&&deck.kind==='warmup'){
  // Don't restore a removed or edited personal entry after a remote sync.
  const changed=deck.list.slice(deck.i).some(({w})=>{
   const live=dictionaryEntry(db,w.es);
   return w.u==null?live?.id!==w.id||live.ru!==w.ru:live&&live.ru!==w.ru
  });
  if(changed){
   if(!deck.i&&!deck.back)return startWarmup();
   go('cards');notify('Словарь обновился на другом устройстве');return
  }
 }
 if(screen==='flash'&&deck.kind==='loop'){
  const available=pools()[deck.source].items;
  if(!available.length)return go('dict');
  const indexed=new Map(available.map(w=>[clean(w.es),w]));
  const find=w=>indexed.get(clean(w.es));
  deck.pool=available;
  deck.bag=deck.bag.map(find).filter(Boolean);
  const refreshed=find(deck.card.w);
  if(!refreshed||refreshed.ru!==deck.card.w.ru){go('cards');notify('Список слов изменился. Выбери тренировку заново.');return}
  deck.card.w=refreshed
 }
 if(!['sentence','flash','quiz','summary'].includes(screen))render(true)
}
window.addEventListener('storage',event=>sync.receiveEvent(event));
function flushSol(){sync.flush();usage?.flush(true)}
window.addEventListener('pagehide',flushSol);
function resumeSol(){refreshStudyDay();sync.resume();reminders?.refresh()}
window.addEventListener('online',resumeSol);
window.addEventListener('focus',()=>{resumeSol();usage?.activity()});
if(reminders&&uiVersion('8.0')){
 tgRun(()=>tg.onEvent('activated',()=>{resumeSol();usage?.activity()}));
 tgRun(()=>tg.onEvent('deactivated',()=>usage?.flush(true)))
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){flushSol();return}
 usage?.activity();
 resumeSol()
});
beginSol();
watchStudyDay();
