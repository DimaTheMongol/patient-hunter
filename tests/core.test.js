'use strict';
const t=require('node:test');
const assert=require('node:assert/strict');
const D=require('../app/core.js');
global.Desk=D;
const L=require('../app/storage.js');
const vm=require('node:vm');
const rows=vm.runInNewContext(require('node:fs').readFileSync('app/paints.js','utf8')+';paintSource');
const list=D.catalogue(Array.from(rows));
const dbWithRiders=()=>D.fresh(true,'wolf');
function log(db,s,uses=[]) {
  return D.finishLog(db,{ids:D.eligible(db,s.id).map(m=>m.id),step:s.id,note:'Done',photo:'',next:'',uses});
}
t('Distinct products, matching, and future actions',()=>{
  assert.equal(rows.length,481);
  assert.equal(new Set(list.map(p=>p.name)).size,481);
  assert.equal(list.find(p=>p.name==='Khorne Red').range,'Base');
  assert.deepEqual(D.detect('Used Corn Red. Next Agrax Earthshade',list).names,['Khorne Red']);
  assert.deepEqual(D.detect('Agrax Earth shade. Pot is low. Next use Khorne Red',list).names,['Agrax Earthshade']);
  for(const f of Object.values(D.finishes))for(const set of Object.values(f))for(const [,paint]of set)
    assert.ok(list.some(r=>r.name===paint)||['Woodland flock','Meadow static grass','Spring tufts','Earth flock','Dry static grass','Dry tufts'].includes(paint),paint);
});
t('Six rider finishes can vary independently without touching paint stock',()=>{
  const db=dbWithRiders(), [a]=D.group(db);
  assert.equal(D.group(db).length,1);
  const all=D.active(db).models;
  assert.equal(new Set(all.map(m=>m.choices['Wolf fur'])).size,6);
  const keep=structuredClone(all[1]),pots=structuredClone(db.pots);
  D.changeFinish(a,'Boots','Black leather');
  assert.deepEqual(all[1],keep);assert.deepEqual(db.pots,pots);
  assert.equal(a.choices['Wolf fur'],'Ash grey');
  assert.ok(!D.supplies([a]).includes('Mournfang Brown'));
  assert.equal(D.eligible(db,D.next(a).id).length,1);
});
t('Two-step branch survives pause, rejoins exactly once and ignores completed peers',()=>{
  const db=D.fresh(true), [mog,...rest]=D.group(db);
  log(db,D.next(mog));
  const shared=D.next(mog);
  D.insert([mog],['Brows','Ears'].map(title=>({title,part:'Skin',detail:'',paints:[]})));
  log(db,D.next(mog));
  const saved=L.validate(JSON.parse(JSON.stringify(db)));
  const first=D.current(saved);
  assert.equal(D.next(first).title,'Ears');
  assert.equal(D.eligible(saved,shared.id).length,4);
  log(saved,shared);log(saved,D.next(first));
  assert.equal(D.eligible(saved,shared.id).length,1);
  log(saved,shared);
  assert.equal(D.eligible(saved,shared.id).length,0);
  assert.equal(D.eligible(saved,D.next(first).id).length,5);
  log(db,D.next(mog));
  assert.equal(D.eligible(db,shared.id).length,5);
  assert.ok(rest.every(m=>!m.steps.some(s=>s.extra)));
});
t('List comparison and physical pot condition',()=>{
  const db=D.fresh(false);
  const str='Name,Quantity\nKhorne Red,2\nAgrax Earthshade,1';
  for(const row of D.preview(str,list,db))for(let k=0;k<row.add;k++)db.pots.push(D.paint(row.name,'Open'));
  assert.equal(D.preview(str,list,db).reduce((n,p)=>n+p.add,0),0);
  db.pots[0].status='Dry';assert.equal(D.stock(db,'Khorne Red').state,'Ready');
  db.pots[1].status='Empty';assert.equal(D.stock(db,'Khorne Red').state,'Missing');
  assert.equal(D.stock(db,'No record').state,'Check');
});
t('Malformed backups blocked',()=>{
  const db=dbWithRiders();
  L.validate(db);
  db.units[0].models[0].steps[0].done={photo:'file:///no'};
  assert.throws(()=>L.validate(db));
});

t('Paint passes flex independently, with one event per multi-part job',()=>{
  const db=dbWithRiders(),riders=D.active(db).models.slice(0,2);
  const washes=D.planned(riders).filter(s=>D.pass(s)==='Washes'&&['Shirt','Boots'].includes(s.part));
  assert.equal(washes.length,2);
  const ids=riders.map(m=>m.id),keys=washes.map(s=>s.id);
  const d={ids,keys,pass:'Washes',title:'Shared wash',part:'Shirt, Boots',note:'Thin coat',next:'',uses:[{name:'Agrax Earthshade',pot:'new'}]};
  const event=D.finishLog(db,d);
  assert.ok(riders.every(m=>m.steps.filter(s=>s.done?.id===event.id).length===2));
  assert.equal(D.pass(D.next(riders[0])),'Basecoats');
  assert.equal(db.pots.at(-1).used,event.date);
  assert.throws(()=>D.finishLog(db,d),/changed/);
  assert.equal(D.planned(riders).filter(s=>s.done).length,2);
  const base=D.planned(riders).filter(s=>D.pass(s)==='Basing');
  assert.equal(base.length,5);
  assert.ok(base.some(s=>s.title.includes('rim')));
  assert.equal(D.planned(riders).filter(s=>D.pass(s)==='Varnish').length,1);
});
t('Different paints from the same session stay attached to their respective components',()=>{
  const db=dbWithRiders(), [rider]=D.group(db);
  const washes=D.planned([rider]).filter(s=>D.pass(s)==='Washes'&&['Shirt','Trousers'].includes(s.part));
  const uses=washes.map(r=>({name:r.paints[0]}));
  D.finishLog(db,{ids:[rider.id],keys:washes.map(r=>r.id),uses,part:'Shirt, Trousers',title:'Wash',next:'',note:''});
  const saved=L.validate(JSON.parse(JSON.stringify(db)));
  for(const row of D.planned(D.group(saved)).filter(r=>r.done)){
    assert.deepEqual(row.done.applied,row.paints);
    assert.equal(row.done.paints.length,2);
  }
});
