'use strict';
const t=require('node:test'),assert=require('node:assert/strict');
const D=require('../app/core'), R=require('../app/ranges'), P=require('../app/products'), L=require('../app/storage');
t('Retail codes reject transcription errors, normalise UPC-A and accept EAN-8',()=>{
  assert.equal(D.barcode('5011921196167'),'');
  assert.equal(D.barcode('5011921196166'),'5011921196166');
  assert.equal(D.barcode('036000 291452'),'0036000291452');
  assert.equal(D.barcode('96385074'),'96385074');
  assert.equal(D.barcode('00000000'),'');
  assert.equal(D.barcode('0123abcd'),'');
});
t('References are separate from inventory and every entry has a valid check digit',()=>{
  const keys=Object.keys(P.paints).concat(Object.keys(P.kits));
  assert.equal(new Set(keys).size,keys.length);
  for(const code of keys)assert.equal(D.barcode(code),code);
  assert.equal(P.paints['5011921196166'],'Khorne Red');
  assert.equal(P.paints['5011921182640'],'Khorne Red (Air)');
  for(const [name,army] of Object.values(P.kits))assert.ok(R.armyInfo(army),name);
  assert.equal(D.fresh().pots.length,0);
});
t('Army and group choices handle alternative spellings, saved variants and different games',()=>{
  assert.equal(R.armyInfo('Tau').army,'T’au Empire');
  assert.equal(R.armyInfo('Orks').faction,'Xenos');
  assert.equal(R.armyInfo('Orcs and Goblins').game,'The Old World');
  assert.equal(R.armyInfo('Skaven','Age of Sigmar').faction,'Chaos');
  assert.equal(R.armyInfo('Skaven','The Old World').faction,'Legacy');
  assert.deepEqual(R.unique(['Sa’cea',"Sa'cea",' Sacea ', 'Character','character']),['Sa’cea','Character']);
  assert.equal(R.near('Infanrty','Infantry'),true);
  assert.ok(R.suggest(D.fresh(),'Ork Nobz',P).some(s=>s.army==='Orks'&&s.tags.includes('Nobz')));
});
t('Confirmed links survive journal restore and remain independent of reference data',()=>{
  const db=D.fresh();
  const u=D.unit('Custom',2,{barcode:'4006381333931',army:'T’au Empire',game:'40K',tribe:'Sa’cea',tags:['Infantry']});
  db.units.push(u);D.focus(db,u);
  D.rememberPaint(db,'5011921196166','My paint');
  const saved=L.validate(JSON.parse(JSON.stringify(db)),D);
  assert.ok(D.matchModel(u,u.models[0],'tau sacea #infantry'));
  assert.equal(R.unitCode(saved,'4006381333931',P).name,'Custom');
  assert.equal(saved.paintCodes['5011921196166'],'My paint');
  assert.equal(P.paints['5011921196166'],'Khorne Red');
  assert.equal(saved.pots.length,0);
  db.paintCodes.bad='Nope';assert.throws(()=>L.validate(db,D));
});
