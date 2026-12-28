'use strict';
// Factual names only, adapted from Old World Builder under CC BY 4.0.
// Run manually to refresh the pinned snapshot. No network during normal builds.
const fs=require('node:fs'),path=require('node:path'),R=require('../app/ranges');
const revision='4c08abfc67e0bff5a9e9f1258c35d591a151d2ae';
const slug=name=>name.toLowerCase().replace('&','and').replaceAll(' ','-');
async function run(){
  const rows=[];
  for(const {army} of R.armies.filter(a=>a.game==='The Old World')){
    const url='https://raw.githubusercontent.com/nthiebes/old-world-builder/'+revision+'/public/games/the-old-world/'+slug(army)+'.json';
    const res=await fetch(url);
    if(!res.ok)throw Error(url+' '+res.status);
    const source=await res.json(),seen=new Set();
    for(const key of ['characters','core','special','rare']){
      for(const entry of source[key]||[]){
        const name=entry.name_en?.trim();
        if(!name||seen.has(name)||name.length>100)continue;
        seen.add(name);
        rows.push([name,army,key==='characters'?1:0]);
      }
    }
    if(!seen.size)throw Error(army);
  }
  if(!rows.some(r=>r[0]==='Goblin Wolf Chariots'))throw Error('Check expected unit names');
  fs.writeFileSync(path.resolve(__dirname,'../app/kits-old-world.js'),"// Unit names adapted from nthiebes/old-world-builder "+revision+" (CC BY 4.0). See reference/PRODUCTS.md.\nconst OldWorldKits="+JSON.stringify(rows)+";\nif(typeof module!=='undefined')module.exports=OldWorldKits;\n");
  console.log(rows.length,'unit names');
}
run().catch(e=>{console.error(e);process.exitCode=1});
