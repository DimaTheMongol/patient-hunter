'use strict';
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const app=path.join(root,'app');
const read=f=>fs.readFileSync(path.resolve(app,f),'utf8');
const write=(f,s)=>fs.writeFileSync(path.resolve(app,f),s);
const rows=read('../reference/Citadel_Colour.md').split(/\r?\n/).filter(s=>s.startsWith('|')&&s.includes('!['))
 .map(line=>{const [,name,set,r,g,b]=line.split('|');return [name,set,'#'+[r,g,b].map(v=>Number(v).toString(16).padStart(2,'0')).join('')]});
if(!rows.length || rows.some(r=>!/^#[a-f0-9]{6}$/i.test(r[2])))throw Error('Check paint import');
const encoded=v=>JSON.stringify(v).replaceAll('<','\\u003c');
write('paints.js','// Miniature Painter Pro, Citadel Colour · 27 Dec 2026\nconst paintSource='+encoded(rows)+';\nconst paintLicence='+encoded(read('../reference/PAINT-LICENSE.txt'))+';\n');
console.log('Catalogue entries:', rows.length);
if(process.argv.includes('--catalogue')) process.exit();
let html=read('index.html').replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g,'')
  .replace('<link rel="stylesheet" href="desk.css">',()=>'<style>'+read('desk.css').replaceAll('Oxanium.woff2','data:font/woff2;base64,'+fs.readFileSync(path.join(app,'Oxanium.woff2')).toString('base64'))+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>');
fs.mkdirSync(path.join(root,'output'),{recursive:true});
html=html.replace('</body>','<!-- '+read('Oxanium-OFL.txt').replaceAll('--','—')+' -->\n</body>');
write('../output/Patient Hunter.html',html);
const dist=path.join(root,'output','patient-hunter.space');
fs.mkdirSync(dist,{recursive:true});
const approvedFiles=['index.html','mark.svg','mark-192.png','mark-512.png','manifest.webmanifest','desk.css','Oxanium.woff2','Oxanium-OFL.txt','paints.js','core.js','storage.js','issues.js','desk.js'];
for(const item of fs.readdirSync(dist,{withFileTypes:true})){
  if(!item.isFile()||!approvedFiles.includes(item.name))throw Error('Unexpected file in website folder: '+item.name);
}
for(const name of approvedFiles){
  fs.copyFileSync(path.join(app,name),path.join(dist,name));
}
console.log('Web files ready');
console.log('Standalone copy ready');
