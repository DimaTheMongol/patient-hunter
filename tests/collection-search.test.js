'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../app/core');

test('Collection accepts heading and short game forms, respecting model overrides',()=>{
  const unit=C.unit('Warboss',2,{game:'40K'}),[a,b]=unit.models;
  b.game='The Old World';
  for(const q of ['Warhammer 40,000','Warhammer 40K','40k','40.000','40 000','Warhammer: 40,000','Warhammer-40-K','Warhammer40000']){
    assert.ok(C.matchModel(unit,a,q),q);
    assert.ok(!C.matchModel(unit,b,q),q);
  }
  assert.ok(C.matchModel(unit,b,'The Old World'));
  assert.equal(unit.game,'40K');
});

test('Collection derives roles once for exact tags and partial search, preserving stored tags and peer links',()=>{
  const db=C.fresh(),info={tags:['Warlord','character']},u=C.unit('Boss',2,info),peer=C.unit('Boss',1,info);
  db.units.push(u,peer);
  const [a,b]=u.models;
  C.setCharacter(db,u,true,'Warlord');
  C.setCharacter(db,a,true,'Commander');
  C.setSpecialRole(db,a,'Banner bearer');
  C.setSpecialRole(db,b,'Unit commander');
  const snapshot=structuredClone(db);
  const tags=C.collectionTags(db.units);
  assert.equal(tags.length,new Set(tags.map(t=>t.toLowerCase())).size);
  for(const tag of ['Warlord','Commander','Banner bearer','Standard bearer','Special','Unit commander']){
    assert.ok(tags.includes(tag),tag);
    assert.ok(u.models.some(m=>C.matchModel(u,m,'',{tag})),tag);
  }
  assert.ok(C.matchModel(u,b,'#command'));
  assert.ok(!C.matchModel(u,b,'',{tag:'Commander'}));
  assert.ok(C.matchModel(u,a,'',{tag:'commander'}));
  assert.equal(C.peers(db,peer).length,2);
  assert.deepEqual(db,snapshot);
});
