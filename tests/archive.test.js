'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../app/core'),L=require('../app/storage'),A=require('../app/archive');
const move=(db,u,op='archive')=>A.move(db,u.id,op,A.phrase(op,u),null,D);

test('Archiving the last character requires deliberate confirmation, lifts demand and survives a restore',()=>{
  const db=D.fresh(),u=D.unit('Warboss',1,{character:true});
  db.units.push(u);D.focus(db,u);
  D.insert(u.models,[{part:'Boots',title:'Base',detail:'',pass:'Basecoats',paints:['Brown']}],'Basecoats');
  assert.deepEqual(D.rackNames(db),['Brown']);
  const before=structuredClone(db);
  assert.throws(()=>A.move(db,u.id,'archive','Warboss',null,D),/confirmation/);
  assert.deepEqual(db,before);
  move(db,u);
  assert.deepEqual(db.units,[]);
  assert.equal(db.unit,'');assert.deepEqual(db.selection,[]);
  assert.deepEqual(D.rackNames(db),[]);
  const imported=L.validate(JSON.parse(JSON.stringify(db)),D,true);
  move(imported,u,'restore');L.validate(imported,D);
  assert.deepEqual(D.active(imported),before.units[0]);
  assert.deepEqual(D.rackNames(imported),['Brown']);
  assert.deepEqual(imported.archivedUnits,[]);
});

test('Linked peers retain their plans, archived photos and logs are preserved, restore resumes syncing',()=>{
  const db=D.fresh(),u=D.unit('Riders',2),peer=D.unit('Riders',1);
  db.units.push(u,peer);D.focus(db,u);
  const photo='/api/photo/'+'a'.repeat(64);
  D.finishLog(db,{ids:db.selection,part:'Fur',title:'First',pass:'Basecoats',uses:[],note:'One layer',next:'',photo});
  D.syncUnits(db);
  const original=structuredClone(u),other=structuredClone(peer);
  assert.equal(A.summary(u).logs,1);
  move(db,u);D.syncUnits(db);
  assert.deepEqual(peer,other);
  assert.equal(D.active(db),peer);
  assert.deepEqual(D.peers(db,peer),[peer]);
  assert.deepEqual(D.continuingProjects(D.recentLogs(db)),[]);
  assert.deepEqual(db.archivedUnits,[original]);
  assert.throws(()=>move(db,u,'remove'),/history/);
  D.insert(peer.models,[{part:'Boots',title:'Leather',detail:'',pass:'Basecoats',paints:['Red']}],'Basecoats');
  D.syncUnits(db);
  assert.deepEqual(db.archivedUnits,[original]);
  assert.equal(db.photos[u.models[0].steps[0].done.id],photo);
  move(db,u,'restore');D.syncUnits(db);L.validate(db,D);
  assert.equal(D.active(db),u);
  assert.ok(u.models[0].steps.some(s=>s.title==='Leather'));
  assert.deepEqual(u.models[0].steps.find(s=>s.done).done,original.models[0].steps[0].done);
});

test('Only archived mistakes can be removed and drafts block every transition',()=>{
  const db=D.fresh(),u=D.unit('Accidental entry',1),other=D.unit('Other',3);
  db.units.push(u,other);D.focus(db,other,[other.models[1].id]);
  const original=structuredClone(db);
  const draft={ids:[u.models[0].id],unit:u.id,keys:[],removed:[],uses:[],pass:'Priming',title:'Primer',part:'Primer',note:'',next:''};
  assert.ok(L.validDraft(draft,db,D));
  assert.throws(()=>A.move(db,u.id,'archive',A.phrase('archive',u),draft,D),/draft/);
  assert.throws(()=>move(db,u,'remove'),/changed/);
  assert.deepEqual(db,original);
  move(db,u);
  // The Worker validates any existing draft against the proposed new state.
  assert.equal(L.validDraft(draft,db,D),false);
  for(const op of ['restore','remove'])assert.throws(()=>A.move(db,u.id,op,A.phrase(op,u),draft,D),/draft/);
  u.models[0].notes='Personal history';
  assert.throws(()=>move(db,u,'remove'),/history/);
  u.models[0].notes='';
  assert.throws(()=>A.move(db,u.id,'remove','ARCHIVE Accidental entry',null,D),/confirmation/);
  const recovery=structuredClone(db);
  move(db,u,'remove');
  assert.deepEqual(db.archivedUnits,[]);
  assert.deepEqual(db.units,[original.units[1]]);
  assert.deepEqual(db.selection,original.selection);
  move(recovery,u,'restore');
  assert.deepEqual(D.active(recovery),original.units[0]);
});

test('Archive validation rejects duplicate identities and later writes reference unchanged archives by ID',async t=>{
  const db=D.fresh(),u=D.unit('Large unit',4);
  db.units.push(u);D.focus(db,u);
  assert.throws(()=>L.validate({...db,archivedUnits:[u]},D));
  assert.throws(()=>L.validate({...db,archivedUnits:{}},D));
  u.models[0].notes='a'.repeat(260000);
  L.trackJournal(db);
  let previous=structuredClone(db),payload;
  t.mock.method(global,'fetch',async(_,req)=>{
    payload=JSON.parse(req.body);
    previous=L.validate(L.applyDelta(previous,payload.delta),D);
    return Response.json({rev:1});
  });
  move(db,u);await L.saveJournal(db,0,false);
  assert.deepEqual(previous,db);
  db.pots.push(D.paint('Grey','Fresh'));
  await L.saveJournal(db,1,false);
  assert.deepEqual(payload.delta.archivedUnits,[u.id]);
  assert.deepEqual(previous,db);
  move(db,u,'restore');await L.saveJournal(db,2,false);
  assert.deepEqual(previous,db);
});
