'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
const D=require('../app/core'),LabelMatch=require('../app/labels');
const rows=runInNewContext(readFileSync('app/paints.js','utf8')+';paintSource');
const paints=D.catalogue(Array.from(rows));
const rank=text=>LabelMatch.rank(paints,text);

test('Paint packaging variants resolve to the same product and never collide with kit codes',()=>{
  const {paints:codes,kits}=require('../app/products');
  for(const [code,name] of Object.entries(codes)){
    assert.equal(D.barcode(code),code);
    assert.ok(!kits[code]&&name.trim());
  }
  for(const code of ['5011921185504','5011921262069','5011921262762'])assert.equal(codes[code],'Militarum Green');
  assert.equal(codes['8429551706056'],'Vallejo 70.605 · German Red Brown');
  assert.equal(codes['8435568302341'],'AK11001 · White');
});

test('Label suggestions handle noisy names and preserve range variants and catalogue identity',()=>{
  for(const [label,expected] of [
    ['CITADEL COLOUR\nLayer Fenr1sian Gray 12ml','Fenrisian Grey'],
    ['CITADEL COLOUR LAYER\nKRIEG KHAKI','Krieg Khaki'],
    ['GW AIR\nFENRISIAN GREY','Fenrisian Grey (Air)'],
    ['Citadel\nSHAdE  Nuln O1l  Gloss','Nuln Oil Gloss'],
    ['NULN 0lL','Nuln Oil'],
    ['AGRaX Earthshde','Agrax Earthshade'],
    ['GAMES WORKSHOP contrast Griffcharger grey','Gryph-Charger Grey'],
    ['Citadel base Mephistno Red','Mephiston Red'],
    ['CITADEL aver KRIEG knAK','Krieg Khaki'],
    ['CONTRAST MILI TARUM GREEN','Militarum Green'],
    ['Khorne','Khorne Red'],
    ['Vallejo Surface Primer\nGerman Red Brown','Vallejo 70.605 · German Red Brown'],
    ['Vallejo MODEL COLOR black','Vallejo 70.950 · Black'],
    ['VMA Black','Vallejo 71.057 · Black'],
    ['VGC Bloody Red','Vallejo 72.010 · Bloody Red'],
    ['AMMO by Mig Jiménez pigment Light Dust','A.MIG-3002 · Light Dust'],
    ['AK INTERACTIVE pigments European Earth','AK042 · European Earth'],
    ['Warhammer Tone Pro Blackstone Void 3','Tone Pro Blackstone Void 3']
  ]){
    const hits=rank(label);
    assert.ok(hits.length>0&&hits.length<=3,label);
    assert.equal(hits[0].name,expected,label);
    assert.ok(hits.every(x=>paints.includes(x)));
  }
  assert.deepEqual(rank('Fenrisian Grey').map(p=>p.range),['Layer','Air']);
  assert.deepEqual(rank('Vallejo Model Air German Red Brown').map(p=>p.code),['71.271','70.605']);
});

test('Label SKU matches survive punctuation, OCR confusions and known bottle size aliases',()=>{
  for(const [label,code] of [
    ['VMC 70.95O','70.950'],['Vallejo\n74.6O2','70.602'],['73 605','70.605'],
    ['A.MIG-3OO2','A.MIG-3002'],['MIG 3002','A.MIG-3002'],['AMMO by Mig IONIC-0172','IONIC-0172'],
    ['AK O42','AK042'],['AK Interactive 042','AK042'],['AK RC 008','RC008'],
    ['20 - 12I','20-121'],['99189961266','20-121'],['5011921275878','20-121']
  ])assert.deepEqual(rank(label).map(p=>p.code),[code],label);
});

test('No invented suggestions for generic packaging, unrelated text, invalid references or missing data',()=>{
  for(const text of [null,'','   ','#?!...','black','AK Interactive acrylics 3rd generation','Citadel Base',
    'Vallejo MODEL COLOR 17 ml','AMMO by Mig Jimenez','Shake well before use','Made in Spain',
    'Games Workshop LTD','Surface Primer','Airbrush Thinner','Warhammer Tone Pro','70.99999','AK999999',
    'AK Interactive © 2023','Bottled and produced in Europe'])
    assert.deepEqual(rank(text),[],String(text));
  assert.deepEqual(LabelMatch.rank([],'Nuln Oil'),[]);
});
