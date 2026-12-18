import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url), __dirname=fileURLToPath(new URL('.',import.meta.url));
const fs =require("fs"),assert=require("assert/strict")
const path=require("node:path").join(__dirname,"../web/")
const source=['config','vocab','modules','sets','phrases','ui','study','achievements','merge','sync','launch','reminders','app'].map(n=>fs.readFileSync(path+n+'.js','utf8')).join('\n;')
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
 assert.equal((lessonList().match(/data-do="set:/g)||[]).length,5);
 act('lessontab:1');assert.equal((lessonList().match(/data-do="inspect:/g)||[]).length,10)
 act('lessonpage:2');act('inspect:20');assert.equal(deck.card.w.id,'m'+u+'-20');act('deckback')
 act('lessontab:0')
 for(let k=0;k<course[u].sets.length;k++){
  act('set:'+k);assert.equal(deck.list.length,5)
  for(let i=0;i<5;i++){
   let w=deck.card.w;assert.ok(w.ex&&w.tr&&w.es&&w.ru);assert.ok(!w.forms||w.forms.length===6)
   assert(checkTranslation(w.es,w,true));assert(checkTranslation(w.ru,w,false))
   words.add(clean(w.es));act('flip');act('rate:2');assert(dictionaryEntry(db,w.es))
  }
  assert.equal(packCount(db,u,k),5);assert.equal(screen,'summary');reload();act('unitpage')
 }
 assert.equal(words.size,course[u].words.length);assert.equal(nextDeck(db,u),-1)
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
