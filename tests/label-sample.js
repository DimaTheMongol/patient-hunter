'use strict';
// Optional diagnostic against the local disposable Worker. No journal writes.
// Synthetic text on flat backgrounds is a smoke test, not a real shelf trial.
const {chromium,webkit,devices}=require('playwright');
(async()=>{
  for(const phone of [true,false]){
    const b=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
    try{
      const p=await b.newPage({ignoreHTTPSErrors:true,...(phone?devices['iPhone 13']:{})});
      await p.route('**/*',r=>r.request().method()==='GET'&&new URL(r.request().url()).origin==='https://127.0.0.1:8794'?r.continue():r.abort());
      await p.goto('https://127.0.0.1:8794/');
      const result=await p.evaluate(async()=>{
        const items=['Citadel','Vallejo','AK','AMMO by MIG','Warhammer'].flatMap(brand=>{
          const pool=catalogue.filter(p=>p.brand===brand&&p.title&&p.title.length<24&&p.title.length>6&&!p.name.includes('('));
          return Array.from({length:6},(_,i)=>pool[Math.floor((i+.5)*pool.length/6)]);
        });
        const times=[],misses=[];
        for(const [i,item] of items.entries()){
          const c=document.createElement('canvas');c.width=900;c.height=260;
          const ctx=c.getContext('2d');
          ctx.fillStyle=i%2?'#f9f8f0':'#192437';ctx.fillRect(0,0,900,260);
          ctx.fillStyle=i%2?'#222':'#fff';ctx.textAlign='center';
          ctx.translate(450,130);ctx.rotate((i%3-1)*.025);
          ctx.font='42px sans-serif';ctx.fillText(item.brand+' '+(item.code||item.range),0,-30,820);
          ctx.font='bold 58px sans-serif';ctx.fillText(item.title,0,55,820);
          const start=performance.now();
          const raw=await LabelReader.read(c,new AbortController().signal,()=>{});
          const hits=LabelMatch.rank(catalogue,raw);
          times.push(Math.round(performance.now()-start));
          if(!hits.includes(item))misses.push([item.name,raw]);
        }
        return {matched:items.length-misses.length,firstMs:times[0],medianMs:times.sort((a,b)=>a-b).slice(14,16).reduce((a,b)=>(a+b)/2),misses};
      });
      console.log(phone?'WebKit':'Chrome',result);
    }finally{await b.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
