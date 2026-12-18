import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {profiles} from '../scripts/sqlite.mjs';
test('Local integration store survives full database shutdown, reopens, isolates users, enforces revision checks',()=>{
 const dir=mkdtempSync(join(tmpdir(),'sol-test-')),file=join(dir,'db.sqlite');
 try{
 let db=profiles(file);
 const a='a'.repeat(64),b='b'.repeat(64);
 assert.equal(db.sync(a,null,null).rev,0);
 assert.equal(db.sync(a,0,{lex:['café'],xp:2}).saved,true);
 assert.equal(db.sync(b,0,{lex:['casa'],xp:4}).saved,true);
 db.close();db=profiles(file);
 assert.deepEqual(db.sync(a,null,null).state,{lex:['café'],xp:2});
 assert.equal(db.sync(a,0,{}).conflict,true);
 assert.equal(db.sync(b,1,{lex:['casa','leche'],xp:6}).saved,true);
 assert.equal(db.sync(b,1,{xp:0}).conflict,true);
 assert.equal(db.sync(b,null,null).state.xp,6);
 assert.equal(db.sync(a,null,null).state.xp,2);
 db.close()
 }finally{rmSync(dir,{recursive:true,force:true})}
});
