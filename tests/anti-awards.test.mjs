import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validState} from '../supabase/functions/sol-api/validate.mjs';

const source=['vocab','modules','sets','phrases','study','lessons','ui','achievements','antiawards','merge']
 .map(name=>readFileSync(new URL('../web/'+name+'.js',import.meta.url),'utf8')).join('\n;');
const {fresh,record,initStudy,mergeStudy,course,icons,achievements,antiAchievements}=new Function(source+
 '\nreturn {fresh,record,initStudy,mergeStudy,course,icons,achievements,antiAchievements}')();
const active=(state,day)=>antiAchievements(state,day).filter(a=>a.active).map(a=>a.id).sort();

test('Anti-awards are reversible cues, separate from the 30 permanent rewards and the saved profile',()=>{
 const state=fresh(false);
 const list=antiAchievements(state);
 assert.equal(list.length,5);
 assert.equal(new Set(list.map(a=>a.id)).size,5);
 for(const a of list)assert.ok(a.title&&a.goal&&a.fix&&icons[a.icon],a.id);
 assert.deepEqual(active(state),[]);
 assert.deepEqual(active({...state,history:{1:0},attempt:[0,0]}),[]);
 state.xp=100;state.history={100:100};state.quiz={0:0,1:2};
 const before=structuredClone(state),positive=achievements(state);
 assert.equal(positive.length,30);
 assert.ok(positive.some(a=>a.unlocked));
 assert.deepEqual(active(state,103),['retake','siesta']);
 assert.deepEqual(active(initStudy(JSON.parse(JSON.stringify(state))),108),['retake','vacation']);
 assert.deepEqual(state,before);
 assert.deepEqual(achievements(state),positive);
 assert(validState(state))
});

test('The two inactivity cues count whole days with no XP, never stack and clear on earning XP',()=>{
 const state=fresh(false);
 state.xp=35;
 state.history={90:30,100:5,102:0};
 for(const [day,ids] of [
  [100,[]],[101,[]],[102,[]],[103,['siesta']],[107,['siesta']],
  [108,['vacation']],[190,['vacation']]
 ])assert.deepEqual(active(state,day),ids,'day '+day);
 state.history[190]=2;state.xp+=2;
 assert.deepEqual(active(state,190),[]);
 assert.deepEqual(active(state,193),['siesta'])
});

test('Mañana only counts entries awaiting review and disappears after a synced rating change',()=>{
 const state=fresh(false);
 for(let i=0;i<12;i++)record(state,{es:'palabra '+i,ru:'слово '+i,manual:true},i<9?1:i===9?0:2);
 assert.deepEqual(active(state),[]);
 state.lex[9].status=1;
 assert.deepEqual(active(state),['manana']);
 const remote=structuredClone(state);
 remote.lex[1].status=2;
 const merged=mergeStudy(state,structuredClone(state),remote);
 assert.deepEqual(active(merged),[]);
 assert.equal(merged.lex.length,12);
 assert(validState(merged))
});

test('Three distinct partial lessons trigger one cue, and completing one lesson clears it',()=>{
 const state=fresh(false);
 const mark=(u,k,n)=>{
  for(const card of course[u].sets[k].words.slice(0,n))state.seen[card.id]=true
 };
 mark(0,0,5);mark(1,0,4);mark(1,1,4);
 assert.deepEqual(active(state),[]);
 mark(9,0,1);
 assert.deepEqual(active(state),['drafts']);
 mark(1,1,5);
 assert.deepEqual(active(state),[])
});

test('A completed 0/3 or 1/3 test requires a retake until every affected module has a passing score',()=>{
 const state=fresh(false);
 state.quiz={0:2,1:3};
 assert.deepEqual(active(state),[]);
 state.quiz[4]=0;
 assert.deepEqual(active(state),['retake']);
 state.quiz[7]=1;state.quiz[4]=2;
 assert.deepEqual(active(state),['retake']);
 state.quiz[7]=2;
 assert.deepEqual(active(state),[])
});
