'use strict';
const {chromium,webkit,devices}=require('playwright');
const path=require('node:path');
const root=process.env.PH_QA||'test-output';
require('node:fs').mkdirSync(root,{recursive:true});
(async()=>{
for(const mobile of [true,false]){
  const b=await (mobile?webkit:chromium).launch(mobile?{}:{channel:'chrome'});
  try{
    const page=await b.newPage({ignoreHTTPSErrors:true,...(mobile?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1366,height:960}})});
    page.on('pageerror',console.log);
    page.on('console',e=>{if(e.type()==='error')console.log(e.text())});
    await page.goto('https://127.0.0.1:8794/');
    await page.waitForSelector('body[data-access=reader]');
    const font=await page.evaluate(async()=> (await document.fonts.load('600 24px Oxanium')).length);
    if(!font)throw new Error('Heading font is missing');
    await page.waitForTimeout(600);
    console.log(mobile,await page.locator('body').innerText().then(x=>x.slice(0,280)));
    await page.screenshot({path:path.join(root,mobile?'iphone.png':'pc.png')});
    const label=mobile?'iphone':'pc';
    await page.locator('[data-act=display]').first().click();
    await page.screenshot({path:path.join(root,label+'-display.png')});
    for(const key of ['halo','night','mooncap','sacea']){
      await page.locator('dialog [data-act=theme][data-v="'+key+'"]').click();
      await page.locator('#sheet').waitFor({state:'hidden'});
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
      for(const section of ['bench','units','rack']){
        await page.locator('nav [data-act=tab][data-v="'+section+'"]').click();
        await page.waitForTimeout(200);
        await page.screenshot({path:path.join(root,section+'.png')});
      }
    }else{
      for(const width of [320,375,390,430,768]){
        await page.setViewportSize({width,height:750});
        for(const tab of ['home','bench','units','rack']){
          await page.locator('nav [data-act=tab][data-v="'+tab+'"]').click();
          const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
          if(overflow>0)throw Error('Width overflow on '+width+' '+tab+' '+overflow)
        }
      }
    }
  }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
