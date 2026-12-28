'use strict';
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const app=path.join(root,'app');
const read=f=>fs.readFileSync(path.resolve(app,f),'utf8');
const write=(f,s)=>fs.writeFileSync(path.resolve(app,f),s);
const rows=read('../reference/Citadel_Colour.md').split(/\r?\n/).filter(s=>s.startsWith('|')&&s.includes('!['))
 .map(line=>{const [,name,set,r,g,b]=line.split('|');return [name,set,'#'+[r,g,b].map(v=>Number(v).toString(16).padStart(2,'0')).join('')]});
// Keep the existing Citadel names stable. Other brands identify products by code.
const byCode=new Map();
for(const [file,brand] of [['Vallejo','Vallejo'],['AK','AK'],['AKRC','AK'],['Mig','AMMO by MIG']]){
  for(const line of read('../reference/'+file+'.md').split(/\r?\n/)){
    if(!line.startsWith('|')||!line.includes('!['))continue;
    const [,name,rawCode,range,r,g,b]=line.split('|').map(s=>s.trim());
    const code=rawCode.toUpperCase().replace(/^AMIG(\d+)$/,'A.MIG-$1');
    const hex='#'+[r,g,b].map(c=>Number(c).toString(16).padStart(2,'0')).join('');
    const key=brand+':'+code;
    const existing=byCode.get(key);
    if(existing){
      if(existing[0].toLowerCase()!==name.toLowerCase())throw Error('Conflicting product '+key);
      if(!existing[1].split(' / ').includes(range))existing[1]+=' / '+range;
      continue;
    }
    byCode.set(key,[name,range,hex,brand,code]);
  }
}
for(const line of read('../reference/pigments.txt').trim().split(/\r?\n/).slice(1)){
  const [brand,code,name,hex,source]=line.split('|');
  const key=brand+':'+code;
  if(byCode.has(key))throw Error('Duplicate pigment '+key);
  byCode.set(key,[name,'Pigments',hex,brand,code,source]);
}
rows.push(...byCode.values());
const supplement=JSON.parse(read('../reference/tone-pro.json'));
const desk=require('../app/core.js'),products=require('../app/products.js');
const seen=new Set(Object.keys(products.kits));
for(const {name,code,productId,hex,barcodes} of supplement){
  const range=code.startsWith('27-')?'Tech Pro':'Tone Pro';
  const original=Object.entries(products.paints).find(([,label])=>desk.normal(label)===desk.normal(range+' '+name));
  if(!original)throw Error('Missing original barcode for '+name);
  if(!barcodes.includes(original[0]))barcodes.unshift(original[0]);
  if(!/^991899\d{5}$/.test(productId)||!/^\d\d-\d{2,3}$/.test(code)||!barcodes.length)throw Error('Incomplete GW reference '+code);
  for(const id of [code,productId,...barcodes]){
    if(seen.has(id)||id.length===13&&!desk.barcode(id))throw Error('Duplicate or invalid product ID '+id);
    seen.add(id);
  }
  rows.push([original[1].slice(range.length+1),range,hex,'Warhammer',code,'Paintdex',productId,barcodes]);
}
if(!rows.length || rows.some(r=>!r[0]||!r[1]||!/^#[a-f0-9]{6}$/i.test(r[2])))throw Error('Check paint import');
const encoded=v=>JSON.stringify(v).replaceAll('<','\\u003c');
write('paints.js','// Miniature Painter Pro, Paintdex and supplements. See reference/PRODUCTS.md.\nconst paintSource='+encoded(rows)+';\nconst paintLicence='+encoded(read('../reference/PAINT-LICENSE.txt')+'\n'+read('../reference/PAINTDEX-LICENSE.txt')+'\n'+read('../reference/WARHUB-LICENSE.txt'))+';\n');
console.log('Base catalogue entries:', rows.length);
if(process.argv.includes('--catalogue')) process.exit();
require('esbuild').buildSync({entryPoints:[path.join(root,'tools/decoder.mjs')],outfile:path.join(app,'zxing.js'),
  format:'esm',bundle:true,minify:true,target:'es2021',legalComments:'inline',
  banner:{js:'// Adapted from ZXing JS 0.23.0, bundled for Patient Hunter. Copyright ZXing authors. See zxing-licenses.txt.'}});
write('zxing-licenses.txt','ZXing JS 0.23.0 · https://github.com/zxing-js/library\nCopyright ZXing authors. Compiled and minified for the browser.\n'+
  read('../node_modules/@zxing/library/LICENSE')+'\n\nts-custom-error\n'+read('../node_modules/ts-custom-error/LICENSE'));
// Pin all recognition assets to the same origin. Never resolve a CDN at runtime.
for(const [from,to] of [
  ['tesseract.js/dist/tesseract.min.js','ocr-engine.js'],
  ['tesseract.js/dist/worker.min.js','ocr-worker.js'],
  ['tesseract.js-core/tesseract-core-lstm.wasm.js','ocr-core.js'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz','eng.traineddata.gz']
])fs.copyFileSync(path.join(root,'node_modules',from),path.join(app,to));
write('ocr-licenses.txt',[
  'Tesseract.js v6.0.1 and Tesseract.js Core v6.1.2 · https://github.com/naptha/tesseract.js · Apache 2.0',
  'English trained data · https://github.com/tesseract-ocr/tessdata_fast · Apache 2.0',
  read('../node_modules/tesseract.js-core/LICENSE'),
  read('../node_modules/tesseract.js/dist/tesseract.min.js.LICENSE.txt'),
  read('../node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt')
].join('\n'));
// The retired local prototype now opens the shared site instead of using a second journal.
fs.mkdirSync(path.join(root,'output'),{recursive:true});
write('../output/Patient Hunter.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Patient Hunter</title><p>Patient Hunter now saves on the website. <a href="https://patient-hunter.space/">Open the journal</a></p></html>');
const dist=path.join(root,'output','patient-hunter.space');
fs.mkdirSync(dist,{recursive:true});
const approvedFiles=['index.html','mark.webp','mooncap.png','mark-192.png','mark-512.png','manifest.webmanifest','desk.css','contours.svg','Oxanium.woff2','Oxanium-OFL.txt','paint-library.js','paints.js','core.js','storage.js','issues.js','desk.js','products.js','ranges.js','choices.js','scan.js','formation.js','navigation.js','zxing.js','zxing-licenses.txt','history.js','history.css','supplies.js','pots.js','archive.js','imports.js','kits-old-world.js','versions.js','kits40k.js','labels.js','reader.js','ocr-engine.js','ocr-worker.js','ocr-core.js','eng.traineddata.gz','ocr-licenses.txt'];
for(const item of fs.readdirSync(dist,{withFileTypes:true})){
  if(!item.isFile()||!approvedFiles.includes(item.name))throw Error('Unexpected file in website folder: '+item.name);
}
for(const name of approvedFiles){
  fs.copyFileSync(path.join(app,name),path.join(dist,name));
}
console.log('Web files ready');
