import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../web/'+file,import.meta.url),'utf8');
const install=new Function('document','window','location','SOL_CONFIG',
 read('launch.js')+'\ncontainSwipes()');
const point=(x=120,y=260)=>({clientX:x,clientY:y});

function controls(){
 const handlers=new Map(),options=new Map(),clicks=[];
 const view={scrollHeight:900,clientHeight:480,scrollTop:30};
 install({addEventListener(type,fn,opts){handlers.set(type,fn);options.set(type,opts)}},{},{hash:''},{});
 function element(tag='button',action='example:1'){
  return {
   dataset:{do:action},isConnected:true,disabled:false,
   closest(selector){
    const choices=selector.split(',');
    if(choices.includes(tag))return this;
    return choices.includes('.view')?view:null
   },
   click(){clicks.push(action)}
  }
 }
 const target=element();
 function send(type,props={}){
  const e={cancelable:true,defaultPrevented:false,target,timeStamp:50,
   touches:[point()],changedTouches:[point()],
   preventDefault(){if(this.cancelable&&options.get(type)?.passive===false)this.defaultPrevented=true},
   ...props};
  handlers.get(type)(e);
  return e.defaultPrevented
 }
 function tap(node,time,at=point(),duration=55,cancelable=true){
  const e={target:node,timeStamp:time,touches:[at],changedTouches:[at]};
  send('touchstart',e);
  const blocked=send('touchend',{...e,touches:[],timeStamp:time+duration,cancelable});
  if(!blocked&&node.closest('button')&&node.isConnected&&!node.disabled)node.click();
  return blocked
 }
 return {target,element,options,send,tap,clicks,view}
}

test('Sol fixes the initial viewport, avoids focus zoom and allows vertical pans only',()=>{
 const viewport=read('index.html').match(/name="viewport" content="([^"]+)"/)[1].split(',');
 for(const token of ['initial-scale=1','minimum-scale=1','maximum-scale=1','user-scalable=no','viewport-fit=cover'])assert(viewport.includes(token));
 const css=read('style.css');
 assert.doesNotMatch(css,/touch-action:[^;}]*?(pinch-zoom|manipulation|auto)/);
 assert.match(css,/html,body,#app,\.view,dialog,#cloudNote,button,[^{]+\{touch-action:pan-y\}/);
 assert.match(css,/\.jump select\{[^}]*font-size:16px/);
});

test('WebKit zoom, trackpad pinch and two fingers are canceled even above inputs, with no trailing click',()=>{
 const {options,send,element,tap,clicks}=controls();
 for(const event of ['gesturestart','gesturechange','gestureend','touchstart','touchmove','touchend','wheel']){
  assert.equal(options.get(event).passive,false);assert.equal(options.get(event).capture,true);
 }
 for(const type of ['gesturestart','gesturechange','gestureend'])assert(send(type));
 assert(send('wheel',{ctrlKey:true}));assert(!send('wheel',{ctrlKey:false}));
 for(const target of [element(),element('input'),element('select')]){
  assert(!send('touchstart',{target}));
  const touches=[point(),point(80,90)];
  assert(send('touchstart',{target,touches}));
  assert(send('touchmove',{target,touches}));
  assert(send('touchend',{target,touches:[point()]}));
  assert(send('touchmove',{target}));
  assert(send('touchend',{target,touches:[]}));
 }
 assert(!clicks.length);
 assert(!tap(element(),150));assert.equal(clicks.length,1);
 assert(send('touchmove',{scale:1.6}));
});

test('Fast taps on rerendered example arrows give two clicks, no zoom, no extra click on a native-only event',()=>{
 const {element,tap,send,clicks}=controls();
 assert(!tap(element(),100));
 assert(tap(element(),270,point(121,261)));
 assert.deepEqual(clicks,['example:1','example:1']);
 assert(send('dblclick'));
 assert(!tap(element(),420,point(),60,false));
 assert.equal(clicks.length,3);
 assert(!tap(element('button','example:-1'),555));
 assert.equal(clicks.at(-1),'example:-1');
 assert(!tap(element(),1100));assert(!tap(element(),1250,point(220,260)));
 assert(!tap(element(),1400,point(220,260),420));
 const disabled=element();disabled.disabled=true;
 tap(element(),2100);const n=clicks.length;tap(disabled,2250);
 assert.equal(clicks.length,n);
});

test('Scrolling, canceled gestures and text editing are not treated as double taps',()=>{
 const {element,tap,send,view,clicks}=controls();
 const input=element('input');
 assert(!tap(input,100));assert(!tap(input,210));assert(!send('dblclick',{target:input}));
 assert(!send('touchstart'));assert(!send('touchmove',{touches:[point(120,215)]}));
 assert(!send('touchend',{touches:[],changedTouches:[point(120,215)]}));
 assert(!clicks.length);
 assert(!tap(element(),350));send('touchstart');send('touchcancel');
 assert(!tap(element(),480));
 view.scrollTop=0;send('touchstart');assert(send('touchmove',{touches:[point(120,315)]}));
 send('touchstart');assert(send('touchmove',{touches:[point(200,265)]}));
 const surface=element('article');
 assert(!tap(surface,890));assert(tap(surface,1020));
 assert.equal(clicks.length,2);
});
