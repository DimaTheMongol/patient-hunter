'use strict';
// Route every request to synthetic fixtures or local app files.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const D=require('../app/core');
const origin='https://journal.invalid';
async function run(phone){
  const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
  try{
    const page=await browser.newPage(phone?devices['iPhone 13']:{});
    page.setDefaultTimeout(4500);
    const errors=[],paint='Khorne Red';
    let db=D.fresh(),draft=null;
    const unit=D.unit('Test squad',2);
    db.units.push(unit);D.focus(db,unit);
    D.insert(unit.models,[{part:'Primer',pass:'Priming',title:'Undercoat',detail:'',paints:[]}],'Priming');
    D.finishLog(db,{ids:[unit.models[0].id],keys:[unit.models[0].steps[0].id],part:'Primer',pass:'Priming',
      title:'Undercoat',note:'First model',next:'',uses:[{name:paint}]});
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.startsWith('/api/')){
        if(req.method()==='GET')return route.fulfill({json:{editor:true,db,draft}});
        const data=req.postDataJSON();
        assert.equal(data.rev,db.rev);
        if(url.pathname==='/api/journal'){
          db=data.db;
          if(data.clear)draft=null;
        }else draft=data.draft;
        return route.fulfill({json:{rev:++db.rev}});
      }
      const file=url.pathname==='/workbench'?'index.html':path.basename(url.pathname);
      return route.fulfill({path:path.join(__dirname,'../app',file)});
    });
    const click=action=>page.click('[data-act="'+action+'"]');
    const closed=()=>page.waitForSelector('#sheet[open]',{state:'hidden'});
    const discard=async()=>{await click('discard');await click('discardNow');await closed()};
    const pot=()=>page.inputValue('#uses [data-pot]');
    const scan=async()=>{
      await page.click('[data-act=scan][data-v=log]');
      await page.fill('#barcodeNumber','5011921026210');
      await page.click('[data-scan=check]');
      await page.click('[data-scan=confirm]');
    };
    const load=async(...states)=>{
      db.pots=states.map(status=>D.paint(paint,status));
      await page.goto(origin+'/workbench?stage=priming');
      await page.waitForSelector('[data-act=log]');
    };
    await load('Sealed');
    const before=structuredClone(db.pots);
    for(const mode of ['picker','plan','scan','note']){
      if(mode==='plan'){
        await page.click('.step summary');await click('logRow');
      }else{
        await click('log');
        if(mode==='scan')await scan();
        if(mode==='note')await page.fill('#logNote',paint);
        if(mode==='picker'){
          await click('findPaint');await page.click('[data-act=choosePaint][data-v="Khorne Red"]');
        }
      }
      assert.equal(await pot(),before[0].id,mode);
      assert.equal(await page.inputValue('[data-condition]'),'Fresh');
      assert.match(await page.innerText('.useAdvice'),/Pot 1.*Nearly full/);
      if(mode!=='note'){await discard();assert.deepEqual(db.pots,before)}
    }
    await click('complete');await closed();
    assert.equal(db.pots[0].status,'Fresh');
    assert.ok(db.pots[0].used);assert.equal(db.pots[0].checked,db.pots[0].used);
    await page.click('footer [data-act=undo]');await page.waitForSelector('footer [data-act=undo]',{state:'detached'});
    assert.deepEqual(db.pots,before);
    await load('Dry','Away','Empty','Expired','Check');
    await click('log');await page.fill('#logNote',paint);
    assert.equal(await pot(),db.pots[4].id);
    assert.equal(await page.inputValue('[data-condition]'),'Check');
    await page.selectOption('[data-pot]','');await scan();
    assert.equal(await pot(),'');
    const borrowed=structuredClone(db.pots);
    await click('complete');await closed();assert.deepEqual(db.pots,borrowed);
    for(const states of [['Open','Sealed'],['Check','Half'],['Dry','Away','Empty','Expired']]){
      await load(...states);await click('log');await page.fill('#logNote',paint);
      assert.equal(await pot(),'');await discard();
    }
    await load('Empty','Dry','Half');await click('log');await page.fill('#logNote',paint);
    assert.equal(await pot(),db.pots[2].id);
    await page.selectOption('[data-condition]','Low');
    assert.match(await page.innerText('.useAdvice'),/Pot 3.*Running low/);
    await click('complete');await closed();
    assert.deepEqual(db.pots.map(p=>p.status),['Empty','Dry','Low']);
    assert.deepEqual(db.pots.map(p=>!!p.used),[false,false,true]);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
(async()=>{await run(true);await run(false);console.log('Pot selection and stock update checks passed')})()
  .catch(e=>{console.error(e);process.exitCode=1});
