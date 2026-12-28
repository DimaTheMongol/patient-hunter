'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Desk=require('../app/core');
const Library=require('../app/storage');

const workerFixture=require('./worker-fixture');
function fixture(t){
  const {worker,sqlite}=workerFixture(t);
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

test('Private scan inbox survives interruptions, deduplicates codes and commits with the matching pot',async t=>{
  const {worker}=fixture(t),api=Library.api;
  const code='12345670',other='96385074',scan={code,condition:'Half',rev:0};
  for(const method of ['GET','PUT','DELETE']){
    const response=await worker.fetch(new Request('https://local.test/api/unmatched',{method}));
    assert.equal(response.status,403);
  }
  await assert.rejects(api('unmatched','PUT',{...scan,code:'12345671'}),{status:400});
  await assert.rejects(api('unmatched','PUT',{...scan,condition:'invalid'}),{status:400});
  await api('unmatched','PUT',scan);
  await api('unmatched','PUT',{...scan,condition:'Fresh'});
  const first=[{code,condition:'Half'}];
  assert.deepEqual(await api('unmatched'),first);
  const publicState=await worker.fetch(new Request('https://local.test/api/journal'));
  assert.ok(!(await publicState.text()).includes(code));
  assert.deepEqual(await api('backups'),[]);
  assert.equal((await api('unmatched','PUT',{...scan,code:other}))[0].code,other);
  assert.deepEqual(await api('unmatched','DELETE',{code:other}),first);
  const {db}=await api('journal');
  assert.equal(db.rev,0);
  assert.equal(db.pots.length,0);
  Desk.rememberPaint(db,code,'Khorne Red');
  db.pots.push(Desk.paint('Khorne Red','Half'));
  await assert.rejects(api('journal','PUT',{rev:1,db}),{status:409});
  assert.deepEqual(await api('unmatched'),first);
  await api('journal','PUT',{rev:0,db});
  await assert.rejects(api('journal','PUT',{rev:0,db}),{status:409});
  await assert.rejects(api('unmatched','PUT',scan),{status:409});
  assert.deepEqual(await api('unmatched','PUT',{...scan,rev:1}),[]);
  assert.equal((await api('journal')).db.pots.length,1);
});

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
