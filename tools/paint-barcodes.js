'use strict';
// Run from the repo root after packaging. See reference/PRODUCTS.md for the pinned input.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const D=require('../app/core');
const dir=process.argv[2];
if(!dir)throw Error('Supply a folder of WarHub product files');
const palette=D.catalogue(Array.from(vm.runInNewContext(fs.readFileSync('app/paints.js','utf8')+';paintSource')));
const file='app/products.js',source=fs.readFileSync(file,'utf8');
const base=source.replace(/  \/\/ WarHub start[\s\S]*?  \/\/ WarHub end\r?\n/,'');
const {paints,kits}=vm.runInNewContext(base+';Products',{paintReferences:{}});
const index=new Map(),counts={};
const key=s=>s.toLowerCase().replace(/gray/g,'grey').replace(/[^a-z0-9]/g,'');
const ranges={B:'Base',L:'Layer',S:'Shade',Te:'Technical',T:'Technical',A:'Air',C:'Contrast','Citadel Colour Air Paint':'Air','Citadel Air':'Air'};
function candidates(row){
  if(row.manufacturer==='games-workshop'){
    const parts=row.name.split(':');
    if(parts.length>2)return [];
    const prefix=parts.length===2?parts.shift().trim():'';
    const range=ranges[prefix]||prefix;
    const title=key(parts[0].replace(/\(?\d+\s*ml\)?|\(6[ -]*(?:pack|pk)\)|(?:ROW|JUC)\s*X6/gi,''));
    return palette.filter(p=>p.brand==='Citadel'&&key(p.title)===title&&(!range||p.range===range));
  }
  const brand={'vallejo':'Vallejo','ak-interactive':'AK','ammo-mig':'AMMO by MIG'}[row.manufacturer];
  const title=key(row.name.replace(/^AK-Pigmente /,'').replace(/\s+\d+\s*ml\b.*|\s+\(\d+\)$/i,''));
  return palette.filter(p=>p.brand===brand&&[p.code,...p.codes].some(c=>key(c)===key(row.productCode))&&key(p.title)===title);
}
for(const group of ['games-workshop.9918995','games-workshop.9918996','games-workshop.5','vallejo','ak-interactive','ammo-mig']){
  const rows=fs.readFileSync(path.join(dir,group+'.yaml'),'utf8').split(/^  - id: /m);
  if(rows.length<2)throw Error('Unexpected product format for '+group);
  // Read only top-level product scalars from the exported format. Skip complex YAML.
  for(const block of rows.slice(1)){
    const r=Object.fromEntries([...block.matchAll(/^    (\w+): (.*)$/gm)].map(([,k,v])=>[k,v.replace(/^'|'$/g,'').replaceAll("''","'")]));
    if(!r.ean||!/^(\d{13})$/.test(r.ean)||D.barcode(r.ean)!==r.ean)continue;
    if(index.has(r.ean)){index.set(r.ean,null);continue}
    index.set(r.ean,null);
    if(r.eanConfidence!=='confirmed'||r.category!=='paint'||!r.name||!r.productCode||paints[r.ean]||kits[r.ean])continue;
    const hits=candidates(r);
    if(hits.length===1)index.set(r.ean,hits[0]);
  }
}
const additions={};
for(const [code,p] of [...index].sort(([a],[b])=>a.localeCompare(b))){
  if(!p)continue;
  additions[code]=p.name;
  counts[p.brand]=(counts[p.brand]||0)+1;
}
if(!Object.keys(additions).length)throw Error('No matches');
// The manufacturer rosters also contain earlier bottles, alternative EANs and
// short range codes absent from the product index. Only exact range matches
// and audited aliases are suitable for automatic inventory changes.
const aliases={
  "Base/Bugman's Glow":'Bugman Glow','Base/Catachan Flesh':'Catachan Fleshtone',
  "Layer/Emperor's Children":'Emperor Children',"Layer/Gehenna's Gold":'Gehenna Gold',
  'Technical/Ardcoat Gloss Varnish':"'Ardcoat",'Technical/Stormshield Satin Varnish':'Stormshield',
  'Tone Pro/Blending Medium':'Tech Pro Blending Medium','Tone Pro/Shading Medium':'Tech Pro Shading Medium',
  'Spray/Runelord Brass':'Runelord Brass (Spray)'
};
const all={...paints,...additions};
for(const item of palette)for(const ean of item.barcodes)all[ean]=item.name;
const refs=new Map(),gaps=[],eanOwners=new Map();
const ref=name=>{
  if(!refs.has(name))refs.set(name,{codes:new Set(),barcodes:new Set()});
  return refs.get(name);
};
function link(name,ean){
  if(!/^\d{13}$/.test(ean)||D.barcode(ean)!==ean||kits[ean])throw Error('Invalid barcode '+ean);
  if(eanOwners.has(ean)&&eanOwners.get(ean)!==name)throw Error('Conflicting roster EAN '+ean);
  eanOwners.set(ean,name);
  if(all[ean]&&all[ean]!==name){
    // Preserve the original rack spelling for this earlier label.
    if(ean==='5011921176519'&&all[ean]==='Cassandora Yellow'&&name==='Casandora Yellow')return;
    throw Error('Conflicting barcode '+ean+' '+name+' / '+all[ean]);
  }
  if(!all[ean])additions[ean]=all[ean]=name;
}
for(const brand of ['citadel','warhammer']){
  const filename='paints-brands-'+brand+'-colour.yaml';
  const rows=fs.readFileSync(path.join(dir,filename),'utf8').split(/^  - name: /m).slice(1);
  if(!rows.length)throw Error('Unexpected roster '+filename);
  for(const block of rows){
    if(!/^    category: paint$/m.test(block))continue;
    const title=block.split(/\r?\n/,1)[0].replace(/^'|'$/g,'').replaceAll("''","'");
    const range=block.match(/^      set: (.+)$/m)?.[1];
    const short=block.match(/^    releaseKey: gw:(\d\d-\d{2,3})\//m)?.[1];
    const ids=new Set([...block.matchAll(/^(?:    productCode: |      - code: )'(\d{11})'$/gm)].map(m=>m[1]));
    const eans=new Set([...block.matchAll(/^(?:    ean: |        ean: |      - )'(\d{13})'$/gm)].map(m=>m[1]));
    const hits=palette.filter(p=>['Citadel','Warhammer'].includes(p.brand)&&p.range===range&&key(p.title)===key(title));
    const variant=title+' ('+range+')';
    const name=hits.length===1?hits[0].name:aliases[range+'/'+title]||
      (Object.values(all).includes(variant)?variant:null);
    if(!name){
      if(eans.size)throw Error('Review unrecognized barcode for '+variant);
      if(ids.size)gaps.push({title,range,skus:[...ids]});
      continue;
    }
    for(const ean of eans)link(name,ean);
    if(short)ref(name).codes.add(short);
    for(const sku of ids)ref(name).codes.add(sku);
  }
}
console.log('Roster EANs',eanOwners.size);
for(const [title,barcodes] of Object.entries(require('../reference/citadel-legacy.json'))){
  const hits=palette.filter(p=>p.brand==='Citadel'&&p.title===title&&p.range==='Foundation (discontinued)');
  if(hits.length!==1)throw Error('Ambiguous legacy pot '+title);
  for(const code of barcodes)link(hits[0].name,code);
}
for(const [ean,name] of Object.entries(all))if(ean.startsWith('501192'))ref(name).barcodes.add(ean);
const references=Object.fromEntries([...refs].sort().map(([name,{codes,barcodes}])=>[name,{codes:[...codes].sort(),barcodes:[...barcodes].sort()}]));
fs.writeFileSync('reference/citadel-unmatched-skus.json',JSON.stringify(gaps,null,2)+'\n');
const data=Object.entries(references).map(([name,item])=>'    '+JSON.stringify(name)+':'+JSON.stringify(item)).join(',\n');
const section='  // WarHub start (generated by tools/paint-barcodes.js)\n  Object.assign(paints,'+JSON.stringify(additions,null,2)+');\n  const paintReferences={\n'+data+'\n  };\n  // WarHub end\n';
const notice=fs.readFileSync(path.join(dir,'LICENSE'),'utf8').trim().replaceAll('\r','');
const paintNotice=fs.readFileSync(path.join(dir,'PAINTLICENSE'),'utf8').trim().replaceAll('\r','');
if(notice!==paintNotice||!notice.includes('Copyright (c) 2026 WarHub')||notice.includes('*/'))throw Error('Check upstream license');
fs.writeFileSync(file,base.replace('  const kits={',()=>section.replace('  Object.assign',()=> '  /*\n'+notice+'\n  */\n  Object.assign')+'  const kits={'));
console.log('Product-only matches',counts,'Combined EAN count',Object.keys(all).length,'Unmatched SKUs',gaps.flatMap(p=>p.skus).length);
