// After the app build, run node tests/mobile.cjs to generate an isolated offline layout check with synthetic profiles.
const fs=require('fs'),path=require('path');
const web=path.join(__dirname,'../web'),dest=path.join(__dirname,'../dist/mobile-check.html');
const text=n=>fs.readFileSync(path.join(web,n),'utf8');
const base64=n=>fs.readFileSync(path.join(web,n)).toString('base64');
let shell=text('index.html').replace(/<link rel="preload"[^>]+>/g,'').replace(/<meta http-equiv="Content-Security-Policy".*?>/,'');
const css=(text('style.css')+text('challenge.css')).replace(/url\(([^)]+\.(woff|webp))\)/g,(_,file,t)=>'url(data:'+(t==='woff'?'font/woff':'image/webp')+';base64,'+base64(file)+')');
shell=shell.replace(/<link rel="stylesheet"[^>]+>/g,()=>'').replace('</head>',()=>'<style>'+css+'</style></head>');
const scripts=[];
shell=shell.replace(/<script [^>]*src="([^"?]+)[^"]*"[^>]*><\/script>/g,(_,s)=>{if(!s.startsWith('https:'))scripts.push(s==='config.js'?"const SOL_CONFIG={botId:'',botName:'Sol_bot_app',endpoint:'mock'};":text(s));return ''});
const end='</'+'script>';
const src=shell.replace('</body>',()=>'<script>/**QA-SDK**/'+end+scripts.map(code=>'<script>'+code+end).join('\n')+'</body>');
function boot(){
 const out=document.querySelector('pre'),grid=document.querySelector('#grid'),rows=[],errors=[];
 const write=v=>{out.textContent+=v+'\n'};
 async function sample(w,h,mode) {
  const name=w+'×'+h+' '+mode;
  const iframe=document.createElement('iframe');iframe.width=w;iframe.height=h;iframe.title=name;
  const safe=mode==='safe'?{top:72,bottom:28,left:0,right:0}:{top:0,bottom:0,left:0,right:0};
  const mock='Object.defineProperty(window,"localStorage",{value:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}},configurable:true});window.Telegram={WebApp:{initData:'+JSON.stringify(mode==='guest'?'':'local-test')+',isVersionAtLeast:()=>true,ready(){},expand(){},disableVerticalSwipes(){this.swipes=false},BackButton:{onClick(){},hide(){},show(){}},safeAreaInset:'+JSON.stringify(safe)+',onEvent(){}}};window.fetch=async(_url,opts)=>Response.json(JSON.parse(opts.body).op==="reminder"?{enabled:true,timeZone:"Asia/Yekaterinburg"}:{firstName:"Аня",account:"b".repeat(64),state:null,rev:0});';
  const loaded=new Promise(resolve=>iframe.onload=resolve);
  iframe.srcdoc=template.replace('/**QA-SDK**/',()=>mock);grid.append(iframe);await loaded;
  const doc=iframe.contentDocument,win=iframe.contentWindow;
  await doc.fonts.ready;
  const tick=()=>new Promise(r=>setTimeout(r,8));
  const size=async(x,y)=>{
   iframe.width=x;iframe.height=y;
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  };
  const click=async q=>{const el=doc.querySelector(q);if(!el)throw Error('нет '+q);el.click();await tick()};
  const act=v=>click('[data-do="'+v+'"]');
  async function check(step,checkLast=true){
   await tick();await tick();
   let root=doc.scrollingElement,view=doc.querySelector('dialog[open]')||doc.querySelector('#app');
   const main=view.querySelector('main')||view,n=doc.querySelector('nav');
   let dx=root.scrollWidth-win.innerWidth,dy=root.scrollHeight-win.innerHeight;
   const bad=[...view.querySelectorAll('button,input,.tag,h1,h2,h3,summary,p,.desc,.line,.paper,.bank,.stack,.segment')].filter(el=>{const b=el.getBoundingClientRect();return b.width&&(b.left< -1||b.right>win.innerWidth+1)});
   const overs=[...new Set([view,...view.querySelectorAll('*')])].filter(el=>el.scrollHeight>el.clientHeight+1&&/(auto|scroll)/.test(win.getComputedStyle(el).overflowY)).map(el=>el.tagName+' '+(el.scrollHeight-el.clientHeight));
   const problems=[];
   const v=doc.querySelector('.view');
   for(const el of [v,doc.querySelector('dialog[open]')].filter(Boolean)){
    if(el.scrollWidth-el.clientWidth>1)problems.push('внутри ΔX '+(el.scrollWidth-el.clientWidth));
    const pan=(x,y)=>{
     const e=(type,x,y)=>new win.TouchEvent(type,{bubbles:true,cancelable:true,touches:[new win.Touch({identifier:7,target:el,clientX:x,clientY:y})]});
     el.dispatchEvent(e('touchstart',100,110));
     return el.dispatchEvent(e('touchmove',100+x,110+y))
    };
    if(win.Touch&&win.TouchEvent){
     el.scrollTop=0;
     if(pan(65,0)||pan(-55,1)||pan(0,75))problems.push('край');
     if(el.scrollHeight-el.clientHeight>5&&!doc.querySelector('dialog[open]')&&!pan(1,-65))problems.push('скролл заблокирован');
     el.scrollTop=el.scrollHeight;
     if(pan(0,-60))problems.push('нижний край');
     el.scrollTop=0
    }
   }
   if(dx>1||dy>1)problems.push('ΔX/Y '+dx+'/'+dy);
   if(bad.length)problems.push('за краем '+(bad[0].dataset.do||bad[0].className||bad[0].tagName));
   if(n&&!doc.querySelector('dialog[open]')&&win.getComputedStyle(n).position!=='static'&&[...n.querySelectorAll('button')].some(e=>{let b=e.getBoundingClientRect();return !e.contains(doc.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}))problems.push('меню перекрыто');
   const buttons=[...main.querySelectorAll('button,a,summary')].filter(el=>(el.matches('summary')||!el.closest('details:not([open])'))&&el.getBoundingClientRect().width&&win.getComputedStyle(el).pointerEvents!=='none');
   if(buttons.length&&checkLast){
    const el=buttons.at(-1);
    for(let p=el.parentElement;p;p=p.parentElement)if(/(auto|scroll)/.test(win.getComputedStyle(p).overflowY))p.scrollTop=p.scrollHeight;
    win.scrollTo(9999,9999);await tick();
    let b=el.getBoundingClientRect();if(!el.contains(doc.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))problems.push('недоступна '+(el.dataset.do||el.className||el.tagName));
    win.scrollTo(0,0);
   }
   if((['главная','продолжение','пройдено'].includes(step)||step.startsWith('медали '))&&overs.length)problems.push('лишний скролл '+overs.join(','));
   rows.push({name,step,problems,overs});
  }
  try {
   await check('главная');
   await act('challengeHelp');await check('справка челленджа');await act('close');
   await act('challenge');await check('челлендж');await act('flip');await check('ответ челленджа');
   await act('rate:0');await act('deckback');await check('продолжение');
   await act('challenge');
   for(let j=1;j<20;j++){await act('flip');await act('rate:'+(j%3))}
   await check('итоги челленджа');await act('home');await check('пройдено');
   await act('challengeResult');await act('home');
   // Isolate challenge XP and word marks from the remaining new-account fixtures.
   const reset=doc.createElement('script');reset.textContent='applyState(fresh(false))';doc.body.append(reset);

   await size(h,w);await check('поворот');await size(w,h);await check('возврат');
   await act('chart');await check('прогресс');await act('settings');await check('настройки');await act('close');
   // On a fresh profile the only control is Back, above the read-only list.
   await act('anti');await check('антиачивки',false);
   const back=doc.querySelector('[data-do="chartback"]'),box=back.getBoundingClientRect();
   if(!back.contains(doc.elementFromPoint(box.x+box.width/2,box.y+box.height/2)))throw Error('Назад перекрыта');
   await act('chartback');
   if(doc.querySelector('[data-do="awards"]')){
    await act('awards');for(let i=0;i<5;i++){
     await act('awardgroup:'+i);await check('медали '+i);await click('[data-do^="award:"]');await check('медаль '+i);await act('close');
    }
    await act('chartback')
   }
   await act('cards');await check('карточки');await act('test');await check('тест');await act('testback');await act('book');await check('курс');
   await act('unit:9');await check('модуль');await act('lessonpage:1');await check('колоды');
   await act('topic:4');await check('состав колоды');await act('set:28');await check('урок');await act('deckback');await act('unitpage');
   await act('lessontab:1');await check('слова модуля');await act('lessonpage:1');await act('lessonpage:2');await act('inspect:20');await check('новое слово');await act('deckback');
   await act('lessonpage:1');await act('lessonpage:0');await act('inspect:1');await check('глагол');await act('example:1');await check('второй пример');await act('short:1');await check('кратко');await act('short:0');await act('deckback');
   await act('lessontab:0');await act('topic:0');await act('topicpage:1');await check('остальные уроки');await act('topicpage:0');await act('set:0');await check('слово');await act('flip');await check('перевод');await act('deckback');await act('unitpage');
   await act('phrases:9');await check('фраза');await act('phraseback');await act('quiz');await check('опрос');await act('answer:0');await check('ответ');
   await act('unitpage');await act('unitback');await act('dict');await check('словарь');await act('new');await check('форма');
   await click('details summary');await check('пример');await size(w,Math.floor(h*.57));await check('клавиатура');await size(w,h);
   await act('editback');await act('home');await act('loop:0');await check('цикл');await act('pool');await check('диалог');await act('close');await act('stop');
   const input=doc.createElement('script');
   input.textContent='for(let j=0;j<65;j++)record(db,{es:"R".repeat(84)+j,ru:"перевод".repeat(12),manual:true},2);db.marks=Array(20).fill(1);db.xp=23820;db.history[today()]=100;render()';
   doc.body.append(input);
   await check('XP');await act('cards');await check('полная колода');await act('dict');await check('полный словарь');
   await click('[data-do^="detail:"]');await check('длинное слово');await act('remove');await check('удаление');await act('close');await act('dictback');await act('home');
   const warmup=doc.createElement('script');
   warmup.textContent='startWarmup()';doc.body.append(warmup);
   await check('разминка');await act('flip');await check('разминка с переводом');await act('deckback');
   if(mode==='safe'){await act('chart');await act('awards');await act('awardgroup:1')}
   else if(mode==='tg')await act('chart');
  }catch(e){errors.push(name+' '+e.message)}
  let cells=rows.filter(x=>x.name===name),bad=cells.filter(x=>x.problems.length);
  write(name+': '+cells.length+' проверок, проблемных экранов '+bad.length+'. Главная, скролл внутри '+(cells[0]?.overs.join(', ')||'0'));
  const grouped={};
  for(const row of bad){let k=row.problems.join(', ');(grouped[k]??=[]).push(row.step)}
  for(const [p,list] of Object.entries(grouped))write('  '+p+' — '+list.join(', '));
 }
 Promise.all([[320,568,'guest'],[375,667,'tg'],[390,844,'safe']].map(v=>sample(...v))).then(()=>{for(let err of errors)write(err);write('Всего '+rows.length+' экранов, найдено проблем '+(errors.length+rows.filter(r=>r.problems.length).length)+'.')}).catch(e=>write('Ошибка '+e.message))
}
fs.writeFileSync(dest,'<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; frame-src \'self\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; font-src data:; img-src data:"><title>Sol · Mobile QA</title><style>body{margin:10px;background:#f1ecdf;color:#312509;font:15px system-ui}iframe{border:1px solid #bf9975;background:white}#grid{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start}pre{white-space:pre-wrap}</style><pre>Sol · QA мобильных экранов\n</pre><div id="grid"></div><script>const template='+JSON.stringify(src).replaceAll('<','\\u003c')+';('+boot.toString()+')()'+end+'</html>');
console.log(dest,fs.statSync(dest).size);
