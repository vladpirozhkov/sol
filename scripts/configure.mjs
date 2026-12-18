// Only public identifiers are required here. Never pass a bot token.
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const [botId,handle,webOrigin,api]=process.argv.slice(2);
const botName=(handle||'').replace(/^@/,'');
const endpoint=(api||'').replace(/\/$/,'');
const origin=(webOrigin||'').replace(/\/$/,'');
if(!/^[1-9][0-9]{4,15}$/.test(botId)||!/^([a-z0-9_]{2,29})bot$/i.test(botName)||
 !/^https:\/\/[a-z0-9.-]+$/.test(origin)||!/^https:\/\/[a-z0-9.-]+(?:\/[A-Za-z0-9._-]+)*$/.test(endpoint)){
 console.error('Формат команды — npm run setup -- 1234567890 @my_sol_bot https://frontend.example https://project.supabase.co/functions/v1/sol-api');
 process.exit(1)
}
writeFileSync('web/config.js',"'use strict';\nconst SOL_CONFIG=Object.freeze("+JSON.stringify({endpoint,botId,botName})+");\n");
writeFileSync('supabase/functions/sol-api/config.mjs',"// Public identifiers only.\nexport const BOT_ID = '"+botId+"';\nexport const WEB_ORIGIN = '"+origin+"';\n");
console.log('Готово для @'+botName);
