'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../app/ranges'),D=require('../app/core'),P=require('../app/products'),I=require('../app/imports');
test('Community suggestions fill gaps without creating retail codes or replacing kit tags',()=>{
  const get=q=>R.suggest(D.fresh(),q,P)[0];
  const chariot=get('wolf chariot');
  assert.equal(chariot.name,'Goblin Wolf Chariots');
  assert.equal(chariot.army,'Orc & Goblin Tribes');
  assert.equal(chariot.game,'The Old World');
  assert.equal(chariot.barcode,undefined);
  assert.equal(R.suggestedBase(chariot),'50×100 mm rectangle');
  assert.equal(R.suggestedBase(get('goblin wolf riders')),'25×50 mm rectangle');
  assert.equal(R.suggestedBase(get('Warboss')),'50 mm round');
  assert.deepEqual(get('Warboss').tags,R.unitCode(D.fresh(),'5011921267118',P).tags);
  for(const kit of require('../app/kits40k')){
    assert.ok(R.armyInfo(kit.army,'40K'));
    if(kit.base)assert.ok(D.bases.includes(kit.base));
  }
});
test('Bulk imports respect an explicit base, then a previous base, then the reference',()=>{
  const db=D.fresh(),name='Goblin Wolf Chariots';
  const review=(base='')=>I.review(db,[{product:name,quantity:'2',base}])[0];
  const a=review();
  assert.equal(a.base,'50×100 mm rectangle');
  I.append(db,[a]);
  assert.equal(db.units[0].army,'Orc & Goblin Tribes');
  db.units[0].formation.base='60×100 mm rectangle';
  assert.equal(review().base,'60×100 mm rectangle');
  assert.equal(review('30×60 mm rectangle').base,'30×60 mm rectangle');
});
