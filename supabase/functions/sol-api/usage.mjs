const allowed=new Set([
 'launch','session','course','lesson_start','lesson_finish','loop_start','loop_card',
 'dictionary','add_word','phrase_start','phrase_finish','hint','quiz_start','quiz_finish',
 'placement_start','placement_finish','word_open','word_save','audio','examples','awards'
]);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function validUsage(input){
 if(Object.keys(input).some(k=>!['op','initData','batch','counts'].includes(k)))return false;
 const {batch,counts}=input;
 if(typeof batch!=='string'||!uuid.test(batch)||!counts||typeof counts!=='object'||Array.isArray(counts))return false;
 const items=Object.entries(counts);
 return items.length>0&&items.every(([event,n])=>allowed.has(event)&&Number.isSafeInteger(n)&&n>=1&&n<=100)
}

// Analytics receives only a separate keyed pseudonym. The code used in the
// report is random and cannot be supplied by a client or used for profile sync.
export function usageRecorder(rpc,secret){
 if(!secret||secret.length<32)return null;
 const utf8=new TextEncoder();
 let signingKey;
 return async (verifiedKey,batch,counts)=>{
  if(!/^[a-f0-9]{64}$/.test(verifiedKey))throw Error('missing_account');
  signingKey??=crypto.subtle.importKey('raw',utf8.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const digest=await crypto.subtle.sign('HMAC',await signingKey,utf8.encode('sol:usage:v1:'+verifiedKey));
  const subject=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  await rpc('sol_usage_v1',{p_subject:subject,p_batch:batch,p_counts:counts})
 }
}
