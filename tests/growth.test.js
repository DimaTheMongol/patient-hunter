'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {DatabaseSync}=require('node:sqlite');
const Desk=require('../app/core');
const Library=require('../app/storage');

// Exercise the real Durable Object implementation against an isolated, in-memory
// SQLite database. Only the Worker binding and HTTP transport are stand-ins.
function fixture(t){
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
  const requests=[];
  t.mock.method(global,'fetch',async (path,init)=>{
    if(init.body)requests.push(init.body);
    return worker.fetch(new Request('https://local.test'+path,{...init,headers:{'X-Journal-Access':'edit'}}));
  });
  return {worker,sqlite,requests};
}

function largeJournal(){
  const db=Desk.fresh();
  for(let i=0;i<25;i++){
    const u=Desk.unit('Test '+i,20);
    db.units.push(u);Desk.focus(db,u);
    for(let j=0;j<20;j++)Desk.finishLog(db,{
      ids:db.selection,title:'Layer '+(j+1),part:'Armour',pass:'Basecoats',
      note:'Apply two thin coats. Keep the recesses dark.',next:'',
      uses:[{name:'Khorne Red',method:'Paintbrush',brushType:'Round',brushSize:'2',consistency:'Thin'}]
    });
  }
  return db;
}

test('Grow an inline journal, edit a unit and pot incrementally, preserve history and roll back',async t=>{
  const {worker,requests,sqlite}=fixture(t);
  const db=largeJournal();
  const legacy=Desk.fresh();
  legacy.pots.push(Desk.paint('Blue','Half'));
  sqlite.prepare('UPDATE current SET data=?').run(JSON.stringify(legacy));
  const first=await Library.api('journal');
  Library.trackJournal(first.db);
  assert.ok(Buffer.byteLength(JSON.stringify(db))>4_500_000);
  db.pots=first.db.pots;
  db.rev=(await Library.saveJournal(db,0,false)).rev;
  assert.equal(worker.first('SELECT data FROM current').data,'@1');
  assert.deepEqual(await Library.api('backups/0'),legacy);
  const u=Desk.active(db);
  const draft={ids:db.selection,unit:u.id,keys:[],removed:[],uses:[],pass:'Basing',title:'Base',part:'Base',note:'Test',next:''};
  db.rev=(await Library.api('draft','PUT',{rev:db.rev,draft})).rev;
  db.pots[0].status='Low';
  db.rev=(await Library.saveJournal(db,db.rev,false)).rev;
  assert.ok(Buffer.byteLength(requests.at(-1))<2000);
  const stale=db.rev;
  Desk.finishLog(db,{ids:db.selection,uses:[],title:'Drybrush',pass:'Basing',part:'Base',note:'塗装 🐺',next:''});
  db.rev=(await Library.saveJournal(db,db.rev,true)).rev;
  assert.ok(Buffer.byteLength(requests.at(-1))<250_000);
  assert.deepEqual(await Library.api('journal'),{db,draft:null,editor:true});
  await assert.rejects(Library.saveJournal(db,stale,false),{status:409});
  await assert.rejects(Library.api('journal','PUT',{rev:db.rev,delta:{...legacy,units:[Desk.id()]}}),{status:400});
  const restored=await Library.api('backups/2');
  assert.equal(restored.pots[0].status,'Half');
  restored.rev=(await Library.saveJournal(restored,db.rev,true)).rev;
  assert.deepEqual((await Library.api('journal')).db,restored);
  let rev=restored.rev;
  for(let i=0;i<21;i++)rev=(await Library.api('journal','PUT',{rev,db:legacy})).rev;
  assert.equal((await Library.api('backups')).length,20);
  assert.equal(worker.first('SELECT count(*) AS total FROM journal_parts').total,0);
  await assert.rejects(Library.api('backups/2'),{status:404});
});

test('Chunk boundaries preserve non-ASCII text, and only current photos are public',async t=>{
  const {worker}=fixture(t);
  const db=Desk.fresh(),u=Desk.unit('Test',1);
  db.units.push(u);Desk.focus(db,u);
  const hash='a'.repeat(64),url='/api/photo/'+hash;
  worker.sql.exec('INSERT INTO photos(hash,body,created) VALUES (?,?,?)',hash,new Uint8Array([1]),0);
  Desk.finishLog(db,{ids:db.selection,pass:'Basing',part:'Base',title:'Final',note:'',photo:url,uses:[],next:''});
  const photo=()=>worker.fetch(new Request('https://local.test'+url));
  assert.equal((await photo()).status,404);
  const prefix=JSON.stringify(db).indexOf('"notes":"')+9;
  u.models[0].notes='a'.repeat(255999-prefix)+'🐺'+'青'.repeat(290000);
  db.rev=(await Library.api('journal','PUT',{db,rev:0})).rev;
  assert.equal((await photo()).status,200);
  assert.deepEqual((await Library.api('journal')).db,db);
  Desk.deleteStep(db,u.models[0].steps[0].id);
  await Library.api('journal','PUT',{db,rev:db.rev});
  assert.equal((await photo()).status,404);
  assert.ok(Object.values((await Library.api('backups/1')).photos).includes(url));
});

test('Capacity warnings precede a hard limit and a rejected delta leaves the previous save intact',async t=>{
  const {requests}=fixture(t);
  const db=Desk.fresh(),u=Desk.unit('Large',1);
  db.units.push(u);Desk.focus(db,u);
  u.models[0].notes='x'.repeat(Math.ceil(Library.journalLimit*.81));
  db.rev=(await Library.api('journal','PUT',{rev:0,db})).rev;
  Library.trackJournal(db);
  assert.match(Library.capacityWarning(db),/81%/);
  const v=Desk.unit('Another',1);
  v.models[0].notes='y'.repeat(Math.ceil(Library.journalLimit*.2));
  await assert.rejects(Library.saveJournal({...db,units:[u,v]},db.rev,false),{status:413});
  assert.equal(requests.length,1);
  await assert.rejects(Library.api('journal','PUT',{rev:db.rev,delta:{...db,units:[u.id,v]}}),{status:413});
  assert.equal((await Library.api('journal')).db.rev,db.rev);
  assert.equal((await Library.api('backups')).length,1);
});
