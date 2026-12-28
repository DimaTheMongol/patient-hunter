'use strict';
const D=require('../app/core');
module.exports=()=>{
  const db=D.fresh(),wolves=D.unit('Goblin Wolf Riders',3),boss=D.unit('Warboss',1);
  wolves.loreName='Moon Chasers';
  db.units.push(wolves,boss);
  D.focus(db,wolves);
  for(const m of wolves.models)m.choices.Fur='Dark grey';
  D.insert(wolves.models,['Fur','Boots'].map(part=>({part,title:'Base',detail:'',pass:'Basecoats',paints:['Proposed']})),'Basecoats');
  const keys=wolves.models[0].steps.map(s=>s.id);
  D.finishLog(db,{ids:db.selection.slice(0,2),keys,title:'Batch',pass:'Basecoats',part:'Fur, Boots',
    note:'Thin coats',next:'Leave overnight',photo:'/api/photo/'+'a'.repeat(64),
    uses:[{name:'Dawnstone',pot:'new',method:'Airbrush',psi:'18',stepIds:[keys[0]]},
      {name:'Black',pot:'',method:'Paintbrush',brushSize:'2',stepIds:[keys[1]]}]});
  D.renameStep(db,keys[0],'Lower coat');
  for(const m of wolves.models)for(const s of m.steps)if(s.done)s.done.date='2020-03-04T13:45:00.000Z';
  D.focus(db,boss);
  for(let i=0;i<5;i++)D.finishLog(db,{ids:db.selection,title:'Pass '+i,pass:'Highlights',part:'Armour',
    note:'Fine edges',next:'',uses:[{name:'Dawnstone Grey',pot:''}]});
  return db;
};
