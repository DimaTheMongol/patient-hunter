'use strict';
// Reconcile licensed public rosters offline. Never read journal data.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),C=require('../app/core'),P=require('../app/products');
const dir=process.argv[2],read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const files=JSON.parse(read('all.json'));
if(files.length!==54)throw Error('Review the upstream brand list');
const base=C.catalogue(Array.from(vm.runInNewContext(fs.readFileSync('app/paints.js','utf8')+';paintSource')));
const index=new Map(),byCode=new Map(),byName=new Map(),ids=new Map(),issues=[],sources={},statusRank={unknown:0,discontinued:1,'suspected-discontinued':2,current:3};
const clean=s=>String(s??'').trim().replace(/\s+/g,' ');
const key=s=>clean(s).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
const matchKey=(brand,v)=>brand+'|'+key(v);
const safeHex=h=>/^#[a-f0-9]{6}$/i.test(h)?h.toUpperCase():'';
const classify=(role,type,range)=>{
  const names={varnish:'Varnishes',medium:'Mediums',cleaner:'Cleaners',pigment:'Pigments',primer:'Primers',texture:'Textures',basing:'Basing',build:'Basing'};
  return names[role]||(/primer/i.test(type+' '+range)?'Primers':/wash|shade/i.test(type+' '+range)?'Washes':/ink/i.test(type)?'Inks':/marker/i.test(type)?'Markers':'Paints');
};
function add(m,k,p){
  if(!m.has(k))m.set(k,new Set());
  m.get(k).add(p);
}
function register(p){
  if(index.has(p.name)||!p.name||p.name.length>150)throw Error('Invalid name '+p.name);
  p.barcodes=new Set(p.barcodes||[]);
  index.set(p.name,p);
  if(p.code)add(byCode,matchKey(p.brand,p.code),p);
  add(byName,matchKey(p.brand,p.title),p);
  return p;
}
for(const p of base)register({...p,original:true,status:/discontinued/i.test(p.range)?'discontinued':'unknown'});
for(const [name,ref] of Object.entries(P.paintReferences)){
  const range=name.match(/\((Contrast|Spray)\)$/)?.[1];
  const p=index.get(name)||(range&&register({name,brand:'Citadel',title:name.split(' (')[0],range,original:true,status:'unknown'}));
  if(!p)throw Error('Missing original product '+name);
  for(const e of ref.barcodes)p.barcodes.add(e);
  for(const sku of ref.codes)if(sku.length===11)ids.set(sku,p);
}
const originalCodes=new Map(Object.entries(P.paints));
for(const p of base)for(const e of p.barcodes)originalCodes.set(e,p.name);
for(const [e,n] of originalCodes)index.get(n).barcodes.add(e);
const originalSize=index.size;
const claims=new Map();
const brands={'ak-interactive':'AK','ak-real-color':'AK','ammo-mig':'AMMO by MIG','citadel-colour':'Citadel','warhammer-colour':'Warhammer'};
for(const f of files){
  const brand=brands[f.brandSlug]||f.brand;
  for(const row of f.paints){
    const d=row.details,range=clean(d.set),title=clean(row.name),code=clean(row.productCode),hex=row.colourless?'':safeHex(d.hex);
    const eans=[row.ean,...row.additionalEans||[],...(row.skus||[]).map(x=>x.ean)].filter(Boolean);
    const gw=['Citadel','Warhammer'].includes(brand);
    let p;
    if(gw){
      p=ids.get(code)||eans.map(e=>index.get(originalCodes.get(e))).find(Boolean);
      if(!p)p=base.filter(x=>['Citadel','Warhammer'].includes(x.brand)&&key(x.title)===key(title)&&x.range===range).map(x=>index.get(x.name))[0];
    }else if(brand==='Vallejo'&&range==='Surface Primer'&&/^7[34]\.6(?:0\d|1[0-3])$/.test(code)){
      // The journal intentionally pools these 17/60/200 ml primer sizes.
      p=base.filter(x=>x.brand===brand&&x.range===range&&x.codes.includes(C.lookup(code))).map(x=>index.get(x.name))[0];
    }else if(code){
      const hits=[...byCode.get(matchKey(brand,code))||[]];
      p=hits.find(x=>x.original)||hits.find(x=>key(x.title)===key(title)&&x.range===range);
    }
    if(!p){
      let name=brand+' '+(code?code+' · ':range+' · ')+title;
      if(index.has(name))name+=' ('+range+')';
      if(index.has(name))throw Error('Ambiguous identity '+name);
      p=register({name,brand,title,code,hex,range,category:classify(row.role,d.type,range),source:'WarHub',status:'unknown'});
    }
    if(!p.hex&&hex)p.hex=hex;
    // Keep predecessor and successor bottles visible even when one stock
    // identity is shared. Dates are upstream release dates, never firstSeen.
    if(gw||(row.supersededBy||row.supersedes||row.introduced||row.formerNames)){
      (p.releases??=[]).push([row.id,title,code,row.status,row.ean||'',row.introduced||'']);
    }
    if(statusRank[row.status]>statusRank[p.status]){
      p.status=row.status;
      p.finish=d.finish||'';
      p.type=d.type;
      p.clear=!!row.colourless;
    }
    for(const e of eans){
      if(C.barcode(e)!==e){issues.push([e,'invalid',p.name]);continue}
      add(claims,e,p);
    }
  }
}
for(const [e,ps] of claims){
  const [p]=ps;
  if(e==='5011921176519'&&originalCodes.get(e)==='Cassandora Yellow'&&p.name==='Casandora Yellow')continue;
  if(ps.size!==1||P.kits[e]||(originalCodes.has(e)&&originalCodes.get(e)!==p.name)){
    issues.push([e,'ambiguous',...[...ps].map(x=>x.name)]);continue;
  }
  p.barcodes.add(e);
}
function supplement(brand,title,range,code,hex,source,status='unknown',category='Paints'){
  if(!clean(title))return;
  if(code&&byCode.has(matchKey(brand,code)))return;
  const matches=[...byName.get(matchKey(brand,title))||[]];
  if(matches.some(x=>key(range)===key(x.range)||!code))return;
  const name=brand+' '+(code||range)+' · '+title;
  if(index.has(name))return;
  register({name,title,range,brand,code,hex:safeHex(hex),source,status,category});
}
for(const n of 'Acrilex AppleBarrel Arteza FolkArt Golden Liquitex TomColor'.split(' ')){
  const text=read(n+'.md'),brand=clean(text.split('\n')[0].replace(/^#\s*/,''));
  for(const line of text.split(/\r?\n/).filter(s=>s.startsWith('|')&&s.includes('!['))){
    const [,name,code,set]=line.split('|').map(clean);
    supplement(brand,name,set||brand,code,line.match(/#[a-f0-9]{6}/i)?.[0],'Miniature Painter Pro');
  }
}
const aliases={'Duncan Rhodes':'Two Thin Coats','Scale 75':'Scale75','P3':'P3 (Privateer Press)','AK Interactive':'AK',Mig:'AMMO by MIG'};
for(const n of 'ak-interactive army-painter duncan-rhodes green-stuff-world liquitex mig p3 scale-75 tamiya vallejo warhammer'.split(' ')){
  for(const r of JSON.parse(read('pd-'+n+'.json'))){
    const brand=aliases[r.brand]||r.brand;
    if(brand==='Warhammer')continue; // Pinned Tone Pro and historical crosswalk already in base.
    supplement(brand,clean(r.name),clean(r.range),clean(r.code),r.hex,'Paintdex',r.discontinued?'discontinued':'unknown',classify(r.type,r.type,r.range));
  }
}
const rows=[],counts={},eanOwners=new Set();
for(const p of index.values()){
  for(const e of p.barcodes){
    if(eanOwners.has(e))throw Error('Conflicting EAN '+e);
    eanOwners.add(e);
  }
  const count=counts[p.brand]??={total:0,barcode:0,swatch:0,current:0,discontinued:0};
  count.total++;
  if(p.barcodes.size)count.barcode++;
  if(p.hex&&!p.clear)count.swatch++;
  if(['current','discontinued'].includes(p.status))count[p.status]++;
  sources[p.source]=(sources[p.source]||0)+1;
  // An empty title means enrich an existing journal key in place.
  const data=[p.name,p.original?'':p.title,p.original?'':p.brand,p.original?'':p.range,p.original?'':p.code,p.hex||'',p.original?'':p.category,p.original?'':p.source,p.status,[...p.barcodes].sort(),p.type||'',p.finish||'',p.clear?1:0];
  if(p.releases)data.push(p.releases);
  rows.push(data);
}
const totals={paints:rows.length,barcodes:eanOwners.size,brands:Object.keys(counts).length,originalSize};
fs.writeFileSync('app/paint-library.js','// Generated by tools/build-library.js. Sources and licences in reference/PRODUCTS.md and app/paints.js.\nconst paintLibrary=[\n'+rows.map(r=>JSON.stringify(r).replaceAll('<','\\u003c')).join(',\n')+'\n];\n');
fs.writeFileSync('reference/paint-coverage.json',JSON.stringify({totals,counts,issues},null,2)+'\n');
console.log(totals,sources,'Excluded codes',issues.length,issues.slice(0,3));
