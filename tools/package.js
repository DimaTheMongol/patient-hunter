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
if(!rows.length || rows.some(r=>!r[0]||!r[1]||!/^#[a-f0-9]{6}$/i.test(r[2])))throw Error('Check paint import');
const encoded=v=>JSON.stringify(v).replaceAll('<','\\u003c');
write('paints.js','// Miniature Painter Pro and supplemental pigments. See reference/PRODUCTS.md.\nconst paintSource='+encoded(rows)+';\nconst paintLicence='+encoded(read('../reference/PAINT-LICENSE.txt'))+';\n');
console.log('Catalogue entries:', rows.length);
if(process.argv.includes('--catalogue')) process.exit();
require('esbuild').buildSync({entryPoints:[path.join(root,'tools/decoder.mjs')],outfile:path.join(app,'zxing.js'),
  format:'esm',bundle:true,minify:true,target:'es2021',legalComments:'inline',
  banner:{js:'// Adapted from ZXing JS 0.23.0, bundled for Patient Hunter. Copyright ZXing authors. See zxing-licenses.txt.'}});
write('zxing-licenses.txt','ZXing JS 0.23.0 · https://github.com/zxing-js/library\nCopyright ZXing authors. Compiled and minified for the browser.\n'+
  read('../node_modules/@zxing/library/LICENSE')+'\n\nts-custom-error\n'+read('../node_modules/ts-custom-error/LICENSE'));
// The retired local prototype now opens the shared site instead of using a second journal.
fs.mkdirSync(path.join(root,'output'),{recursive:true});
write('../output/Patient Hunter.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Patient Hunter</title><p>Patient Hunter now saves on the website. <a href="https://patient-hunter.space/">Open the journal</a></p></html>');
const dist=path.join(root,'output','patient-hunter.space');
fs.mkdirSync(dist,{recursive:true});
const approvedFiles=['index.html','mark.svg','mark-192.png','mark-512.png','manifest.webmanifest','desk.css','Oxanium.woff2','Oxanium-OFL.txt','paints.js','core.js','storage.js','issues.js','desk.js','products.js','ranges.js','choices.js','scan.js','formation.js','zxing.js','zxing-licenses.txt'];
for(const item of fs.readdirSync(dist,{withFileTypes:true})){
  if(!item.isFile()||!approvedFiles.includes(item.name))throw Error('Unexpected file in website folder: '+item.name);
}
for(const name of approvedFiles){
  fs.copyFileSync(path.join(app,name),path.join(dist,name));
}
console.log('Web files ready');
