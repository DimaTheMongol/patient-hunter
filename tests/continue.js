'use strict';
// Exercise Save and Save & next against an isolated, in-memory journal.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const C=require('../app/core');
const origin='https://journal.invalid';
async function run(phone){
  const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
  try{
    const p=await browser.newPage(phone?devices['iPhone 13']:{});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(5000);
    let db=C.fresh(),draft=null,rev=1,fail=false;
    const u=C.unit('Wolf riders',3);
    db.units.push(u);C.focus(db,u);
    u.models.forEach((m,i)=>m.choices.Fur=i===1?'White':'Grey');
    C.insert(u.models,['Lower coat','Upper coat','Drybrush'].map((title,i)=>({
      title,part:'Fur',pass:'Basecoats',paints:[],detail:'',exceptSchemes:i?['White']:[]
    })),'Basecoats');
    const photo='/api/photo/'+'b'.repeat(64);
    await p.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(url.protocol==='blob:')return route.continue();
      if(url.pathname==='/api/photo')return route.fulfill({json:{url:photo}});
      if(url.pathname===photo)return route.fulfill({path:path.join(__dirname,'../app/mark-192.png')});
      if(req.method()==='PUT'){
        const data=req.postDataJSON();
        assert.equal(data.rev,rev);
        if(url.pathname==='/api/draft')draft=data.draft;
        else{
          assert.equal(url.pathname,'/api/journal');
          if(fail)return route.fulfill({status:503,json:{error:'Try again'}});
          db=data.db;
          if(data.clear)draft=null;
        }
        return route.fulfill({json:{rev:++rev}});
      }
      if(url.pathname==='/api/journal')return route.fulfill({json:{editor:true,db:{...db,rev},draft}});
      const file=url.pathname==='/workbench'?'index.html':path.basename(url.pathname);
      return route.fulfill({path:path.join(__dirname,'../app',file)});
    });
    const action=id=>p.click('#sheet [data-act='+id+']');
    const next=async text=>{
      await action('saveNext');
      await p.waitForSelector('#continuationNotice');
      await p.waitForSelector('#sheet .context:has-text("'+text+'")');
      assert.equal(await p.locator('#photo img').count(),0);
      assert.equal(await p.inputValue('#logNote'),'');
      assert.equal(await p.locator('#sheet [data-act=undo]').count(),1);
      assert.equal(draft,null);
    };
    const models=()=>db.units[0].models;
    await p.goto(origin+'/workbench?unit='+u.id+'&stage=basecoats');
    await p.click('.variantStep>summary');
    await p.click('[data-act=logRow][data-v="0:0"]');
    await p.fill('#logNote','First coat');
    await p.setInputFiles('#photoInput',path.join(__dirname,'../app/mark-192.png'));
    await p.waitForSelector('#photo img');
    fail=true;
    await action('saveNext');
    await p.waitForSelector('#err:has-text("Try again")');
    assert.equal(await p.inputValue('#logNote'),'First coat');
    assert.equal(await p.locator('#continuationNotice').count(),0);
    assert.equal(models()[0].steps[0].done,undefined);
    fail=false;
    await next('Upper coat');
    assert.match(await p.innerText('#sheet .context'),/Grey/);
    assert.match(await p.innerText('#sheet .context'),/Model 1, Model 3/);
    assert.ok(models()[0].steps[0].done.photo);
    // A read-only continuation does not autosave a blank draft. Editing resumes normally.
    await p.fill('#logNote','Second coat');
    await p.waitForSelector('#draftStatus:has-text("Private draft saved")');
    const otherStage=new URL(p.url());
    otherStage.searchParams.set('stage','priming');
    await p.goto(otherStage.href);
    await p.click('[data-act=draft]');
    assert.equal(await p.inputValue('#logNote'),'Second coat');
    await next('Drybrush');
    assert.equal(new URL(p.url()).searchParams.get('stage'),'basecoats');
    await p.fill('#logNote','Third coat');
    await next('New entry');
    assert.equal(await p.inputValue('#logPartChoice'),'Fur');
    assert.match(await p.innerText('#variantPicker'),/Grey/);
    assert.deepEqual(models().map(m=>m.steps.filter(s=>s.done).length),[3,0,3]);
    await action('close');
    await p.click('.variantStep>summary');
    await p.click('[data-act=logRow][aria-label*="White"]');
    await p.fill('#logNote','One coat');
    await next('New entry');
    assert.match(await p.innerText('#variantPicker'),/White/);
    assert.deepEqual(models().map(m=>m.steps.filter(s=>s.done).length),[3,1,3]);
    await action('undo');
    await p.waitForSelector('#sheet',{state:'hidden'});
    assert.equal(models()[1].steps[0].done,undefined);
    await p.click('.variantStep>summary');
    await p.click('[data-act=logRow][aria-label*="White"]');
    await p.fill('#logNote','White in one coat');
    await action('complete');
    await p.waitForSelector('#sheet',{state:'hidden'});
    assert.deepEqual(models().map(m=>m.steps.filter(s=>s.done).length),[3,1,3]);
    // A free entry with a single chosen scheme must not expand to the unit.
    await p.click('[data-act=log]');
    await p.click('#sheet .partPicker summary');
    await p.selectOption('#logPartChoice','Fur');
    await p.selectOption('#logScheme','1');
    await p.fill('#logNote','White touch-up');
    await next('New entry');
    assert.equal(await p.inputValue('#logPartChoice'),'Fur');
    assert.match(await p.innerText('#sheet .context'),/Model 2/);
    assert.match(await p.innerText('#variantPicker'),/White/);
    assert.deepEqual(models().map(m=>m.steps.filter(s=>s.done).length),[3,2,3]);
    assert.equal(await p.evaluate(()=>document.querySelector('#sheet').scrollTop),0);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
(async()=>{await run(true);await run(false);console.log('Continue, stop, interruption and undo passed')})()
  .catch(e=>{console.error(e);process.exitCode=1});
