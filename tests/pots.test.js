'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../app/core'),L=require('../app/storage'),P=require('../app/pots');
const name='Khorne Red',target='Fenrisian Grey',code='4006381333931';
function setup(){
  const db=D.fresh(),unit=D.unit('Riders',1),pot={...D.paint(name,'Half'),label:'Desk'};
  db.units.push(unit);D.focus(db,unit);
  db.pots.push(pot);
  D.rememberPaint(db,code,name);
  D.finishLog(db,{ids:db.selection,pass:'Basecoats',part:'Fur',title:'First coat',note:'Brown',next:'',uses:[{name,pot:pot.id}]});
  D.insert(unit.models,[{part:'Boots',pass:'Highlights',title:'Second coat',detail:'',paints:[name]}],'Highlights');
  return {db,pot};
}
test('A correction keeps usage, label and history intact and changes only selected learned codes',()=>{
  const {db,pot}=setup();
  D.rememberPaint(db,'96385074',name);
  D.rememberPaint(db,'5012345678900',target);
  const spare=D.paint(target,'Sealed');
  db.pots.push(spare);
  const before=structuredClone(db);
  const preview=P.project(db,pot.id,target);
  assert.deepEqual(db,before);
  assert.deepEqual(preview.pots,[{...pot,name:target},spare]);
  assert.ok(pot.used);
  assert.equal(preview.paintCodes,undefined);
  Object.assign(db,P.project(db,pot.id,target,[code]));
  assert.deepEqual(db.units,before.units);
  assert.deepEqual(P.codesFor(db,name),['96385074']);
  assert.equal(db.paintCodes[code],target);
  assert.equal(P.codesFor(db,target).length,2);
  assert.equal(D.stock(db,name).pots.length,0);
  assert.ok(D.rackNames(db).includes(name));
  L.validate(structuredClone(db),D);
});
test('Removing an erroneous spare updates restock, keeps valid duplicates and preserves planned materials',()=>{
  const {db,pot}=setup();
  const dry=D.paint(name,'Dry'),spare={...D.paint(name,'Sealed'),label:'Spare'};
  db.pots.push(dry,spare);
  Object.assign(db,P.project(db,pot.id,null));
  assert.deepEqual(db.pots,[dry,spare]);
  assert.equal(D.stock(db,name).restock,false);
  Object.assign(db,P.project(db,spare.id,null));
  assert.equal(D.stock(db,name).restock,true);
  assert.equal(db.paintCodes[code],name);
  Object.assign(db,P.project(db,dry.id,null,[code]));
  assert.equal(D.stock(db,name).state,'Check');
  assert.equal(db.paintCodes[code],undefined);
  assert.deepEqual(D.rackNames(db),[name]);
  L.validate(structuredClone(db),D);
});
test('Missing pots, unchanged paint and stale mappings never mutate the source',()=>{
  const {db,pot}=setup(),before=structuredClone(db);
  assert.throws(()=>P.project(db,'missing',null));
  assert.throws(()=>P.project(db,pot.id,name));
  assert.throws(()=>P.project(db,pot.id,target,[code,'96385074']));
  assert.deepEqual(db,before);
});
