'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../app/core'),Labels=require('../app/labels'),products=structuredClone(require('../app/products'));
const data=(file,key)=>Array.from(vm.runInNewContext(fs.readFileSync('app/'+file,'utf8')+';'+key));
const library=data('paint-library.js','paintLibrary');
const list=C.catalogue(data('paints.js','paintSource')),palette=new Map(list.map(p=>[p.name,p]));
for(const name of Object.values(products.paints)){
  const range=name.match(/\((Contrast|Spray)\)$/)?.[1];
  if(range&&!palette.has(name)){
    const p={name,range,brand:'Citadel',category:'Paints'};
    palette.set(name,p);list.push(p);
  }
}
const before=new Map(list.map(p=>[p.name,p]));
C.extendCatalogue(list,palette,products,library);
test('Every catalogue entry resolves uniquely and retains all original journal identities',()=>{
  const {totals,issues}=require('../reference/paint-coverage.json');
  assert.equal(totals.paints,list.length);
  assert.equal(totals.brands,new Set(list.map(p=>p.brand)).size);
  assert.equal(list.length,palette.size);
  assert.equal(list.length,library.length);
  assert.ok(list.length>=26548);
  assert.deepEqual(issues,[]);
  for(const [name,p] of before)assert.equal(palette.get(name),p);
  const seen=new Set();
  for(const p of list){
    assert.ok(p.name&&p.name.length<=100&&p.brand&&p.range&&p.category,p.name);
    assert.ok(['current','unknown','suspected-discontinued','discontinued'].includes(p.status),p.name);
    assert.ok(!p.hex||/^#[a-f0-9]{6}$/i.test(p.hex),p.name);
    for(const e of p.barcodes){
      assert.equal(C.barcode(e),e);
      assert.equal(products.paints[e],p.name);
      assert.ok(!products.kits[e]&&!seen.has(e),e);
      seen.add(e);
    }
  }
  assert.equal(totals.barcodes,seen.size);
  assert.equal(seen.size,Object.keys(products.paints).length);
});
test('Archive search distinguishes release, paint, SKU, barcode and manufacturer',()=>{
  const search=q=>C.searchPaints(list,q).map(p=>p.name);
  const xf=C.searchPaints(list,'Tamiya XF-27');
  assert.equal(new Set(xf.map(p=>p.range)).size,3);
  assert.ok(xf.every(p=>p.code==='XF-27'));
  assert.equal(search('Pro Acryl').length>0,true);
  assert.equal(C.searchPaints(list,'Pro Acryl')[0].brand,'Monument (Pro Acryl)');
  assert.equal(products.paints['8432074020134'],'AMMO by MIG AMIG2013 · Airbrush Cleaner');
  assert.equal(products.paints['8429551736053'],'Vallejo 70.605 · German Red Brown');
  assert.equal(products.paints['49376579'],'Tamiya XF-57 · Buff');
  assert.equal(palette.get(products.paints['5713799140103']).status,'discontinued');
  assert.ok(palette.get('Militarum Green').releases.some(r=>r.code==='99189960110'));
  assert.equal(search('5011921185504')[0],'Militarum Green');
  assert.equal(Labels.rank(list,'CITADEL CONTRAST MILITARUM GREEN')[0].name,'Militarum Green');
  assert.deepEqual(C.detect('Primed at 18 PSI. Next 2 coats.',list).names,[]);
});
