'use strict';
// Pure learning logic. Word IDs do not depend on the current shuffle.
const course=modules.map((m,u)=>{
 const sets=[{title:series[u].title,words:m.words},...series[u].sets].map((s,k)=>({...s,words:s.words.map((w,j)=>({...w,id:'m'+u+'-'+(5*k+j),u,k}))}));
 return {...m,sets,words:sets.flatMap(s=>s.words),phrases:phrases[u]};
});
const courseCards=course.reduce((count,m)=>count+m.words.length,0);
const courseLessons=course.reduce((count,m)=>count+m.sets.length,0);
const basics=vocab.map((w,i)=>({...w,id:'v'+i,base:i}));
const allWords=[...basics,...course.flatMap(m=>m.words)];
const byId=new Map(allWords.map(w=>[w.id,w]));
const today=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000};
const clean=s=>String(s).normalize('NFC').toLowerCase().replace(/ё/g,'е').replace(/[¿¡?!.,…«»"“”]/g,'').trim().replace(/\s+/g,' ');
const folded=s=>clean(s).normalize('NFD').replace(/[\u0301\u0308]/g,'').normalize('NFC');
const same=(a,b)=>clean(a)===clean(b);
const plural=(n,a,b,c)=>n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c;
const wordCount=n=>n+' '+plural(n,'слово','слова','слов');
const dayCount=n=>n+' '+plural(n,'день','дня','дней');
function shuffle(items){
 const xs=[...items];
 for(let i=xs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[xs[i],xs[j]]=[xs[j],xs[i]]}
 return xs
}
const unique=items=>[...new Map(items.map(w=>[clean(w.es),w])).values()];
const levels=['Первые шаги','Больше практики','Свободнее в речи'];
const level=u=>u<3?0:u<7?1:2;
const ratings=['Учить','Повторить','Знаю'];
function fresh(demo=true){
 const d=today();
 return {demo,marks:demo?vocab.map((_,j)=>[0,3,17,18].includes(j)?2:[5,9].includes(j)?1:0):[],xp:demo?120:0,
  history:demo?{[d-4]:35,[d-3]:25,[d-2]:30,[d-1]:20,[d]:10}:{},earned:{},quiz:{},attempt:[],last:d,
  seen:{},solved:{},lex:[],legacy:[],schema:2,courseVersion:2,serial:0};
}
function migrate(prev){
 const next={...fresh(false),...(prev||fresh())};
 if(prev&&!prev.schema){
  next.legacy=course.flatMap((_,u)=>prev.quiz?.[u]>=2?[u]:[]);
  for(const id of Object.keys(prev.earned||{})){
   if(/^w:m\d-\d$/.test(id))next.seen[id.slice(2)]=true
  }
 }
 // Old courses had exactly four decks. Preserve only actual completions.
 if(prev?.schema===2 && !prev.courseVersion){
  next.legacy=course.flatMap((_,u)=>complete(prev,u)?[u]:[]);
 }
 return next
}
function dictionaryEntry(state,es){
 const key=clean(es);
 return state.lex.find(item=>clean(item.es)===key)
}
function record(state,w,status,source){
 let item=dictionaryEntry(state,w.es);
 if(!item){
  item={id:'d'+(++state.serial),es:w.es,ru:w.ru,ex:w.ex||'',tr:w.tr||'',origins:[],added:today()};
  state.lex.push(item)
 }
 if(!item.ex&&w.ex&&w.tr){item.ex=w.ex;item.tr=w.tr}
 if(w.manual&&w.extraExamples&&!item.extraExamples)item.extraExamples=w.extraExamples.map(pair=>[...pair]);
 if(w.forms&&!item.forms)item.forms=w.forms;
 if(w.accept&&!item.accept)item.accept=w.accept;
 if(w.manual)item.manual=true;
 if(source&&!item.origins.includes(source))item.origins.push(source);
 item.status=status;
 return item
}
function initStudy(prev){
 const d=migrate(prev);
 // Index existing words once when opening or merging a large profile.
 const present=new Set(d.lex.map(w=>clean(w.es)));
 function restore(w,rating,source){
  const key=clean(w.es);
  if(!present.has(key)){record(d,w,rating,source);present.add(key)}
 }
 for(const w of basics)if(d.marks[w.base]===2)restore(w,2,'test');
 for(const id of Object.keys(d.seen)){
  const w=byId.get(id);
  if(w)restore(w,1,'u'+w.u);
 }
 return d
}
function streak(d){let i=today()-(d.history[today()]?0:1),n=0;while(d.history[i-n])n++;return n}
function rollover(d){if(d.last!==today()){d.last=today();d.earned={}}}
function credit(d,key,points){
 rollover(d); if(d.earned[key])return 0;
 d.earned[key]=points;d.xp+=points;d.history[d.last]=(d.history[d.last]||0)+points;return points
}
function packCount(d,u,k){return course[u].sets[k].words.filter(w=>d.seen[w.id]).length}
function countSolved(d,u){return course[u].phrases.filter((p,i)=>d.solved[u+'-'+i]).length}
function doneParts(d,u){
 const m=course[u];
 return m.sets.filter((s,k)=>packCount(d,u,k)===s.words.length).length+
  Number(countSolved(d,u)===m.phrases.length)+Number(d.quiz[u]>=2)
}
function complete(d,u){
 if(d.legacy.includes(u))return true;
 if(!d.courseVersion)return course[u].sets.slice(0,4).every((s,k)=>packCount(d,u,k)===s.words.length)&&
   countSolved(d,u)===course[u].phrases.length&&d.quiz[u]>=2;
 return doneParts(d,u)===course[u].sets.length+2
}
function current(d){const n=course.findIndex((_,u)=>!complete(d,u));return n<0?9:n}
function passed(d){return course.filter((_,u)=>complete(d,u)).length}
function markStudy(d,w,status,track=false){
 const previous=dictionaryEntry(d,w.es);
 if(previous&&(previous.status!==status||status===2))delete previous.review;
 const b=basics.find(b=>same(b.es,w.es));
 if(b&&d.marks.length)d.marks[b.base]=status;
 if(track&&w.u!=null)d.seen[w.id]=true;
 return record(d,w,status,w.u!=null?'u'+w.u:w.base!=null?'test':null)
}
function testMark(s,w){
 const input=clean(s);
 if(['-','—','хз','не знаю'].includes(input))return 0;
 const partial={mañana:['утра','утром'],necesitar:['необходимо','необходимость','нужно','нужда']};
 if(s.includes('?')||partial[w.es]?.includes(input))return 1;
 return [w.ru,...w.accept].some(a=>same(input,a))?2:0
}
function checkTranslation(s,w,reverse){
 // A comma can separate translations or introduce a dependent clause.
 const base=w.ru.replace(/\s*\([^()]*\)/g,'').trim();
 const variants=base.split(/[;/]|,(?!\s*(?:что|чем|как|котор[а-яё]+|где|когда|если|кто|пока|так как)(?:\s|[.…?!,]|$))/i);
 const accepted=reverse?[w.es,w.es.replace(/^(el|la|los|las) /i,'')]:
  [w.ru,base,...(w.accept||[]),...variants];
 return clean(s)!==''&&accepted.some(v=>same(s,v))
}
function loopPools(d){
 const u=current(d);
 return [
  {name:'По уровню',items:unique([...basics,...course.slice(0,u+1).flatMap(m=>m.words),...d.lex])},
  {name:'Весь курс',items:unique([...course.flatMap(m=>m.words),...d.lex.filter(w=>w.manual)])},
  {name:'Словарь',items:d.lex.slice()},
  {name:'Свои слова',items:d.lex.filter(w=>w.manual)}
 ]
}
function drawLoop(session){
 // Each shuffled bag visits every word once. Random direction pairs guarantee both translations.
 if(!session.bag.length){
  session.bag=shuffle(session.pool);
  const last=session.bag.length-1;
  if(last>0&&session.prev===clean(session.bag[last].es))[session.bag[0],session.bag[last]]=[session.bag[last],session.bag[0]];
 }
 const w=session.bag.pop();session.prev=clean(w.es);
 let reverse;
 if(session.turn===0)reverse=Math.random()<.5;
 else if(session.pool.length===1||session.turn%2===1)reverse=!session.lastDir;
 else reverse=Math.random()<.5;
 session.lastDir=reverse;session.turn++;
 return {w,reverse}
}
function wordsOf(s){return clean(s).split(' ')}
function phraseTask(u,i){
 const decoys=Math.min(2,level(u)+Math.floor(i/3));
 return {u,i,...buildPhrase(course[u].phrases[i],decoys)}
}
function dailyPhraseTask(w){
 // Telegram uses the first example and the shorter of the other two.
 // Keep the remaining sentence for the exercise, including repeated tokens.
 const [es,ru]=extraExamples[w.id].slice().sort(([a],[b])=>
  wordsOf(a).length-wordsOf(b).length||a.length-b.length).at(-1);
 return {daily:true,...buildPhrase({es,ru})}
}
function buildPhrase(p,decoys=0){
 const solution=wordsOf(p.es),variants=[p.es,...(p.alts||[])];
 const bank=shuffle(decoys?solution.concat(p.extra.slice(0,decoys)):solution);
 if(!decoys&&variants.some(s=>same(s,bank.join(' '))))bank.push(bank.shift());
 return {p,solution,variants,bank,decoys,selected:[],wrong:false,hints:0,mistakes:0,correct:'',added:0}
}
function checkPhrase(t){
 const answer=t.selected.map(i=>t.bank[i]).join(' ');
 t.correct=t.variants.find(s=>same(s,answer))||'';
 t.wrong=!t.correct;if(t.wrong)t.mistakes++;
 return !!t.correct
}
function helpPhrase(t){
 // Preserve the longest valid prefix, even for accepted alternative orders.
 const picked=t.selected.map(i=>t.bank[i]);
 let len=-1,best;
 for(const v of t.variants){
  const parts=wordsOf(v);let n=0;while(n<picked.length&&parts[n]===picked[n])n++;
  if(n>len){len=n;best=parts}
 }
 t.selected=t.selected.slice(0,len);
 if(len<best.length)t.selected.push(t.bank.findIndex((token,k)=>token===best[len]&&!t.selected.includes(k)));
 t.wrong=false;t.hints++
}
