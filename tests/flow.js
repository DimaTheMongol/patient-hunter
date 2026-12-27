'use strict';
const {chromium,webkit,devices}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const root=process.env.PH_QA || 'test-output';
fs.mkdirSync(root,{recursive:true});
const url=pathToFileURL(path.resolve('output/Patient Hunter.html')).href;
async function test(mobile){
  const mode=mobile?'ios':'chrome',errors=[];
  const browser=await (mobile?webkit:chromium).launch(mobile?{}:{channel:'chrome'});
  const context=await browser.newContext({...mobile?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1280,height:940}},acceptDownloads:true});
  // On Windows, WebKit's offline switch blocks even file:// navigation.
  // Block all network routes explicitly and also allow only the remote model reference in the request log.
  await context.route(/^https?:/,route=>route.abort());
  if (!mobile) await context.setOffline(true);
  let page;
  async function open(){
    page=await context.newPage();page.setDefaultTimeout(3600);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith('https://assets.warhammer-community.com/'))errors.push(r.url())});
    await page.goto(url);await page.waitForSelector('[data-act=space]');
  }
  const snap=n=>page.screenshot({path:path.join(root,mode+'-'+n+'.png')});
  const act=(a,v)=>page.locator('[data-act="'+a+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
  const dialog=a=>page.locator('dialog [data-act="'+a+'"]').first().click();
  const fill=(id,s)=>page.locator('#'+id).fill(s);
  const state=()=>page.evaluate(()=>db);
  const wait=async()=>{await page.locator('dialog').waitFor({state:'hidden'});await page.waitForTimeout(90)};
  try{
    await open();
    await snap('start');
    const initialState=await state();
    // Exercise both entry points without sending a test issue to GitHub.
    await act('settings');await dialog('issues');
    await page.locator('#issueForm [value=Idea]').check();
    await page.fill('#issueForm [name=summary]','Record a primer & colour');
    await page.fill('#issueForm textarea','Add a primer choice before the first coat.');
    await snap('issue');
    await dialog('close');await wait();await act('issues');
    assert.equal(await page.inputValue('#issueForm [name=summary]'),'Record a primer & colour');
    assert.ok(await page.isChecked('#issueForm [value=Idea]'));
    const request=context.waitForEvent('request',{predicate:r=>r.url().startsWith('https://github.com/'),timeout:5000});
    await page.click('#sendIssue');
    const dest=new URL((await request).url());
    assert.equal(dest.pathname,'/DimaTheMongol/patient-hunter/issues/new');
    assert.equal(dest.searchParams.get('title'),'[Idea] Record a primer & colour');
    assert.equal(dest.searchParams.get('labels'),'enhancement');
    assert.equal(dest.searchParams.get('body'),'**Area** · Workbench\n\nAdd a primer choice before the first coat.');
    await page.click('#clearIssueDraft');
    assert.equal(await page.inputValue('#issueForm textarea'),'');
    await dialog('close');await wait();
    assert.deepEqual(await state(),initialState);
    await page.evaluate(()=>window.scrollTo(0,0));
    const initialSwatch=await page.locator('.step .daub').first().evaluate(el=>getComputedStyle(el).backgroundColor);
    for(const theme of ['halo','night','sacea']){
      await act('display');await act('theme',theme);await wait();
      await page.reload();await page.waitForSelector('.step');
      assert.equal(await page.locator('html').getAttribute('data-display'),theme);
      assert.deepEqual(await state(),initialState);
      assert.equal(await page.locator('.step .daub').first().evaluate(el=>getComputedStyle(el).backgroundColor),initialSwatch);
    }
    await act('log');await fill('logNote','First coat. Next use Khorne Red.');
    await page.setInputFiles('#photoInput',path.resolve('app/mark-192.png'));
    await page.waitForSelector('#photo img');
    await page.waitForTimeout(160);
    await snap('log');
    await page.close();await open();
    await act('display');await act('theme','halo');await wait();
    await act('draft');
    assert.equal(await page.locator('#logNote').inputValue(),'First coat. Next use Khorne Red.');
    assert.equal(await page.locator('#photo img').count(),1);
    await act('complete');await wait();
    const a=await state();
    assert.equal(a.units[0].models[0].steps[0].done.paints.join(),'Eshin Grey');
    assert.ok(!a.units[0].models[1].steps[0].done);
    assert.equal(a.pots.find(p=>p.name==='Khorne Red').used,'');
    assert.equal(Object.keys(a.photos).length,1);
    await snap('saved');
    await act('finish','Wolf fur');await snap('fur');await act('close');await wait();
    await act('finish','Boots');
    await page.check('input[value="Black leather"]');await act('applyFinish');await wait();
    assert.equal((await state()).units[0].models[0].choices.Boots,'Black leather');
    assert.equal((await state()).units[0].models[1].choices.Boots,'Brown leather');
    await act('undo');await wait();
    assert.equal((await state()).units[0].models[0].choices.Boots,'Brown leather');
    await act('pass','Washes');await act('batch');
    await page.check('[data-row="1"]');await page.check('[data-row="3"]');
    await act('batchLog');await fill('logNote','One thin wash');await act('complete');await wait();
    assert.equal(await page.locator('.step.done').count(),2);
    await act('pass','Basing');assert.equal(await page.locator('.step').count(),5);
    await act('logRow','3');await act('complete');await wait();
    await act('history');assert.equal(await page.locator('.history').count(),3);
    assert.match(await page.locator('.history').first().innerText(),/Place tufts/);
    await act('close');await wait();await act('pass','Basecoats');
    assert.equal(await page.locator('.step.done').count(),1);
    await act('pickUnit');await page.locator('dialog [data-act=pick]').last().click();await wait();
    await act('pass','Highlights');
    await act('insert');await page.selectOption('#target',{index:1});await act('example');await act('addSteps');await wait();
    await act('log');await act('complete');await wait();
    await page.reload();await page.waitForSelector('.current');
    assert.match(await page.locator('.current').innerText(),/Pick out the ears/);
    await act('log');await act('complete');await wait();
    assert.match(await page.locator('.current').innerText(),/Highlight the skin/);
    await act('space');await act('switch','own');await wait();
    await act('newUnit');await fill('name','Test riders');await fill('count','3');await page.selectOption('#template','wolf');await act('create');await wait();
    await act('tab','rack');await act('import');await act('demoPaste');await act('preview');
    await page.selectOption('#bulk','Open');await act('importSave');await wait();
    await act('import');await act('demoPaste');await act('preview');await act('importSave');await wait();
    assert.equal((await state()).pots.length,4);
    await act('tab','bench');
    await act('pass','Basecoats');await act('free');await fill('logNote','Shaded with Agrax Earthshade. That pot is nearly empty. Next use Khorne Red.');
    await page.setInputFiles('#photoInput',path.resolve('app/mark-192.png'));
    await page.waitForSelector('#photo img');
    await act('complete');await wait();
    let db=await state();
    assert.equal(Object.keys(db.photos).length,1);
    assert.equal(new Set(db.units[0].models.map(m=>m.steps[0].done.photo)).size,1);
    assert.equal(db.pots.find(p=>p.name==='Agrax Earthshade').status,'Low');
    assert.equal(db.pots.find(p=>p.name==='Khorne Red').used,'');
    await act('settings');await snap('backup');
    const download=page.waitForEvent('download',{timeout:4000});await act('backup');
    const dl=await download;const file=path.join(root,mode+'-test.json');await dl.saveAs(file);
    assert.equal(JSON.parse(fs.readFileSync(file)).db.units.length,1);
    await act('restore');await page.setInputFiles('#restore',file);await act('replace');await wait();
    await page.reload();await page.waitForSelector('[data-act=space]');
    assert.equal((await state()).units[0].name,'Test riders');
    assert.equal(Object.keys((await state()).photos).length,1);
    await page.locator('.step.done .thumb').first().waitFor();
    assert.ok(await page.locator('.step.done .thumb').first().evaluate(im=>im.naturalWidth>0));
    assert.deepEqual(errors,[]);
    console.log(mode,'offline browser flow passed');
  } catch(err){console.error(errors);await snap('error').catch(()=>{});throw err}
  finally{await browser.close()}
}
(async()=>{for(const mobile of [true,false])await test(mobile)})().catch(e=>{console.error(e);process.exitCode=1});

