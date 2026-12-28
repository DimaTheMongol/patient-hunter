'use strict';
const fs=require('node:fs');
const {DatabaseSync}=require('node:sqlite');
const Desk=require('../app/core');
const Library=require('../app/storage');

// Exercise the real Durable Object implementation against an isolated, in-memory
// SQLite database. Only the Worker binding and HTTP transport are stand-ins.
function workerFixture(t){
  const src=fs.readFileSync(require.resolve('../hosting/cloudflare/journal.mjs'),'utf8');
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  const sql={exec(query,...params){
    if(query.includes('CREATE TABLE'))return sqlite.exec(query);
    const rows=sqlite.prepare(query).all(...params);
    return {toArray:()=>rows};
  }};
  const ctx={storage:{sql,transactionSync(fn){
    sqlite.exec('BEGIN');
    try{fn();sqlite.exec('COMMIT')}catch(e){sqlite.exec('ROLLBACK');throw e}
  }}};
  const DurableObject=class{constructor(ctx){this.ctx=ctx}};
  const Journal=new Function('Desk','Library','DurableObject',
    src.slice(src.indexOf('const defaults')).replace('export default {','const handler={')
      .replace('export class Journal','class Journal')+'\nreturn Journal;')(Desk,Library,DurableObject);
  const worker=new Journal(ctx,{});
  return {worker,sqlite};
}
module.exports=workerFixture;
