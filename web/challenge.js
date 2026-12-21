'use strict';
// Each profile keeps one local calendar day of card references, not a second
// copy of translations. The review clock lives on the dictionary entry.
const challengeSize=20, reviewSteps=[3,7,14,30];
const challengeForToday=d=>d.challenge?.day===today()?d.challenge:null;
const challengeWord=(d,id)=>id[0]==='d'?d.lex.find(w=>w.id===id):byId.get(id);
const challengeInterval=w=>reviewSteps[w.review?.[1]??0];

function challengeChoices(d,excluded=new Set(),limit=challengeSize){
 const day=today(),names=new Set(excluded),due=[],selected=[];
 // Placement tests in older profiles store unknown words only in marks.
 for(const w of d.lex){
  const key=clean(w.es);
  if(names.has(key))continue;
  names.add(key);
  const date=w.review?.[0]??w.added;
  if(w.status!==2&&date<=day)due.push({w,date})
 }
 if(d.marks.length)for(const w of basics){
  const key=clean(w.es);
  if(names.has(key))continue;
  names.add(key);
  if(d.marks[w.base]!==2)due.push({w,date:day})
 }
 due.sort((a,b)=>a.date-b.date);
 for(const {w} of due.slice(0,limit))selected.push(w);
 const fromReview=selected.length;
 if(fromReview<limit){
  // Take unseen cards in lesson order from the active module first.
  // Never bring a known word or a future review forward to fill the quota.
  const start=current(d);
  outer:for(let i=0;i<course.length;i++){
   const u=(start+i)%course.length;
   for(const k of syllabus[u].order)for(const w of course[u].sets[k].words){
    const key=clean(w.es);
    if(names.has(key)||d.seen[w.id])continue;
    names.add(key);selected.push(w);
    if(selected.length===limit)break outer
   }
  }
 }
 return {selected,newCount:selected.length-fromReview}
}

function challengeView(d){
 const run=challengeForToday(d);
 if(run){
  const done=run.answers.length,total=run.cards.length;
  return {total,done,finished:done===total,newCount:run.newCount}
 }
 const {selected,newCount}=challengeChoices(d);
 return {total:selected.length,done:0,finished:false,newCount}
}

function startChallengeDay(d){
 const active=challengeForToday(d);
 if(active)return active;
 const {selected,newCount}=challengeChoices(d);
 if(!selected.length)return null;
 // Reproducible on two devices before the first sync. Prefer the opposite
 // direction on repeat visits, using new words to balance both languages.
 let seed=today()+1;
 function mix(xs){
  for(let i=xs.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const j=Math.floor(seed/4294967296*(i+1));
   [xs[i],xs[j]]=[xs[j],xs[i]]
  }
  return xs
 }
 const list=mix(selected);
 const priority=mix(list.slice()).sort((a,b)=>(a.review?+a.review[2]:.5)-(b.review?+b.review[2]:.5));
 const reverse=new Set(priority.slice(0,Math.floor((list.length+(today()%2))/2)));
 const cards=list.map(w=>[w.id,reverse.has(w)]);
 d.challenge={day:today(),cards,answers:[],newCount};
 return d.challenge
}

// Keep a started set fixed. Replace only deleted entries or duplicates
// created by a rename, without restoring deleted content or losing answers.
function repairChallenge(d){
 const run=challengeForToday(d);
 if(!run||run.answers.length===run.cards.length)return false;
 const seen=new Set(),missing=[];
 for(const [i,[id]] of run.cards.entries()){
  const w=challengeWord(d,id),key=w&&clean(w.es);
  if(i>=run.answers.length&&(!w||seen.has(key)))missing.push(i);
  if(key)seen.add(key)
 }
 if(!missing.length)return false;
 const {selected,newCount}=challengeChoices(d,seen,missing.length);
 for(const i of missing){
  const replacement=selected.shift();
  if(replacement)run.cards[i][0]=replacement.id;
  else run.cards[i]=null
 }
 run.cards=run.cards.filter(Boolean);
 if(!run.cards.length)delete d.challenge;
 else run.newCount=Math.min(run.cards.length,run.newCount+newCount);
 return true
}

function challengeSession(d){
 const run=challengeForToday(d);
 if(!run||run.answers.length>=run.cards.length)return null;
 const i=run.answers.length;
 const list=run.cards.map(([id,reverse])=>({w:challengeWord(d,id),reverse}));
 return {kind:'challenge',title:'Ежедневный челлендж',exit:'home',list,i,card:list[i],
  day:run.day,gain:i*2,exampleIndex:0,back:false,answer:'',checked:null}
}

function answerChallenge(d,session,rating){
 const run=challengeForToday(d),i=run?.answers.length;
 if(!run||!Number.isInteger(rating)||rating<0||rating>2||session.day!==run.day||
    session.i!==i||i>=run.cards.length)return false;
 const [id,reverse]=run.cards[i],w=challengeWord(d,id);
 if(!w||session.card.w.id!==id||session.card.reverse!==reverse||!same(session.card.w.es,w.es))return false;
 const previous=dictionaryEntry(d,w.es)?.review;
 const entry=markStudy(d,w,rating,false);
 if(rating===2)delete entry.review;
 else{
  const step=previous?.[1]??0;
  entry.review=rating===0?[run.day+1,0,reverse]:
   [run.day+reviewSteps[step],Math.min(step+1,reviewSteps.length-1),reverse]
 }
 run.answers.push(rating);
 // A slot earns XP just once, independently of drills on the same word.
 credit(d,'challenge:'+i,2);
 return true
}
