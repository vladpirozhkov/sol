'use strict';
const launchHash=new URLSearchParams(location.hash.slice(1));
const tg=window.Telegram?.WebApp;
const launchRaw=tg?.initData||launchHash.get('tgWebAppData')||'';
const botURL=SOL_CONFIG.botName?'https://t.me/'+SOL_CONFIG.botName+'?startapp':'';
const uiVersion=ver=>tg&&typeof tg.isVersionAtLeast==='function'&&tg.isVersionAtLeast(ver);
const tgRun=fn=>{try{return fn()}catch{}};
const inTelegram=!!launchRaw;
const authMessages={
 starting:'Загружаем занятия…',
 guest:'Гостевой режим. Данные остаются в этом браузере.',
 synced:'Словарь и прогресс сохранены',
 pending:'Сохраняем изменения…',
 offline:'Нет связи с сервером. При подключении отправим изменения.',
 expired:'Открой Sol через Telegram заново, чтобы продолжить синхронизацию.',
 memory:'Сохраняем в облаке. Не закрывай Sol до завершения.',
 nocache:'Сохранено в облаке. Локальное хранилище недоступно.',
 quota:'Браузер не сохранил данные. Проверь свободное место.',
 invalid:'Не удалось сохранить данные. Изменения остались на этом устройстве.',
 unconfigured:'Подключение к Telegram ещё не настроено.'
};
function updateSafeArea(){
 const inset=tg?.contentSafeAreaInset||{};
 const safe=tg?.safeAreaInset||{};
 for(const side of ['top','bottom','left','right']){
  const value=Math.max(0,(inset[side]||0)+(safe[side]||0));
  document.documentElement.style.setProperty('--sol-'+side,value+'px')
 }
}
function fitViewport(){
 const vv=window.visualViewport;
 if(vv&&vv.scale!==1)return;
 const sizes=[window.innerHeight,vv?.height,inTelegram&&tg?.viewportHeight].filter(v=>Number.isFinite(v)&&v>0);
 if(!sizes.length)return;
 document.documentElement.style.setProperty('--sol-height',Math.floor(Math.min(...sizes))+'px');
 const focused=document.activeElement;
 if(focused?.matches('input,textarea'))focused.scrollIntoView({block:'nearest',inline:'nearest'})
}
// Some WebViews also expose native WebKit gestures independently of touch-action.
function containSwipes(){
 const active={capture:true,passive:false};
 const tapMs=350,driftPx=10,doubleTapPx=32;
 const cancel=e=>{if(e.cancelable)e.preventDefault()};
 const editable=el=>el.closest?.('input,textarea,select,[contenteditable]');
 let last,start,previousTap,multi=false;
 function blockGesture(e){
  last=start=previousTap=null;
  cancel(e)
 }
 for(const type of ['gesturestart','gesturechange','gestureend']){
  document.addEventListener(type,blockGesture,active)
 }
 document.addEventListener('wheel',e=>{if(e.ctrlKey)cancel(e)},active);
 document.addEventListener('dblclick',e=>{if(!editable(e.target))cancel(e)},active);
 document.addEventListener('touchstart',e=>{
  multi=e.touches.length>1;
  if(multi)return blockGesture(e);
  last=e.touches[0];
  start={x:last.clientX,y:last.clientY,time:e.timeStamp}
 },active);
 document.addEventListener('touchmove',e=>{
  if(multi||e.touches.length>1||(e.scale>0&&e.scale!==1)){
   multi=true;return blockGesture(e)
  }
  if(!last||!e.touches.length)return;
  const point=e.touches[0],dx=point.clientX-last.clientX,dy=point.clientY-last.clientY;
  last=point;
  if(start&&Math.hypot(point.clientX-start.x,point.clientY-start.y)>driftPx)start=previousTap=null;
  if(editable(e.target))return;
  const box=e.target.closest('.view,dialog,#cloudNote');
  if(!box||Math.abs(dx)>Math.abs(dy)||box.scrollHeight<=box.clientHeight||
    (dy>0&&box.scrollTop<=0)||(dy<0&&box.scrollTop+box.clientHeight>=box.scrollHeight-1))cancel(e)
 },active);
 document.addEventListener('touchcancel',()=>{
  last=start=previousTap=null;multi=false
 },true);
 document.addEventListener('touchend',e=>{
  if(multi||e.touches.length){
   multi=e.touches.length>0;return blockGesture(e)
  }
  const tap=start,prev=previousTap;
  last=start=previousTap=null;
  if(!tap||e.defaultPrevented||e.timeStamp-tap.time>tapMs||editable(e.target)||
    e.target.closest('a,label,summary'))return;
  const point=e.changedTouches[0];
  if(!point||Math.hypot(point.clientX-tap.x,point.clientY-tap.y)>driftPx)return;
  const button=e.target.closest('button');
  previousTap={...tap,time:e.timeStamp,action:button?.dataset.do};
  if(!prev||e.timeStamp-prev.time>tapMs||Math.hypot(tap.x-prev.x,tap.y-prev.y)>doubleTapPx)return;
  // Our controls are re-created on each render. Only take over a repeated
  // tap on the same action, and only replace a click we actually canceled.
  if(button&&(!button.dataset.do||button.dataset.do!==prev.action))return;
  cancel(e);
  if(e.defaultPrevented&&button?.isConnected&&!button.disabled)button.click()
 },active)
}
function setupTelegram(){
 fitViewport();containSwipes();
 window.addEventListener('resize',fitViewport);
 window.visualViewport?.addEventListener('resize',fitViewport);
 if(!inTelegram||!tg)return;
 tgRun(()=>tg.onEvent('viewportChanged',fitViewport));
 tgRun(()=>tg.ready());tgRun(()=>tg.expand());
 if(uiVersion('6.1')){
  tgRun(()=>tg.setHeaderColor('#fffbf3'));
  tgRun(()=>tg.setBackgroundColor('#fffbf3'));
  tgRun(()=>tg.BackButton.onClick(()=>{
   if(dialog.open)dialog.close();
   else if(screen==='summary')act(summary.secondary[0]);
   else if(!nav.some(t=>t[0]===screen))$('.backline button')?.click();
   else act('home')
  }))
 }
 if(uiVersion('7.7'))tgRun(()=>tg.disableVerticalSwipes());
 if(uiVersion('7.10'))tgRun(()=>tg.setBottomBarColor('#fffbf3'));
 if(uiVersion('8.0')){
  tgRun(()=>tg.onEvent('safeAreaChanged',updateSafeArea));
  tgRun(()=>tg.onEvent('contentSafeAreaChanged',updateSafeArea));
  tgRun(()=>tg.onEvent('activated',()=>sync.resume()));
  tgRun(()=>tg.onEvent('deactivated',()=>sync.flush()))
 }
 updateSafeArea();fitViewport()
}
function backButton(){
 if(inTelegram&&uiVersion('6.1'))tgRun(()=>screen==='home'?tg.BackButton.hide():tg.BackButton.show())
}
function syncStatus(status){
 const label=document.getElementById('syncLabel');
 if(label)label.textContent=authMessages[status]||'';
 const pending=['offline','expired','quota','invalid','memory','unconfigured'].includes(status);
 const notice=document.getElementById('cloudNote');
 notice.hidden=!pending;
 notice.textContent=authMessages[status]||'';
 if(pending&&!['expired','unconfigured'].includes(status)&&inTelegram){
  const b=document.createElement('button');b.textContent='Повторить';b.dataset.do='sync';notice.append(' ',b)
 }
 if(inTelegram&&uiVersion('6.2'))tgRun(()=>sync.dirty?tg.enableClosingConfirmation():tg.disableClosingConfirmation());
 if(!loaded&&pending){
  const node=document.getElementById('launchText');
  if(node)node.textContent=status==='offline'?'Проверяем соединение…':'Вход в Sol'
 }
}
function syncInfo(){
 return '<div class="syncInfo"><div class="syncText"><strong>'+(inTelegram?'Профиль Telegram':'На этом устройстве')+'</strong>'+
 '<small id="syncLabel">'+esc(authMessages[sync.status])+'</small></div>'+
 (inTelegram?iconBtn('sync','repeat','Синхронизировать'):botURL?'<a class="mini" href="'+botURL+'" rel="noreferrer">Telegram</a>':'')+'</div>'
}
async function beginSol(){
 setupTelegram();
 if(!inTelegram&&(launchHash.has('tgWebAppVersion')||launchHash.has('tgWebAppData'))){syncStatus('expired');return}
 // No data from initDataUnsafe or URL parameters is trusted to select a profile.
 const verify=async raw=>{
  if(!SOL_CONFIG.botId)return null;
  const {telegramVerifier}=await import('./auth.mjs');
  return telegramVerifier(SOL_CONFIG.botId)(raw)
 };
 await sync.open(verify)
}
