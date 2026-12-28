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
    const filters=p.locator('[data-act=toggleFilters]');
    const expand=async()=>{
      assert.equal(await filters.getAttribute('aria-expanded'),'false');
      assert.equal(await p.locator('#filterPanel').isVisible(),false);
      await filters.click();
      assert.equal(await p.locator('#filterPanel').isVisible(),true);
    };
    await p.click('[data-act=display]');
    await p.click('[data-act=theme][data-v=mooncap]');
    await p.reload();await p.waitForSelector('body[data-access=reader]');
    assert.equal(await p.locator('html').getAttribute('data-display'),'mooncap');
    await p.waitForSelector('.rackgrid .potrow');
    await p.evaluate(()=>document.fonts.ready);
    await p.screenshot({path:path.join(root,(mobile?'phone':'desktop')+'-tiles.png')});
    for(const width of mobile?[320,353,360,375,390,412,425,430]:[700,768,1024,1330]){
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
    await expand();await p.fill('#rackSearch','red');await p.selectOption('[data-rack=maker]','Games Workshop');
    await filters.click();
    assert.equal(await filters.innerText(),'Filters (1)');
    const rack=p.url();
    await p.reload();assert.equal(await p.inputValue('#rackSearch'),'red');
    await nav('units');await p.click('[data-v=list]');await expand();await p.selectOption('[data-facet=tag]','mounted');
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
    // Exercise the grouped roster using a local journal with two games and different base shapes.
    const army={game:'The Old World',faction:'Ravening Hordes',army:'Orc & Goblin Tribes',tribe:'Purple Sunz'};
    const riders=D.unit('Goblin Wolf Riders',10,{...army,loreName:'Spear Riders',formation:{base:'25×50 mm rectangle',widths:[5,5]}});
    riders.models.forEach((m,i)=>m.stage=i<3?'Painted':'Primed');
    riders.models[1].specialRole='Musician';
    const boss=D.unit('Warboss',1,{game:'40K',army:'Orks',faction:'Xenos',loreName:'Dimz',tribe:'Shiny Klawz',
      character:true,characterType:'Warlord',formation:{base:'50 mm round',widths:[1]}});
    db.units=[riders,D.unit('Goblin Mob',20,army),boss];D.focus(db,riders);
    await open('/collection');
    assert.equal(await p.locator('.rosterGame').count(),2);
    assert.match(await p.innerText('.rosterTotal'),/3 units · 31 models · 10% complete/);
    assert.deepEqual(await p.locator('.rosterGame').evaluateAll(gs=>gs.map(g=>g.querySelectorAll('.rosterRow').length)),[2,1]);
    assert.match(await p.innerText('.armyProgress'),/3 \/ 30 · 10%/);
    assert.match(await p.locator('.rosterGame').last().innerText(),/Dimz/);
    const named=p.locator('[data-unit="'+riders.id+'"]');
    const unnamed=p.locator('[data-unit="'+db.units[1].id+'"]');
    assert.equal(await named.locator('.rosterName strong').innerText(),'Spear Riders');
    assert.equal(await named.locator('.rosterName > strong:first-child + small').textContent(),'Goblin Wolf Riders');
    assert.equal(await unnamed.locator('.rosterName strong').innerText(),'Unnamed unit');
    assert.equal(await unnamed.locator('.rosterName > strong:first-child + small').textContent(),'Goblin Mob');
    assert.match(await p.locator('.rosterName .characterBadge').innerText(),/Warlord/);
    assert.equal(await named.locator('.rosterRow').getAttribute('title'),'Spear Riders · Goblin Wolf Riders');
    assert.equal(await named.locator('.cardTitle').count(),1);
    assert.equal(await named.locator('.unitCard').textContent(),'Workbench');
    for(const width of mobile?[320,390]:[768,1190]){
      await p.setViewportSize({width,height:880});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.equal(new Set(await p.locator('.rosterRow').evaluateAll(rs=>rs.map(r=>r.offsetHeight))).size,1);
    }
    await p.screenshot({fullPage:true,path:path.join(root,(mobile?'phone':'desktop')+'-roster.png')});
    await p.click('.stageKey summary');
    assert.deepEqual(await p.locator('.stageKey li').allTextContents(),D.stages);
    const swatches=await p.locator('.stageKey li i').evaluateAll(items=>items.map(i=>i.style.backgroundColor));
    assert.equal(new Set(swatches).size,D.stages.length);
    for(const stage of ['Primed','Painted','Unpainted']){
      const chip=p.locator('.rosterStats .rankStages span').filter({hasText:new RegExp(' '+stage+'$')}).first();
      assert.equal(await chip.locator('i').evaluate(i=>i.style.backgroundColor),swatches[D.stages.indexOf(stage)]);
    }
    await p.locator('.stageKey').screenshot({path:path.join(root,(mobile?'phone':'desktop')+'-key.png')});
    await p.click('[data-v=list]');await p.waitForSelector('.stageKey[open] li');
    assert.equal(await named.locator('.cardTitle').innerText(),'Spear Riders');
    assert.equal(await named.locator('.unitCard .grow > strong:first-child + small').textContent(),'Goblin Wolf Riders');
    assert.doesNotMatch(await unnamed.locator('.unitCard').textContent(),/Orc & Goblin Tribes/);
    await p.click('[data-v=formations]');await p.click('.stageKey summary');
    await p.locator('.rosterGame>summary').first().click();
    await p.locator('.rosterRow').last().click();
    await p.waitForURL(url=>url.searchParams.has('closed')&&url.searchParams.has('open'));
    await p.reload();await p.waitForSelector('.formationCard[open] .baseCell.round');
    assert.equal(await p.locator('.rosterGame[open]').count(),1);
    await p.click('[data-fold-roster]');await p.waitForSelector('[data-fold-roster]:has-text("Expand all")');
    await p.click('[data-fold-roster]');await p.waitForSelector('[data-fold-roster]:has-text("Collapse all")');
    assert.equal(await p.locator('.rosterGame[open] .rosterArmy[open]').count(),2);
    await expand();await p.selectOption('[data-facet=game]','40K');
    assert.equal(await p.locator('.rosterRow').count(),1);
    await nav('units');await p.click('[data-v=list]');
    assert.equal(await p.locator('.modelrow').count(),1);
    await p.click('[data-act=resetFilters]');
    await p.fill('#collectionQuery','Warhammer 40,000');
    await p.selectOption('[data-facet=army]','Orks');
    await p.selectOption('[data-facet=tag]','Warlord');
    assert.deepEqual(await p.locator('.modelrow [data-act=single]').evaluateAll(xs=>xs.map(x=>x.dataset.v)),[boss.models[0].id]);
    const roleUrl=p.url();
    await p.reload();await p.waitForSelector('.modelrow');
    assert.equal(p.url(),roleUrl);
    await p.click('[data-v=formations]');
    assert.deepEqual(await p.locator('.baseCell:enabled').evaluateAll(xs=>xs.map(x=>x.dataset.model)),[boss.models[0].id]);
    await p.goBack();await p.waitForSelector('.modelrow');
    assert.equal(p.url(),roleUrl);
    assert.equal(await p.inputValue('[data-facet=tag]'),'Warlord');
    await p.click('[data-act=resetFilters]');
    assert.equal(await p.locator('.modelrow').count(),31);
    await expand();await p.selectOption('[data-facet=tag]','Musician');
    assert.equal(await p.locator('.modelrow [data-act=single]').getAttribute('data-v'),riders.models[1].id);
    // A role filter narrows a unit. An individual army override splits that
    // same unit into distinct rows even without an active filter.
    const peer=D.unit(riders.name,2,army);
    db.units.push(peer);
    riders.models[2].army='Other army';
    riders.models[4].army='Other army';
    const selected=async models=>{
      await p.waitForSelector('[data-act=select]');
      const q=new URL(p.url()).searchParams;
      assert.equal(q.get('unit'),riders.id);
      assert.equal(q.get('models'),models?models.map(m=>m.id).join(','):null);
    };
    for(const listView of [false,true]){
      const route='/collection?'+(listView?'view=list&':'');
      await open(route+'q=%23musician');
      if(!listView)await p.click('.rosterRow');
      assert.match(await p.innerText('.cardHead .unitCard'),/1 of 10 models/i);
      await p.click('.cardHead .unitCard');await selected([riders.models[1]]);
      await nav('units');
      await p.getByRole('button',{name:'Open whole unit · 10 models'}).click();
      await selected(null);
      await open(route);
      const other=p.locator('.rosterArmy').filter({hasText:'Other army'});
      if(!listView)await other.locator('.rosterRow').click();
      await other.locator('.cardHead .unitCard').click();
      await selected([riders.models[2],riders.models[4]]);
    }
    // Apply a completion to the exact scope passed by the card, with no server writes.
    D.focus(db,riders,new URL(p.url()).searchParams.get('models').split(','));
    D.finishLog(db,{ids:db.selection,part:'Boots',pass:'Basecoats',title:'Leather',note:'Brown',next:'',uses:[]});
    D.syncUnits(db);
    assert.deepEqual(db.units.flatMap(v=>v.models.filter(m=>m.steps.some(s=>s.done)).map(m=>m.id)),db.selection);
    assert.equal(peer.models.some(m=>m.steps.length),false);
    db.units=[u];D.focus(db,u);
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
}
(async()=>{await check(true);await check(false)})().catch(e=>{console.error(e);process.exitCode=1});
