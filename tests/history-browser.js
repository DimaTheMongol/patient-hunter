'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const fixture=require('./history-fixture');
async function run(phone){
  const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
  try{
    const p=await browser.newPage(phone?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1240,height:860}});
    const db=fixture(),errors=[],origin='https://journal.invalid';
    let editor=false;
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
    await p.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.origin!==origin||r.request().method()!=='GET'){errors.push('Unexpected network request');return r.abort()}
      if(url.pathname==='/api/journal')return r.fulfill({json:{editor,draft:null,db}});
      if(url.pathname.startsWith('/api/photo/'))return r.fulfill({path:path.resolve(__dirname,'../app/mark.webp')});
      return r.fulfill({path:path.resolve(__dirname,'../app',path.basename(url.pathname)||'index.html')});
    });
    await p.goto(origin+'/');
    await p.click('[data-act=searchHistory]');
    assert.equal(await p.locator('.foundSession').count(),6);
    await p.fill('#journalQuery','lower coat dawnstone fur');
    assert.equal(await p.locator('.foundSession').count(),1);
    assert.match(await p.innerText('.foundSession'),/Moon Chasers · Goblin Wolf Riders/);
    assert.match(await p.innerText('.foundSession'),/Airbrush · 18 PSI/);
    assert.equal(await p.locator('.foundSession img').count(),1);
    await p.click('.foundPart summary');
    assert.match(await p.innerText('.foundPart details'),/Model 1 · Model 2/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await p.click('[data-act=foundRecipe]');
    const params=new URL(p.url()).searchParams;
    assert.equal(params.get('models'),db.units[0].models.slice(0,2).map(m=>m.id).join(','));
    assert.equal(params.get('stage'),'basecoats');
    await p.waitForSelector('.step[open]');
    await p.goBack();
    assert.equal(await p.inputValue('#journalQuery'),'lower coat dawnstone fur');
    await p.reload();
    assert.equal(await p.inputValue('#journalQuery'),'lower coat dawnstone fur');
    for(const owner of [false,true]){
      editor=owner;await p.reload();
      await p.click('nav [data-v=rack]');
      await p.click('[data-act=pot][data-v="Dawnstone"]');
      await p.click('#sheet [data-act=searchHistory]');
      await p.waitForSelector('.foundSession');
      assert.equal(await p.locator('.foundSession').count(),1);
      assert.equal(new URL(p.url()).searchParams.get('paint'),'Dawnstone');
      await p.click('[data-act=allHistory]');
      assert.equal(await p.locator('.foundSession').count(),6);
      await p.click('[data-act=exitHistory]');
    }
    editor=false;db.archivedUnits=[db.units.shift()];
    await p.goto(origin+'/?history=fur');
    await p.click('[data-act=archivedDetails]');
    assert.equal(await p.innerText('.dialoghead h2'),'Archived unit');
    assert.equal(await p.locator('[data-act=reviewArchive]').count(),0);
    assert.deepEqual(errors,[]);
    console.log(phone?'WebKit':'Chrome','history and paint entry points passed');
  }finally{await browser.close()}
}
(async()=>{await run(true);await run(false)})().catch(e=>{console.error(e);process.exitCode=1});
