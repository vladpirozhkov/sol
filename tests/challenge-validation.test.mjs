import test from 'node:test';
import assert from 'node:assert/strict';
import {cards, emptyProfile} from '../supabase/functions/sol-api/daily-cards.mjs';
import {saveDailyWord} from '../supabase/functions/sol-api/daily-save.mjs';
import {validState} from '../supabase/functions/sol-api/validate.mjs';

const day = 20808;
function profile() {
  const state = emptyProfile(day);
  state.serial = 2;
  state.lex.push({id:'d2', es:'la estufa', ru:'печка', manual:true, ex:'', tr:'',
    origins:[], added:day-1, status:1, review:[day+3,1,true]});
  state.challenge = {day, cards:[['d2',true],['v19',false],['m0-0',true]], answers:[1], newCount:1};
  state.earned = {'card:d2':2,'challenge:0':2};
  state.history[day] = state.xp = 4;
  return state;
}

test('legacy, in-progress, short and full challenges survive a profile round trip', () => {
  const s = profile();
  assert(validState(JSON.parse(JSON.stringify(s))));
  s.challenge = {day, cards:[['d1',false]], answers:[], newCount:0}; // deleted word
  assert(validState(s));
  s.challenge = {day, cards:Array.from({length:20},(_,i)=>['v'+i,i%2===0]),
    answers:Array.from({length:20},(_,i)=>i%3), newCount:20};
  for (let i=0;i<20;i++) s.earned['challenge:'+i] = 2;
  assert(validState(s));
  delete s.challenge;
  assert(validState(s));
  delete s.lex[0].review;
  s.earned = {'card:d2':2};
  delete s.courseVersion;
  assert(validState(s));
});

test('only unique bounded course, test and dictionary IDs, booleans and valid ratings are accepted', () => {
  const s = profile();
  const bad = [
    {day:-1}, {day:100000}, {day:day+0.5}, {day:String(day)}, {hidden:true},
    {cards:[]}, {cards:null}, {cards:Array.from({length:21},(_,i)=>['m0-'+i,true])},
    {cards:[['d2',false],['d2',true]]}, {answers:[0,1,2,0]}, {answers:'0'},
    {answers:[3]}, {answers:[-1]}, {answers:[1.5]}, {answers:[false]},
    {newCount:4}, {newCount:-1}, {newCount:'1'},
    ...[null, {}, 'v0', [], ['v0'], ['v0',0], ['v0','true'], ['v0',true,1],
      ...[null,['v1'],'d0','d3','d02','v-1','v20','v01','m0-99999','m0-01','user'].map(id=>[id,true])
    ].map(card=>({cards:[card]}))
  ];
  for (const patch of bad) {
    assert.equal(validState({...s, challenge:{...s.challenge,...patch}}), false, JSON.stringify(patch));
  }
  for (const challenge of [null, [], false, ...Object.keys(s.challenge).map(key=>{
    const run = {...s.challenge};
    delete run[key];
    return run;
  })]) assert.equal(validState({...s,challenge}),false);
});

test('review intervals and challenge XP slots have independent bounds', () => {
  const s = profile();
  for (const status of [0,1,2]) {
    Object.assign(s.lex[0], {status,review:[day,3,false]});
    assert(validState(s));
  }
  for (const review of [null,{},[],[day,1],[day,1,false,0],[-1,0,true],[100000,0,true],
    [day,4,true],[day,-1,true],[day,1.5,true],[day,0,1],[day,0,'true']]) {
    s.lex[0].review = review;
    assert.equal(validState(s),false,JSON.stringify(review));
  }
  delete s.lex[0].review;
  for (const [k,v] of [['0',5],['1','2'],['-1',2],['20',2],['01',2],['d2',2],['',2]]) {
    assert.equal(validState({...s,earned:{['challenge:'+k]:v}}),false,k);
  }
});

test('saving the Telegram daily word leaves the challenge and review schedule intact', async () => {
  const before = profile(), key = 'b'.repeat(64);
  const word = cards.find(w=>w.es==='tener');
  let written;
  const sync = async (id,rev,state) => {
    if (rev===null) return {state:before,rev:1};
    written = state;
    return {saved:true,rev:2};
  };
  assert.equal(await saveDailyWord(sync,key,word,day),'added');
  assert(validState(written));
  assert.deepEqual(written.challenge,before.challenge);
  assert.deepEqual(written.earned,before.earned);
  assert.deepEqual(written.lex[0],before.lex[0]);
  assert.equal(written.lex[1].es,word.es);
});
