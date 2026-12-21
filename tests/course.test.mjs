import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url), __dirname=fileURLToPath(new URL('.',import.meta.url));
const fs =require("fs"),assert=require("assert/strict")
const path=require("node:path").join(__dirname,"../web/")
const source=['config','vocab','modules','sets','phrases','ui','study','lessons','examples','achievements','antiawards','merge','sync','launch','reminders','challenge','challengeui','app'].map(n=>fs.readFileSync(path+n+'.js','utf8')).join('\n;')
const recordMap=new Map()
const dom={}
const doc={getElementById(name){return this.querySelector('#'+name)},events:{},addEventListener(k,fn){this.events[k]=fn},querySelector(s){return dom[s] ||= {classList:{add(){},remove(){},toggle(){}},insertAdjacentHTML(){},close(){this.open=false},showModal(){this.open=true},set innerHTML(v){assert(!v.includes('undefined')&&!v.includes('NaN'));this.val=v}}}}
const args={assert,window:{scrollTo(){},addEventListener(){}},location:{hash:''},document:doc,localStorage:{getItem(k){return recordMap.get(k)||null},setItem(k,v){recordMap.set(k,v)}},FormData:class {constructor(data){return Object.entries(data)}},clearTimeout(){},setTimeout(){},console}
const tests=`
assert.equal(db.lex.length,0);assert(!db.demo);assert.equal(db.xp,0)
const old=initStudy({quiz:{1:3},marks:fresh().marks,earned:{"w:m1-2":2},xp:33,history:{[today()]:33}})
assert.equal(passed(old),1)
assert.equal(old.xp,33)
assert(old.seen['m1-2'])

const reload=()=>db=initStudy(JSON.parse(localStorage.getItem('sol.guest.v1')).state)
act('dict');act('new');saveWord({es:' la bóveda ',ru:'свод',ex:'La bóveda',tr:'Свод'});assert.equal(db.lex.length,1);reload()
const uId=dictionaryEntry(db,'la bóveda').id
act('new');saveWord({es:'La Bóveda!',ru:'потолок',ex:'',tr:''}); assert.equal(db.lex.length,1)
act('detail:'+uId);act('edit'); saveWord({es:'la bóveda',ru:'свод, хранилище',ex:'',tr:''});reload()
act('dict');query='boveda';assert.equal(filtered().length,1);query=''
act('dictfilter:2');act('loop:4');for(let i=0;i<10;i++){const old=deck.card.reverse;act('flip');act('rate:2');assert.equal(deck.card.reverse,!old)}
assert.equal(db.records.round,10);assert(!db.records.written)
act('loopy:1')
const sendAnswer=value=>document.events.submit({preventDefault(){},target:{id:'translation',elements:{typed:{value}}}})
const correct=()=>deck.card.reverse?deck.card.w.es:deck.card.w.ru
sendAnswer('неверно');act('flip');sendAnswer(correct());act('rate:2')
assert(!db.records.written,'retry after revealing the answer cannot count')
for(let j=0;j<5;j++){sendAnswer(correct());act('rate:2')}
assert.equal(db.records.written,5);assert.equal(db.records.round,16)
assert(unlocked.has('written-5'));act('flip');act('rate:2')
assert.equal(deck.writtenRun,0);assert.equal(db.records.written,5)
act('stop');act('quit');act('chart');act('awards');assert.equal(screen,'awards')
for(let i=0;i<5;i++){
 act('awardgroup:'+i);assert.equal((document.getElementById('app').val.match(/class="awardTile/g)||[]).length,6);
 for(const a of achievements(db).filter(x=>x.group===i)){
  act('award:'+a.id);assert(dialog.open);assert(dialog.val.includes(a.goal));act('close')
 }
}
act('chartback');assert.equal(screen,'chart');act('home');act('init:fresh');assert(!db.records?.round)
assert.equal(db.lex.length,1)
for(const w of basics){act('select:'+w.correct);act('confirm')}
reload()
assert.equal(db.lex.length,21)
assert.equal(screen,'summary')
act('dict');assert.equal((wordList().match(/data-do="detail:/g)||[]).length,12)
act('page:1');assert.equal((wordList().match(/data-do="detail:/g)||[]).length,9)
assert.equal(filtered().length,21)
act('dictfilter:2');assert.equal(dictPage,0)
console.log('legacy, custom words, singleton endless, test ok')
act('book');act('unit:3')
const searchLesson=value=>docInput({target:{id:'lessonQuery',value}});
const docInput=document.events.input;
searchLesson('солончак');assert(lessonList().includes('el salar'))
act('lessontab:1');searchLesson('oceano');assert(lessonList().includes('el océano'))
searchLesson('нет_такого_слова');assert(lessonList().includes('Ничего не нашлось'))
searchLesson('');act('lessonpage:999');assert(lessonList().includes('inspect:'+(course[3].words.length-1)))
act('unitback');act('unit:0');act('lessontab:1');act('lessonpage:2');act('inspect:20');act('rate:2')
assert(db.seen['m0-20']);assert.equal(lessonPage,2);assert.equal(lessonTab,1);assert.equal(screen,'unit')
let variants=0
for(let u=0;u<10;u++){
 act('book');act('unit:'+u)
 let words=new Set()
 assert.equal((lessonList().match(/data-do="topic:/g)||[]).length,pageSpan(syllabus[u].topics.length));
 act('lessontab:1');assert.equal((lessonList().match(/data-do="inspect:/g)||[]).length,10)
 act('lessonpage:2');act('inspect:20');assert.equal(deck.card.w.id,'m'+u+'-20');act('deckback')
 act('lessontab:0')
 for(const k of syllabus[u].order){
  const lesson=syllabus[u].byKey.get(k);
  act('lessonpage:'+Math.floor(lesson.topic/pageSpan(syllabus[u].topics.length)));
  assert(lessonList().includes('data-do="topic:'+lesson.topic+'"'))
  act('topic:'+lesson.topic);assert.equal(screen,'topic')
  assert(topicScreen().includes('data-do="set:'+k+'"'),u+' lesson '+k)
  act('set:'+k);assert.equal(deck.list.length,5)
  assert(deck.title.startsWith(lesson.code+' · '))
  for(let i=0;i<5;i++){
   let w=deck.card.w;assert.ok(w.ex&&w.tr&&w.es&&w.ru);assert.ok(!w.forms||w.forms.length===6)
   assert(checkTranslation(w.es,w,true));assert(checkTranslation(w.ru,w,false))
   assert.equal(cardExamples(w).length,3,w.es)
   words.add(clean(w.es));act('flip');act('rate:2');assert(dictionaryEntry(db,w.es))
  }
  assert.equal(packCount(db,u,k),5);assert.equal(screen,'summary')
  const following=nextLesson(db,u,k)
  if(following>=0)assert.equal(summary.primary[0],'set:'+following)
  reload();act(summary.secondary[0]);assert.equal(screen,'topic');act('unitpage')
 }
 assert.equal(words.size,course[u].words.length);assert.equal(nextLesson(db,u),-1)
 const before=db.xp
 act('set:-1');assert.equal(deck.list.length,10);assert.equal(unique(deck.list.map(c=>c.w)).length,10)
 for(let j=0;j<10;j++){act('flip');act('rate:2')}
 assert.equal(db.xp,before)
 act('unitpage');act('phrases:'+u)
 for(let i=0;i<6;i++){
  let t=task
  for(const v of t.variants){
   variants++
   let q=phraseTask(u,i)
   for(const p of wordsOf(v)){
    let j=q.bank.findIndex((k,n)=>k===p&&!q.selected.includes(n))
    assert(j>=0);q.selected.push(j)
   }
   assert(checkPhrase(q))
  }
  for(let j=0;j<t.solution.length;j++)act('hint')
  act('verify');assert(task.correct)
  act('nextphrase')
 }
 assert.equal(screen,'summary');act('quiz')
 for(let i=0;i<3;i++){act('answer:'+course[u].quiz[i].correct);act('next')}
 reload();assert(complete(db,u));assert.equal(passed(db),u+1)
}
console.log('all lessons passed',passed(db),db.lex.length,Object.keys(db.solved).length,Object.keys(db.seen).length,variants,db.xp)
for(const p of loopPools(db)){
 let s={turn:0,bag:[],pool:p.items}
 let seen=new Set(),prev=null,dir
 for(let j=0;j<p.items.length*10;j++){
  let {w,reverse}=drawLoop(s)
  if(p.items.length>1)assert.notEqual(prev,clean(w.es))
  prev=clean(w.es)
  if(j%2)assert.notEqual(reverse,dir);dir=reverse
  seen.add(prev)
  if((j+1)%p.items.length===0){assert.equal(seen.size,p.items.length);seen.clear()}
 }
}
act('dict');act('detail:'+dictionaryEntry(db,'la bóveda').id);act('remove');act('del');reload();assert(!dictionaryEntry(db,'la bóveda'))
console.log('all pools and delete ok')
const cases=Object.keys(db.lex);console.log('storage bytes',JSON.stringify(db).length)
`
require('node:test')('Full guest course with manual words, reset, quiz, all course cards and sentence variants',()=>new Function(...Object.keys(args),source+'\n'+tests)(...Object.values(args)))

function scenario(name,body,search){
 require('node:test')(name,()=>{
  recordMap.clear()
  const input={...args,location:{...args.location,search}}
  new Function(...Object.keys(input),source+'\n'+body)(...Object.values(input))
 })
}

scenario('Daily link only accepts a single course card and never selects a personal entry',`
assert.equal(screen,'home')
for(const search of ['','?word=','?word=m1-2&word=m0-10','?word=m0-999','?word=v11','?word=d1','?word=m00-10','?word=m0-02','?word=m0-5%3Csvg%3E'])assert.equal(linkedWord(search),undefined)
for(const m of course)for(const w of m.words)assert.equal(linkedWord('?word='+w.id),w)
`,'?word=d1')

scenario('Daily Telegram link opens a study card once, saving is explicit and independent of course progress',`
const app=document.getElementById('app'),w=byId.get('m0-10')
assert.equal(screen,'daily')
for(const label of ['Слово дня','Прослушать','Добавить в словарь','yo/я',w.es,w.ru,...w.forms,...cardExamples(w).flat()])assert(app.val.includes(esc(label)),label)
assert(!app.val.includes('data-do="rate:'))
assert.equal(db.lex.length,0)
assert.equal(localStorage.getItem('sol.guest.v1'),null)
act('saveDaily');act('saveDaily')
assert(app.val.includes('В словаре'));assert(!app.val.includes('Добавить в словарь'))
const saved=JSON.parse(localStorage.getItem('sol.guest.v1')).state
assert.equal(saved.lex.length,1);assert.equal(saved.lex[0].es,w.es);assert.deepEqual(saved.lex[0].origins,['u0'])
assert.equal(saved.lex[0].status,0);assert.equal(saved.xp,0);assert.deepEqual(saved.seen,{});assert.deepEqual(saved.marks,[])
act('detail:'+saved.lex[0].id);assert.equal(screen,'detail')
act('dictback');assert.equal(screen,'daily')
act('home');applyState(saved);assert.equal(screen,'home')
act('dict');act('detail:'+saved.lex[0].id);act('dictback');assert.equal(screen,'dict')
`,'?word=m0-10')

scenario('Daily card respects an existing custom translation and rating after sync',`
const previous=fresh(false)
const entry=record(previous,{manual:true,es:'HOLA!',ru:'здравствуй',ex:'¡Hola, Juan!',tr:'Здравствуй, Хуан!'},2)
const original=JSON.stringify(entry)
applyState(previous)
assert.equal(screen,'daily');assert(document.getElementById('app').val.includes('В словаре'))
act('saveDaily');assert.equal(db.lex.length,1);assert.equal(JSON.stringify(db.lex[0]),original)
act('detail:'+entry.id);assert(detail().includes('здравствуй'))
`,'?word=m0-0')

scenario('Topics cover every lesson once, progress and order follow the visible deck',`
assert.equal(courseDecks,68);assert.equal(courseLessons,480);assert.equal(courseCards,2400)
for(const [u,{topics,order,byKey}] of syllabus.entries()){
 assert.deepEqual(order.toSorted((a,b)=>a-b),course[u].sets.map((_,k)=>k))
 assert.equal(byKey.size,order.length)
 assert.equal(topics.length,new Set(topics.map(t=>t.title)).size)
 for(const t of topics){
  assert(t.lessons.length>=2)
  for(const [i,l] of t.lessons.entries()){
   assert.equal(l.code,(t.index+1)+'.'+(i+1))
   assert.equal(l.words,course[u].sets[l.k].words)
  }
 }
}
act('book');act('unit:1')
assert(lessonList().includes('Числа'))
act('topic:0')
assert(topicScreen().includes('Урок 1'));assert(topicScreen().includes('1.1'))
act('set:14');assert(deck.list.every(c=>!c.reverse))
for(let i=0;i<5;i++){act('flip');act('rate:2')}
assert.deepEqual(summary.primary,['set:15','Следующий урок'])
act(summary.primary[0]);assert.equal(deck.k,15);assert.equal(deck.exit,'topic')
act('deckback');assert.equal(screen,'topic')
assert.deepEqual(topicProgress(db,1,syllabus[1].topics[0]),{studied:5,done:1,total:40,finished:false})
act('unitpage');document.events.input({target:{id:'lessonQuery',value:'noventa'}})
assert(lessonList().includes('1.8'));act('topic:0');assert.equal(topicPage,1)
assert(topicScreen().includes('noventa'));act('set:20');assert(deck.list.every(c=>c.reverse))
for(let i=0;i<5;i++){act('flip');act('rate:2')}
assert.deepEqual(summary.primary,['set:15','Следующий урок'])
act(summary.secondary[0]);act('unitpage');assert.equal(lessonQuery,'noventa')
for(const l of syllabus[1].topics[0].lessons)for(const w of l.words)db.seen[w.id]=true
assert.equal(nextLesson(db,1,20),0);assert(topicProgress(db,1,syllabus[1].topics[0]).finished)
`)

scenario('All built-in cards have three Spanish examples and translations without enlarging profiles',`
assert.equal(allWords.length,2420)
assert.equal(Object.keys(extraExamples).length,allWords.length)
const examples=new Set()
for(const w of allWords){
 const pairs=cardExamples(w)
 assert.equal(new Set(pairs.map(p=>clean(p[0]))).size,3,w.id)
 assert.equal(new Set(pairs.map(p=>clean(p[1]))).size,3,w.id)
 for(const [es,ru] of pairs){
  assert.match(es,/[A-Za-záéíóúñ]/)
  assert.match(ru,/[а-яё]/i)
  assert(!examples.has(clean(es)),es);examples.add(clean(es))
 }
 const item=record(db,w,1)
 assert(!item.extraExamples)
 assert.equal(cardExamples(item).length,3,w.id)
}
assert.equal(examples.size,7260)
`)

scenario('The example picker, translation and compact mode work on both sides and in both directions',`
for(const reverse of [false,true]){
 const w=byId.get('m0-2')
 startDeck([{w,reverse}],'one','Первые фразы','unit')
 act('short:0')
 const pairs=cardExamples(w)
 for(let i=0;i<3;i++){
  const [a,b]=reverse?pairs[i].toReversed():pairs[i]
  assert(!deck.back);assert(flash().includes(esc(a)));assert(!flash().includes(esc(b)))
  act('flip');assert(flash().includes(esc(a)));assert(flash().includes(esc(b)))
  act('short:1');assert(deck.back)
  assert(flash().includes(w.es)&&flash().includes(w.ru));assert(!flash().includes('exampleNav'))
  for(const [es,ru] of pairs)assert(!flash().includes(esc(es))&&!flash().includes(esc(ru)))
  act('flip');assert(!flash().includes(esc(a)));assert(!flash().includes(esc(b)))
  act('short:0');assert(flash().includes(esc(a)));act('example:1')
 }
 assert.equal(deck.exampleIndex,0);act('example:-1');assert.equal(deck.exampleIndex,2)
}
const w=byId.get('v11')
startDeck([{w},{w:byId.get('v10')}],'personal','Моя колода','cards')
act('flip');act('example:1')
for(const label of ['yo/я','tú/ты','él/он','ella/она','usted/Вы','nosotros/мы','vosotros/вы','ellos/они','ellas/они','ustedes/вы'])assert(flash().includes(label))
assert(flash().includes('encuentro'));act('short:1')
assert(!flash().includes('Presente'));act('short:0');act('rate:1');assert.equal(deck.exampleIndex,0)
act('cards');act('loop:2');assert(!flash().includes('exampleNav'))
act('flip');assert(flash().includes('Пример 1 из 3'));act('example:1');assert(flash().includes('Пример 2 из 3'))
act('rate:1');assert(!flash().includes('exampleNav'))
act('dict');act('detail:'+db.lex[0].id);assert(detail().includes('yo/я'))
assert.equal((detail().match(/class="wordExample"/g)||[]).length,3)
`)

scenario('Personal examples can be edited, survive reset and never mix different word meanings',`
const own={es:'el boceto',ru:'эскиз',ex:'Un boceto a lápiz.',tr:'Карандашный эскиз.',ex1:'Hago un boceto.',tr1:'Я делаю набросок.',ex2:'¿Es tu boceto?',tr2:'Это твой эскиз?'}
act('dict');act('new');saveWord({...own,tr2:''});assert.equal(screen,'edit')
saveWord({...own,ex1:own.ex});assert.equal(screen,'edit')
saveWord(own);assert.equal(db.lex.length,1);assert.equal(cardExamples(db.lex[0]).length,3)
act('detail:'+db.lex[0].id);act('edit');assert(editWord().includes(own.ex2))
saveWord({...own,ex1:'',tr1:''});assert.deepEqual(cardExamples(db.lex[0]),[[own.ex,own.tr],[own.ex2,own.tr2]])
act('init:fresh');assert.equal(cardExamples(db.lex[0]).length,2)
assert.deepEqual(cardExamples({id:'d1',es:'mañana',ru:'утро',ex:'',tr:''}),[])
assert.equal(cardExamples({id:'d2',es:'encontrar',ru:'находить',ex:'',tr:''}).length,3)
`)

scenario('Two quick taps advance buenos días from example 1 to 3 across renders without flipping the card',`
const w=course[0].words.find(word=>word.es==='buenos días')
startDeck([{w}],'one','Первые фразы','unit')
act('short:0');act('flip')
const app=document.getElementById('app')
assert(app.val.includes('Пример 1 из 3'))
for(const i of [1,2]){
 const target={
  isConnected:true,dataset:{do:'example:1'},
  closest(s){return s==='button'||s==='button[data-do]'?this:null},
  click(){document.events.click({target})}
 }
 const point={clientX:247,clientY:345}
 const event={target,timeStamp:i*140,cancelable:true,touches:[point],changedTouches:[point],
  preventDefault(){this.defaultPrevented=true}}
 document.events.touchstart(event)
 event.timeStamp+=45;event.touches=[]
 document.events.touchend(event)
 if(!event.defaultPrevented)target.click()
 target.isConnected=false
 assert.equal(!!event.defaultPrevented,i===2)
 assert(app.val.includes('Пример '+(i+1)+' из 3'))
 assert(deck.back&&deck.card.w===w)
}
`)

scenario('A Telegram practice link opens the linked sentence once, supports correction and preserves lesson progress',`
const html=()=>document.getElementById('app').val
assert.equal(screen,'sentence')
assert(task.daily)
const prev=JSON.stringify(db)
assert(html().includes('ideal')&&html().includes('идеальный'))
assert(!html().includes('1 из 6'))
assert.equal(task.p.es,'Este día es ideal para un paseo en bici.')
const words=task.bank.slice()
applyState(JSON.parse(prev))
assert.deepEqual(task.bank,words)
for(let i=0;i<words.length;i++)act('pick:'+i)
act('verify')
assert(task.wrong);assert(html().includes('Попробуй ещё раз'))
act('drop:0');act('clear')
for(let i=0;i<words.length;i++)act('hint')
act('verify');act('verify')
assert(task.correct)
assert(html().includes('Верно!')&&html().includes(task.p.es))
act('nextphrase');assert.equal(screen,'daily')
assert.equal(JSON.stringify(db),prev)
assert.equal(localStorage.getItem('sol.guest.v1'),null)
act('saveDaily')
assert(html().includes('Составить предложение'))
const after=JSON.stringify(db)
act('practiceDaily')
assert.equal(screen,'sentence');act('phraseback')
assert.equal(screen,'daily');assert.equal(JSON.stringify(db),after)
act('home');applyState(JSON.parse(after));assert.equal(screen,'home')
act('phrases:0');assert(!task.daily);assert(html().includes('1 из 6'))
`,'?word=m1-214&practice=1')

scenario('An ambiguous exercise URL stays on the read-only word card',`
assert.equal(screen,'daily')
assert(!task)
assert.equal(db.lex.length,0)
`,'?word=m1-214&practice=1&practice=1')

scenario('Anti-awards are private progress cues, never deduct XP, and disappear after a study reset',`
const html=()=>document.getElementById('app').val
act('chart');assert(html().includes('data-do="anti"'))
act('anti');assert.equal(screen,'anti');assert(html().includes('Антиачивки'))
assert(!html().includes('data-do="recover:'))
const paused=fresh(false)
paused.xp=100;paused.history[today()-3]=100;paused.quiz[4]=1
for(const w of course[0].words.slice(0,10))record(paused,w,1,'u0')
record(paused,{es:'la bicicleta azul',ru:'синий велосипед',manual:true},2)
applyState(paused)
const before=JSON.stringify(db)
for(const id of ['siesta','retake','manana'])assert(html().includes('data-do="recover:'+id+'"'))
assert(!html().includes('data-do="recover:vacation"'))
act('chartback');assert.equal(screen,'chart')
act('awards');assert.equal(achievements(db).length,30);assert(unlocked.has('xp-100'))
act('chartback');act('anti');assert.equal(JSON.stringify(db),before)
act('chartback');act('settings');act('ask:fresh');act('init:fresh')
assert(!antiAchievements(db).some(a=>a.active))
assert.equal(db.lex.length,1);assert.equal(db.lex[0].es,'la bicicleta azul')
act('chart');act('anti');assert(!html().includes('data-do="recover:'))
`)

scenario('Retake appears only after a completed failed quiz and opens the exact module that needs work',`
const canRetake=()=>antiAchievements(db).find(a=>a.id==='retake').active
const takeQuiz=n=>{
 for(const [i,q] of course[unit].quiz.entries()){
  act('answer:'+(i<n?q.correct:(q.correct+1)%q.choices.length));act('next')
 }
 assert.equal(screen,'summary')
}
act('book');act('unit:4');act('quiz')
assert(!canRetake())
takeQuiz(0);assert(canRetake());assert.equal(db.xp,0)
act('book');act('unit:0');act('chart');act('anti');act('recover:retake')
assert.equal(unit,4);assert.equal(screen,'quiz')
takeQuiz(2);assert(!canRetake());assert.equal(db.xp,10)
act('quiz');takeQuiz(0);assert.equal(db.quiz[4],2);assert(!canRetake())
`)

scenario('One rated card clears a practice break, including after a week away',`
for(const [age,id] of [[3,'siesta'],[8,'vacation']]){
 const state=fresh(false);state.xp=30;state.history[today()-age]=30
 applyState(state);act('chart');act('anti')
 act('recover:'+id);assert.equal(screen,'flash');assert.equal(deck.kind,'loop')
 act('stop');assert.equal(screen,'anti');assert.equal(db.xp,30)
 assert(antiAchievements(db).some(a=>a.active&&a.id===id))
 act('recover:'+id);act('flip');act('rate:2');act('stop');act('quit')
 assert.equal(screen,'anti');assert.equal(db.xp,32)
 assert(!antiAchievements(db).some(a=>a.active))
 assert(!document.getElementById('app').val.includes('data-do="recover:'))
}
`)

scenario('Mañana drills only the review queue and disappears when fewer than ten entries remain',`
for(const [i,w] of course[0].words.slice(0,12).entries())record(db,w,i<10?1:i===10?2:0,'u0')
act('chart');act('anti');act('recover:manana')
assert.equal(screen,'flash');assert.equal(deck.kind,'loop')
assert.equal(deck.pool.length,10);assert(deck.pool.every(w=>w.status===1))
act('flip');act('rate:2');act('stop');act('quit')
assert.equal(screen,'anti');assert.equal(db.lex.filter(w=>w.status===1).length,9)
assert(!document.getElementById('app').val.includes('data-do="recover:manana"'))
`)

scenario('Draft recovery opens the most complete partial lesson and clears after finishing it',`
for(const [u,k,n] of [[1,0,1],[0,0,2],[2,4,4]]){
 for(const w of course[u].sets[k].words.slice(0,n))markStudy(db,w,2,true)
}
act('chart');act('anti');act('recover:drafts')
assert.equal(screen,'flash');assert.equal(unit,2);assert.equal(deck.k,4)
act('deckback');assert.equal(screen,'anti')
act('recover:drafts')
for(let i=0;i<5&&screen==='flash';i++){act('flip');act('rate:2')}
assert.equal(packCount(db,2,4),5)
assert(!antiAchievements(db).some(a=>a.active))
assert.equal(packCount(db,1,0),1);assert.equal(packCount(db,0,0),2)
`)

scenario('Comeback opens five alternating cards once, with ordinary XP and no automatic lesson completion',`
assert.equal(screen,'flash');assert.equal(deck.kind,'warmup');
assert.equal(deck.list.length,5);assert.equal(new Set(deck.list.map(c=>clean(c.w.es))).size,5)
assert.equal(db.xp,0);assert.equal(db.lex.length,0)
for(let i=0;i<5;i++){
 assert.equal(deck.i,i);assert.equal(deck.card.reverse,i%2===1)
 act('flip');act('rate:2')
}
assert.equal(screen,'summary');assert.equal(db.xp,10);assert.equal(db.lex.length,5)
assert.deepEqual(db.seen,{})
act('home');applyState(db);assert.equal(screen,'home')
`,'?warmup=1')

scenario('Comeback prioritizes the review queue, respects custom words and never restores a deleted entry',`
for(let i=0;i<8;i++)record(db,{es:'propia '+i,ru:'свой перевод '+i,manual:true},i===7?1:2)
startWarmup();assert.equal(deck.card.w.es,'propia 7');assert.equal(deck.card.w.ru,'свой перевод 7')
assert(deck.list.every(c=>c.w.manual))
const remote=structuredClone(db);remote.lex=remote.lex.filter(w=>w.es!=='propia 7')
applyState(remote);assert(!deck.list.some(c=>c.w.es==='propia 7'));assert.equal(db.lex.length,7)
act('deckback');assert.equal(screen,'home')
`,'?warmup=1')

scenario('An ambiguous warmup link stays on the home screen',`
assert.equal(screen,'home');assert.equal(db.xp,0)
`,'?warmup=1&warmup=1')
