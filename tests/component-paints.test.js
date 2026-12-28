'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../app/core.js'),L=require('../app/storage.js');
const makeUse=name=>({name,pot:''});
const roundTrip=value=>JSON.parse(JSON.stringify(value));

function fixture(){
  const db=D.fresh(),unit=D.unit('Sample',2);
  db.units.push(unit);D.focus(db,unit);
  const [model,other]=unit.models;
  D.insert(unit.models,['Shirt','Boots'].map(part=>({part,title:'Base',detail:'',pass:'Basecoats',paints:[]})),'Basecoats');
  const keys=model.steps.map(s=>s.id);
  const draft={unit:unit.id,ids:[model.id],keys,pass:'Basecoats',title:'Base colours',part:'Shirt, Boots',
    note:'One photo',next:'',removed:[],photo:'/api/photo/'+'a'.repeat(64),uses:[
      {name:'Red',pot:'new',method:'Airbrush',psi:'18',stepIds:[keys[0]]},
      {name:'Black',pot:'',method:'Paintbrush',brushSize:'2',stepIds:[keys[1]]},
      {name:'Wash',pot:'new',stepIds:keys}
    ]};
  return {db,unit,model,other,keys,draft};
}

test('A batch assigns unplanned colours by part, retaining one photo and one stock update per pot',()=>{
  const {db,unit,model,other,keys,draft}=fixture();
  assert.ok(L.validDraft(roundTrip(draft),db,D));
  const event=D.finishLog(db,roundTrip(draft));
  assert.deepEqual(model.steps.map(s=>s.done.applied),[['Red','Wash'],['Black','Wash']]);
  assert.ok(model.steps.every(s=>s.done.id===event.id&&s.done.photo===event.id));
  assert.equal(Object.keys(db.photos).length,1);assert.equal(D.recentLogs(db).length,1);
  assert.deepEqual(db.pots.map(p=>p.name),['Red','Wash']);
  const waiting=D.planned([other],unit.models).flatMap(r=>r.variants);
  assert.deepEqual(waiting.map(v=>v.paints),[['Red','Wash'],['Black','Wash']]);
  const uses=D.plannedUses(waiting,makeUse);
  assert.deepEqual(uses.map(u=>u.stepIds),[[keys[0]],keys,[keys[1]]]);
  assert.equal(uses[0].psi,18);assert.equal(uses[2].brushSize,'2');
  assert.deepEqual(D.plannedUses([waiting[1]],makeUse).map(p=>p.name),['Black','Wash']);
  L.validate(roundTrip(db),D);
});

test('Batch edits retain existing assignments and may restrict a new paint without changing inventory',()=>{
  const {db,model,keys,draft}=fixture(),event=D.finishLog(db,draft);
  const edit=D.editDraft(db,event.id),before=structuredClone(db.pots);
  assert.deepEqual(edit.uses.map(u=>u.stepIds),draft.uses.map(u=>u.stepIds));
  edit.uses.push({...makeUse('White'),stepIds:[keys[0]]});
  edit.uses[0].stepIds=[keys[1]];
  assert.ok(L.validDraft(edit,db,D));
  D.revise(db,roundTrip(edit));
  assert.deepEqual(model.steps.map(s=>s.done.applied),[['Wash','White'],['Red','Black','Wash']]);
  assert.deepEqual(db.pots,before);
  assert.ok(model.steps.every(s=>s.done.id===event.id&&s.done.date===event.date));
  assert.deepEqual(D.editDraft(L.validate(roundTrip(db),D),event.id).uses,edit.uses);
});

test('Part selections may be temporarily empty in a draft but cannot silently apply to all',()=>{
  const {db,model,draft}=fixture();
  draft.uses[0].stepIds=[];
  assert.ok(L.validDraft(draft,db,D));
  assert.throws(()=>D.finishLog(db,draft),/Choose at least one part/);
  draft.uses[0].stepIds=[D.id()];
  assert.equal(L.validDraft(draft,db,D),false);
  assert.ok(model.steps.every(s=>!s.done));assert.equal(db.pots.length,0);
  draft.uses=[makeUse('Shared wash')];
  D.finishLog(db,draft);
  assert.deepEqual(model.steps.map(s=>s.done.applied),[['Shared wash'],['Shared wash']]);
});
