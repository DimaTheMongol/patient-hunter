'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../app/core'),{paints:base,kits,paintReferences:refs}=require('../app/products');
const paints={...base};
// Desk also loads the Tone Pro and Tech Pro regional barcode supplement.
for(const row of require('../reference/tone-pro.json')){
  const name=(row.code.startsWith('27-')?'Tech Pro ':'Tone Pro ')+row.name;
  const canonical=Object.values(base).find(other=>D.normal(other)===D.normal(name));
  for(const id of row.barcodes)paints[id]=canonical;
}

test('Citadel package generations share a paint while keeping separate application ranges',()=>{
  assert.ok(refs['Militarum Green'].codes.includes('29-24'));
  assert.ok(refs['Militarum Green'].codes.includes('99189960015'));
  for(const id of ['5011921120819','5011921185504','5011921262069','5011921262762'])
    assert.equal(paints[id],'Militarum Green');
  assert.equal(paints['5011921936311'],'Snakebite Leather (Foundation (discontinued))');
  assert.equal(paints['5011921176519'],'Cassandora Yellow');
  assert.equal(paints['5011921278770'],'Casandora Yellow');
  assert.ok(refs['Abaddon Black (Air)'].codes.includes('28-15'));
  assert.ok(refs['Abaddon Black'].codes.includes('21-25'));
  assert.equal(paints['5011921936007'],'Mithril Silver');
});

test('Retail EAN links are unique, reversible and separate from manufacturer references',()=>{
  const seen=new Set(),skus=new Set();
  for(const [name,ref] of Object.entries(refs)){
    for(const id of ref.barcodes){
      assert.equal(D.barcode(id),id);
      assert.equal(paints[id],name);
      assert.ok(!kits[id]&&!seen.has(id));
      seen.add(id);
    }
    for(const id of ref.codes){
      assert.match(id,/^(?:\d{11}|\d{2}-\d{2,3})$/);
      assert.equal(paints[id],undefined);
      if(id.length===11){
        assert.ok(!skus.has(id));
        skus.add(id);
      }
    }
  }
  for(const row of require('../reference/citadel-unmatched-skus.json')){
    for(const sku of row.skus)assert.ok(!skus.has(sku)&&!paints[sku]);
  }
  assert.ok(seen.size>=1447&&skus.size>=1589);
});
