// Single-process repository for the local integration server. Never exposed through the static site.
import {DatabaseSync} from 'node:sqlite';
export function profiles(filename){
 const db=new DatabaseSync(filename);
 db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS sol (id TEXT PRIMARY KEY,rev INTEGER NOT NULL,body TEXT NOT NULL) STRICT;');
 const read=db.prepare('SELECT rev,body FROM sol WHERE id=?');
 const create=db.prepare('INSERT INTO sol(id,rev,body) VALUES(?,1,?) ON CONFLICT(id) DO NOTHING');
 const change=db.prepare('UPDATE sol SET rev=rev+1, body=? WHERE id=? AND rev=?');
 const sync=(key,rev,state)=>{
  if(rev!==null){
   const body=JSON.stringify(state);
   const result=rev===0?create.run(key,body):change.run(body,key,rev);
   if(result.changes===1)return {rev:rev+1,saved:true}
  }
  const row=read.get(key);return {rev:row?.rev||0,state:row?JSON.parse(row.body):null,conflict:rev!==null}
 };
 return {sync,close:()=>db.close()}
}
