'use strict';
// Synthetic journal only. All browser requests are intercepted.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const D=require('../app/core');
const origin='https://journal.invalid';
async function check(phone){
  const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
  try{
    const db=D.fresh(),unit=D.unit('Test unit',2);
    db.units.push(unit);D.focus(db,unit);
    let rev=1,draft=null,editor=true,network=true;
    const errors=[];
    async function session(){
      const page=await browser.newPage(phone?devices['iPhone 13']:{});
      page.setDefaultTimeout(5000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.origin!==origin)return route.abort();
        if(url.pathname==='/api/journal')return route.fulfill({json:{editor,db:{...db,rev},draft:editor?draft:null}});
        if(url.pathname==='/api/draft'){
          if(!network)return route.abort();
          const next=req.postDataJSON();
          if(next.rev!==rev)return route.fulfill({status:409,json:{error:'Another device saved.'}});
          draft=next.draft;
          return route.fulfill({json:{rev:++rev}});
        }
        if(req.method()!=='GET')return route.abort();
        const file=url.pathname==='/workbench'?'index.html':path.basename(url.pathname);
        return route.fulfill({path:path.join(__dirname,'../app',file)});
      });
      await page.goto(origin+'/workbench');
      await page.click('[data-act=log]');
      return page;
    }
    const a=await session(),b=await session();
    await a.fill('#logNote','First version');
    await a.waitForSelector('#draftStatus:has-text("Private draft saved")');
    await b.fill('#logNote','Different version');
    await b.waitForSelector('#draftStatus:has-text("conflict")');
    await b.click('#sheet [data-act=close]');
    await b.evaluate(()=>window.dispatchEvent(new Event('focus')));
    assert.match(await b.innerText('#syncState'),/not saved/);
    await b.reload();
    await b.click('#pendingDraft button');
    await b.waitForSelector('[data-act=usePending]');
    assert.match(await b.inputValue('[aria-label="This tab"]'),/Different version/);
    assert.match(await b.inputValue('[aria-label="Website"]'),/First version/);
    // Another save while comparing cannot be overwritten by a stale choice.
    await a.fill('#logNote','Newer version');
    await a.waitForSelector('#draftStatus:has-text("Private draft saved")');
    await b.click('[data-act=usePending]');
    await b.waitForSelector('#err:has-text("Another change")');
    assert.equal(draft.note,'Newer version');
    await b.click('[data-act=useWebsite]');
    assert.equal(await b.inputValue('#logNote'),'Newer version');
    network=false;
    await b.fill('#logNote','Transient failure');
    await b.waitForSelector('#draftReview button');
    network=true;
    await b.click('#draftReview button');
    await b.click('[data-act=usePending]');
    await b.waitForSelector('#draftStatus:has-text("Private draft saved")');
    assert.equal(draft.note,'Transient failure');
    assert.equal(await b.evaluate(()=>sessionStorage.getItem('ph-pending-step-v1')),null);
    await a.fill('#logNote','Private work');
    await a.waitForSelector('#draftReview button');
    editor=false;
    await a.reload();
    await a.waitForSelector('body[data-access=reader]');
    assert.equal(await a.locator('[data-act=recoverDraft]').count(),0);
    assert.doesNotMatch(await a.innerText('body'),/Private work|Transient failure/);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
(async()=>{await check(true);await check(false);console.log('Draft conflict and retry checks passed')})()
  .catch(e=>{console.error(e);process.exitCode=1});
