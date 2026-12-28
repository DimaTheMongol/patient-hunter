'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../app/core'),L=require('../app/storage'),Archive=require('../app/archive');

test('Making a rider independent preserves identity, shared photos, borrowed recipes and position',()=>{
  const db=D.fresh(),u=D.unit('Wolf Riders',10,{game:'The Old World',tags:['Goblin']});
  db.units.push(u);D.focus(db,u);
  const m=u.models[4],other=u.models[0];
  u.formation={widths:[5,5],order:u.models.map(v=>v.id),base:'25×50 mm rectangle'};
  m.notes='Red plume';m.tags=['Spear'];m.character=true;m.characterType='Warboss';
  for(const v of u.models)v.choices.Fur='White';
  const pass='Highlights',part='Fur';
  D.insert(u.models,['Together','On leader','On rider'].map(title=>({title,pass,part,detail:'',paints:[]})),pass);
  const log=(i,ids,photo='')=>D.finishLog(db,{pass,part,title:m.steps[i].title,ids,keys:[m.steps[i].id],
    uses:[{name:'Gold',pot:'',method:'Paintbrush',mix:'1:1'}],note:'Thin',next:'',photo});
  log(0,db.selection,'/api/photo/'+'a'.repeat(64));log(1,[m.id]);log(2,[other.id]);
  const leader=D.makeIndependent(db,u,m,{product:'Warboss',loreName:'Gnash',base:'50 mm square',stay:true});
  D.syncUnits(db);
  assert.deepEqual(leader.attachment,{unit:u.id,rank:0,slot:4});
  assert.deepEqual(u.formation.widths,[4,5]);
  assert.equal(leader.models[0],m);
  assert.equal(u.formation.order.includes(m.id),false);
  assert.equal(db.selection.length,9);
  assert.equal(db.units.flatMap(v=>v.models).length,10);
  assert.deepEqual(leader.tags,['Goblin','Spear']);
  assert.equal(m.notes,'Red plume');assert.equal(m.choices.Fur,'White');assert.equal(m.characterType,'Warboss');
  const photos=[other,m].map(v=>v.steps[0].done.photo);
  assert.notEqual(...photos);assert.ok(db.photos[photos[0]]);assert.equal(db.photos[photos[0]],db.photos[photos[1]]);
  for(const pending of [m.steps[2],other.steps[1]]){
    assert.ok(!pending.done);assert.equal(pending.pinnedRecipe.note,'Thin');
    assert.equal(pending.pinnedRecipe.applications[0].mix,'1:1');
  }
  L.validate(JSON.parse(JSON.stringify(db)),D,true);
});

test('Multiple independent characters can transfer and detach without moving inventory or editing ranks',()=>{
  const db=D.fresh(),a=D.unit('Hoppers',5),b=D.unit('Herd',8);
  const x=D.unit('Warboss',1,{character:true}),y=D.unit('Shaman',1);
  y.models[0].character=true;
  db.units.push(a,b,x,y);D.focus(db,a);
  const before=structuredClone(db);
  D.attach(db,x.id,a.id,0,5);D.attach(db,y.id,a.id,0,1);
  assert.deepEqual(D.attached(db,a),[x,y]);
  D.attach(db,x.id,b.id,1,2);
  assert.deepEqual(D.attached(db,a),[y]);assert.deepEqual(D.attached(db,b),[x]);
  L.validate(db,D);
  D.attach(db,x.id,'');D.attach(db,y.id,'');
  assert.deepEqual(db,before);
});

test('Incompatible, stale, nested and invalid attachments are rejected before restore or archive',()=>{
  const db=D.fresh(),a=D.unit('Hoppers',6,{game:'The Old World'}),b=D.unit('Warboss',1,{character:true,game:a.game});
  const c=D.unit('Boyz',7,{game:'40K'});db.units.push(a,b,c);D.focus(db,a);
  for(const args of [[a.id,b.id],[b.id,c.id],[b.id,b.id],[b.id,a.id,2],[b.id,a.id,0,6]])
    assert.throws(()=>D.attach(db,...args));
  D.attach(db,b.id,a.id);
  for(const u of [a,b])assert.throws(()=>Archive.move(db,u.id,'archive',Archive.phrase('archive',u),null,D),/Detach/);
  assert.throws(()=>D.resizeUnit(db,b,2),/Detach/);
  for(const invalid of [null,{unit:D.id(),rank:0,slot:0},{unit:a.id,rank:-1,slot:0},{unit:a.id,rank:0,slot:'1'}]){
    b.attachment=invalid;assert.throws(()=>L.validate(db,D,true),/attachment/);
  }
});
