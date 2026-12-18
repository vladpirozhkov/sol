import {validUsage} from './usage.mjs';
import {validState} from './validate.mjs';
const LIMIT=1_850_000;
async function parseBody(request){
 if(+request.headers.get('content-length')>LIMIT)throw RangeError();
 const reader=request.body?.getReader();
 if(!reader)throw TypeError();
 let size=0,txt='';const decoder=new TextDecoder('utf-8',{fatal:true});
 for(;;){
  const {value,done}=await reader.read();
  if(done)break;
  if((size+=value.length)>LIMIT){await reader.cancel();throw RangeError()}
  txt+=decoder.decode(value,{stream:true});
 }
 return JSON.parse(txt+decoder.decode());
}
export function handler({verify,origin,sync,reminder,usage}){
 // Storage readiness only. Never look up a client-supplied key or return a profile.
 let probe,checkedAt=0;
 function ready(){
  if(!probe||Date.now()-checkedAt>30000){
   checkedAt=Date.now();
   probe=Promise.resolve().then(()=>sync('0'.repeat(64),null,null))
    .then(row=>Number.isSafeInteger(row?.rev)).catch(()=>false);
  }
  return probe
 }
 return async request=>{
  const headers=new Headers({'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'});
  const json=(body,status=200)=>Response.json(body,{status,headers});
  const fail=(code,status)=>json({error:code},status);
  const requestOrigin=request.headers.get('origin');
  if(requestOrigin&&requestOrigin!==origin)return fail('origin',403);
  if(origin)headers.set('Access-Control-Allow-Origin',origin);
  headers.set('Access-Control-Allow-Headers','content-type');
  headers.set('Access-Control-Allow-Methods','POST, GET, OPTIONS');
  headers.set('Access-Control-Max-Age','3600');
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(!verify||!origin)return fail('configuration_required',503);
  if(request.method==='GET'&&new URL(request.url).pathname.endsWith('/ready')){
   return await ready()?json({storage:'ok'}):fail('temporarily_unavailable',503)
  }
  if(request.method==='GET')return json({service:'sol-api',version:1});
  if(request.method!=='POST')return fail('method',405);
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail('json_required',415);
  let input;
  try{input=await parseBody(request)}catch(e){return e instanceof RangeError?fail('too_large',413):fail('bad_json',400)}
  if(!input||typeof input!=='object'||Array.isArray(input))return fail('bad_request',400);
  const user=await verify(input.initData);
  if(!user)return fail('telegram_login_required',401);
  if(input.op==='usage'&&usage){
   if(!validUsage(input))return fail('invalid_usage',422);
   try{
    await usage(user.key,input.batch,input.counts);
    return new Response(null,{status:204,headers})
   }catch{return fail('temporarily_unavailable',503)}
  }
  if(input.op==='reminder'&&reminder){
   if(Object.keys(input).some(k=>!['op','initData','timeZone','enabled'].includes(k)))return fail('unexpected_key',400);
   if(typeof input.timeZone!=='string'||input.timeZone.length>80||
      !/^[a-zA-Z][a-zA-Z0-9_.+\/-]*$/.test(input.timeZone))return fail('invalid_time_zone',422);
   if('enabled' in input&&typeof input.enabled!=='boolean')return fail('invalid_preference',422);
   try{
    const result=await reminder(user,input.timeZone,input.enabled??null);
    if(result?.error==='invalid_time_zone')return fail('invalid_time_zone',422);
    if(typeof result?.enabled!=='boolean'||typeof result.timeZone!=='string')throw Error();
    return json({enabled:result.enabled,timeZone:result.timeZone})
   }catch{return fail('temporarily_unavailable',503)}
  }
  const write=input.op==='write';
  if(!write&&input.op!=='read')return fail('bad_operation',400);
  const allowed=write?['op','initData','rev','state']:['op','initData'];
  if(Object.keys(input).some(k=>!allowed.includes(k)))return fail('unexpected_key',400);
  if(write&&(!Number.isSafeInteger(input.rev)||input.rev<0||!validState(input.state)))return fail('invalid_state',422);
  try{
   const result=await sync(user.key,write?input.rev:null,write?input.state:null);
   if(!result||!Number.isSafeInteger(result.rev)||result.rev<0)throw Error();
   return json({...result,account:user.key,firstName:user.name},result.conflict?409:200);
  }catch{return fail('temporarily_unavailable',503)}
 }
}
export function supabaseRpc(url,key,transport=fetch){
 const headers={'content-type':'application/json',apikey:key};
 if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
 return async (name,args)=>{
  const response=await transport(url+'/rest/v1/rpc/'+name,{
   method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(9000),
   body:JSON.stringify(args)
  });
  if(!response.ok)throw Error('storage_unavailable');
  return response.json()
 }
}
export function supabaseStore(url,key,transport=fetch){
 const rpc=supabaseRpc(url,key,transport);
 return (id,rev,state)=>rpc('sol_sync_v1',{p_key:id,p_expected:rev,p_state:state})
}
