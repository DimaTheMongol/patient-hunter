'use strict';
// One shared synthetic journal. The browser receives only intercepted requests.
const {webkit,chromium,devices}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
const D=require('../app/core'),L=require('../app/storage');
const origin='https://journal.invalid',code='4006381333931',name='Khorne Red',target='Fenrisian Grey';
async function run(){
  const phone=await webkit.launch(),desktop=await chromium.launch({channel:'chrome'});
  let db=D.fresh(),rev=1;
  const errors=[],pot={...D.paint(name,'Half'),label:'Desk',used:D.now()};
  const spare=D.paint(name,'Sealed');
  db.pots.push(pot,spare);
  D.rememberPaint(db,code,name);
  async function connect(browser,editor){
    const p=await browser.newPage(browser===phone?devices['iPhone 13']:{});
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url());
      if(url.origin!==origin)return r.abort();
      if(url.pathname==='/api/journal'){
        if(req.method()==='GET')return r.fulfill({json:{db:{...db,rev},editor,draft:null}});
        assert.ok(editor);
        const update=req.postDataJSON();
        assert.equal(update.rev,rev);
        db=L.validate(update.db,D);
        return r.fulfill({json:{rev:++rev}});
      }
      if(req.method()!=='GET')return r.abort();
      const file=url.pathname==='/paint-rack'?'index.html':path.basename(url.pathname);
      return r.fulfill({path:path.join(__dirname,'../app',file)});
    });
    await p.goto(origin+'/paint-rack');
    return p;
  }
  try{
    const p=await connect(phone,true),reader=await connect(desktop,false);
    const open='[data-act=pot][data-v="'+name+'"]';
    await reader.click(open);
    assert.equal(await reader.locator('[data-act=correctPot]').count(),0);
    assert.equal(await reader.locator('#potQuantity').count(),0);
    await p.click(open);
    const edit='[data-act=correctPot][data-v="'+pot.id+'"]';
    await p.locator('[data-potlabel]').first().fill('Shelf');
    await p.click(edit);
    assert.match(await p.innerText('#err'),/Save your pot edits/);
    await p.locator('[data-potlabel]').first().fill('Desk');
    await p.click(edit);
    await p.fill('#paintQuery',target);
    await p.click('[data-act=replacePot][data-v="'+target+'"]');
    assert.equal(await p.isChecked('[data-correct-code]'),false);
    assert.match(await p.innerText('#sheet'),/No pot recorded/);
    await p.check('[data-correct-code]');
    assert.equal(rev,1);
    const confirm='[data-act=confirmPotCorrection]';
    await p.click(confirm);
    await p.waitForSelector('#sheet',{state:'hidden'});
    assert.equal(db.paintCodes[code],target);
    assert.deepEqual(db.pots,[{...pot,name:target},spare]);
    await reader.reload();
    await reader.click('[data-act=pot][data-v="'+target+'"]');
    assert.match(await reader.innerText('#sheet'),/Desk/);
    await p.click('footer [data-act=undo]');
    await p.waitForSelector('footer [data-act=undo]',{state:'detached'});
    assert.equal(db.paintCodes[code],name);
    assert.deepEqual(db.pots,[pot,spare]);
    await p.click(open);
    await p.click(edit);
    await p.click('[data-act=removePot]');
    await p.click(confirm);
    await p.waitForSelector('#sheet',{state:'hidden'});
    assert.deepEqual(db.pots,[spare]);
    assert.equal(db.paintCodes[code],name);
    await reader.reload();
    await reader.click(open);
    assert.doesNotMatch(await reader.innerText('#sheet'),/Desk/);
    // Adding a colour starts at one. Existing colours must not gain pots on edit.
    await p.setViewportSize({width:320,height:568});
    await p.click('[data-act=addPot]');
    await p.fill('#paintQuery',target);
    await p.click('[data-act=choosePaint][data-v="'+target+'"]');
    const quantity=p.locator('#potQuantity'),decrease=p.locator('.potCounter [data-step="-1"]'),
      increase=p.locator('.potCounter [data-step="1"]');
    assert.equal(await quantity.evaluate(el=>el.tagName),'SELECT');
    assert.equal(await quantity.inputValue(),'1');
    assert.ok(await decrease.isDisabled());
    assert.equal(await p.inputValue('#plusPot'),'Check');
    assert.ok(await p.evaluate(()=>document.querySelector('#sheet').scrollWidth<=innerWidth&&
      [...document.querySelectorAll('.potCounter>*')].every(el=>el.offsetWidth>=44&&el.offsetHeight>=44)));
    await p.tap('[data-preset="2"]');
    assert.equal(await quantity.inputValue(),'2');
    assert.equal(await p.getAttribute('[data-preset="2"]','aria-pressed'),'true');
    await increase.tap();
    assert.equal(await quantity.inputValue(),'3');
    await quantity.selectOption('100');
    assert.ok(await increase.isDisabled());
    await decrease.tap();
    assert.equal(await quantity.inputValue(),'99');
    await p.tap('[data-preset="2"]');
    assert.equal(await p.innerText('#potTotal'),'0 on rack · 2 after saving');
    await p.tap('[data-act=savePots]');
    await p.waitForSelector('#sheet',{state:'hidden'});
    assert.deepEqual(D.stock(db,target).pots.map(pot=>pot.status),['Check','Check']);
    await p.click('[data-act=pot][data-v="'+target+'"]');
    assert.equal(await quantity.inputValue(),'0');
    assert.ok(await decrease.isDisabled());
    await p.tap('[data-preset="1"]');
    assert.equal(await p.innerText('#potTotal'),'2 on rack · 3 after saving');
    await p.selectOption('#plusPot','Sealed');
    await p.tap('[data-act=savePots]');
    await p.waitForSelector('#sheet',{state:'hidden'});
    assert.deepEqual(D.stock(db,target).pots.map(pot=>pot.status),['Check','Check','Sealed']);
    assert.deepEqual(D.stock(db,name).pots,[spare]);
    for(const n of ['Carroburg Crimson','Sigvald Burgundy','Militarum Green','Aeldari Emerald'])db.pots.push(D.paint(n));
    await p.reload();
    const visible=()=>p.locator('#potlist .potrow').evaluateAll(rows=>rows.map(r=>r.dataset.v).sort());
    await p.click('[data-act=toggleFilters]');
    await p.selectOption('[data-rack=colour]','Red');
    assert.deepEqual(await visible(),['Carroburg Crimson','Khorne Red','Sigvald Burgundy']);
    await p.selectOption('[data-rack=type]','Contrast');
    await p.reload();
    await p.waitForSelector('#potlist .potrow');
    assert.deepEqual(await visible(),['Sigvald Burgundy']);
    await p.click('[data-act=clearRack]');
    for(const query of ['29-24','99189960110','5011921120819']){
      await p.fill('#rackSearch',query);
      assert.deepEqual(await visible(),['Militarum Green']);
    }
    assert.deepEqual(errors,[]);
    console.log('Pot quantities, review, correction, reader refresh, undo and removal passed.');
  }finally{await phone.close();await desktop.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
