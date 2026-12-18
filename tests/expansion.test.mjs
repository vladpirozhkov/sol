import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validState} from '../supabase/functions/sol-api/validate.mjs';
import {handler} from '../supabase/functions/sol-api/handler.mjs';
import {achievements as botAwards,courseCardCount} from '../supabase/functions/sol-api/progress.mjs';
import {webhook} from '../supabase/functions/sol-api/webhook.mjs';

const src=['vocab','modules','sets','phrases','study','lessons','achievements','merge'].map(name=>
 readFileSync(new URL('../web/'+name+'.js',import.meta.url),'utf8')).join('\n;');
const {fresh,initStudy,course,basics,clean,lessonCards,checkTranslation,record,markStudy,
 nextLesson,complete,passed,achievements,rememberBests,mergeStudy,credit,loopPools}=
 new Function(src+'\nreturn {fresh,initStudy,course,basics,clean,lessonCards,checkTranslation,record,markStudy,nextLesson,complete,passed,achievements,rememberBests,mergeStudy,credit,loopPools}')();

test('All modules expose full themed decks with translated examples and valid IDs',()=>{
 const examples=new Set(),words=new Set();
 const sample=['el estuche','el laboratorio','el intercambio de idiomas','el noreste','setecientos',
   'la cuñada','la madrugada','los garbanzos','la zona peatonal','la ecoaldea'];
 course.forEach((unit,u)=>{
  assert.ok(unit.words.length>=150);
  assert.equal(unit.sets.length,new Set(unit.sets.map(s=>s.title)).size);
  assert.ok(unit.words.some(w=>w.es===sample[u]),'sample in unit '+u);
  const local=new Set();
  for(const [j,w] of unit.words.entries()){
   assert.ok(w.es&&w.ru&&w.ex&&w.tr);
   assert.equal(w.id,'m'+u+'-'+j);
   assert.equal(w.k,Math.floor(j/5));
   assert.ok(!local.has(clean(w.es)),w.es);
   assert.ok(!examples.has(w.ex),w.ex);
   examples.add(w.ex);local.add(clean(w.es));words.add(clean(w.es));
  }
 });
 assert.equal(examples.size,courseCardCount);
 assert.equal(loopPools(fresh(false))[1].items.length,words.size);
 assert.ok(words.size>2200);
});

function v1(){
 const old=fresh(false);
 delete old.courseVersion;
 old.xp=814;old.history[old.last]=30;
 for(let u=0;u<10;u++){
  for(const w of course[u].words.slice(0,20))markStudy(old,w,2,true);
  course[u].phrases.forEach((_,i)=>old.solved[u+'-'+i]=true);
  old.quiz[u]=3;
 }
 record(old,{es:'mi tarjeta personal',ru:'моя личная карточка',manual:true},2);
 rememberBests(old);
 return old
}
const ids=awards=>awards.filter(a=>a.unlocked).map(a=>a.id);
test('The previous 200-card course retains modules, XP, words and bot awards without filling the new decks',()=>{
 const old=v1(),before=structuredClone(old);
 assert.ok(validState(old));assert.equal(passed(old),10);
 const awards=ids(botAwards(old));
 for(const id of ['modules-10','cards-200','phrases-60','perfect-10'])assert.ok(awards.includes(id));
 const migrated=initStudy(old);
 assert.equal(passed(migrated),10);
 assert.equal(migrated.courseVersion,2);
 assert.equal(nextLesson(migrated,0),4);
 assert.equal(migrated.xp,814);
 assert.deepEqual(migrated.lex,before.lex);assert.deepEqual(migrated.seen,before.seen);
 assert.deepEqual(ids(achievements(migrated)),awards);
 assert.deepEqual(ids(botAwards(migrated)),awards);
 assert.deepEqual(initStudy(migrated),migrated);
 assert.deepEqual(old,before);
 assert.ok(validState(migrated));
});
test('Incomplete legacy units and new accounts require every deck and both assessment steps',()=>{
 const old=v1();old.quiz[2]=1;
 const d=initStudy(old);
 assert.equal(passed(d),9);assert.equal(complete(d,2),false);
 d.quiz[2]=3;assert.equal(complete(d,2),false);
 const last=course[2].words.at(-1);
 for(const w of course[2].words.slice(20,-1))markStudy(d,w,2,true);
 assert.equal(complete(d,2),false);
 const mixed=lessonCards(d,2,-1);
 assert.equal(mixed[0].w.id,last.id);
 assert.equal(new Set(mixed.map(c=>c.w.id)).size,10);
 assert.equal(mixed.filter(c=>c.reverse).length,5);
 markStudy(d,last,2,true);
 assert.equal(complete(d,2),true);assert.equal(passed(d),10);
 const freshCopy={...d,legacy:[]};assert.equal(passed(freshCopy),1);
});
test('Offline activities from older and newer devices merge safely',()=>{
 const base=v1(),newer=initStudy(structuredClone(base)),older=structuredClone(base);
 markStudy(newer,course[7].words.at(-1),2,true);
 record(older,{manual:true,es:'fuera de clase',ru:'вне класса'},2);
 for(const m of [mergeStudy(base,newer,older),mergeStudy(base,older,newer)]){
  assert.equal(passed(m),10);assert.ok(validState(m));
  assert.ok(m.seen[course[7].words.at(-1).id]);assert.ok(m.lex.some(w=>w.es==='fuera de clase'));
  assert.equal(m.courseVersion,2);
 }
});
test('A complete course plus 1500 personal words syncs and the bot reports unique, current counts',async()=>{
 const d=fresh(false);
 for(const w of basics)markStudy(d,w,2);
 for(const w of course.flatMap(m=>m.words)){
  const item=markStudy(d,w,2,true);credit(d,'card:'+item.id,2)
 }
 for(let i=0;i<1500;i++)record(d,{es:'palabra propia '+i,ru:'своё слово '+i,manual:true,
  ex:'Es mi ejemplo número '+i+'.',tr:'Это мой пример номер '+i+'.',
  extraExamples:[['¿Te gusta este ejemplo?','Тебе нравится этот пример?'],['Es un buen ejemplo.','Это хороший пример.']]},2);
 rememberBests(d);assert.ok(validState(d));assert.ok(d.lex.length>3700);
 const request=JSON.stringify({op:'write',initData:'test',rev:0,state:d});
 assert.ok(Buffer.byteLength(request)<1850000);
 const stored=new Map();
 const serve=handler({origin:'https://test.example',verify:async()=>({key:'x'.repeat(64)}),
  sync:async(k,rev,state)=>{stored.set(k,state);return {rev:rev+1,saved:true}}});
 const response=await serve(new Request('https://api.example/',{method:'POST',
  headers:{'Content-Type':'application/json'},body:request}));
 assert.equal(response.status,200);assert.equal(stored.size,1);
 const secret='x'.repeat(40);
 const hook=webhook('https://test.example',secret,async()=>({rev:1,state:stored.get('x'.repeat(64))}));
 const res=await hook(new Request('https://api.example/telegram',{method:'POST',
  headers:{'x-telegram-bot-api-secret-token':secret},
  body:JSON.stringify({message:{chat:{type:'private',id:111},from:{id:111},text:'/words'}})}));
 assert.ok((await res.json()).text.includes('Изучено слов — '+d.lex.length+'\n'));
});
test('Punctuation in phrases does not turn a subordinate clause into an accepted answer',()=>{
 const get=es=>course.flatMap(m=>m.words).find(w=>w.es===es);
 assert.equal(checkTranslation('чем',get('mayor que'),false),false);
 assert.equal(checkTranslation('старше',get('mayor que'),false),true);
 assert.equal(checkTranslation('что',get('dicen que'),false),false);
 assert.equal(checkTranslation('один человек)',get('usted'),false),false);
 assert.equal(checkTranslation('вы',get('usted'),false),true)
});
