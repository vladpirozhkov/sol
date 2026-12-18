import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {achievements} from '../supabase/functions/sol-api/progress.mjs';
import {validState} from '../supabase/functions/sol-api/validate.mjs';
import {botCommands,setPrivateCommands} from '../supabase/functions/sol-api/commands.mjs';

test('The deployed scoring module is current with the Mini App',()=>{
  execFileSync(process.execPath,['scripts/bot-progress.mjs','--check'],{cwd:new URL('../',import.meta.url)});
});

test('Telegram matches the app from a partial deck and old records through all 30 awards',()=>{
  const source=['vocab','modules','sets','phrases','study','achievements']
    .map(name=>readFileSync(new URL('../web/'+name+'.js',import.meta.url),'utf8')).join('\n;');
  const app=new Function(source+'\nreturn {fresh,course,basics,markStudy,record,rememberBests,achievements}')();
  function compare(d){
    assert.ok(validState(d));
    const expected=app.achievements(d);
    assert.deepEqual(achievements(d),expected);
    return expected.filter(a=>a.unlocked).length;
  }
  const d=app.fresh(false);
  assert.equal(compare(d),0);
  for(const w of app.course[0].words.slice(0,4))app.markStudy(d,w,1,true);
  assert.equal(compare(d),0);
  compare({...d,legacy:[1,2,3,4,5],history:{10:30,8:2,9:5,12:1},xp:38,records:{known:25,round:12}});
  d.marks=app.basics.map(()=>2);
  app.course.forEach((m,u)=>{
    m.words.forEach(w=>app.markStudy(d,w,2,true));
    m.phrases.forEach((_,i)=>{d.solved[u+'-'+i]=true});
    d.quiz[u]=3;
    compare(d);
  });
  for(let i=0;i<10;i++)app.record(d,{manual:true,es:'extra '+i,ru:'слово '+i},2);
  for(let i=0;i<50;i++)d.history[100+i]=30;
  d.xp=1500;
  app.rememberBests(d,50,5);
  assert.equal(compare(d),30);
});

function telegram(lists={}){
  const writes=[];
  async function call(method,{scope,language_code='',commands}){
    assert.deepEqual(scope,{type:'all_private_chats'});
    if(method==='getMyCommands')return lists[language_code]||[];
    assert.equal(method,'setMyCommands');
    writes.push(language_code);
    lists[language_code]=structuredClone(commands);
    return true;
  }
  return {call,writes};
}

test('Private commands update the default and only existing translations',async()=>{
  for(const language of ['', 'ru', 'en']){
    const lists=language?{[language]:[{command:'start',description:'Old'}]}:{};
    const {call,writes}=telegram(lists);
    await setPrivateCommands(call);
    assert.deepEqual(writes,language?['',language]:['']);
    for(const key of writes)assert.deepEqual(lists[key],botCommands);
  }
});

test('An unrecognized command in a localized list prevents any writes',async()=>{
  const {call,writes}=telegram({en:[{command:'custom',description:'Keep'}]});
  await assert.rejects(setPrivateCommands(call),/дополнительные команды/);
  assert.deepEqual(writes,[]);
});

test('Command registration checks the descriptions returned by Telegram',async()=>{
  const {call,writes}=telegram();
  await assert.rejects(setPrivateCommands(async(method,target)=>{
    const result=await call(method,target);
    if(method==='getMyCommands'&&writes.length)result[0].description='Old';
    return result;
  }),/не подтвердил/);
});
