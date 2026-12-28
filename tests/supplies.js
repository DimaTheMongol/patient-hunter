'use strict';
// Synthetic read-only journal, including a simulated clipboard failure on iPhone.
const {chromium,webkit,devices}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const D=require('../app/core');
async function run(phone){
  const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
  try{
    const p=await browser.newPage(phone?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1280,height:900}});
    p.setDefaultTimeout(4500);
    const db=D.fresh(),u=D.unit('Goblin Wolf Riders',2);
    db.units.push(u);D.focus(db,u);
    D.finishLog(db,{ids:db.selection,pass:'Priming',part:'Primer',title:'Prime',uses:[{name:'Borrowed white',pot:''}],note:'Two passes',next:''});
    D.insert(u.models,[{pass:'Basecoats',part:'Fur',title:'Undercoat',paints:['Khorne Red','Grey'],detail:''},
      {pass:'Basing',part:'Base',title:'Add tufts',paints:[],detail:''}]);
    D.addPots(db,'Grey','Sealed',1);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(fail=>{
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
        if(fail)throw Error('No permission');
        window.copied=value;
      }}});
    },phone);
    await p.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url());
      if(url.origin!=='https://journal.invalid'||req.method()!=='GET'){
        errors.push(req.method()+' '+url.pathname);
        return r.abort();
      }
      if(url.pathname==='/api/journal')return r.fulfill({json:{editor:!phone,draft:null,db}});
      return r.fulfill({path:path.join(__dirname,'../app',path.basename(url.pathname)||'index.html')});
    });
    await p.goto('https://journal.invalid/');
    assert.deepEqual(errors,[]);
    await p.click('nav [data-v=bench]');
    await p.click('[data-act=projectSupplies]');
    const report=p.locator('#supplyReport');
    assert.match(await report.innerText(),/Materials unknown/);
    assert.match(await report.innerText(),/Ready/);
    assert.doesNotMatch(await report.innerText(),/Borrowed white/);
    await p.check('#supplyExceptions');
    assert.doesNotMatch(await report.innerText(),/Ready/);
    await p.selectOption('#supplyScope','repeat');
    assert.match(await report.innerText(),/Borrowed white/);
    await report.getByText('Khorne Red',{exact:true}).click();
    assert.match(await report.innerText(),/Basecoats · Fur · Undercoat/);
    await p.click('#copySupplies');
    if(phone)await p.waitForSelector('#supplyPreview[open]');
    else await p.waitForSelector('#copySupplies:has-text("copied")');
    const copied=phone?await p.inputValue('#supplyPreview textarea'):await p.evaluate(()=>window.copied);
    assert.match(copied,/Khorne Red/);
    assert.match(copied,/Borrowed white/);
    assert.doesNotMatch(copied,/Grey/);
    assert.ok(await p.locator('#sheet').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.deepEqual(errors,[]);
    console.log(phone?'WebKit':'Chrome','project supplies and shopping list passed');
  }finally{await browser.close()}
}
(async()=>{await run(true);await run(false)})().catch(e=>{console.error(e);process.exitCode=1});
