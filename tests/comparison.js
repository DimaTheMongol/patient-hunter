'use strict';
// Build a contact sheet from the real WebKit captures produced in preview.js.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const root=process.env.PH_QA||'test-output',to=name=>path.resolve('output',name);
const themes=[['sacea','Sa’cea','#fd9b55'],['halo','Hologram','#c1eaff'],['night','Night watch','#52eafa'],['mooncap','Mooncap Hollow','#ffe369']];
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  try{
    const page=await b.newPage({viewport:{width:414*themes.length+56,height:768}});
    const data=(p,mime)=>'data:'+mime+';base64,'+fs.readFileSync(p).toString('base64');
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    @font-face{font-family:Oxanium;src:url(${data('app/Oxanium.woff2','font/woff2')})}
    *{box-sizing:border-box}
    body{margin:0;display:flex;gap:24px;justify-content:center;background:radial-gradient(ellipse at 48% 0%,#243f54,#101e2b 67%);font:22px Oxanium;color:#ecf6ff}
    section{width:390px}header{height:74px;display:flex;align-items:center;gap:12px;letter-spacing:.2px}header i{height:10px;width:10px;transform:rotate(45deg);background:var(--accent)}
    img{display:block;width:100%;border-radius:12px;box-shadow:0 0 0 1px #86b7cd60,0 8px 22px #03091140}
    </style>${themes.map(([key,name,color])=>`<section style="--accent:${color}"><header><i></i>${name}</header><img src="${data(path.join(root,'iphone-'+key+'.png'),'image/png')}"></section>`).join('')}`);
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:to('Display comparison.png')});
    fs.copyFileSync(path.join(root,'pc-sacea.png'),to('Desktop-preview.png'));
    fs.copyFileSync(path.join(root,'iphone-sacea.png'),to('iPhone-preview.png'));
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
