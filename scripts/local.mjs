// Local two-origin test bench. No test endpoint or signing key is copied into dist.
import {profiles} from './sqlite.mjs';
import {handler} from '../supabase/functions/sol-api/handler.mjs';
import {telegramVerifier,PRODUCTION_KEY} from '../supabase/functions/sol-api/auth.mjs';
import {createServer} from 'node:http';
import {generateKeyPairSync,sign} from 'node:crypto';
import {readFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const pub=Buffer.from(publicKey.export({format:'jwk'}).x,'base64url').toString('hex');
const host='127.0.0.1',webPort=Number(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:process.env.PORT||4173),apiPort=process.env.SITES_MANAGED_LINUX_CONTAINER?webPort:4174;
const origin='http://'+host+':'+webPort,endpoint=apiPort===webPort?'/sol-api':'http://'+host+':'+apiPort+'/sol-api';
mkdirSync('data',{recursive:true});
const store=profiles('data/test.sqlite');
// Standalone development never calls Telegram. Preferences are in memory only.
const preferences=new Map();
const reminder=async(user,timeZone,enabled)=>{
 const value=enabled??preferences.get(user.key)??user.allowsWrite;
 preferences.set(user.key,value);
 return {enabled:value,timeZone}
};
const bot='1234567890';
const verify=telegramVerifier(bot,pub);
const dispatch=async(req,res)=>{
 try{
  const method=req.method,body=method==='POST'?req:undefined;
  const handle=handler({origin:apiPort===webPort?'http://127.0.0.1:4173':origin,verify,reminder,sync:store.sync});
  const r=await handle(new Request(new URL(endpoint,origin),{method,body,headers:req.headers,duplex:'half'}));
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 }catch{res.writeHead(500);res.end()}
};
if(apiPort!==webPort)createServer(dispatch).listen(apiPort,host);
function launch(id){
 const values={auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id,allows_write_to_pm:true,first_name:id===101?'Тест А':'Тест Б'})};
 const input=bot+':WebAppData\n'+Object.entries(values).map(([k,v])=>k+'='+v).join('\n');
 const signature=sign(null,Buffer.from(input),privateKey).toString('base64url');
 return new URLSearchParams({...values,signature,hash:'0'.repeat(64)}).toString()
}
const types={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html; charset=utf-8','.woff':'font/woff','.webp':'image/webp','.css':'text/css'};
createServer((req,res)=>{
 const path=new URL(req.url,origin).pathname;
 if(path==='/sol-api'&&apiPort===webPort)return dispatch(req,res);
 if(!process.env.SITES_MANAGED_LINUX_CONTAINER&&req.headers.host!==origin.slice(7)){res.writeHead(403);res.end();return}
 const f=path==='/'?'index.html':path.slice(1);
 const type=types[extname(f)];
 res.setHeader('Cache-Control','no-store');
 if(path==='/qa'||(process.env.SITES_MANAGED_LINUX_CONTAINER&&path==='/')){
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end('<title>Sol · локальная проверка</title><style>body{margin:16px;background:#ede5d7;display:flex;justify-content:space-evenly}iframe{border:0;border-radius:24px}</style>'+
    ['А','Б','А'].map((v,i)=>'<iframe title="Окно '+(i+1)+'" width="390" height="815" src="/index.html#tgWebAppData='+encodeURIComponent(launch(v==='А'?101:102))+'"></iframe>').join(''));return
 }
 if(path==='/a'||path==='/b'){
  res.writeHead(302,{Location:'/#tgWebAppData='+encodeURIComponent(launch(path==='/a'?101:102))});res.end();return
 }
 if(!/^[a-zA-Z0-9_-]+\.[a-z]+$/.test(f)||!type){res.writeHead(404);res.end();return}
 try{
  let data=readFileSync('web/'+f);
  if(f==='config.js')data='const SOL_CONFIG='+JSON.stringify({botId:bot,botName:'',endpoint})+';';
  if(f==='auth.mjs')data=data.toString().replace(PRODUCTION_KEY,pub);
  if(f==='index.html')data=data.toString().replace(/<script id="sdk".+?<\/script>/,'');
  res.setHeader('Content-Type',type);res.end(data)
 }catch{res.writeHead(404);res.end()}
}).listen(webPort,host,()=>console.log('Local guest',origin,'· Two profiles',origin+'/qa','· API',endpoint));
