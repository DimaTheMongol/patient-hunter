'use strict';
const {webkit,chromium,devices}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const D=require('../app/core'),I=require('../app/imports'),L=require('../app/storage');
async function check(phone){
  const b=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
  try{
    const p=await b.newPage(phone?devices['iPhone 13']:{});
    p.setDefaultTimeout(5000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    let db=D.fresh(),attempts=0;
    await p.route('**/*',route=>{
      const r=route.request(),url=new URL(r.url());
      if(url.origin!=='https://journal.invalid')return route.abort();
      if(url.pathname==='/api/journal'){
        if(r.method()==='GET')return route.fulfill({json:{editor:true,db,draft:null}});
        if(++attempts===1)return route.fulfill({status:503,json:{error:'Retry the import.'}});
        db=L.validate(r.postDataJSON().db,D);
        return route.fulfill({json:{rev:++db.rev}});
      }
      return route.fulfill({path:path.join(__dirname,'../app',path.basename(url.pathname)||'index.html')});
    });
    await p.goto('https://journal.invalid/');
    await p.click('nav [data-v=units]');
    await p.click('[data-act=importUnits]');
    await p.fill('#unitRows','Warboss,0');
    await p.click('#unitPreview');
    assert.ok(await p.isDisabled('#confirmUnits'));
    await p.click('#editImport0');
    await p.fill('#import_quantity','1');
    await p.click('#applyRow');
    assert.ok(await p.isEnabled('#confirmUnits'));
    await p.click('#sheet [data-act=close]');
    assert.equal(attempts,0);
    await p.click('[data-act=importUnits]');
    await p.setInputFiles('#unitFile',{name:'sample.csv',mimeType:'text/csv',buffer:Buffer.from(I.example)});
    await p.click('#unitPreview');
    assert.match(await p.innerText('#unitTotals'),/16 models/);
    assert.ok(await p.evaluate(()=>document.querySelector('#sheet').scrollWidth<=innerWidth));
    await p.click('#confirmUnits');
    await p.waitForSelector('#err:has-text("Retry")');
    assert.equal(db.units.length,0);
    await p.click('#confirmUnits');
    await p.waitForSelector('[data-act=undo]');
    assert.equal(db.units.length,3);
    assert.equal(db.units[2].characterType,'Warlord');
    await p.click('[data-act=undo]');
    await p.waitForSelector('#collectionQuery',{state:'detached'});
    assert.equal(db.units.length,0);
    assert.deepEqual(errors,[]);
    console.log(phone?'WebKit':'Chrome','unit import checks passed');
  }finally{await b.close()}
}
(async()=>{await check(true);await check(false)})().catch(e=>{console.error(e);process.exitCode=1});
