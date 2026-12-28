'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../app/core'),S=require('../app/supplies');

function fixture(){
  const db=D.fresh(),u=D.unit('Riders',2);
  db.units.push(u);D.focus(db,u);
  const [white,grey]=u.models;
  white.choices.Fur='White';
  grey.choices.Fur='Grey';
  const plan=(pass,title,paints,part='Fur',extra={})=>
    D.insert(u.models,[{part,title,pass,detail:'',paints,...extra}],pass);
  return {db,u,white,grey,plan};
}

test('Project supplies deduplicate colours, preserve sources, restrict coats and flag unknown materials',()=>{
  const {db,u,white,plan}=fixture();
  plan('Priming','Prime',['White'],'Primer');
  plan('Basecoats','Lower coat',['White']);
  plan('Basecoats','Top coat',['Grey'],'Fur',{exceptSchemes:['White']});
  plan('Washes','Wash',['Sepia']);
  plan('Highlights','Catch the light',[]);
  plan('Varnish','Seal',['Clear'],'Varnish');
  plan('Basing','Tufts',['Grass'],'Base');
  const before=structuredClone(db);
  const solo=S.check(db,[white],u.models);
  assert.equal(solo.items.some(i=>i.name==='Grey'),false);
  const all=S.check(db,u.models,u.models);
  assert.equal(all.stages,6);
  assert.equal(all.items.length,5);
  assert.deepEqual(all.items.find(i=>i.name==='Grey').sources,['Basecoats · Fur · Grey · Top coat']);
  assert.equal(all.items.find(i=>i.name==='White').sources.length,3);
  assert.equal(all.unspecified.length,2);
  assert.match(S.shoppingList(all),/Materials to confirm[\s\S]*Highlights · Fur · White · Catch the light/);
  assert.deepEqual(db,before);
});

test('Shopping list separates replacement, restock, checking, unrecorded and away, excluding usable spares',()=>{
  const {db,u,plan}=fixture();
  plan('Basing','Finish',['Rim','Snow','Static grass','Gravel','Leaves','Sand'],'Base');
  for(const [name,condition] of [['Rim','Dry'],['Rim','Low'],['Rim','Sealed'],['Snow','Dry'],['Static grass','Low'],
    ['Gravel','Check'],['Gravel','Empty'],['Leaves','Empty'],['Leaves','Away']])D.addPots(db,name,condition,1);
  const before=structuredClone(db),report=S.check(db,u.models,u.models);
  assert.deepEqual(Object.fromEntries(report.items.map(i=>[i.name,i.group])),
    {Rim:'ready',Snow:'replace','Static grass':'low',Gravel:'verify',Leaves:'away',Sand:'unknown'});
  const list=S.shoppingList(report);
  assert.doesNotMatch(list,/Rim/);
  assert.match(list,/Replace or recover\n• Snow\n\nRestock soon\n• Static grass/);
  assert.match(list,/Check before buying\n• Sand/);
  assert.match(list,/Retrieve\n• Leaves/);
  assert.deepEqual(db,before);
});

test('Borrowed supplies from completed steps transfer to linked pending models and another pack without changing stock',()=>{
  const db=D.fresh(),source=D.unit('Riders',1),target=D.unit('Riders',1);
  db.units.push(source,target);D.focus(db,source);
  D.finishLog(db,{ids:db.selection,pass:'Priming',part:'Primer',title:'Prime',uses:[{name:'Borrowed white',pot:''}],note:'Two passes',next:''});
  D.syncUnits(db);
  const library=D.peers(db,target).flatMap(u=>u.models);
  assert.equal(S.check(db,source.models,library).items.length,0);
  const report=S.check(db,target.models,library);
  assert.equal(report.items[0].group,'unknown');
  assert.equal(report.items[0].name,'Borrowed white');
  assert.deepEqual(S.check(db,source.models,library,true),report);
  target.models[0].steps[0].done={skipped:true};
  assert.equal(S.check(db,target.models,library,true).items.length,0);
  assert.equal(db.pots.length,0);
});
