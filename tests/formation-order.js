'use strict';
const {webkit,chromium,devices}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
const D=require('../app/core'),L=require('../app/storage');
async function check(phone){
  const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome',ignoreDefaultArgs:['--hide-scrollbars']});
  try{
    const p=await browser.newPage(phone?{...devices['iPhone 13'],deviceScaleFactor:1}:{});
    p.setDefaultTimeout(5000);
    const errors=[],origin='https://journal.invalid';
    let db=D.fresh(),rev=1;
    const u=D.unit('Goblin Wolf Riders',10,{loreName:'Spear Riders',formation:{widths:[5,5]}});
    db.units.push(u,D.unit('Goblin Mob',10));D.focus(db,u);
    u.models[4].character=true;
    u.models[1].specialRole='Champion';
    u.models[5].stage='Primed';
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url());
      if(url.origin!==origin)return r.abort();
      if(url.pathname==='/api/journal'){
        if(req.method()==='GET')return r.fulfill({json:{db:{...db,rev},editor:true,draft:null}});
        const update=req.postDataJSON();
        assert.equal(update.rev,rev);
        db=L.validate(update.db,D);
        return r.fulfill({json:{rev:++rev}});
      }
      if(req.method()!=='GET')return r.abort();
      const file=url.pathname==='/collection'?'index.html':path.basename(url.pathname);
      return r.fulfill({path:path.join(__dirname,'../app',file)});
    });
    await p.goto(origin+'/collection');
    const card=p.locator('[data-unit="'+u.id+'"]');
    const edit=async()=>{
      if(!await card.evaluate(el=>el.open))await card.locator('summary').first().click();
      await card.locator('[data-act=editRanks]').click();
    };
    const save=async()=>{await p.click('[data-act=saveRanks]');await p.waitForSelector('#arrangeBases',{state:'hidden'})};
    const numbers=()=>p.locator('[data-pos]').evaluateAll(bs=>bs.map(b=>Number(b.textContent)));
    await card.waitFor();
    const badges=await card.locator('.rosterMap .previewBadge').evaluateAll(nodes=>nodes.map(node=>{
      const {width,height}=node.getBoundingClientRect();
      return [node.querySelector('rect').getAttribute('fill'),width,height];
    }));
    assert.deepEqual(badges.map(b=>b[0]).sort(),['var(--gold)','var(--good)']);
    assert.ok(badges[0][1]>0&&badges.every(([,w,h])=>Math.abs(w-h)<.01&&Math.abs(w-badges[0][1])<.01));
    assert.ok(await p.locator('.head .mode').evaluate(el=>{
      const style=getComputedStyle(el);
      return parseFloat(style.paddingLeft)>=8&&style.paddingLeft===style.paddingRight;
    }));
    if(!phone){
      const original=p.viewportSize();
      await p.evaluate(()=>document.fonts.ready);
      const measure=()=>p.evaluate(()=>({
        scrolls:document.documentElement.scrollHeight>innerHeight,
        bounds:['.head','.pageTitle','.rosterGame'].map(selector=>{
          const {left,right}=document.querySelector(selector).getBoundingClientRect();
          return [left,right];
        })
      }));
      for(const [selector,height] of [['.rosterGame>summary',740],['.armyProgress>span:first-child',740],['.rosterRow',1000]]){
        await p.setViewportSize({width:1600,height});
        const control=p.locator(selector).first(),before=await measure();
        await control.click();
        const after=await measure();
        assert.notEqual(before.scrolls,after.scrolls,selector+' must cross the scrollbar threshold');
        assert.deepEqual(after.bounds,before.bounds,selector+' shifted the layout');
        await control.click();
        assert.deepEqual(await measure(),before);
      }
      await p.setViewportSize(original);
    }
    assert.match(await card.locator('.rosterName b').innerText(),/1 character/);
    assert.equal(await p.locator('.formationCard').evaluateAll(cs=>new Set(cs.map(c=>getComputedStyle(c).borderColor)).size),1);
    await edit();
    assert.deepEqual(await numbers(),[6,1,2,3,4,5,7,8,9,10]);
    await p.click('[data-sort=number]');
    assert.deepEqual(await numbers(),[1,2,3,4,5,6,7,8,9,10]);
    await p.click('[data-pos="1"]');
    if(process.env.PH_QA)await p.screenshot({path:path.join(process.env.PH_QA,phone?'position-phone.png':'position-wide.png')});
    await p.click('[data-pos="5"]');
    const expected=[1,6,3,4,5,2,7,8,9,10];
    assert.deepEqual(await numbers(),expected);
    await p.fill('#rankWidth','4');
    assert.equal(await p.locator('.positionRank').count(),3);
    await save();
    assert.deepEqual(db.units[0].formation.order,expected.map(n=>u.models[n-1].id));
    assert.deepEqual(db.units[0].models,u.models);
    await p.reload();await edit();
    assert.deepEqual(await numbers(),expected);
    await p.click('[data-sort=progress]');await save();
    assert.equal(db.units[0].formation.order,undefined);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
check(true).then(()=>check(false)).then(()=>console.log('Formation editor passed on mobile and desktop')).catch(e=>{console.error(e);process.exitCode=1});
