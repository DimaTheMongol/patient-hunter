'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../app/core');
const L=require('../app/storage');

function sample(count=2){
  const db=D.fresh(),unit=D.unit('Test Mob',count);
  db.units.push(unit);
  D.focus(db,unit);
  return db;
}

test('Review a legacy formation and alternate milestone spellings without changing the source or current journal',async()=>{
  const current=sample(1),source=sample(4);
  const u=source.units[0];
  u.formation={wide:2,base:'25 mm square',goal:'Game-ready'};
  for(const [i,stage] of ['Built','Game ready','On sprue','Showcase ready'].entries())u.models[i].stage=stage;
  source.archivedUnits=[D.unit('Retired',1)];
  source.pots.push(D.paint('Red','Fresh'));
  const before=structuredClone({current,source});
  const {copy,counts}=await L.preflightRestore(source,current,D);
  assert.deepEqual({current,source},before);
  assert.deepEqual(counts,[
    {label:'Units',total:2,added:2,removed:1},{label:'Models',total:5,added:5,removed:1},
    {label:'Pots',total:1,added:1,removed:0},{label:'Photos',total:0,added:0,removed:0}
  ]);
  const unit=copy.units[0];
  assert.deepEqual(D.layout(unit).widths,[2,2]);
  assert.deepEqual(D.totals(unit.models),{all:4,done:2,percent:50});
  assert.deepEqual(D.ranks(unit).flat().map(D.milestone),['Showcase-ready','Game-ready','Assembled','On sprue']);
  const countsByStage=D.stages.map(stage=>unit.models.filter(m=>D.milestone(m)===stage).length);
  assert.equal(countsByStage.reduce((a,b)=>a+b,0),4);
});

test('Restore rejects unknown stages by unit and model, including archived units',async()=>{
  const source=sample(),current=sample();
  source.units[0].models[1].stage='Mystery';
  assert.doesNotThrow(()=>L.validate(source,D)); // Online records remain editable.
  await assert.rejects(L.preflightRestore(source,current,D),/Mystery.*Test Mob.*model 2/);
  source.archivedUnits=[D.unit('Retired',1)];
  source.units[0].models[1].stage='Painted';
  source.archivedUnits[0].models[0].stage='Unknown';
  await assert.rejects(L.preflightRestore(source,current,D),/Unknown.*Retired.*model 1/);
});

test('A missing, malformed or inaccessible photo stops restore before any upload',async t=>{
  const source=sample(),current=sample(),original=structuredClone(current);
  const address='/api/photo/'+'a'.repeat(64);
  const event=D.finishLog(source,{ids:source.selection,pass:'Basing',part:'Base',title:'Grass',photo:address,note:'',uses:[],next:''});
  delete source.photos[event.id];
  await assert.rejects(L.preflightRestore(source,current,D),/Missing photo.*Test Mob.*Grass/);
  source.photos[event.id]='data:image/jpeg;base64,YWJjZA==';
  await assert.rejects(L.preflightRestore(source,current,D),/photo 1 of 1/);
  source.photos[event.id]=address;
  const requests=[];
  t.mock.method(global,'fetch',async (url,options)=>{
    requests.push([url,options.method||'GET']);
    return new Response(null,{status:404});
  });
  await assert.rejects(L.preflightRestore(source,current,D),/photo 1 of 1/);
  assert.deepEqual(requests,[[address,'GET']]);
  assert.deepEqual(current,original);
});

test('Large restore checks journal size independently of photo bytes before confirmation',async()=>{
  const source=sample(),current=D.fresh();
  source.units[0].models[0].notes='x'.repeat(4_500_000);
  const {copy}=await L.preflightRestore(source,current,D);
  assert.equal(copy.units[0].models[0].notes.length,4_500_000);
  source.units[0].models[0].notes='x'.repeat(L.journalLimit);
  await assert.rejects(L.preflightRestore(source,current,D),/exceeds journal capacity/);
  assert.deepEqual(current,D.fresh());
});
