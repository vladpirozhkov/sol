// Telegram third-party validation: https://core.telegram.org/bots/webapps#validating-data-for-third-party-use
// The test public key must never be used by the deployed function.
export const PRODUCTION_KEY='e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d';
const encoder=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
export const profileKey=async (bot,id)=>hex(await crypto.subtle.digest('SHA-256',encoder.encode('sol:v1:'+bot+':'+id)));
export function telegramVerifier(botId,publicHex=PRODUCTION_KEY){
 if(!/^[1-9]\d{4,15}$/.test(botId)||!/^[a-f0-9]{64}$/.test(publicHex))throw Error('bad_config');
 let publicKey;
 return async function verify(raw,now=Math.floor(Date.now()/1000)){
  if(typeof raw!=='string'||!raw.length||raw.length>16384)return null;
  const seen=new Set(),pairs=[],fields = new URLSearchParams(raw);
  for(const [k,v] of fields){
   if(!/^[a-zA-Z0-9_]{1,64}$/.test(k)||seen.has(k)||/[\r\n\0]/.test(v))return null;
   seen.add(k);
   if(k!=='signature'&&k!=='hash')pairs.push(k+'='+v);
  }
  const sig=fields.get('signature')||'',date=fields.get('auth_date')||'';
  if(!/^\d{10}$/.test(date)||Number(date)>now+60||Number(date)<now-6*3600)return null;
  if(!/^[\w-]{86}(==)?$/.test(sig)||!fields.get('user'))return null;
  try{
   publicKey ||= await crypto.subtle.importKey('raw',Uint8Array.from(publicHex.match(/../g),b=>parseInt(b,16)),{name:'Ed25519'},false,['verify']);
   const bytes=Uint8Array.from(atob(sig.slice(0,86).replaceAll('-','+').replaceAll('_','/')+'=='),c=>c.charCodeAt(0));
   const input=encoder.encode(botId+':WebAppData\n'+pairs.sort((a,b)=>a.split('=')[0]<b.split('=')[0]?-1:1).join('\n'));
   if(!(await crypto.subtle.verify('Ed25519',publicKey,bytes,input)))return null;
   const {id,first_name,allows_write_to_pm}=JSON.parse(fields.get('user'));
   if(!Number.isSafeInteger(id)||id<=0)return null;
   return {key:await profileKey(botId,id),chatId:id,allowsWrite:allows_write_to_pm===true,name:typeof first_name==='string'?first_name.slice(0,48):''};
  }catch{return null}
 }
}
