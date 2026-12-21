import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validState} from '../supabase/functions/sol-api/validate.mjs';

const src=['vocab','modules','sets','phrases','study','lessons','challenge'].map(name=>
 readFileSync(new URL('../web/'+name+'.js', import.meta.url),'utf8')).join('\n;');
function setup(){
 let now=new Date(2026,1,25,19,30);
 class Clock extends Date{constructor(...a){super(...(a.length?a:[now]))}}
 const helpers=new Function('Date',src+'; return {fresh,clean,record,basics,course,today,rollover,startChallengeDay,answerChallenge,challengeChoices,challengeSession,repairChallenge,challengeView}')(Clock);
 const d=helpers.fresh(false);
 const advance=(n=1)=>{now.setDate(now.getDate()+n);helpers.rollover(d)};
 const answer=(rating,session=helpers.challengeSession(d))=>helpers.answerChallenge(d,session,rating);
 return {...helpers,d,advance,answer}
}

test('Review intervals are counted in local days, grow to 30 and reset after Учить',()=>{
 const {d,record,advance,answer,challengeChoices,startChallengeDay,challengeSession,today}=setup();
 const w=record(d,{es:'mi entrada',ru:'мой билет',manual:true},0);
 let dir;
 for(const [rating,delay] of [[1,3],[1,7],[1,14],[1,30],[1,30],[0,1],[1,3],[2,null]]){
  assert(challengeChoices(d).selected.includes(w));
  const run=startChallengeDay(d);
  while(challengeSession(d).card.w!==w)assert(answer(2));
  const before=challengeSession(d);
  if(dir!=null)assert.equal(before.card.reverse,!dir);
  dir=before.card.reverse;
  assert(answer(rating));
  assert.equal(w.status,rating);
  assert(!answer(rating,before));
  assert(validState(d));assert.equal(run.day,today());
  if(!delay){assert.equal(w.review,undefined);advance(100);assert(!challengeChoices(d).selected.includes(w));break}
  assert.equal(w.review[0],today()+delay);
  advance(delay-1);
  assert(!challengeChoices(d).selected.includes(w));
  advance()
 }
});

test('Overflow keeps the oldest 20, no early reviews or duplicates, missed dates carry forward',()=>{
 const {d,today,record,advance,answer,startChallengeDay,challengeSession,challengeChoices}=setup();
 for(let i=0;i<27;i++){
  const w=record(d,{es:'lugar '+i,ru:'место '+i,manual:true},i%2);
  w.review=[today()-i,0,false]
 }
 const active=startChallengeDay(d);
 assert.equal(active.newCount,0);
 assert.equal(active.cards.filter(([,r])=>r).length,10);
 assert.deepEqual(new Set(active.cards.map(([k])=>k)),new Set(d.lex.slice(7).map(w=>w.id)));
 const prior=challengeSession(d);
 assert(answer(0));advance(2);
 assert(!answer(1,prior));
 const next=challengeChoices(d).selected;
 assert.equal(next.length,20);
 assert(!next.includes(prior.card.w));
 assert.equal(d.xp,2);
 assert(validState(d))
});

test('A legacy placement, a manually removed card and an unfinished day survive without fake lesson completions',()=>{
 const {d,basics,record,startChallengeDay,advance,answer,challengeSession,repairChallenge,challengeView}=setup();
 d.marks=basics.map((w,i)=>i<4?i%2:2);
 const removed=record(d,{manual:true,es:'el ejemplo privado',ru:'личный пример'},1);
 const run=startChallengeDay(d);
 assert.equal(run.newCount,15);
 assert.equal(run.cards.filter(([id])=>id.startsWith('v')).length,4);
 d.lex=[];assert(repairChallenge(d));
 assert(!run.cards.some(([id])=>id===removed.id));
 assert.equal(run.cards.length,20);
 while(challengeSession(d))assert(answer(1));
 assert.equal(d.xp,40);
 assert.equal(challengeView(d).finished,true);
 assert.deepEqual(d.seen,{});
 assert(validState(d));
 const first=structuredClone(run);
 advance();
 assert.equal(challengeView(d).done,0);
 const second=startChallengeDay(d);
 assert.equal(second.newCount,20);assert(!second.cards.some(([id])=>first.cards.some(([k])=>k===id)));
 assert.equal(d.xp,40);
 assert(validState(d))
});

test('Known words are never forced into a daily set even if the course is exhausted',()=>{
 const {d,course,record,challengeView,startChallengeDay,answer}=setup();
 for(const m of course)for(const w of m.words)record(d,w,2,'u'+w.u);
 assert.equal(challengeView(d).total,0);
 assert.equal(startChallengeDay(d),null);
 d.lex[0].status=1;
 assert.equal(startChallengeDay(d).cards.length,1);
 assert(answer(2));assert(challengeView(d).finished);
 assert(validState(d))
});
