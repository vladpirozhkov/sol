'use strict';
const $=s=>document.querySelector(s);
let db=fresh(false),persisted=true,loaded=false;
const reminders=inTelegram?solReminders({
 raw:launchRaw,endpoint:SOL_CONFIG.endpoint,telegram:tg,onChange:paintReminder
}):null;
const sync=solSync({
 raw:launchRaw,endpoint:SOL_CONFIG.endpoint,
 storage:{getItem:key=>localStorage.getItem(key),setItem:(key,v)=>localStorage.setItem(key,v)},
 onState:applyState,onStatus(status){
  syncStatus(status);
  reminders?.onSync(status)
 }
});
let screen='home',unit=current(db),from='home',cardsFilter=-1,dictFilter=0,query='',toastTimer;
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
 return plate(line('<h2>'+(dayXP()>=30?'Цель достигнута!':'Цель на день')+'</h2>','<b class="xp">'+dayXP()+' / 30 XP</b>')+
 '<div class="track">'+bar(dayXP()/30)+ico('star',30)+'</div><div class="calendar">'+
 line('<b>Последние 7 дней</b>','<span>'+ico('fire',19)+dayCount(streak(db))+' подряд</span>')+
 '<div class="days">'+data.map(d=>'<div class="'+(d===t?'now':'')+'"><span title="'+(db.history[d]||0)+' XP" class="'+(db.history[d]?'met':'')+'">'+(db.history[d]?ico('check',20):'·')+'</span>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][(d+3)%7]+'</div>').join('')+'</div></div>','goal')
}
function practice(a,art,title,subtitle){
 return btn(a,'<span class="illustration">'+sticker(art)+'</span>'+desc(title,subtitle)+ico('next',20),'practice '+art)
}
function home(){
 const u=current(db),mo=course[u],ready=db.marks.length>0,queue=group(3).length;
 const hero='<div class="hero"><div class="fruit"></div><div class="copy"><b>'+(ready?'Моя колода':'Словарный тест')+'</b><strong>'+wordCount(ready?(queue||20):20)+'</strong>'+
 btn(ready?'learn:'+(queue?3:-1):'test',ico('play',17)+(ready?'Учить':'Начать'),'black')+'</div></div>';
 return main(heading('¡Hola'+(sync.name?', '+esc(Array.from(sync.name.trim().split(/\s+/)[0]).slice(0,14).join('')):'')+'!',tag('Испанский · A1','leveltag'))+
 (!inTelegram&&botURL?'<a class="tgJoin" href="'+botURL+'" rel="noreferrer">Открыть в Telegram и сохранять прогресс '+ico('next',17)+'</a>':'')+
 '<div class="overview">'+hero+goal()+'</div>'+
 section('Практика',db.marks.length&&group(1).length?btn('learn:1',ico('repeat',18)+'Повторить '+wordCount(group(1).length),'link'):'')+
 '<div class="practicegrid">'+practice('unit:'+u,'book',mo.title,'Модуль '+u+' · '+mo.ru)+practice('phrases:'+u,'talk','Составь фразу','Модуль '+u+' · '+countSolved(db,u)+' из 6')+practice('loop:0','loop','Без конца','Карточки · ES ⇄ RU')+'</div>','dashboard')
}
function book(){
 return main(heading('Курс',tag('A1','leveltag'))+
 plate(line('<div><h2>Aula Internacional Plus 1</h2><p>'+courseDecks+' '+plural(courseDecks,'колода','колоды','колод')+' · '+courseCards+' '+plural(courseCards,'карточка','карточки','карточек')+'</p></div>','<b>'+passed(db)+' из '+course.length+'</b>')+bar(passed(db)/course.length),'overviewCourse')+
 levels.map((text,l)=>section(text,tag('Этап '+(l+1)))+'<div class="modulegrid">'+course.map((m,u)=>{
  if(level(u)!==l)return '';
  const finished=complete(db,u),status=finished?'Пройден':doneParts(db,u)+' / '+(m.sets.length+2);
  return row('unit:'+u,'<span class="serial">'+(finished?ico('check'):u)+'</span>',m.title,m.ru+' · '+wordCount(m.words.length),tag(status)+ico('next',18),finished?'finished':u===current(db)?'current':'')
 }).join('')+'</div>').join(''),'course')
}
const decksPerPage=5;
let lessonTab=0,lessonQuery='',lessonPage=0;
function openUnit(u){
 unit=u;lessonTab=0;lessonQuery='';
 lessonPage=Math.floor(Math.max(0,nextDeck(db,unit))/decksPerPage);
 go('unit')
}
function lessonList(){
 const m=course[unit],q=folded(lessonQuery),size=lessonTab?10:decksPerPage;
 const matches=w=>[w.es,w.ru,...(w.accept||[])].some(s=>folded(s).includes(q));
 const found=(lessonTab?m.words:m.sets).flatMap((entry,i)=>{
  const hit=!q||(lessonTab?matches(entry):folded(entry.title).includes(q)||entry.words.some(matches));
  return hit?[i]:[]
 });
 if(!found.length)return '<p class="empty">Ничего не нашлось. Попробуй другое слово.</p>';
 const pages=Math.ceil(found.length/size);
 lessonPage=Math.max(0,Math.min(pages-1,lessonPage));
 const start=size*lessonPage;
 const list=found.slice(start,start+size).map(i=>{
  if(lessonTab){
   const w=m.words[i];
   return wordRow(w,'inspect:'+i,dictionaryEntry(db,w.es)?.status)
  }
  const s=m.sets[i],n=packCount(db,unit,i),done=n===s.words.length;
  const example=q?s.words.find(matches):null;
  const preview=example?example.es+' · '+example.ru:s.words.slice(0,2).map(w=>w.es).join(' · ');
  return row('set:'+i,'<span class="coin '+(done?'mint':'sun')+'">'+(done?ico('check',22):i+1)+'</span>',
   esc(s.title),esc(preview),tag(n+' / '+s.words.length)+ico('next',16),done?'finished':'')
 }).join('');
 const ranges=Array.from({length:pages},(_,i)=>{
  const begin=i*size,end=Math.min(found.length,begin+size);
  return '<option value="'+i+'"'+(i===lessonPage?' selected':'')+'>'+(begin+1)+'–'+end+' · '+
   esc(lessonTab?m.words[found[begin]].es:m.sets[found[begin]].title)+'</option>'
 }).join('');
 const pager=pages<2?'':'<div class="pager lessonPager">'+
  btn('lessonpage:'+(lessonPage-1),ico('back',19),'round','aria-label="Предыдущая страница" '+(lessonPage?'':'disabled'))+
  '<label class="jump">'+(start+1)+'–'+Math.min(start+size,found.length)+' из '+found.length+ico('down',15)+
   '<select id="jump" aria-label="Перейти на страницу">'+ranges+'</select></label>'+
  btn('lessonpage:'+(lessonPage+1),ico('next',19),'round','aria-label="Следующая страница" '+(lessonPage===pages-1?'disabled':''))+'</div>';
 return pager+'<div class="'+(lessonTab?'glossary lessonWords':'stack')+'">'+list+'</div>'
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
 segment(['Колоды · '+m.sets.length,'Слова · '+m.words.length],'lessontab',lessonTab)+
 '<label class="search">'+ico('search',19)+'<input id="lessonQuery" type="search" placeholder="'+(lessonTab?'Поиск по словам и переводам':'Найти тему или слово')+'" aria-label="Поиск по модулю" value="'+esc(lessonQuery)+'"></label>'+
 '<div id="lessonList">'+lessonList()+'</div></div>'+
 '<div>'+section('Закрепление',tag(parts+' из '+steps+' шагов'))+'<div class="stack">'+
 row('phrases:'+unit,coin('talk','rose'),'Составь фразу','Из слов на испанском',tag(ph+' / '+m.phrases.length)+ico('next',16),ph===m.phrases.length?'finished':'')+
 row('quiz',coin('test','mint'),'Проверь себя','Нужно 2 верных ответа из 3',tag(q+' / 3')+ico('next',16),q>=2?'finished':'')+'</div>'+
 '<p class="foot">'+(old?'Ранее пройденный модуль уже зачтён. Новые колоды можно пройти в своём темпе.':'Чтобы завершить модуль, пройди все колоды, собери фразы и сдай тест.')+'</p>'+
 '<div class="tip"><b>'+ico('bulb',19)+'Подсказка</b><p>'+m.tip+'</p></div>'+
 (complete(db,unit)&&unit<course.length-1?btn('unit:'+(unit+1),'Следующий модуль','secondary'):'')+
 '<p class="foot">Aula Internacional Plus 1 · стр. '+m.pages+'</p></div></div>','lesson')
}
function wordRow(w,action,n){
 return row(action,'',esc(w.es),esc(w.ru),(n!=null?tag(ratings[n],'s'+n):'')+ico('next',17),'word')
}
function cards(){
 const tested=db.marks.length>0;
 return main(heading('Карточки',btn('test',ico('test',18)+(db.attempt.length?'Продолжить тест':'Пройти тест'),'mini'))+
 '<div class="practicegrid">'+practice('loop:0','loop','Без конца','Карточки · ES ⇄ RU')+practice('book','book','По урокам',courseDecks+' '+plural(courseDecks,'колода','колоды','колод'))+practice('phrases:'+current(db),'talk','Составь фразу','Изучаем предложения')+'</div>'+
 (tested?section('Моя колода',btn('learn:'+(cardsFilter===-1?(group(3).length?3:-1):cardsFilter),ico('play',14)+'Тренировать','mini',''+(group(cardsFilter).length?'':'disabled')))+
 segment(['Все 20',...ratings.map((t,n)=>t+' '+group(n).length)],'filter',cardsFilter+1)+
 '<div class="glossary">'+(group(cardsFilter).map(w=>wordRow(w,'one:'+w.base,db.marks[w.base])).join('')||'<p class="empty">Здесь пока нет слов.</p>')+'</div>':
 section('Проверим словарный запас?')+'<p class="lede">Пройди тест из 20 слов, чтобы получить свою колоду. Можно выбрать вариант или ввести перевод.</p>'+btn('test',db.attempt.length?'Продолжить':'Начать тест')),'collection')
}
function progress(){
 const cardsDone=Object.keys(db.seen).length;
 return main(heading('Прогресс',iconBtn('settings','gear','Настройки'))+syncInfo()+
 awardPreview()+
 '<div class="metrics">'+goal()+plate('<h2>Мои результаты</h2><div class="results">'+
 [['book','Модулей',passed(db)+' / 10'],['cards','Карточек курса',cardsDone+' / '+courseCards],['talk','Фраз собрано',Object.keys(db.solved).length+' / 60'],['dict','В словаре',db.lex.length]].map(([id,txt,num])=>line('<span>'+ico(id,18)+txt+'</span>','<b>'+num+'</b>')).join('')+'</div>','totalbox')+'</div>'+
 section('Словарный тест',btn('test',db.attempt.length?'Продолжить':'Пройти тест','mini'))+(db.marks.length?numbers('see'):'<p class="lede">Узнай, какие из 20 базовых слов пора повторить.</p>')+
 '<p class="foot">Карточка даёт 2 XP, собранная фраза и верный ответ в тесте урока дают по 5 XP. За каждое задание баллы начисляются раз в день. Занимайся каждый день, чтобы сохранить серию.</p>','progress')
}
function awardPreview(){
 const all=achievements(db),count=all.filter(a=>a.unlocked).length;
 return btn('awards','<span class="cup">'+ico('trophy',29)+'</span><span class="shelfInfo">'+
 '<span class="line"><strong>Достижения</strong><b>'+count+' из '+all.length+'</b></span>'+
 bar(count/all.length)+'</span>'+ico('next',21),'shelf')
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
function conjugation(w){
 const people=['yo','tú','él / ella / usted','nosotros','vosotros','ellos / ellas / ustedes'];
 if(!w.forms)return w.es==='mañana'?'<p class="foot">Mañana — завтра. La mañana с артиклем — утро.</p>':'';
 return '<div class="forms"><h3>Presente</h3>'+w.forms.map((s,i)=>line('<small>'+people[i]+'</small>','<b>'+esc(s)+'</b>')).join('')+'</div>'
}
function detail(){
 const w=db.lex.find(t=>t.id===selectedWord);
 const sources=[...(w.manual?['Своё слово']:[]),...w.origins.map(s=>s==='test'?'Словарный тест':'Модуль '+s.slice(1))];
 return main(backLine('Словарь','dictback',w.manual?iconBtn('edit','pencil','Изменить слово'):'')+
 plate(line(tag(sources.join(' · ')||'Карточки'),iconBtn('readword','sound','Прослушать'))+
 '<div class="worddetail"><h1>'+esc(w.es)+'</h1><h2>'+esc(w.ru)+'</h2>'+
 (w.ex?'<p lang="es">'+esc(w.ex)+'</p><p>'+esc(w.tr)+'</p>':'')+'</div>'+conjugation(w),'detail')+
 section('Как помнишь слово?')+'<div class="rates">'+ratings.map((r,i)=>btn('status:'+i,(i===w.status?ico('check',16):'')+r,'s'+i)).join('')+'</div>'+
 btn('loop:2',ico('loop')+'Повторять словарь','secondary wide')+(w.manual?btn('remove',ico('bin',18)+'Удалить своё слово','simple danger'):'') ,'narrow detailpage')
}
function editWord(){
 const w=db.lex.find(w=>w.id===editId)||{};
 const field=(id,title,placeholder,required=false)=>'<label>'+title+'<input name="'+id+'" autocomplete="off" maxlength="'+(required?90:180)+'" value="'+esc(w[id])+'" placeholder="'+placeholder+'" '+(required?'required':'')+'></label>';
 return main(backLine(editId?'Изменить слово':'Новое слово','editback')+
 '<form id="wordform" class="plate"><h2>Своя карточка</h2>'+
 field('es','По-испански','Например, la playa',true)+field('ru','Перевод','Пляж',true)+
 '<details '+(w.ex?'open':'')+'><summary>Пример и перевод · по желанию</summary>'+field('ex','Предложение на испанском','Vamos a la playa.')+field('tr','Перевод предложения','Пойдём на пляж.')+'</details>'+
 '<div id="formerror" role="alert"></div><button class="primary" type="submit">'+(editId?'Сохранить изменения':'Добавить в словарь')+'</button></form>','narrow')
}
function saveWord(form){
 const data=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim().replace(/\s+/g,' ')]));
 const fail=msg=>$('#formerror').textContent=msg;
 if(!editId&&db.lex.filter(w=>w.manual).length>=1500)return fail('В словаре уже 1500 своих слов. Освободи место для новой записи.');
 if(Object.values(data).some(x=>/[<>\p{Cc}\p{Cs}]/u.test(x)))return fail('Убери служебные символы и угловые скобки.');
 if(!clean(data.es)||!clean(data.ru))return fail('Заполни слово и перевод.');
 if(!!data.ex!==!!data.tr)return fail('Добавь и пример, и его перевод или оставь оба поля пустыми.');
 const dupe=dictionaryEntry(db,data.es);if(dupe&&dupe.id!==editId)return fail('Это слово уже есть в словаре.');
 const existing=db.lex.find(w=>w.id===editId);
 if(existing?.origins.length&&!same(existing.es,data.es))return fail('Это слово уже встречалось в приложении. Для другого слова создай отдельную запись.');
 const old=JSON.stringify(db);
 if(existing){
  if(!same(existing.es,data.es)){delete existing.forms;delete existing.accept}
  Object.assign(existing,data)
 }else record(db,{...data,manual:true},2,null);
 save();
 if(!persisted){db=JSON.parse(old);return fail('Не удалось сохранить слово в этом браузере.')}
 if(!editId){query='';dictFilter=0;dictPage=0}
 go(editId?'detail':'dict');notify(editId?'Слово обновлено':'Добавлено в словарь')
}
function speak(s,ru=false){
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return notify('Озвучка недоступна в этом браузере');
 speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(s);
 u.lang=ru?'ru-RU':'es-ES';u.rate=.85;
 const v=speechSynthesis.getVoices().filter(v=>v.lang.startsWith(ru?'ru':'es'));
 if(v.length)u.voice=v.find(v=>v.lang===u.lang)||v[0];
 u.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))notify('Не удалось воспроизвести голос')};
 speechSynthesis.speak(u)
}
function flash(){
 const {w,reverse:rev}=deck.card,back=deck.back,loop=deck.kind==='loop',short=deck.short,detail=back||!short;
 const source=rev?w.ru:w.es,target=rev?w.es:w.ru,
 ex=rev?w.tr:w.ex,tr=rev?w.ex:w.tr;
 const lang=rev?'RU → ES':'ES → RU';
 const header=loop?backLine('Без конца','stop',iconBtn('pool','gear','Выбрать слова'))+
 line(btn('pool',esc(deck.name)+ico('down',15),'mini'),'<b>Карточка '+deck.turn+'</b>','loophead'):
 backLine(deck.title,'deckback')+(deck.list.length>1?turns(deck.i+1,deck.list.length):'');
 const prompt=back?(deck.checked==null?'':tag(deck.checked?'Верно!':'Сверь перевод',deck.checked?'s2':'s0')):tag(lang);
 const mode=loop?segment(['Устно','Письменно'],'loopy',Number(deck.writing)):segment(['С примером','Кратко'],'short',Number(short));
 const html='<div class="paper '+(back?'back':'front')+'">'+
 line(prompt,iconBtn('sound','sound','Прослушать'))+
 '<button type="button" class="face '+(source.length>16?'long':'')+'" data-do="flip" aria-label="'+(back?'К слову':'Показать перевод')+'">'+
 '<strong>'+esc(source)+'</strong>'+(back?'<b>'+esc(target)+'</b>':'')+
 (detail&&ex?'<span>'+esc(ex)+'</span>'+(back?'<small>'+esc(tr)+'</small>':''):'')+
 '</button>'+(back&&deck.answer?'<p class="answercopy">Твой ответ · '+esc(deck.answer)+'</p>':'')+
 (back&&(loop||!short||deck.revealFull)?conjugation(w):'')+
 (back&&!loop&&short&&w.forms?btn('showforms',deck.revealFull?'Скрыть формы':'Показать формы','link'):!back?ico('sun',26):'')+'</div>';
 let controls;
 if(!back){
  controls=loop&&deck.writing?'<form id="translation"><input name="typed" autocomplete="off" placeholder="'+(rev?'Перевод на испанский':'Перевод на русский')+'" aria-label="Перевод" value="'+esc(deck.answer)+'" maxlength="100"><div class="pair">'+btn('flip','Не знаю','simple')+'<button type="submit" class="primary">Проверить</button></div></form>':btn('flip',ico('flip',21)+'Показать перевод')
 }else controls='<div class="rates">'+ratings.map((r,j)=>btn('rate:'+j,r,'s'+j)).join('')+'</div>';
 return main(header+mode+html+'<div class="controls">'+controls+'</div>','narrow activity flash')
}
function startDeck(list,kind,title,exit,opts={}){
 if(!list.length)return notify('Пока нет слов для этой тренировки');
 deck={kind,title,exit,list,i:0,card:list[0],short:false,gain:0,back:false,answer:'',checked:null,known:0,...opts};go('flash')
}
function pools(){return [...loopPools(db),{name:'Из словаря',items:filtered()}]}
function startLoop(n){
 const pool=pools()[n];
 if(!pool?.items.length)return notify('Сначала добавь слова в словарь');
 const change=screen==='flash',session={kind:'loop',exit:change?deck.exit:screen,name:pool.name,pool:pool.items,source:n,turn:0,known:0,gain:0,short:true,writing:change?deck.writing:false,back:false,bag:[],answer:'',checked:null};
 session.card=drawLoop(session);deck=session;go('flash')
}
function rate(n){
 if(!deck.back)return;
 const {w}=deck.card;
 const item=markStudy(db,w,n,deck.kind==='set'||(deck.kind==='one'&&deck.exit==='unit'));
 if(n===2)deck.known++;
 const gain=credit(db,'card:'+item.id,2);deck.gain+=gain;
 if(deck.kind==='loop'){
  deck.writtenRun=deck.firstTry===true?(deck.writtenRun||0)+1:0;
  rememberBests(db,deck.turn,deck.writtenRun);
  deck.firstTry=undefined
 }
 save();
 deck.checked=null;deck.answer='';deck.back=false;deck.revealFull=false;
 if(deck.kind==='loop')deck.card=drawLoop(deck);
 else if(++deck.i<deck.list.length)deck.card=deck.list[deck.i];
 else{
  if(deck.kind==='one')return go(deck.exit);
  const courseMode=deck.kind==='set',k=deck.k;
  const next=courseMode?nextDeck(db,unit,k):-1;
  const continueCourse=next>=0?['set:'+next,'Следующая колода']:
    countSolved(db,unit)<course[unit].phrases.length?['phrases:'+unit,'Составить фразы']:
    !(db.quiz[unit]>=2)?['quiz','Проверь себя']:['book','К курсу'];
  return finish('¡Muy bien!','Карточек пройдено — '+deck.i+'. Знакомых — '+deck.known+'. Все слова этой тренировки есть в словаре.',deck.gain,
    courseMode?continueCourse:['cards','К карточкам'],
    courseMode?['unitpage','К уроку']:['dict','Открыть словарь'])
 }
 render();if(gain)notify('+'+gain+' XP')
}
function newPhrase(i=0){
 task=phraseTask(unit,i);task.gain=i?(taskGain||0):0;go('sentence')
}
let taskGain=0;
function sentence(){
 const t=task,full=t.selected.length===t.solution.length;
 const token=(text,first=false)=>first||/^(ana|pablo|daniel|barcelona|sara|berlín|lima|cuba|argentina|sevilla|españa|madrid)$/.test(text)?text[0].toUpperCase()+text.slice(1):text;
 const picked=t.selected.map((j,i)=>btn('drop:'+i,token(t.bank[j],i===0),'token picked',t.correct?'disabled':'')).join('');
 const pieces=t.bank.map((w,j)=>btn('pick:'+j,token(w),'token '+(t.selected.includes(j)?'gone':''),t.selected.includes(j)||t.correct||full?'disabled':'')).join('');
 const info=['Все слова пригодятся','1 лишнее слово','2 лишних слова'][t.decoys];
 return main(backLine('Составь фразу','phraseback')+turns(t.i+1,6)+
 plate(line(tag('Модуль '+unit),'<small>'+info+'</small>')+
 '<h2>'+t.p.ru+'</h2><div class="tray '+(t.correct?'correct':'')+'">'+(picked||'<span>Нажимай на слова по порядку</span>')+'</div>'+
 (!t.correct?line(btn('hint',ico('bulb',18)+'Подсказать','link'),btn('clear',ico('reset',17)+'Очистить','link',t.selected.length?'':'disabled'),'tools')+'<div class="bank">'+pieces+'</div>':
 '<div class="feedback good">'+line('<b>Верно! '+(t.added?'+'+t.added+' XP':'')+'</b>',iconBtn('listenphrase','sound','Прослушать фразу'))+'<p>'+esc(t.correct)+'</p></div>')+
 (t.wrong?'<div class="feedback bad" role="status"><b>Попробуй ещё раз</b><p>Нажми на слово в ответе, чтобы вернуть его вниз.</p>'+(t.mistakes>=2?'<p>Образец · '+t.p.es+'</p>':'')+'</div>':''),'phrasebox')+
 '<div class="controls">'+(t.correct?btn('nextphrase',t.i===5?'Результат':'Дальше'):btn('verify','Проверить','primary',full?'':'disabled'))+'</div>','narrow activity')
}
function verify(){
 if(task.selected.length!==task.solution.length||task.correct)return;
 if(checkPhrase(task)){
  const key=unit+'-'+task.i;
  db.solved[key]=true;task.added=credit(db,'phrase:'+key,5);taskGain+=task.added;save()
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
  db.marks=db.attempt;db.attempt=[];db.demo=false;
  basics.forEach((w,j)=>{
   const known=dictionaryEntry(db,w.es);
   if(db.marks[j]===2)record(db,w,2,'test');
   else if(known)known.status=db.marks[j]
  });
  const n=group(3).length;
  save();finish('Тест завершён',n?'В твоей колоде '+wordCount(n)+'. Знакомые слова уже в словаре.':'Все слова знакомы! Пора начать урок.',0,n?['learn:3','Учить слова']:['book','Перейти к урокам'],['home','На главную'],true)
 }else{save();render()}
}
function question(){
 const q=course[unit].quiz[quiz.i],done=quiz.sel!==null,ok=quiz.sel===q.correct;
 return main(backLine('Проверь себя','unitpage')+turns(quiz.i+1,3)+plate('<h2>'+q.q+'</h2><div class="choices">'+
 q.choices.map((c,j)=>btn('answer:'+j,c+(done&&j===q.correct?ico('check',20):done&&quiz.sel===j?ico('close',20):''),'choice '+(done&&j===q.correct?'right':done&&j===quiz.sel?'wrong':''),done?'disabled':'')).join('')+'</div>'+
 (done?'<div class="feedback '+(ok?'good':'bad')+'" role="status"><b>'+(ok?'Верно!'+(quiz.added?' +5 XP':''):'Ответ — '+q.choices[q.correct])+'</b><p>'+q.why+'</p></div>':''),'quizbox')+
 (done?'<div class="controls">'+btn('next',quiz.i===2?'Результат':'Дальше')+'</div>':''),'narrow activity')
}
const screens={home,cards,book,unit:unitPage,dict:dictionary,detail,edit:editWord,chart:progress,awards,test,flash,sentence,quiz:question,summary:results};
const dialog=$('#modal');
function modal(title,body){
 dialog.innerHTML=line('<h2 id="modalTitle">'+title+'</h2>',iconBtn('close','close','Закрыть'))+body;
 if(!dialog.open)dialog.showModal()
}
function reminderControl(){
 if(!reminders)return '';
 return '<div class="reminderSetting">'+
  btn('reminder','<span>Напоминание о занятии<small>Каждый день в 19:00 по твоему времени</small></span>'+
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
 if(dialog.open)dialog.close();
 $('#notice').classList.remove('visible');screen=to;render()
}
function act(action){
 const [a,p]=action.split(':'),n=Number(p);
 rollover(db);
 if(nav.some(t=>t[0]===a)){
  cardsFilter=-1;dictFilter=0;dictPage=0;query='';go(a);return
 }
 switch(a){
 case 'sync':if(dialog.open)dialog.close();sync.retry();break;
 case 'settings':settings();break;
 case 'reminder':reminders?.toggle();break;
 case 'reminderRetry':reminders?.refresh('retry');break;
 case 'awards':chartScroll=$('.view').scrollTop;go('awards');break;
 case 'awardgroup':awardGroup=n;render(true);break;
 case 'award':showAward(p);break;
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
 case 'learn':startDeck(group(n).map(w=>({w,reverse:false})),'personal','Моя колода',screen==='summary'?'cards':screen);break;
 case 'one':startDeck([{w:basics[n]}],'one','Моя колода','cards');break;
 case 'unit':if(screen!=='unit')from=screen==='home'?'home':'book';openUnit(n);break;
 case 'unitback':go(from);break;
 case 'unitpage':go('unit');break;
 case 'lessontab':lessonTab=n;lessonPage=0;render(true);break;
 case 'lessonpage':lessonPage=n;$('#lessonList').innerHTML=lessonList();break;
 case 'set':
  if(screen==='summary'&&n>=0){lessonTab=0;lessonQuery='';lessonPage=Math.floor(n/decksPerPage)}
  startDeck(lessonCards(db,unit,n),'set',course[unit].sets[n]?.title||'Смешанная колода','unit',{k:n,short:n===3||n===-1});break;
 case 'inspect':startDeck([{w:course[unit].words[n]}],'one','Модуль '+unit,'unit',{back:true});break;
 case 'sound':{
  const {w,reverse}=deck.card,ru=reverse&&!deck.back;
  speak((ru?w.ru:w.es)+(!deck.short&&!deck.kind.includes('loop')&&w.ex?'. '+(ru?w.tr:w.ex):''),ru);break
 }
 case 'hear':speak(basics[db.attempt.length].es);break;
 case 'showforms':deck.revealFull=!deck.revealFull;render();break;
 case 'short':deck.short=!!n;render();break;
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
 case 'dictback':go('dict');$('.view').scrollTop=dictScroll;break;
 case 'detail':dictScroll=$('.view').scrollTop;selectedWord=p;go('detail');break;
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
   delete w.manual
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
 case 'hint':helpPhrase(task);render(true);break;
 case 'listenphrase':speak(task.correct);break;
 case 'verify':verify();break;
 case 'nextphrase':if(task.correct){
  if(task.i<5)newPhrase(task.i+1);
  else finish('Все фразы собраны!','Готово 6 предложений из модуля «'+course[unit].title+'».',taskGain,['quiz','Проверь себя'],['unitpage','К уроку'])
 }break;
 case 'quiz':quiz={i:0,sel:null,score:0,gain:0,added:0};go('quiz');break;
 case 'answer':
  if(quiz.sel!==null)break;
  quiz.sel=n;quiz.added=0;
  if(n===course[unit].quiz[quiz.i].correct){quiz.score++;quiz.added=credit(db,'q:'+unit+'-'+quiz.i,5);quiz.gain+=quiz.added;save()}render();break;
 case 'next':
  if(++quiz.i<3){quiz.sel=null;render();break}
  db.quiz[unit]=Math.max(db.quiz[unit]||0,quiz.score);save();
  finish(quiz.score<2?'Ещё раз?':complete(db,unit)?'Модуль пройден!':'Тест пройден!', 'Верных ответов — '+quiz.score+' из 3. '+(quiz.score<2?'Нужно хотя бы два.':complete(db,unit)?'¡Muy bien!':'Осталось закончить тренировки модуля.'),quiz.gain,quiz.score<2?['quiz','Попробовать снова']:complete(db,unit)?['book','К курсу']:['unitpage','К тренировкам'],quiz.score<2?['unitpage','К уроку']:['home','На главную']);break
 }
}
let phraseExit='home';
document.addEventListener('click',e=>{const b=e.target.closest('button[data-do]');if(b&&!b.disabled)act(b.dataset.do)});
document.addEventListener('change',e=>{
 if(e.target.id==='jump')act('lessonpage:'+e.target.value)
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
  unit=current(db);loaded=true;render();return
 }
 if(db.resetId!==old.resetId){go('home');return}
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
window.addEventListener('pagehide',()=>sync.flush());
function resumeSol(){sync.resume();reminders?.refresh()}
window.addEventListener('online',resumeSol);
window.addEventListener('focus',resumeSol);
if(reminders&&uiVersion('8.0'))tgRun(()=>tg.onEvent('activated',()=>reminders.refresh()));
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){sync.flush();return}
 if(loaded&&db.last!==today()){rollover(db);if(screen==='home'||screen==='chart')render()}
 resumeSol()
});
beginSol();
