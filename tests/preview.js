const {chromium,webkit,devices}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const root=process.env.PH_QA||'.';
async function hostPackage(){
  const dir=path.resolve('output/patient-hunter.space'),fs=require('node:fs');
  const files=new Set(fs.readdirSync(dir));
  const mime={html:'text/html',css:'text/css',js:'application/javascript',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2',webmanifest:'application/manifest+json'};
  const server=require('node:http').createServer((req,res)=>{
    const file=req.url==='/'?'index.html':req.url.slice(1);
    if(!files.has(file)){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]||'text/plain'});
    fs.createReadStream(path.join(dir,file)).pipe(res);
  });
  await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve)});
  return server;
}
(async()=>{
const local=process.env.PH_PACKAGE?await hostPackage():null;
try{
for(const mobile of [true,false]){
  const b=await (mobile?webkit:chromium).launch(mobile?{}:{channel:'chrome'});
  try{
    const page=await b.newPage(mobile?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1366,height:960}});
    page.on('pageerror',console.log);
    page.on('console',e=>{if(e.type()==='error')console.log(e.text())});
    await page.goto(local?"http://127.0.0.1:"+local.address().port+"/":process.env.PH_URL||pathToFileURL(path.resolve('output/Patient Hunter.html')).href);
    await page.waitForSelector('.unitSwitch');
    const font=await page.evaluate(async()=> (await document.fonts.load('600 24px Oxanium')).length);
    if(!font)throw new Error('Heading font is missing');
    await page.waitForTimeout(600);
    console.log(mobile,await page.locator('body').innerText().then(x=>x.slice(0,280)));
    await page.screenshot({path:path.join(root,mobile?'iphone.png':'pc.png')});
    const label=mobile?'iphone':'pc';
    await page.locator('[data-act=display]').first().click();
    await page.screenshot({path:path.join(root,label+'-display.png')});
    for(const key of ['halo','night','sacea']){
      await page.locator('dialog [data-act=theme][data-v="'+key+'"]').click();
      await page.locator('dialog').waitFor({state:'hidden'});
      await page.waitForTimeout(210);
      await page.screenshot({path:path.join(root,label+'-'+key+'.png')});
      if(key!=='sacea')await page.locator('[data-act=display]').first().click();
    }
    if(!mobile){
      for(const width of [790,800,961,1024,1141,1366]){
        await page.setViewportSize({width,height:960});
        const errors=await page.evaluate(()=>Array.from(document.querySelectorAll('.head,.pass,.step,.finish')).filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className));
        if(errors.length)console.log('Overflow at',width,errors);
      }
      await page.locator('[data-act="pickUnit"]').click();
      await page.locator('dialog [data-act="pick"]').last().click();
      await page.locator('.reference img').evaluate(im=>im.decode()).catch(()=>{});
      await page.locator('.hero').screenshot({path:path.join(root,'ork.png')});
      for(const section of ['units','rack']){
        await page.locator('[data-act=tab][data-v="'+section+'"]').click();
        await page.waitForTimeout(200);
        await page.screenshot({path:path.join(root,section+'.png')});
      }
    }else{
      for(const width of [320,375,390,430,768]){
        await page.setViewportSize({width,height:750});
        for(const pass of ['Basecoats','Washes','Highlights','Varnish','Basing']){
          await page.locator('[data-act=pass][data-v="'+pass+'"]').click();
          const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
          if(overflow>0)throw Error('Width overflow on '+width+' '+pass+' '+overflow)
        }
      }
    }
  }finally{await b.close()}
}
}finally{local?.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
