import {cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const file=name=>readFileSync(name,'utf8');
const settings=JSON.parse(file('web/config.js').match(/freeze\((.+)\);/)[1]);
if(process.env.SOL_API_URL)settings.endpoint=process.env.SOL_API_URL.replace(/\/$/,'');
const config="'use strict';\nconst SOL_CONFIG=Object.freeze("+JSON.stringify(settings)+");\n";
const endpoint=config.match(/https:\/\/[a-z0-9.-]+(?:\/[A-Za-z0-9._-]+)*/)?.[0]||'';
if(settings.endpoint!==endpoint||!settings.botId)throw Error('Сначала задай адрес API и бота через npm run setup');
if(!endpoint)console.warn('Собран гостевой режим. Для Telegram укажи SOL_API_URL.');
const dist='dist/';
rmSync(dist,{recursive:true,force:true});cpSync('web',dist,{recursive:true});
writeFileSync(dist+'config.js',config);
if(file('web/auth.mjs')!==file('supabase/functions/sol-api/auth.mjs'))throw Error('Mismatch in signature verifier');
const csp="default-src 'self'; base-uri 'none'; object-src 'none'; script-src 'self' https://telegram.org; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' "+(endpoint?new URL(endpoint).origin:'')+"; form-action 'none'";
const html=file('web/index.html').replace('<title>', '<meta http-equiv="Content-Security-Policy" content="'+csp+'">\n<title>')
.replace(/(href|src)="([a-z0-9.-]+\.(?:js|css|webp))"/g,(_,key,name)=>{
 const tag=createHash('sha256').update(readFileSync(dist+name)).digest('hex').slice(0,12);
 return key+'="'+name+'?v='+tag+'"'
});
writeFileSync(dist+'index.html',html);
console.log('Sol frontend ready');
await import('../tests/mobile.cjs');
