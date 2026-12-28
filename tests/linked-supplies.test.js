'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../app/core.js');

function fixture(scheme=''){
  const db=D.fresh(),source=D.unit('Riders',1),target=D.unit('Riders',2);
  db.units.push(source,target);
  D.focus(db,source);
  const models=[...source.models,...target.models];
  if(scheme)for(const m of models)D.changeFinish(m,'Fur',scheme);
  const log={part:'Fur',title:'First coat',pass:'Basecoats',note:'',next:'',uses:[{name:'White Scar'}]};
  const event=D.finishLog(db,{...log,ids:db.selection});
  D.syncUnits(db);D.focus(db,target);
  return {db,source,target,models,key:event.id,log};
}

test('Borrowed colours on inherited pending steps appear once on the rack without creating stock',()=>{
  const {db,target,models,key,log}=fixture(),before=structuredClone(db);
  assert.deepEqual(target.models[0].steps[0].paints,[]);
  assert.deepEqual(D.stageSupplies(target.models,'Basecoats',models),{used:[],planned:['White Scar']});
  assert.deepEqual(D.rackNames(db),['White Scar']);
  assert.equal(D.stock(db,'White Scar').state,'Check');
  assert.deepEqual(db,before);
  D.finishLog(db,{...log,ids:[target.models[0].id],keys:[key]});
  assert.deepEqual(D.rackNames(db),['White Scar']);
  D.finishLog(db,{...log,ids:[target.models[1].id],keys:[key]});
  assert.deepEqual(D.rackNames(db),[]);
  assert.deepEqual(D.stageSupplies(target.models,'Basecoats',models),{used:['White Scar'],planned:[]});
});

test('Owned spares survive completion and do not duplicate planned colours',()=>{
  const {db,key,log}=fixture();
  D.addPots(db,'White Scar','Empty',1);
  assert.equal(D.stock(db,'White Scar').state,'Missing');
  D.addPots(db,'White Scar','Sealed',1);
  assert.equal(D.stock(db,'White Scar').state,'Ready');
  assert.deepEqual(D.rackNames(db),['White Scar']);
  D.finishLog(db,{...log,ids:db.selection,keys:[key]});
  assert.deepEqual(D.rackNames(db),['White Scar']);
});

test('Only eligible pending schemes contribute, even when an old shared ID survives unlinking',()=>{
  const {db,key,target,models}=fixture('White'),[a,b]=target.models;
  assert.deepEqual(D.rackNames(db),['White Scar']);
  D.setScope(db,key,'Fur',['White']);
  assert.deepEqual(D.requirements(target.models,models),[]);
  assert.deepEqual(D.rackNames(db),[]);
  D.setScope(db,key,'Fur',[]);
  D.changeFinish(b,'Fur','Brown');
  assert.deepEqual(D.requirements([b],models),[{modelId:b.id,id:key,part:'Fur',title:'First coat',
    pass:'Basecoats',finish:'Brown',completed:false,paints:[]}]);
  assert.deepEqual(D.rackNames(db),['White Scar']);
  target.tribe='Separate tribe';
  assert.deepEqual(D.rackNames(db),[]);
  delete target.tribe;
  a.steps[0].done={skipped:true,paints:['Ignore']};
  assert.deepEqual(D.rackNames(db),[]);
  assert.equal(D.requirements(models,models,true).length,2);
});

test('Project templates preserve actual per-part colours while pending rows follow the earliest recipe',()=>{
  const {db,source,target,models,key,log}=fixture();
  source.models[0].steps[0].done.date='2020-01-01T00:00:00Z';
  source.models[0].steps[0].done.paints.push('Other component');
  source.models[0].steps[0].done.applied=['White Scar'];
  D.finishLog(db,{...log,ids:[target.models[0].id],keys:[key],uses:[{name:'Ivory'}]});
  assert.deepEqual(D.requirements(target.models,models,true).map(r=>r.paints),[['Ivory'],['White Scar']]);
  assert.deepEqual(D.requirements(target.models,models).map(r=>r.paints),[['White Scar']]);
  assert.deepEqual(D.rackNames(db),['White Scar']);
});
