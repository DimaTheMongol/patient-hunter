'use strict';
// Exercise the local Worker routes with a read-only, in-memory journal.
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const D=require('../app/core');
const origin='https://127.0.0.1:8794';
const root=process.env.PH_QA||'test-output';
fs.mkdirSync(root,{recursive:true});
const db=D.fresh(),u=D.unit('Wolf riders',5,{army:'Goblins',tags:['mounted']});
db.units.push(u);D.focus(db,u);
const list=D.catalogue(vm.runInNewContext(fs.readFileSync('app/paints.js','utf8')+';paintSource'));
for(const range of ['Base','Contrast','Surface Primer','Tone Pro']){
  list.filter(p=>p.range===range).slice(0,18).forEach((p,i)=>{
    db.pots.push(D.paint(p.name,['Fresh','Half','Low','Empty','Dry','Open','Sealed','Check','Away'][i%9]));
    if(i===4)D.addPots(db,p.name,'Fresh',2);
  });
}
async function check(mobile){
  const b=await (mobile?webkit:chromium).launch(mobile?{}:{channel:'chrome'});
  try{
    const p=await b.newPage({ignoreHTTPSErrors:true,...(mobile?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1330,height:900}})});
    p.setDefaultTimeout(6000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/api/**',r=>{
      assert.equal(r.request().method(),'GET');
      return r.fulfill({json:{editor:false,draft:null,db}});
    });
    const open=async route=>{
      const response=await p.goto(origin+route);
      assert.equal(response.status(),200);
      await p.waitForSelector('body[data-access=reader]');
    };
    const nav=key=>p.click('nav [data-v='+key+']');
    await open('/paint-rack');
    await p.waitForSelector('.rackgrid .potrow');
    await p.evaluate(()=>document.fonts.ready);
    await p.screenshot({path:path.join(root,(mobile?'phone':'desktop')+'-tiles.png')});
    for(const width of mobile?[320,360,375,390,412,425,430]:[700,768,1024,1330]){
      await p.setViewportSize({width,height:800});
      const sizes=await p.locator('.rackgrid .potrow').evaluateAll(rows=>({
        dimensions:[...new Set(rows.map(r=>r.offsetWidth+'x'+r.offsetHeight))],
        overflow:rows.filter(r=>r.scrollWidth>r.clientWidth+1||r.scrollHeight>r.clientHeight+1||r.querySelector('.status').scrollWidth>r.querySelector('.status').clientWidth+1).map(r=>r.dataset.v),
        columns:rows.filter(r=>r.offsetTop===rows[0].offsetTop).length
      }));
      assert.equal(sizes.dimensions.length,1,JSON.stringify(sizes));
      assert.deepEqual(sizes.overflow,[],String(width)+'px');
      if(width===390||width===1330)console.log(width,sizes.columns,sizes.dimensions);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    const tileNames=type=>p.locator('.rackGroup[data-type="'+type+'"] .potrow').evaluateAll(rows=>rows.map(r=>r.dataset.v));
    assert.equal(await p.inputValue('#rackSort'),'colour');
    const byColour=await tileNames('Base');
    await p.selectOption('#rackSort','name');
    const az=await tileNames('Base');
    assert.notDeepEqual(az,byColour);
    assert.deepEqual(az,byColour.slice().sort((a,b)=>a.localeCompare(b,'en')));
    await p.click('.rackGroup[data-type=Base] summary');
    await p.waitForURL(/closed=Base/);
    await p.selectOption('#rackSort','hex');
    const hexByName=new Map(list.map(p=>[p.name,parseInt(p.hex.slice(1),16)]));
    for(const type of ['Base','Contrast','Primer','Tone Pro']){
      const values=(await tileNames(type)).map(n=>hexByName.get(n));
      assert.equal(values.length,18);
      assert.deepEqual(values,values.slice().sort((a,b)=>a-b));
    }
    assert.equal(new URL(p.url()).searchParams.get('sort'),'hex');
    await p.evaluate(()=>window.scrollTo(0,350));
    await p.reload();await p.waitForSelector('.rackGroup[data-type=Base]:not([open])');
    assert.equal(await p.inputValue('#rackSort'),'hex');
    await p.waitForFunction(()=>window.scrollY>=340);
    // Click the visible navigation without Playwright first scrolling the header into view.
    for(const key of ['units','rack']){
      const box=await p.locator('nav [data-v='+key+']').boundingBox();
      const x=box.x+box.width/2,y=box.y+box.height/2;
      assert.ok(y>0&&y<800);
      if(mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
      await p.waitForSelector('nav [data-v='+key+'][aria-current=page]');
    }
    assert.ok(await p.evaluate(()=>window.scrollY>=340));
    await p.click('[data-act=clearRack]');
    assert.equal(await p.inputValue('#rackSort'),'hex');
    await p.selectOption('#rackSort','colour');
    assert.deepEqual(await tileNames('Base'),byColour);
    assert.equal(new URL(p.url()).searchParams.has('sort'),false);
    await p.fill('#rackSearch','red');await p.selectOption('[data-rack=maker]','Games Workshop');
    const rack=p.url();
    await p.reload();assert.equal(await p.inputValue('#rackSearch'),'red');
    await nav('units');await p.click('[data-v=list]');await p.selectOption('[data-facet=tag]','mounted');
    const collection=p.url();
    await p.click('[data-act=single]');await p.click('[data-v=Basing]');
    const bench=p.url();
    assert.equal(new URL(bench).searchParams.get('models'),u.models[0].id);
    await p.reload();await p.waitForSelector('.pass.active[data-v=Basing]');
    await nav('rack');assert.equal(p.url(),rack);
    await p.goBack();await p.waitForSelector('.pass.active[data-v=Basing]');
    await p.goForward();await p.waitForSelector('#rackSearch');
    assert.equal(await p.inputValue('[data-rack=maker]'),'Games Workshop');
    await open(collection.slice(origin.length));
    assert.equal(await p.inputValue('[data-facet=tag]'),'mounted');
    assert.equal(await p.locator('.modelrow').count(),5);
    await open('/workbench?unit=unknown&models=invalid&stage=invalid');
    await p.waitForSelector('.pass.active[data-v=Priming]');
    assert.ok(!p.url().includes('unknown'));
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
}
(async()=>{await check(true);await check(false)})().catch(e=>{console.error(e);process.exitCode=1});
