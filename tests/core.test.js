'use strict';
const t=require('node:test');
const assert=require('node:assert/strict');
const D=require('../app/core.js');
global.Desk=D;
const L=require('../app/storage.js');
const vm=require('node:vm');
const rows=vm.runInNewContext(require('node:fs').readFileSync('app/paints.js','utf8')+';paintSource');
const list=D.catalogue(Array.from(rows));
t('Only consecutive steps on the same explicit component within one pass are connected',()=>{
  const row=(part,pass='Basecoats')=>({part,pass,variants:[{part}]});
  const rows=[row('Fur'),row('Fur'),row('Fur'),row('Armour'),row('Fur'),row('Fur','Washes'),
    row('General'),row('General'),row('Fur'),row('Fur')];
  rows.at(-1).variants.push({part:'Armour'});
  const runs=D.stepRuns(rows);
  assert.deepEqual(runs.map(r=>r.rows.length),[3,1,1,1,1,1,1,1]);
  assert.deepEqual(runs.flatMap(r=>r.rows),rows);
  assert.equal(runs[1].start,3);
});
t('Rename affects the same step across schemes and linked units without changing recorded sessions',()=>{
  const db=dbWithRiders(3),u=D.active(db),[a,b]=u.models;
  const step=a.steps.find(s=>s.part==='Fur');
  D.changeFinish(a,'Fur','Grey');D.changeFinish(b,'Fur','White');
  const log=D.finishLog(db,{ids:[a.id],keys:[step.id],part:'Fur',title:step.title,note:'Drybrush',uses:[{name:'White Scar'}],next:''});
  const linked=D.unit('Test riders',2),other=D.unit('Separate',1);
  db.units.push(linked,other);D.syncUnits(db);
  other.models[0].steps.push(structuredClone(step));
  const before=structuredClone(db);
  assert.throws(()=>D.renameStep(db,step.id,'  '));
  assert.throws(()=>D.renameStep(db,'missing','Title'));
  D.renameStep(db,step.id,' Dry brush ');D.syncUnits(db);
  const affected=D.titleTargets(db,step.id);
  assert.equal(affected.length,5);
  assert.ok(affected.every(s=>s.title==='Dry brush'));
  assert.equal(D.editDraft(db,log.id).title,'Dry brush');
  for(const s of D.titleTargets(before,step.id))s.title='Dry brush';
  assert.deepEqual(db,before);
});
t('Journal lists a shared session once, newest first, and ignores skips and plans',()=>{
  const db=dbWithRiders(3),u=D.active(db),ids=u.models.map(m=>m.id);
  const [a,b,c]=u.models[0].steps;
  const both=D.finishLog(db,{ids,keys:[a.id,b.id],part:'Clothes',title:'Base colours',note:'Shared',next:'',uses:[]});
  for(const m of u.models)for(const s of m.steps)if(s.done)s.done.date='2025-01-01T00:00:00Z';
  const last=D.finishLog(db,{ids:ids.slice(0,1),keys:[c.id],part:'Fur',title:'Grey',note:'Grey coat',next:'',uses:[]});
  u.models[1].steps[2].done={...last,id:D.id(),skipped:true};
  const result=D.recentLogs(db);
  assert.deepEqual(result.map(x=>x.step.done.id),[last.id,both.id]);
  assert.equal(result[1].models.size,3);assert.equal(result[1].steps.size,2);
});
t('Scheme and part edits preserve completed history and keep other assignments intact',()=>{
  const db=dbWithRiders(2),u=D.active(db),[a,b]=u.models;
  D.changeFinish(a,'Fur','Grey');D.changeFinish(b,'Fur','Red');
  const fur=a.steps.find(s=>s.part==='Fur'),pending=b.steps.find(s=>s.id===fur.id);
  D.finishLog(db,{ids:[a.id],keys:[fur.id],title:'Fur',part:'Fur',next:'',note:'Grey',uses:[]});
  const history=structuredClone(fur);
  assert.throws(()=>D.updateScheme(u,1,' GREY '));
  D.updateScheme(u,1,'Copper');assert.equal(pending.finish,'Copper');
  assert.throws(()=>D.updatePart(u,'Fur','Boots'));
  D.updatePart(u,'Fur','Pelt');
  assert.equal(pending.part,'Pelt');assert.equal(a.choices.Pelt,'Grey');
  assert.equal(b.choices.Pelt,'Copper');assert.ok(!D.parts(u).includes('Fur'));
  D.updateScheme(u,0,null);assert.equal(a.choices.Pelt,undefined);assert.equal(b.choices.Pelt,'Copper');
  D.updatePart(u,'Pelt',null);assert.equal(pending.part,'General');assert.equal(pending.finish,undefined);
  assert.equal(D.schemes(u).length,0);assert.deepEqual(fur,history);
  const saved=D.active(L.validate(structuredClone(db)));
  assert.ok(!D.parts(saved).some(p=>['Fur','Pelt'].includes(p)));
  assert.ok(D.parts(saved).includes('Boots'));
});
t('Adding fur variants preserves old choices and assignments affect only the selected models',()=>{
  const db=dbWithRiders(15),u=D.active(db);
  for(const m of u.models)D.changeFinish(m,'Fur','Dark Grey');
  const [a,b]=u.models;
  const fur=a.steps.find(s=>s.part==='Fur');
  D.finishLog(db,{ids:[a.id],keys:[fur.id],title:'Fur',part:'Fur',next:'',note:'Painted',uses:[]});
  for(const name of ['Orange wolf','Grey wolf','White wolf'])D.addScheme(u,'Fur',name);
  assert.equal(D.schemes(u).length,4);
  assert.throws(()=>D.addScheme(u,'fur',' orange  WOLF '));
  assert.ok(u.models.every(m=>m.choices.Fur==='Dark Grey'));
  assert.throws(()=>D.assignScheme(db,1,[b.id]));
  D.assignScheme(db,1,[a.id]);assert.equal(a.choices.Fur,'Orange wolf');
  assert.equal(fur.finish,'Dark Grey');assert.equal(b.choices.Fur,'Dark Grey');
  D.focus(db,u,[b.id]);D.assignScheme(db,3,[b.id]);
  assert.equal(b.steps.find(s=>s.part==='Fur').finish,'White wolf');
  assert.equal(D.schemes(D.active(L.validate(structuredClone(db)))).length,4);
  D.assignScheme(db,3,[]);assert.equal(b.choices.Fur,undefined);assert.equal(D.schemes(u).length,4);
});
t('Stage supplies follow actual usage, skips, per-part paints, edits, deletions and stock',()=>{
  const db=dbWithRiders(2),u=D.active(db),[a,b]=u.models;
  const event=D.finishLog(db,{ids:[a.id,b.id],pass:'Priming',title:'Primer',part:'Primer',next:'',note:'',
    uses:[{name:'White',pot:'new',status:'Low'},{name:'Brown'}]});
  assert.deepEqual(D.stageSupplies(u.models,'Priming'),{used:['White','Brown'],planned:[]});
  assert.equal(D.stock(db,'White').state,'Low');assert.equal(D.stock(db,'Brown').state,'Check');
  const d=D.editDraft(db,event.id);d.uses.pop();D.revise(db,d);
  assert.deepEqual(D.stageSupplies(u.models,'Priming').used,['White']);
  D.deleteStep(db,event.id);assert.deepEqual(D.stageSupplies([a],'Priming').used,[]);
  assert.deepEqual(D.stageSupplies([b],'Priming').used,['White']);
  const washes=a.steps.filter(s=>s.pass==='Washes');
  washes[0].done={applied:['Brown'],paints:['Brown','White']};
  washes[1].done={skipped:true,paints:['Never used']};
  assert.deepEqual(D.stageSupplies([a],'Washes'),{used:['Brown'],planned:['Nuln Oil']});
});
t('Tool settings accept decimal commas, retain shared details and clear incompatible fields',()=>{
  const db=dbWithRiders(1),u={name:'Primer',pot:'',method:'Airbrush',psi:'18.5',nozzleMm:',35',consistency:'Thin',mix:'3 to 1'};
  const event=log(db,D.next(D.current(db)),[u]);
  assert.deepEqual(event.applications[0],{name:'Primer',method:'Airbrush',psi:18.5,nozzleMm:0.35,consistency:'Thin',mix:'3 to 1'});
  const draft=D.editDraft(db,event.id),paint=draft.uses[0];
  D.setMethod(paint,'Paintbrush');paint.brushSize='00';
  assert.equal(paint.psi,undefined);assert.equal(paint.nozzleMm,undefined);
  D.revise(db,draft);L.validate(db);
  assert.deepEqual(D.current(db).steps[0].done.applications[0],{name:'Primer',method:'Paintbrush',brushSize:'00',consistency:'Thin',mix:'3 to 1'});
  D.setMethod(paint,'Airbrush');assert.equal(paint.brushSize,undefined);
  D.setMethod(paint,'Sponge');assert.equal(paint.mix,undefined);assert.equal(paint.consistency,undefined);
});
t('Home resumes the next applicable step for recent units without counting skipped work as completed',()=>{
  const db=dbWithRiders(4),u=D.active(db),[a,b,c,d]=u.models;
  D.focus(db,u,[a.id]);
  const first=a.steps[0];
  log(db,first);
  b.steps[0].done={...first.done,id:D.id(),skipped:true};
  D.changeFinish(c,first.part,'White');c.steps[0].exceptSchemes=['White'];
  const noPlan=D.unit('Other',1),finished=D.unit('Finished',1);
  finished.models[0].stage='Painted';finished.models[0].steps=structuredClone(d.steps);
  const logs=[{unit:finished},{unit:noPlan},...D.recentLogs(db),{unit:u}];
  const projects=D.continuingProjects(logs);
  assert.equal(projects.length,1);
  const [project]=projects;
  assert.equal(project.unit.id,u.id);assert.equal(project.row.id,first.id);
  assert.deepEqual(project.row.waiting,[d.id]);assert.equal(project.skipped,1);assert.equal(project.completed,1);
  assert.deepEqual(db.selection,[a.id]);
  assert.deepEqual(D.continuingProjects([]),[]);
});
t('Specialist brush types work independently of size and survive editing and restore',()=>{
  const db=dbWithRiders(1);
  const event=log(db,D.next(D.current(db)),[
    {name:'Light Grey',method:'Paintbrush',brushType:'Flat drybrush',brushSize:'Medium'},
    {name:'Brown',method:'Paintbrush',brushType:'Weathering brush'}
  ]);
  const draft=D.editDraft(L.validate(structuredClone(db)),event.id);
  assert.equal(draft.uses[0].brushType,'Flat drybrush');
  assert.equal(draft.uses[0].brushSize,'Medium');
  assert.equal(draft.uses[1].brushType,'Weathering brush');
  assert.ok(L.validDraft(draft,db));
  draft.uses[0].brushType='Unknown';
  assert.ok(!L.validDraft(draft,db));
  D.setMethod(draft.uses[0],'Airbrush');
  assert.equal(draft.uses[0].brushType,undefined);
  assert.equal(draft.uses[0].brushSize,undefined);
  draft.uses[0].brushType='Round drybrush';
  assert.ok(!L.validDraft(draft,db));
});
t('Drafts allow unfinished decimal input but publishing and restore validate equipment settings',()=>{
  const db=dbWithRiders(1),e=log(db,D.next(D.current(db)),[{name:'Blue',method:'Airbrush'}]);
  const d=D.editDraft(db,e.id);
  for(const invalid of ['-1','0','18psi','0..2','1e4']){
    d.uses[0].psi=invalid;assert.ok(L.validDraft(d,db));assert.throws(()=>D.revise(db,d),/PSI/);
  }
  for(const invalid of [{psi:-1},{nozzleMm:0},{consistency:'bad'},{mix:'x'.repeat(101)},{method:'Paintbrush',psi:10}]){
    const bad=structuredClone(db);Object.assign(D.current(bad).steps[0].done.applications[0],invalid);
    assert.throws(()=>L.validate(bad));
  }
  d.uses[0].psi='';D.revise(db,d);L.validate(db);
  assert.deepEqual(D.current(db).steps[0].done.applications,[{name:'Blue',method:'Airbrush'}]);
});
t('Step deletion follows the selection and only removes a photo after its last use',()=>{
  const db=dbWithRiders(3),u=D.active(db),photo='/api/photo/'+'d'.repeat(64);
  const event=D.finishLog(db,{ids:u.models.map(m=>m.id),pass:'Priming',title:'Primer',part:'Primer',
    note:'Thin coat',photo,next:'Dry',uses:[{name:'Black',pot:'new'}]});
  const stock=structuredClone(db.pots),other=structuredClone(u.models[1]);
  D.deleteStep(db,event.id);
  assert.equal(u.models[0].steps.some(s=>s.id===event.id),false);
  assert.equal(u.models[0].stage,'Primed');assert.deepEqual(u.models[1],other);
  assert.equal(db.photos[event.id],photo);L.validate(db);
  assert.throws(()=>D.deleteStep(db,event.id));
  D.focus(db,u);D.deleteStep(db,event.id);
  assert.equal(db.photos[event.id],undefined);assert.deepEqual(db.pots,stock);L.validate(db);
});
t('Removing a step from a shared log leaves its other part intact',()=>{
  const db=dbWithRiders(1),m=D.current(db),keys=m.steps.slice(0,2).map(s=>s.id);
  const event=D.finishLog(db,{ids:[m.id],keys,part:'Shirt, Boots',title:'Basecoat',note:'Blue',
    photo:'/api/photo/'+'c'.repeat(64),next:'',uses:[]});
  D.deleteStep(db,keys[0]);assert.equal(m.steps[0].id,keys[1]);
  assert.equal(m.steps[0].done.id,event.id);assert.ok(db.photos[event.id]);L.validate(db);
});
t('Shared corrections preserve dates, media and inventory and stay scoped to the saved event',()=>{
  const db=dbWithRiders(3),u=D.active(db),photo='/api/photo/'+'a'.repeat(64);
  const event=D.finishLog(db,{ids:u.models.slice(0,2).map(m=>m.id),pass:'Priming',title:'Undercoat',part:'All',
    note:'Original',photo,next:'Dry',uses:[{name:'Black',pot:'new',method:'Airbrush'}]});
  const stock=structuredClone(db.pots),other=structuredClone(u.models[2]);
  const draft=D.editDraft(db,event.id);
  assert.ok(L.validDraft(draft,db));assert.equal(draft.photo,photo);
  draft.part='Fur';u.models[0].choices.Fur='Grey';
  draft.note='Revised';draft.uses[0].method='Paintbrush';draft.uses[0].brushSize='2';
  D.revise(db,draft);L.validate(db);
  assert.equal(u.models[0].steps[0].finish,'Grey');assert.equal(u.models[1].steps[0].finish,undefined);
  for(const m of u.models.slice(0,2)){
    const d=m.steps[0].done;
    assert.equal(d.id,event.id);assert.equal(d.date,event.date);assert.equal(d.note,'Revised');
    assert.equal(db.photos[d.photo],photo);assert.equal(d.applications[0].brushSize,'2');
  }
  assert.deepEqual(db.pots,stock);assert.deepEqual(u.models[2],other);
  draft.photo='';D.revise(db,draft);assert.equal(db.photos[event.id],undefined);L.validate(db);
});
t('Moving finished steps preserves other stages and individual plans',()=>{
  const db=dbWithRiders(2),[a,b]=D.active(db).models;log(db,D.next(a));
  const other=structuredClone(b),old=a.steps.slice(),ids=old.slice(0,3).map(s=>s.id).reverse();
  D.reorder([a],'Basecoats',ids);
  assert.deepEqual(a.steps,[old[2],old[1],old[0],...old.slice(3)]);assert.deepEqual(b,other);
  assert.throws(()=>D.reorder([a],'Basecoats',[ids[0],ids[0],ids[2]]));L.validate(db);
});
function dbWithRiders(count=6){
  const db=D.fresh(),u=D.unit('Test riders',count);
  db.units.push(u);D.focus(db,u,[u.models[0].id]);
  for(const [pass,parts] of [
    ['Basecoats',['Shirt','Boots','Fur']],['Washes',['Shirt','Boots','Trousers']],
    ['Highlights',['Shirt']],['Varnish',['Matte']],['Basing',['Texture','Flock','Grass','Tufts','rim']]
  ])D.insert(u.models,parts.map(part=>({part,title:pass+' '+part,detail:'',pass,
    paints:pass==='Washes'?[part==='Trousers'?'Nuln Oil':'Agrax Earthshade']:[]})),pass);
  return db;
}
t('Mage / Shaman is only offered for The Old World, including inherited games',()=>{
  const db=dbWithRiders(2),u=D.active(db),[m,other]=u.models,type='Mage / Shaman';
  u.game='The Old World';
  assert.ok(D.characterTypes(db,u.game).includes(type));
  D.setCharacter(db,m,true,type);
  assert.ok(D.matchModel(u,m,'#mage #shaman'));
  D.setCharacter(db,u,true,type);
  assert.equal(D.characterTypes(db,u.game).filter(t=>t===type).length,1);
  for(const game of ['','40K','Age of Sigmar']){
    assert.ok(!D.characterTypes(db,game).includes(type));
    assert.throws(()=>D.setCharacter(db,{game},true,type),/Old World/);
  }
  other.game='40K';
  assert.throws(()=>D.setCharacter(db,other,true,'mage/shaman'),/Old World/);
  L.validate(db);
});
t('Character types are optional, reusable and independent of special roles and recipe links',()=>{
  const db=dbWithRiders(3),u=D.active(db),[a,b]=u.models;
  assert.deepEqual(D.specialRoles(db),['Unit commander','Champion','Musician','Banner bearer','Special weapon','Special model']);
  D.setCharacter(db,u,true,'Commander');D.setCharacter(db,a,true,'Warlord');
  D.setSpecialRole(db,a,'Champion');
  assert.ok(D.matchModel(u,a,'#warlord #champion'));assert.ok(!D.matchModel(u,b,'#warlord'));
  assert.ok(D.matchModel(u,b,'#commander'));
  D.setCharacter(db,b,true,'  Night   Shaman ');
  D.setCharacter(db,a,true,'night shaman');
  assert.equal(a.characterType,'Night Shaman');
  assert.equal(D.characterTypes(db).filter(x=>x==='Night Shaman').length,1);
  D.setCharacter(db,a,false);assert.ok(!a.character&&!a.characterType);assert.equal(a.specialRole,'Champion');
  D.resizeUnit(db,u,2,[b.id],'new','Second unit');
  assert.ok(!db.units[1].characterType);assert.equal(db.units[1].models[0].characterType,'Night Shaman');
  assert.equal(D.peers(db,u).length,2);L.validate(db);
  a.characterType='Warlord';assert.throws(()=>L.validate(db));
});
t('Special roles are searchable and move with the model without changing recipe links or character status',()=>{
  const db=dbWithRiders(4),u=D.active(db),[boss,flag,musician,other]=u.models;
  const peer=D.unit(u.name,2);
  db.units.push(peer);D.syncUnits(db);boss.character=true;
  const recipe=structuredClone(boss.steps);
  D.setSpecialRole(db,boss,' champion ');
  D.setSpecialRole(db,flag,'Banner bearer');
  D.setSpecialRole(db,musician,'Musician');
  D.syncUnits(db);
  assert.equal(boss.specialRole,'Champion');assert.ok(boss.character);
  assert.deepEqual(boss.steps,recipe);assert.equal(D.peers(db,u).length,2);
  assert.equal(u.models.filter(m=>D.matchModel(u,m,'#special')).length,3);
  assert.ok(D.matchModel(u,flag,'standard bearer'));assert.ok(D.matchModel(u,flag,'#banner'));
  assert.ok(!D.matchModel(u,flag,'#character'));assert.ok(D.matchModel(u,boss,'#champion #character'));
  assert.ok(peer.models.every(m=>!m.specialRole));
  D.setSpecialRole(db,other,'Vox   operator');D.setSpecialRole(db,boss,'vox operator');
  assert.equal(boss.specialRole,'Vox operator');
  assert.equal(D.specialRoles(db).filter(r=>r==='Vox operator').length,1);
  D.setSpecialRole(db,boss,'');assert.ok(boss.character&&!boss.specialRole);
  D.resizeUnit(db,u,3,[flag.id],peer.id);
  assert.equal(peer.models.at(-1).specialRole,'Banner bearer');
  D.resizeUnit(db,u,5);assert.ok(!u.models.at(-1).specialRole);
  L.validate(structuredClone(db));
  for(const bad of [true,{},'   ','x'.repeat(37)]){
    other.specialRole=bad;assert.throws(()=>L.validate(db));
  }
});
t('Resize selects exact identities, preserves rank widths and releases only unused photos',()=>{
  const db=dbWithRiders(15),u=D.active(db),[a,b,c]=u.models;
  const peer=D.unit(u.name,5);
  u.formation={base:'25×50 mm rectangle',widths:[5,5,5]};
  db.units.push(peer);D.syncUnits(db);
  const photo='/api/photo/'+'a'.repeat(64);
  const shared=D.finishLog(db,{ids:[a.id,b.id],keys:[a.steps[0].id],note:'Primer',uses:[],photo,next:''});
  const solo=D.finishLog(db,{ids:[c.id],keys:[c.steps[0].id],note:'Test',uses:[],photo,next:''});
  const ids=[a,c,...u.models.slice(-3)].map(m=>m.id);
  const keep=structuredClone(u.models.filter(m=>!ids.includes(m.id))),other=structuredClone(peer);
  D.focus(db,u,[a.id,b.id]);D.resizeUnit(db,u,10,ids,'delete');D.syncUnits(db);
  assert.deepEqual(u.models,keep);assert.deepEqual(peer,other);
  assert.deepEqual(u.formation,{widths:[5,5],base:'25×50 mm rectangle'});
  assert.deepEqual(db.selection,[b.id]);assert.equal(db.photos[shared.id],photo);
  assert.equal(db.photos[solo.id],undefined);L.validate(db);
});
t('Split moves characters with notes, schemes and independently editable copies of shared logs',()=>{
  const db=dbWithRiders(4),u=D.active(db),[a,b,c]=u.models;
  u.character=true;a.character=true;a.notes='Banner bearer';D.changeFinish(a,'Fur','White');
  const photo='/api/photo/'+'b'.repeat(64);
  const event=D.finishLog(db,{ids:[a.id,b.id,c.id],keys:[a.steps[0].id],note:'Red',uses:[],photo,next:''});
  D.resizeUnit(db,u,2,[a.id,c.id],'new','Outriders');D.syncUnits(db);
  const v=db.units[1];
  assert.equal(v.loreName,'Outriders');assert.deepEqual(v.models,[a,c]);
  assert.ok(u.character&&!v.character&&a.character);
  assert.equal(v.models[0].notes,'Banner bearer');assert.equal(a.choices.Fur,'White');
  assert.deepEqual(db.selection,[b.id]);assert.equal(D.recentLogs(db).length,2);
  const copy=a.steps[0].done.id;
  assert.notEqual(copy,event.id);assert.equal(db.photos[copy],photo);
  assert.equal(c.steps[0].done.id,copy);
  const edit=D.editDraft(db,event.id);edit.note='Blue';edit.photo='';D.revise(db,edit);
  assert.equal(a.steps[0].done.note,'Red');assert.equal(db.photos[copy],photo);
  assert.equal(b.steps[0].done.note,'Blue');L.validate(db);
  a.character='true';assert.throws(()=>L.validate(db));
});
t('Growth keeps partial ranks and only copies shared instructions with no personal work',()=>{
  const db=dbWithRiders(5),u=D.active(db),a=u.models[0];
  u.formation={widths:[3,2]};a.name='Model 6';a.character=true;
  D.focus(db,u);D.changeFinish(a,'Fur','Black');
  log(db,D.next(a));
  D.insert([a],[{title:'One model only',part:'Horn',pass:'Basing',paints:[],detail:''}],'Basing');
  D.resizeUnit(db,u,8);
  assert.equal(db.selection.length,8);assert.deepEqual(u.formation.widths,[3,3,2]);
  assert.equal(u.models[5].name,'Model 7');
  for(const m of u.models.slice(5)){
    assert.deepEqual(m.choices,{});assert.equal(m.stage,'Unpainted');assert.ok(!m.character);
    assert.equal(m.steps.length,a.steps.length-1);assert.ok(m.steps.every(s=>!s.done&&!s.finish));
  }
  L.validate(db);
});
t('Bad sizes, missing decisions and stale selections never remove inventory',()=>{
  const db=dbWithRiders(3),u=D.active(db),[a,b]=u.models,peer=D.unit('Other',50);
  db.units.push(peer);
  const before=structuredClone(db);
  for(const args of [[0],[1.5],[51],[2,[a.id]],[2,[],'delete'],[2,[peer.models[0].id],'delete'],
    [1,[a.id,a.id],'delete'],[2,[a.id,b.id],'delete'],[2,[a.id],u.id],[2,[a.id],peer.id],[2,[a.id],'new',' ']]){
    assert.throws(()=>D.resizeUnit(db,u,...args));assert.deepEqual(db,before);
  }
});
t('A single model can change its pending scheme and explicitly relabel an individual log',()=>{
  const db=dbWithRiders(2),u=D.active(db),[a,b]=u.models;
  D.changeFinish(a,'Fur','White');D.changeFinish(b,'Fur','Grey');
  D.changeFinish(a,'Shirt','Green');
  const [bottom,top]=['Bottom coat','Top coat'].map(title=>({part:'Fur',pass:'Basecoats',title,detail:'',paints:[]}));
  D.insert([a,b],[bottom,top],'Basecoats');
  for(const s of a.steps.filter(s=>s.part==='Fur').slice(0,2))
    D.finishLog(db,{ids:[a.id],keys:[s.id],note:s.title,next:'',uses:[{name:'White Scar'}]});
  const other=structuredClone(b),previous=structuredClone(a.steps.map(s=>s.done));
  const peer=D.unit('Separate unit',1);db.units.push(peer);D.focus(db,peer);
  const row=D.modelSchemes(u,a).find(r=>r.part==='Fur');
  assert.equal(row.choice,'White');assert.equal(row.logs.length,2);
  assert.deepEqual(row.names,['White','Grey']);
  D.updateModelScheme(u,a,'Fur','Grey');
  assert.deepEqual(row.logs.map(s=>s.finish),['White','White']);
  assert.ok(a.steps.some(s=>s.part==='Fur'&&!s.done&&s.finish==='Grey'));
  D.updateModelScheme(u,a,'Fur','Grey',[row.logs[1].id]);
  assert.deepEqual(row.logs.map(s=>s.finish),['White','Grey']);
  assert.equal(a.choices.Shirt,'Green');assert.deepEqual(b,other);
  assert.deepEqual(a.steps.map(s=>s.done),previous);
  assert.throws(()=>D.updateModelScheme(u,a,'Fur','Green'));
  assert.throws(()=>D.updateModelScheme(u,a,'Fur','White',[D.id()]));
  D.updateModelScheme(u,a,'Fur','');
  assert.ok(!Object.hasOwn(a.choices,'Fur'));
  assert.equal(D.active(db),peer);
  assert.deepEqual(D.modelSchemes(u,a).find(r=>r.part==='Fur').names,['White','Grey']);
  L.validate(db);
});
t('Component recipes keep each scheme together across stages, including shared instructions and exclusions',()=>{
  const db=D.fresh(),u=D.unit('Riders',3),peer=D.unit('Riders',2);
  db.units.push(u,peer);D.focus(db,u);
  for(const [i,m] of [...u.models,...peer.models].entries())
    D.changeFinish(m,'Fur',['Brown','White','Dark Grey','White','Light Grey'][i]);
  for(const [pass,titles] of [['Basecoats',['Bottom Coat','Top Coat','Drybrush']],['Washes',['Shade']]]){
    D.insert(u.models,titles.map(title=>({pass,part:'Fur',title,paints:[],detail:'',
      ...(title==='Top Coat'?{exceptSchemes:['White']}:{})})),pass);
  }
  D.syncUnits(db);
  D.focus(db,peer);
  for(const m of peer.models)for(const s of m.steps.filter(s=>D.applies(s)))
    D.finishLog(db,{ids:[m.id],keys:[s.id],note:s.title,uses:[{name:'Test paint'}],next:''});
  D.focus(db,u);
  const groups=D.componentRecipes(db,'Fur');
  assert.deepEqual(groups.map(g=>g.name),['Brown','White','Dark Grey','Light Grey']);
  assert.deepEqual(groups.map(g=>g.steps.length),[4,3,4,4]);
  assert.deepEqual(groups[1].steps.map(s=>s.v.title),['Bottom Coat','Drybrush','Shade']);
  assert.deepEqual(groups[1].steps.map(s=>s.position),[1,3,1]);
  assert.ok(groups[1].steps.every(s=>!s.shared&&s.group.waiting.length===1&&s.group.recipe));
  assert.ok(groups[3].steps.every(s=>s.shared));
  D.focus(db,u,[u.models[1].id]);
  assert.deepEqual(D.componentRecipes(db,'Fur').map(g=>g.name),['White']);
  assert.deepEqual(D.componentRecipes(db,'Boots'),[]);
});
t('A shared fur recipe can be revised for Brown without altering the 14 Dark Grey riders',()=>{
  const db=dbWithRiders(15),models=D.active(db).models;
  models.forEach((m,i)=>D.changeFinish(m,'Fur',i?'Dark Grey':'Brown'));
  const fur=()=>D.planned(models).find(x=>x.part==='Fur');
  const log=D.finishLog(db,{ids:models.map(m=>m.id),keys:[fur().id],title:'Fur',part:'Fur',note:'First coat',next:'',uses:[{name:'Black'}]});
  assert.deepEqual(fur().variants.map(v=>v.members.length),[1,14]);
  const change=D.editDraft(db,log.id,fur().variants[0]);
  change.note='Warm brown';change.uses=[{name:'Brown'}];D.revise(db,change);
  const [brown,grey]=fur().variants;
  assert.notEqual(brown.done.id,grey.done.id);
  assert.equal(grey.done.id,log.id);
  assert.deepEqual(grey.done.paints,['Black']);
  assert.equal(brown.done.note,'Warm brown');
  assert.deepEqual(D.planned([models[0]]).find(s=>s.id===fur().id).variants.map(v=>v.finish),['Brown']);
  L.validate(structuredClone(db));
});
t('Logging one boots scheme creates one step with a pending sibling and independent paints',()=>{
  const db=dbWithRiders(3),models=D.active(db).models,ids=models.map(m=>m.id);
  models.forEach((m,i)=>D.changeFinish(m,'Boots',i?'Tan':'Black'));
  const d={ids,pass:'Highlights',part:'Boots',title:'Edge',note:'Edge highlight',uses:[{name:'Grey'}],next:''};
  const e=D.finishLog(db,{...d,variantIds:[ids[0]]});
  const boots=()=>D.planned(models).find(s=>s.id===e.id);
  assert.deepEqual(boots().waiting,ids.slice(1));
  D.finishLog(db,{...d,ids:boots().waiting,keys:[e.id],uses:[{name:'Bone'}]});
  assert.deepEqual(boots().waiting,[]);
  assert.deepEqual(boots().variants.map(v=>v.done.paints),[['Grey'],['Bone']]);
  L.validate(structuredClone(db));
});
t('Matching a historical White log to Light Grey leaves the White rider pending',()=>{
  const db=dbWithRiders(3),u=D.active(db),[a,b,c]=u.models;
  D.focus(db,u);
  for(const m of u.models)D.changeFinish(m,'Fur',m===c?'Brown':'White');
  const fur=m=>m.steps.find(s=>s.part==='Fur');
  const d={part:'Fur',keys:[fur(a).id],title:'Bottom Coat',note:'Test',next:'',uses:[{name:'Nuln Oil'}]};
  D.finishLog(db,{...d,ids:[a.id]});D.finishLog(db,{...d,ids:[c.id],uses:[{name:'Agrax Earthshade'}]});
  D.changeFinish(a,'Fur','Light Grey');
  const before=structuredClone(db);
  const row=()=>D.planned([a]).find(s=>s.part==='Fur');
  assert.throws(()=>D.correctLog(db,row(),'move','Brown'));
  D.correctLog(db,row(),'sync');
  before.units[0].models[0].steps.find(s=>s.part==='Fur').finish='Light Grey';
  assert.deepEqual(db,before);
  D.correctLog(db,row(),'clear');
  assert.equal(fur(a).finish,'Light Grey');assert.ok(!fur(a).done&&!fur(b).done);
  assert.deepEqual(fur(c).done.paints,['Agrax Earthshade']);
  L.validate(structuredClone(db));
});
t('Moving part of a shared log preserves photos and only affects selected pending models',()=>{
  const db=dbWithRiders(4),u=D.active(db),[a,b,c,d]=u.models;
  D.focus(db,u,[a.id,b.id]);
  for(const m of u.models)D.changeFinish(m,'Fur',m===a||m===c?'White':'Grey');
  const fur=m=>m.steps.find(s=>s.part==='Fur'),photo='/api/photo/'+'c'.repeat(64);
  const event=D.finishLog(db,{ids:[a.id,c.id],part:'Fur',keys:[fur(a).id],title:'Fur',note:'Test',next:'',photo,uses:[{name:'Nuln Oil',method:'Airbrush',psi:20}]});
  const row=m=>D.planned([m]).find(s=>s.part==='Fur');
  D.correctLog(db,row(a),'move','Grey');
  assert.ok(!fur(a).done&&!fur(d).done);
  const moved=fur(b).done;
  assert.equal(moved.date,event.date);assert.deepEqual(moved.applications,event.applications);
  assert.equal(db.photos[moved.photo],photo);assert.notEqual(moved.id,event.id);
  D.correctLog(db,row(b),'clear');
  assert.equal(db.photos[moved.photo],undefined);assert.equal(db.photos[fur(c).done.photo],photo);
  L.validate(structuredClone(db));
});
t('Light Grey shares one recipe across sessions and single-model views without completing pending work',()=>{
  const db=dbWithRiders(3),u=D.active(db),[a,b,c]=u.models;
  for(const m of u.models)D.changeFinish(m,'Fur',m===c?'White':'Light Grey');
  const fur=models=>D.planned(models,u.models).find(s=>s.part==='Fur');
  const log={part:'Fur',keys:[fur([a]).id],title:'Bottom Coat',note:'Legs and outer fur',next:'',
    uses:[{name:'Nuln Oil',method:'Paintbrush',consistency:'Thick'}]};
  const first=D.finishLog(db,{...log,ids:[a.id]});
  const snapshot=structuredClone(db);
  const row=fur([b,c,a]);
  assert.equal(row.groups.length,2);
  assert.deepEqual(row.groups[0].members,[b.id,a.id]);
  assert.deepEqual(row.groups[0].waiting,[b.id]);
  assert.equal(fur([b]).recipe.note,log.note);
  assert.equal(fur([b]).recipe.applications[0].consistency,'Thick');
  assert.deepEqual(fur([b]).paints,['Nuln Oil']);
  assert.ok(!fur([b]).done&&!fur([c]).recipe);
  assert.deepEqual(D.stageSupplies([b],'Basecoats',u.models),{used:[],planned:['Nuln Oil']});
  assert.deepEqual(db,snapshot);
  first.date='2026-01-01T00:00:00.000Z';
  const second=D.finishLog(db,{...log,ids:[b.id],note:'Second session'});
  const completed=fur([b,a]).groups[0];
  assert.equal(completed.entries.length,2);
  assert.equal(completed.recipe.id,first.id);
  assert.equal(fur([b]).done.id,second.id);
  assert.deepEqual(completed.waiting,[]);
  const edit=D.editDraft(db,first.id);edit.note='Updated method';D.revise(db,edit);
  assert.equal(fur([b,a]).groups[0].recipe.note,edit.note);
  assert.equal(fur([b]).done.note,'Second session');
});
t('Matching products share recipes in both directions and keep lore, assignments and progress local',()=>{
  const db=D.fresh(),make=n=>D.unit('Goblin Wolf Riders',n,{game:'The Old World',army:'Goblins',tribe:'Purple Sunz',tags:['Cavalry','Wolves']});
  const a=make(15),b=make(5),other=make(3);
  db.units.push(a,b,other);D.focus(db,a);
  a.formation={base:'25×50 mm rectangle',widths:[5,5,5]};
  b.tags.reverse();b.loreName='Outriders';other.tags.push('Elite');
  assert.equal(D.matchingBase(db,b),'25×50 mm rectangle');
  assert.ok(D.matchModel(b,b.models[0],'Outriders'));
  assert.deepEqual(D.peers(db,b),[a,b]);
  const log=(u,pass,part,title,name)=>D.finishLog(db,{ids:u.models.map(m=>m.id),pass,part,title,note:title,next:'',uses:[{name}]});
  log(a,'Priming','Primer','Prime black','Black');
  D.addScheme(a,'Fur','Grey');D.changeFinish(a.models[0],'Fur','Grey');
  D.syncUnits(db);
  const plan=u=>D.planned(u.models,D.peers(db,u).flatMap(p=>p.models));
  assert.equal(plan(b)[0].recipe.note,'Prime black');
  assert.equal(plan(b)[0].waiting.length,5);
  assert.deepEqual(b.models[0].choices,{});
  assert.deepEqual(D.schemes(b),D.schemes(a));
  D.focus(db,b);b.models.forEach(m=>D.changeFinish(m,'Fur','Grey'));
  const event=log(b,'Basecoats','Fur','Bottom coat','Nuln Oil');
  D.syncUnits(db);
  const fur=()=>plan(a).find(r=>r.part==='Fur');
  assert.equal(fur().waiting.length,15);
  assert.deepEqual(fur().variants[0].paints,['Nuln Oil']);
  assert.ok(!fur().variants[1].recipe);
  const draft=D.editDraft(db,event.id);draft.note='Revised instructions';D.revise(db,draft);
  D.syncUnits(db);D.syncUnits(db);
  assert.equal(fur().variants[0].recipe.note,draft.note);
  assert.equal(plan(a).length,2);assert.equal(plan(other).length,0);
  assert.deepEqual(D.schemes(other),[]);
  D.focus(db,a);D.deleteStep(db,fur().id);D.syncUnits(db);
  assert.equal(plan(a).length,1);assert.equal(plan(b).length,2);
  L.validate(structuredClone(db));
});
t('Shared step insertion, pending edits and reordering work from either matching unit',()=>{
  const db=D.fresh(),a=D.unit('Wolf Riders',15),b=D.unit('Wolf Riders',5);
  db.units.push(a,b);D.focus(db,a);
  const add=(u,title)=>D.insert(u.models,[{pass:'Washes',part:'Boots',title,detail:'',paints:[]}],'Washes');
  add(a,'Wash');D.syncUnits(db);add(b,'Prepare');D.syncUnits(db);
  const rows=D.planned(a.models);
  assert.deepEqual(rows.map(x=>x.title),['Prepare','Wash']);
  assert.equal(D.planTargets(db,rows[0]).length,20);
  D.orderRecipe(db,'Washes',rows.map(x=>x.id).reverse());
  assert.deepEqual(D.planned(b.models).map(x=>x.title),['Wash','Prepare']);
  D.focus(db,b,[b.models[0].id]);
  assert.equal(D.planTargets(db,D.planned(D.group(db))[0]).length,1);
  L.validate(structuredClone(db));
});
t('A second fur coat excludes White in both rider units and tracks later assignments',()=>{
  const db=D.fresh(),a=D.unit('Riders',5),b=D.unit('Riders',15);
  db.units.push(a,b);D.focus(db,a);
  for(const u of db.units)u.models.forEach((m,i)=>D.changeFinish(m,'Fur',i===0?'White':'Grey'));
  const step={part:'Fur',pass:'Basecoats',title:'Bottom Coat',paints:[],detail:''};
  D.insert(a.models,[step],step.pass);
  const bottom=a.models[0].steps[0].id;
  const log={ids:db.selection,part:'Fur',keys:[bottom],title:step.title,note:'First',next:'',uses:[]};
  D.finishLog(db,log);
  D.insert(a.models,[{...step,title:'Top Coat',paints:['Grey'],exceptSchemes:['White']}],step.pass,bottom);
  D.syncUnits(db);
  const [white,grey]=a.models,top=grey.steps[1].id;
  assert.deepEqual(D.planned(a.models).map(r=>r.members.length),[5,4]);
  assert.deepEqual(D.planned(b.models).map(r=>r.members.length),[15,14]);
  assert.equal(D.next(white),undefined);
  assert.deepEqual(D.stageSupplies([white],step.pass).planned,[]);
  assert.deepEqual(D.supplies([white]),[]);
  assert.throws(()=>D.finishLog(db,{...log,keys:[top],ids:[white.id]}));
  D.changeFinish(white,'Grey part','White');
  D.changeFinish(white,'Fur','Grey');assert.equal(D.next(white).id,top);
  D.changeFinish(white,'Fur','White');
  D.updateScheme(a,D.schemes(a).findIndex(s=>s.part==='Fur'&&s.name==='White'),'Snow');
  assert.equal(D.next(white),undefined);
  D.finishLog(db,{...log,keys:[top],ids:[grey.id],note:'Upper fur'});
  D.setScope(db,top,'Fur',['Grey']);
  assert.equal(D.next(white).id,top);
  assert.equal(D.planned([grey])[1].done.note,'Upper fur');
  assert.equal(D.planned(b.models)[1].members.length,1);
  D.reorder([b.models[1]],step.pass,[bottom]);
  assert.equal(b.models[1].steps[1].id,top);
  L.validate(structuredClone(db));
});
t('New journals contain zero entries, even for old demo callers',()=>{
  assert.deepEqual(D.fresh(true,'wolf'),{units:[],pots:[],photos:{},selection:[],unit:'',rev:0});
  const db=D.fresh(),unit=D.unit('Mine',1);
  assert.deepEqual(unit.models[0].steps,[]);
  assert.deepEqual(unit.models[0].choices,{});
  L.validate(db);
});
t('Priming is independent, can come later and preserves later model statuses',()=>{
  assert.deepEqual(D.passes,['Priming','Basecoats','Washes','Highlights','Varnish','Basing']);
  const db=dbWithRiders(),m=D.current(db);
  const prime=()=>D.finishLog(db,{ids:[m.id],pass:'Priming',title:'Primer',part:'Model',note:'Spray',next:'',uses:[]});
  prime();assert.equal(m.stage,'Primed');
  log(db,D.next(m));assert.equal(m.stage,'Painting');
  prime();assert.equal(m.stage,'Painting');
  L.validate(db);
});
t('Units share tags and defaults while a model can override tribe',()=>{
  const u=D.unit('Scouts',2,{army:'First',tribe:'North',faction:'Orks',tags:D.tags('#Nob,   Mob  one; nob')});
  const [m,n]=u.models;
  Object.assign(m,{tribe:'South',tags:['NOB','Leader']});
  assert.deepEqual(D.groupsOf(u,m),{game:'',army:'First',faction:'Orks',tribe:'South',tags:['Nob','Mob one','Leader']});
  assert.ok(D.matchModel(u,m,'first #leader',{faction:'Orks',tribe:'South',tag:'nob'}));
  assert.ok(!D.matchModel(u,n,'leader'));
  assert.ok(!D.matchModel(u,m,'',{tribe:'North'}));
  u.tribe='West';assert.equal(D.groupsOf(u,n).tribe,'West');
});
function log(db,s,uses=[]) {
  return D.finishLog(db,{ids:D.eligible(db,s.id).map(m=>m.id),step:s.id,note:'Done',photo:'',next:'',uses});
}
t('Distinct products, matching, and future actions',()=>{
  assert.equal(list.filter(p=>p.brand==='Citadel').length,481);
  assert.equal(new Set(list.map(p=>p.name)).size,rows.length);
  assert.equal(list.find(p=>p.name==='Khorne Red').range,'Base');
  assert.deepEqual(D.detect('Used Corn Red. Next Agrax Earthshade',list).names,['Khorne Red']);
  assert.deepEqual(D.detect('Agrax Earth shade. Pot is low. Next use Khorne Red',list).names,['Agrax Earthshade']);
});
t('Component methods belong to their model and preserve completed history',()=>{
  const db=dbWithRiders(),[a,b]=D.active(db).models,keep=structuredClone(b);
  D.changeFinish(a,'Shirt','Pale blue');
  log(db,D.next(a));
  D.changeFinish(a,'Shirt','Orange');
  assert.equal(a.steps[0].finish,'Pale blue');
  assert.equal(a.steps.find(s=>s.part==='Shirt'&&!s.done).finish,'Orange');
  assert.deepEqual(b,keep);assert.deepEqual(db.pots,[]);
  L.validate(db);
});
t('Two-step branch survives pause, rejoins exactly once and ignores completed peers',()=>{
  const db=dbWithRiders(5);
  D.focus(db,D.active(db));
  const [mog,...rest]=D.group(db);
  log(db,D.next(mog));
  const shared=D.next(mog);
  D.insert([mog],['Brows','Ears'].map(title=>({title,pass:'Basecoats',part:'Skin',detail:'',paints:[]})));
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
  assert.ok(rest.every(m=>!m.steps.some(s=>s.part==='Skin')));
});
t('A usable spare suppresses restocking while a dried pot still needs attention',()=>{
  const db=D.fresh(),name='Khorne Red';
  D.addPots(db,name,'Sealed',3);
  assert.equal(new Set(db.pots.map(p=>p.id)).size,3);
  const [a,b,c]=db.pots;
  a.status='Dry';b.status='Empty';c.status='Half';c.label='Desk';
  L.validate(db);
  const stock=D.stock(db,name);
  assert.equal(stock.state,'Ready');
  assert.deepEqual(stock.counts,{Dry:1,Empty:1,Half:1});
  assert.equal(stock.restock,false);
  assert.match(stock.warnings.join(' '),/recovery/);
  for(const status of ['Low','Dry','Empty','Expired']){
    c.status=status;
    assert.equal(D.stock(db,name).restock,true);
  }
  c.status='Check';
  assert.equal(D.stock(db,name).restock,false);
  assert.throws(()=>D.addPots(db,name,'Open',1.5));
  assert.throws(()=>D.addPots(db,name,'Half',101));
  assert.equal(db.pots.length,3);
});
t('Opening a sealed pot and using older pots preserve known and unknown levels',()=>{
  assert.equal(D.afterUse('Sealed'),'Fresh');
  for(const status of ['Check','Half','Fresh','Low']){
    assert.equal(D.afterUse(status),status);
    const db=D.fresh();
    db.pots.push(D.paint('Red',status));
    L.validate(db);
    assert.equal(D.stock(db,'Red').state,['Low','Check'].includes(status)?status:'Ready');
  }
  assert.equal(D.afterUse('Open'),'Check');
  assert.equal(D.paint('Red').status,'Check');
  const db=D.fresh(),legacy={...D.paint('Red'),status:'Open',label:'Spare'};
  db.pots.push({...legacy});
  L.validate(db);
  assert.deepEqual(db.pots,[{...legacy,status:'Check'}]);
  assert.equal(D.modes.includes('Open'),false);
});
t('Rack filters group ranges across brands without confusing primer, wash and air products',()=>{
  const group=name=>D.paintGroup(list.find(p=>p.name===name));
  assert.deepEqual(group('Khorne Red'),{maker:'Games Workshop',type:'Base',colour:'Red'});
  assert.deepEqual(group('Vallejo 70.602 · Black'),{maker:'Vallejo',type:'Primer',colour:'Black'});
  assert.equal(group('Basilicanum Grey').type,'Contrast');
  assert.equal(group('Agrax Earthshade').type,'Wash / Shade');
  assert.equal(group('Fenrisian Grey').type,'Layer');
  assert.equal(D.paintGroup(list.find(p=>p.range==='Model Air')).type,'Air');
  assert.equal(D.paintGroup(list.find(p=>p.range==='Tone Pro')).maker,'Games Workshop');
  assert.equal(D.paintGroup().colour,'Unclassified');
  assert.equal(D.colourFamily('#ffffff'),'White');
  assert.equal(D.colourFamily('#2244aa'),'Blue');
});
t('Rack families overlap across hue boundaries and label vocabulary without changing swatches',()=>{
  const families=name=>D.colourFamilies(list.find(p=>p.name===name));
  for(const name of ['Sigvald Burgundy','Barak-Nar Burgundy','Carroburg Crimson','Gal Vorbak Red']){
    assert.ok(families(name).includes('Red')&&families(name).includes('Pink'),name);
  }
  for(const name of ['Militarum Green','Athonian Camoshade','Waaagh! Flesh','Death Korps Drab','Aeldari Emerald']){
    assert.ok(families(name).includes('Green'),name);
  }
  assert.ok(!families('Biel-Tan Green').includes('Tan & cream'));
  assert.ok(!families('Canoptek Alloy').includes('Red'));
  assert.deepEqual(D.colourFamilies({hex:'#888888'}),['Grey']);
  assert.deepEqual(D.colourFamilies({range:'Tech Pro',title:'Black',hex:'#000000'}),['Clear']);
  assert.ok(D.colourFamilies({name:'Custom scarlet'}).includes('Red'));
  for(const p of list){
    const tags=D.colourFamilies(p);
    assert.equal(tags[0],D.paintGroup(p).colour);
    assert.equal(new Set(tags).size,tags.length);
  }
});
t('Swatch order keeps reds together across zero hue, separates neutrals and puts missing samples last',()=>{
  const palette=new Map(Object.entries({blue:'#0000FF',pinkRed:'#ff0004',deepRed:'#760200',white:'#ffffff',black:'#000000',green:'#00ff00',grey:'#808080'}).map(([name,hex])=>[name,{hex}]));
  palette.set('clear',{hex:'#808080',range:'Tech Pro'});
  const names=['absent',...palette.keys()];
  const sorted=mode=>D.sortSwatches(names,palette,mode);
  assert.deepEqual(sorted('colour'),['deepRed','pinkRed','green','blue','black','grey','white','absent','clear']);
  assert.deepEqual(sorted('hex'),['black','blue','green','deepRed','grey','pinkRed','white','absent','clear']);
  assert.deepEqual(sorted('dark').slice(0,-2),sorted('light').slice(0,-2).reverse());
  assert.equal(sorted('light')[0],'white');
  assert.equal(sorted('dark')[0],'black');
  assert.equal(names[0],'absent');
  assert.equal(sorted('name')[0],'absent');
  const same=new Map([['A',{title:'Zinc',hex:'#010101'}],['B',{title:'Ash',hex:'#010101'}]]);
  for(const order of Object.keys(D.rackOrders))assert.deepEqual(D.sortSwatches(['A','B'],same,order),['B','A']);
});
t('The step picker includes each paint on hand once, including unchecked scans and usable spares',()=>{
  const db=D.fresh();
  const available=['Open','Sealed','Fresh','Half','Low','Check'];
  const entries=[...available,'Dry','Away','Empty','Expired'].map(status=>D.paint(status,status));
  db.pots.push(...entries,D.paint('Low','Dry'),D.paint('Half','Fresh'));
  const products=entries.map(({name})=>({name})).concat({name:'Planned only'});
  assert.deepEqual(D.rackPaints(db,products).map(p=>p.name),available);
  assert.deepEqual(D.rackPaints(D.fresh(),products),[]);
  db.pots.push(D.paint('Dry','Sealed'));
  assert.deepEqual(D.rackPaints(db,products).map(p=>p.name),[...available,'Dry']);
});
t('List comparison and physical pot condition',()=>{
  const db=D.fresh();
  const str='Name,Quantity\nKhorne Red,2\nAgrax Earthshade,1';
  for(const row of D.preview(str,list,db))for(let k=0;k<row.add;k++)db.pots.push(D.paint(row.name,'Open'));
  assert.equal(D.preview(str,list,db).reduce((n,p)=>n+p.add,0),0);
  db.pots[0].status='Dry';assert.equal(D.stock(db,'Khorne Red').state,'Check');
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
t('Tone Pro retains existing pot labels and resolves both barcode sets, IDs and numbered tones',()=>{
  const products=require('../app/products').paints,gw=list.filter(p=>p.brand==='Warhammer');
  assert.equal(gw.filter(p=>p.range==='Tone Pro').length,150);
  assert.equal(gw.filter(p=>p.range==='Tech Pro').length,2);
  assert.equal(new Set(gw.flatMap(p=>p.barcodes)).size,304);
  for(const p of gw){
    assert.ok(p.barcodes.some(b=>products[b]===p.name));
    assert.ok(p.barcodes.every(b=>D.barcode(b)===b));
    assert.match(p.productId,/^991899\d{5}$/);
    assert.deepEqual(D.detect(p.title,list).names,[p.name]);
  }
  for(const q of ['20-102','99189961257','5011921275830','5011921276561','Dataslate Gray 2','#3E3D35']){
    assert.equal(D.searchPaints(list,q,'Warhammer')[0].name,'Tone Pro Dataslate Grey 2');
  }
});
t('Formation milestones use real sessions and preserve inventory completion',()=>{
  const db=D.fresh(),unit=D.unit('Riders',2);
  db.units.push(unit);D.focus(db,unit);
  const [a,b]=unit.models;b.stage='In box';
  for(const pass of ['Priming','Basecoats','Washes','Highlights','Varnish','Basing']){
    D.finishLog(db,{ids:[a.id],pass,title:pass,part:'Model',note:'Done',uses:[],next:''});
    assert.equal(D.milestone(a),pass==='Priming'?'Primed':pass);
    assert.equal(D.complete(a),false);
  }
  assert.equal(D.milestone(b),'In box');
  a.stage='Painted';assert.equal(D.totals(unit.models).percent,50);
  L.validate(structuredClone(db));
});
t('Brand and category filters keep primers, pigments and like-named paints distinct',()=>{
  const search=(q,brand,category)=>D.searchPaints(list,q,brand,category);
  assert.equal(list.length,3721);
  assert.equal(search('','','Primers').length,53);
  assert.equal(search('','','Pigments').length,81);
  assert.equal(list.filter(p=>p.source==='Estimate').length,17);
  const black='Vallejo 70.602 · Black';
  for(const code of ['70.602','73602','Vallejo 74.602','Vallejo black primer']){
    assert.equal(search(code,'Vallejo','Primers')[0]?.name,black);
    assert.deepEqual(D.detect('Used '+code+'. Next AK11242',list).names,[black]);
  }
  assert.equal(search('AK 11242','AK','Primers')[0].name,'AK11242 · Black Primer');
  assert.equal(search('AMIG3002','AMMO by MIG','Pigments')[0].name,'A.MIG-3002 · Light Dust');
  assert.equal(search('AK042','Vallejo').length,0);
  assert.deepEqual(D.detect('A.MIG-3002, AK 042, 74.602 and 70.602',list).names,
    ['A.MIG-3002 · Light Dust','AK042 · European Earth',black]);
  assert.deepEqual(D.preview('74602,2\nVallejo 70.602,1\nAK 042,1',list,D.fresh()),[
    {name:black,count:3,existing:0,add:3},{name:'AK042 · European Earth',count:1,existing:0,add:1}
  ]);
});
t('Applications remain attached to the right paint in a backup, without adding stock',()=>{
  const db=dbWithRiders(1),m=D.current(db);
  log(db,D.next(m),[{name:'Vallejo 70.602 · Black',method:'Airbrush'},
    {name:'Khorne Red',method:'Paintbrush',brushSize:' 00 '},{name:'Water'}]);
  const restored=L.validate(structuredClone(db)),apps=D.current(restored).steps[0].done.applications;
  assert.deepEqual(apps,[{name:'Vallejo 70.602 · Black',method:'Airbrush'},
    {name:'Khorne Red',method:'Paintbrush',brushSize:'00'}]);
  assert.equal(restored.pots.length,0);
  apps[1].method='Sponge';assert.throws(()=>L.validate(restored));
  apps[1].method='Invalid';delete apps[1].brushSize;assert.throws(()=>L.validate(restored));
});
t('Inventory status alone determines the front ranks, completion and army totals',()=>{
  const db=dbWithRiders(20),u=D.active(db),singlet=D.unit('Commander',1,{game:'40K'});
  db.units.push(singlet);
  assert.equal(D.layout(singlet).base,'32 mm round');
  assert.deepEqual(D.layout(u),{base:'25 mm square',widths:[5,5,5,5]});
  for(const [i,m] of u.models.entries())m.stage=['On sprue','Painted','Painting','Based'][i%4];
  singlet.models[0].stage='Game-ready';
  const saved=structuredClone(db);
  const ordered=D.ranks(u).flat();
  assert.deepEqual(ordered.map(m=>m.stage),['Based','Painted','Painting','On sprue'].flatMap(s=>Array(5).fill(s)));
  assert.deepEqual(ordered.slice(0,5),u.models.filter(m=>m.stage==='Based'));
  assert.deepEqual(D.totals(u.models),{done:10,all:20,percent:50});
  assert.deepEqual(D.totals([...u.models,...singlet.models]),{done:11,all:21,percent:52});
  assert.deepEqual(db,saved);
  // A newly advanced model moves to the front, retaining its number, identity and history.
  u.models[18].stage='Showcase-ready';
  assert.equal(D.ranks(u)[0][0],u.models[18]);
  assert.equal(D.totals(u.models).done,11);
  u.models[18].stage='Primed';
  assert.equal(D.totals(u.models).done,10);
  u.formation={wide:7,base:'25×50 mm rectangle',goal:'Showcase-ready'};
  L.validate(db);
  assert.deepEqual(D.ranks(u).map(r=>r.length),[7,7,6]);
  assert.equal(D.totals(u.models).done,10);
  for(const invalid of [{wide:0},{wide:1.5},{wide:51},{goal:'anything'},{base:'invalid'}]){
    const bad=structuredClone(db);Object.assign(bad.units[0].formation,invalid);assert.throws(()=>L.validate(bad));
  }
});
t('Rank count, uniform width and custom widths always account for each inventory item once',()=>{
  for(let n=1;n<=50;n++)for(let k=1;k<=n;k++){
    const byCount=D.rankWidths(n,{rows:k}),byWidth=D.rankWidths(n,{wide:k});
    assert.ok(D.validWidths(byCount,n)&&D.validWidths(byWidth,n));
    assert.equal(byCount.length,k);
    assert.equal(Math.max(...byWidth),k);
  }
  assert.deepEqual(D.rankWidths(17,{wide:5}),[5,5,5,2]);
  assert.deepEqual(D.rankWidths(17,{rows:4}),[5,4,4,4]);
  const db=dbWithRiders(15),u=D.active(db);u.formation={widths:[6,5,4]};
  L.validate(db);
  assert.deepEqual(D.ranks(u).map(r=>r.length),[6,5,4]);
  assert.deepEqual(D.ranks(u).flat(),u.models);
  for(const widths of [[],[5,5],[0,15],[14,2],[15,-1,1],[7.5,7.5],['15'],null]){
    u.formation.widths=widths;
    assert.throws(()=>L.validate(db));
    assert.deepEqual(D.ranks(u).flat(),u.models);
  }
});
t('Manual ranks keep model identity through stage changes, resizing and transfers',()=>{
  const db=dbWithRiders(4),u=D.active(db),[a,b,c,d]=u.models;
  u.formation={widths:[2,2],order:[d.id,c.id,b.id,a.id]};
  a.stage='Painted';
  assert.deepEqual(D.ranks(u),[[d,c],[b,a]]);
  D.resizeUnit(db,u,5);
  const added=u.models[4];
  assert.deepEqual(D.ranks(u).flat(),[d,c,b,a,added]);
  D.resizeUnit(db,u,3,[a.id,b.id],'new','Second rank');
  const target=db.units.at(-1);
  assert.deepEqual(D.ranks(target).flat(),[b,a]);
  D.resizeUnit(db,u,2,[d.id],target.id);
  assert.deepEqual(D.ranks(target).flat(),[b,a,d]);
  assert.deepEqual(D.ranks(u).flat(),[c,added]);
  L.validate(db);
  for(const order of [[c.id],[c.id,c.id],[a.id,added.id],null]){
    u.formation.order=order;
    assert.throws(()=>L.validate(db));
  }
});
t('Journal updates move the exact models involved without inferring completion from a partial recipe',()=>{
  const db=dbWithRiders(3),u=D.active(db),m=u.models[2];
  D.finishLog(db,{ids:[m.id],pass:'Priming',title:'Primer',part:'Model',note:'Spray',next:'',uses:[]});
  assert.equal(D.ranks(u)[0][0],m);
  assert.equal(m.stage,'Primed');
  assert.equal(D.totals(u.models).done,0);
  D.focus(db,u,[u.models[1].id]);log(db,D.next(u.models[1]));
  assert.deepEqual(D.ranks(u).flat(),[u.models[1],m,u.models[0]]);
  assert.equal(D.totals(u.models).done,0);
});
