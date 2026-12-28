'use strict';
// Synthetic pages and journal responses only.
const {webkit,chromium,devices}=require('playwright'),path=require('node:path');
const assert=require('node:assert/strict'),D=require('../app/core'),L=require('../app/storage');
async function check(phone){
  const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
  try{
    const p=await browser.newPage(phone?devices['iPhone 13']:{});
    p.setDefaultTimeout(5000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    let db=D.fresh(),editor=true,stale=false;
    const u=D.unit('Warboss',1,{character:true});
    db.units.push(u);D.focus(db,u);
    await p.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url());
      if(url.origin!=='https://journal.invalid')return r.abort();
      if(url.pathname==='/api/journal'){
        if(req.method()==='GET')return r.fulfill({json:{db,editor,draft:null}});
        if(stale||!editor)return r.fulfill({status:409,json:{error:'Another device saved a draft.'}});
        db=L.validate(req.postDataJSON().db,D);
        return r.fulfill({json:{rev:++db.rev}});
      }
      return r.fulfill({path:path.join(__dirname,'../app',url.pathname==='/collection'?'index.html':path.basename(url.pathname))});
    });
    const click=action=>p.locator('[data-act='+action+']:visible').first().click();
    const open=()=>p.goto('https://journal.invalid/collection');
    const review=async()=>{
      await p.click('.rosterRow');await click('editUnit');
      await p.getByText('Archive options',{exact:true}).click();await click('reviewArchive');
      const button=p.locator('[data-act=confirmArchive]');
      assert.ok(await button.isDisabled());
      await p.fill('#unitConfirmation','Warboss');assert.ok(await button.isDisabled());
      await p.fill('#unitConfirmation','ARCHIVE Warboss');assert.ok(await button.isEnabled());
    };
    await open();await review();stale=true;await click('confirmArchive');
    await p.waitForSelector('#err:has-text("Another device")');
    assert.equal(db.units.length,1);
    stale=false;await click('confirmArchive');await click('archives');await click('archivedDetails');
    assert.equal(db.units.length,0);
    editor=false;await open();await click('archives');await click('archivedDetails');
    assert.equal(await p.locator('[data-act=reviewArchive]').count(),0);
    editor=true;await open();await click('archives');await click('archivedDetails');
    await p.getByText('Remove mistaken entry',{exact:true}).click();
    await p.click('[data-act=reviewArchive][data-v^="remove|"]');
    assert.ok(await p.locator('[data-act=confirmArchive]').isDisabled());
    await p.fill('#unitConfirmation','REMOVE Warboss');await click('confirmArchive');
    await p.waitForSelector('#sheet',{state:'hidden'});
    assert.equal(db.archivedUnits.length,0);
    await click('undo');await click('archives');await click('archivedDetails');
    await click('reviewArchive');await click('confirmArchive');
    await p.waitForSelector('.unitSwitch');assert.equal(db.units[0].id,u.id);
    assert.deepEqual(errors,[]);
    console.log(phone?'WebKit':'Chrome','archive friction, stale save, reader access and restore passed');
  }finally{await browser.close()}
}
(async()=>{await check(true);await check(false)})().catch(e=>{console.error(e);process.exitCode=1});
