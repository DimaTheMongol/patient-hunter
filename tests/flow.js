'use strict';
// Run only against the local Wrangler fixture. Never seed the real site.
const {chromium,webkit,devices}=require('playwright');
const path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
const root=process.env.PH_QA||'test-output';
fs.mkdirSync(root,{recursive:true});
const url='https://127.0.0.1:8794';
function fetch(address,{headers={},method='GET',body}={}){
  assert.equal(new URL(address).origin,url);
  return new Promise((resolve,reject)=>{
    const req=require('node:https').request(address,{method,headers,rejectUnauthorized:false},res=>{
      const chunks=[];
      res.on('data',chunk=>chunks.push(chunk));
      res.on('end',()=>resolve({status:res.statusCode,ok:res.statusCode===200,
        headers:{get:key=>res.headers[key]?.[0]},json:()=>JSON.parse(Buffer.concat(chunks))}));
    });
    req.on('error',reject);
    req.end(body);
  });
}
const code='local-fixture-only-1234567';
const headers={Origin:url,'X-Journal':'1'};
async function call(p,method='GET',body,cookie=''){
  const r=await fetch(url+'/api/'+p,{method,headers:{...headers,Cookie:cookie},body:typeof body==='string'?body:JSON.stringify(body)});
  return {ok:r.ok,status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
async function run(){
  const auth=await call('session','POST',code);
  assert.equal(auth.status,200);
  const key=auth.cookie, get=async()=> (await call('journal','GET',undefined,key)).body;
  const current=await get();
  const empty=require('../app/core').fresh();
  const put=(rev,db)=>call('journal','PUT',{rev,db,clear:true},key);
  assert.ok((await put(current.db.rev,empty)).ok);
  assert.equal((await put(current.db.rev,empty)).status,409);
  assert.equal((await call('session','POST','bad-code')).status,401);
  assert.equal((await call('journal','PUT',{})).status,403);
  assert.equal((await call('backups')).status,403);
  assert.equal((await fetch(url+'/api/journal',{method:'PUT',headers:{Cookie:key,Origin:'https://example.org'}})).status,403);
  const browsers=[];
  const errors=[];
  async function view(mobile,name){
    const browser=await (mobile?webkit:chromium).launch(mobile?{}:{channel:'chrome'});
    browsers.push(browser);
    const context=await browser.newContext({ignoreHTTPSErrors:true,...(mobile?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1330,height:900}})});
    await context.route('https://github.com/**',r=>r.abort());
    const p=await context.newPage();
    p.setDefaultTimeout(5200);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url))console.log(name,r.status(),r.url())});
    const snap=label=>p.screenshot({path:path.join(root,name+'-'+label+'.png')});
    const act=async (a,v,scope='')=>p.locator(scope+'[data-act="'+a+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
    const noModal=()=>p.waitForSelector('dialog[open]',{state:'hidden'});
    const fill=(id,t)=>p.fill('#'+id,t);
    async function login(){
      await act('access');await fill('ownerCode',code);await p.click('[form=accessForm]');
      await p.waitForSelector('body[data-access=owner]');
    }
    await p.goto(url);await p.waitForSelector('body[data-access=reader]');
    return {p,snap,act,noModal,fill,login,context};
  }
  let phone,desk;
  try{
    phone=await view(true,'phone');desk=await view(false,'desktop');
    const {p,act,fill,noModal,snap}=phone;
    assert.equal(await p.locator('[data-act=newUnit]').count(),0);
    await snap('public');await desk.snap('public');
    await phone.login();await snap('empty');
    await desk.login();await desk.snap('empty');
    const bwip=require('bwip-js');
    // Exercise real video decoding without requesting access to any hardware.
    const fake=await bwip.toBuffer({bcid:'ean13',text:'5011921197736',scale:4,height:16,padding:15,backgroundcolor:'FFFFFF'});
    await desk.p.evaluate(async image=>{
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      const frame=new Image();
      frame.src='data:image/png;base64,'+image;
      await frame.decode();canvas.width=frame.width;canvas.height=frame.height;
      const draw=()=>ctx.drawImage(frame,0,0);
      draw();setInterval(draw,80);
      navigator.mediaDevices.getUserMedia=async()=>{
        const feed=canvas.captureStream(12);
        window.testTrack=feed.getVideoTracks()[0];
        return feed;
      };
    },fake.toString('base64'));
    await desk.act('tab','rack');await desk.act('scan','rack');
    await desk.p.click('[data-scan=camera]');await desk.p.waitForSelector('.scanMatch');
    assert.match(await desk.p.innerText('.scanMatch'),/Fenrisian Grey/);
    assert.equal(await desk.p.evaluate(()=>window.testTrack.readyState),'ended');
    await desk.p.click('[data-scan=close]');await desk.p.reload();await desk.p.waitForSelector('body[data-access=owner]');
    async function scanPhoto(code,rotate='N',format='ean13'){
      const png=await bwip.toBuffer({bcid:format,text:code,scale:4,height:15,padding:20,backgroundcolor:'FFFFFF',rotate});
      await p.setInputFiles('#barcodeFile',{name:'label.png',mimeType:'image/png',buffer:png});
    }
    async function choose(k,text,custom=false){
      await act('chooseGroup',k);await fill('pickSearch',text);
      await p.locator(custom?'#saveChoice.custom':'#pickList .pickOption').first().click();
      if(custom)await p.locator('#saveChoice.custom:visible').waitFor({state:'hidden'});
      if(k==='tags')await p.click('#chooser .foot button');
      await p.locator('#chooser').waitFor({state:'hidden'});
    }
    const scan=action=>p.click('#scanner [data-scan="'+action+'"]');
    const pickText=k=>p.locator('[data-act=chooseGroup][data-v="'+k+'"]').innerText();
    const noUploads=[];
    p.on('request',r=>{if(r.method()!=='GET')noUploads.push(r.url())});
    await act('newUnit');await snap('new');
    await act('scan','kit');await snap('kit-scan');
    await scanPhoto('5011921206322','R');
    await p.waitForSelector('#organisation .scanMark');
    assert.equal(await p.inputValue('#name'),'Goblin Wolf Riders');
    assert.equal(await pickText('army'),'Orc & Goblin Tribes');
    assert.equal(await pickText('game'),'The Old World');await snap('kit');
    assert.deepEqual(noUploads,[]);
    await act('close');await act('newUnit');
    await fill('name','Ork Nobz');await act('unitPick');
    assert.equal(await pickText('army'),'Orks');await act('chooseGroup','tribe');await snap('clans');
    assert.equal(await p.innerText('#addChoice'),'Add new clan');
    await p.click('#addChoice');await fill('pickSearch','Shiny  Claws');
    await snap('custom-clan');await p.click('#saveChoice');
    await p.locator('#chooser').waitFor({state:'hidden'});
    assert.equal(await pickText('tribe'),'Shiny Claws');
    assert.equal(await p.inputValue('#name'),'Nobz');
    await act('close');await noModal();
    const afterAdd=(await get()).db;
    assert.equal(afterAdd.units.length,0);
    assert.equal(afterAdd.savedChoices.length,1);
    await desk.p.reload();await desk.act('newUnit');await desk.act('chooseGroup','army');
    await desk.fill('pickSearch','Orks');await desk.p.locator('#pickList .pickOption').first().click();
    await desk.act('quickTribe','Shiny Claws');
    assert.equal(await desk.p.innerText('[data-act=chooseGroup][data-v=tribe]'),'Shiny Claws');
    await desk.act('close');
    await p.reload();await act('newUnit');await choose('army','Orks');await snap('quick-clan');
    await act('chooseGroup','tribe');await fill('pickSearch','shiny-claws');
    assert.equal(await p.locator('#saveChoice:visible').count(),0);
    await p.locator('#pickList .pickOption').first().click();
    assert.equal(await pickText('tribe'),'Shiny Claws');
    assert.equal((await get()).db.savedChoices.length,1);
    await act('close');await act('newUnit');
    await choose('army','Tau');
    assert.equal(await p.locator('[data-act=quickTribe]').count(),0);
    await act('chooseGroup','tribe');assert.doesNotMatch(await p.innerText('#pickList'),/Shiny Claws/);
    await p.click('#chooser [data-dismiss]');await choose('tribe','Sacea');await snap('sept');
    assert.equal(await pickText('faction'),'Xenos');
    assert.equal(await pickText('tribe'),'Sa’cea');
    await act('close');await act('newUnit');await fill('name','Goblin Mob');await act('unitPick');
    await fill('count','20');await p.click('.formConfig summary');
    assert.equal(await p.inputValue('#rankCount'),'4');assert.equal(await p.inputValue('#rankWidth'),'5');
    assert.equal(await p.locator('#goal,#baseShape').count(),0);
    await act('create');await noModal();await act('tab','units');
    assert.equal(await p.locator('.rank').count(),4);
    assert.equal(await p.locator('.baseCell.square').count(),20);
    assert.equal(await p.locator('.baseCell.complete,[data-stage],[data-apply]').count(),0);
    // Edit the last model in inventory. Its original number and database ID must move together.
    const lastID=await p.locator('.baseCell').last().getAttribute('data-model');
    await act('collectionMode','list');await p.locator('[data-act=editModel]').last().click();
    await fill('mname','Goblin Boss');await p.selectOption('#mstage','Showcase-ready');await act('updateModel');await noModal();
    await act('collectionMode','formations');
    assert.equal(await p.innerText('.baseCell'),'20');
    assert.equal(await p.getAttribute('.baseCell','data-model'),lastID);
    assert.match(await p.innerText('.armyProgress'),/1 \/ 20 · 5%/);
    await p.locator('.baseCell').first().click();assert.match(await p.innerText('.rankSelection'),/Goblin Boss · Showcase-ready/);
    await p.click('[data-work]');assert.match(await p.innerText('[data-act=select]'),/Goblin Boss/);
    // Simulate inventory updated on a different device, including a previous version's layout.
    const roster=(await get()).db,unit=roster.units[0];
    unit.formation={base:'25 mm square',wide:5,goal:'Showcase-ready'};
    for(let i=0;i<19;i++)unit.models[i].stage=i%2?'Painted':i%4?'Primed':'Unpainted';
    assert.ok((await put(roster.rev,roster)).ok);
    await p.reload();await act('tab','units');await p.waitForSelector('.baseCell.complete');
    const ids=()=>p.locator('.baseCell').evaluateAll(nodes=>nodes.map(node=>node.dataset.model));
    const order=await ids();
    assert.equal(new Set(order).size,20);
    assert.deepEqual(order.slice(0,10),[lastID,...unit.models.filter(m=>m.stage==='Painted').map(m=>m.id)]);
    assert.equal(await p.locator('.rank').nth(0).locator('.complete').count(),5);
    assert.equal(await p.locator('.rank').nth(1).locator('.complete').count(),5);
    assert.equal(await p.locator('.baseCell.complete').count(),10);
    assert.match(await p.innerText('.armyProgress'),/10 \/ 20 · 50%/);
    await p.locator('.formationCard').scrollIntoViewIfNeeded();await snap('automatic');
    await p.click('[data-rank="0"]');assert.equal(await p.locator('.baseCell[aria-pressed=true]').count(),5);
    assert.equal(await p.locator('[data-stage],[data-apply]').count(),0);
    await p.click('[data-clear-selection]');
    await desk.p.reload();await desk.act('tab','units');await desk.p.waitForSelector('.baseCell.complete');
    assert.equal(await desk.p.locator('.baseCell.complete').count(),10);await desk.snap('formation');
    for(const theme of ['halo','night','sacea']){
      await act('display');await act('theme',theme);await noModal();
      assert.equal(await p.locator('.baseCell.complete').count(),10);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(theme!=='sacea')await snap('formation-'+theme);
    }
    await act('editRanks');assert.equal(await p.locator('#goal,#baseShape,#mstage,#name').count(),0);
    await fill('rankCount','5');assert.equal(await p.inputValue('#rankWidth'),'4');
    await fill('rankWidth','7');assert.equal(await p.inputValue('#rankCount'),'3');await snap('ranks');
    await act('saveRanks');await noModal();
    assert.equal(await p.locator('.rank').count(),3);
    assert.equal(await p.locator('.baseCell.complete').count(),10);
    assert.deepEqual(await ids(),order);
    await act('editRanks');await p.click('.rankDetails summary');await fill('rowWidth0','8');
    await act('saveRanks');await p.waitForSelector('#err:not(:empty)');
    await fill('rowWidth1','6');await act('saveRanks');await noModal();
    const rearranged=(await get()).db.units[0];
    assert.deepEqual(rearranged.formation,{base:'25 mm square',widths:[8,6,6]});
    assert.deepEqual(rearranged.models,unit.models);
    await desk.p.reload();await desk.act('tab','units');await desk.p.waitForSelector('.rank');
    assert.equal(await desk.p.locator('.rank').first().locator('.baseCell').count(),8);
    assert.deepEqual(await ids(),order);
    await p.locator('.baseCell').last().click();await p.click('[data-work]');
    await p.waitForSelector('[data-v=Priming].active');
    assert.ok((await put((await get()).db.rev,afterAdd)).ok);
    await p.reload();await p.waitForSelector('body[data-access=owner]');
    await act('newUnit');await fill('name','Goblin Wolf Riders');await fill('count','15');
    await act('create');await noModal();
    const oldSchemes=(await get()).db;
    for(const m of oldSchemes.units[0].models)m.choices.Fur='Dark Grey';
    assert.ok((await put(oldSchemes.rev,oldSchemes)).ok);
    await p.reload();await p.waitForSelector('.schemeRow');
    for(const name of ['Orange wolf','Grey wolf','White wolf']){
      await act('finishes');await p.selectOption('#partChoice','Fur');await fill('finishName',name);
      await act('applyFinish');await noModal();
    }
    assert.ok((await get()).db.units[0].models.every(m=>m.choices.Fur==='Dark Grey'));
    await act('scheme','1');await p.locator('[data-scheme-model]').first().check();
    await act('saveScheme');await noModal();
    await p.reload();await p.waitForSelector('.schemeRow');
    assert.equal(await p.locator('.schemeRow').count(),4);
    assert.match(await p.innerText('.schemeRow'),/14 \/ 15/);
    await p.locator('.schemeRow').first().scrollIntoViewIfNeeded();await snap('schemes');
    await act('manageParts');await snap('manage');await act('editComponent','s1');
    await fill('componentName','Rust wolf');await act('renameComponent');await noModal();
    assert.equal((await get()).db.units[0].models[0].choices.Fur,'Rust wolf');
    await act('manageParts');await act('editComponent','p0');await fill('componentName','Pelt');
    await act('renameComponent');await noModal();
    assert.equal((await get()).db.units[0].models[0].choices.Pelt,'Rust wolf');
    await act('scheme','1');await act('deleteComponent','s1');await act('removeComponent');await noModal();
    assert.equal(await p.locator('.schemeRow').count(),3);
    await act('manageParts');await act('deleteComponent','p0');await snap('delete-part');
    await act('removeComponent');await noModal();assert.equal(await p.locator('.schemeRow').count(),0);
    await act('undo',undefined,'footer ');await p.waitForSelector('.schemeRow');
    await act('insert');
    await fill('steps','Black primer\nGrey zenithal\nFinal check');await act('addSteps');await noModal();
    for(const note of ['Sprayed Vallejo 70.605','Lightly sprayed Vallejo 70.600']){
      await act('logRow');await fill('logNote',note);await act('complete');await noModal();
    }
    assert.equal(await p.locator('.stageSupplies .potrow').count(),2);
    assert.equal(await p.locator('.stageSupplies .status.check').count(),2);
    await act('pass','Basecoats');assert.equal(await p.locator('.stageSupplies .potrow').count(),0);
    await act('pass','Priming');
    const before=(await get()).db.units[0].models[0].steps[0].done;
    await act('step','0');await act('editLog');await fill('logTitle','Black undercoat');
    await fill('logNote','Vallejo 74.602 in two thin coats');await act('method','0|Airbrush');
    await act('complete');await noModal();
    await act('step','2');await act('editPlan');await fill('planTitle','Check coverage');await act('savePlan');await noModal();
    await act('sortSteps');await p.locator('.orderItem').nth(2).locator('.earlier').click();
    await snap('reorder');await act('saveOrder');await noModal();
    await p.reload();await p.waitForSelector('.done .node');
    assert.deepEqual(await p.locator('.done .node').allTextContents(),['01','03']);
    await p.locator('.orderHeading').scrollIntoViewIfNeeded();await snap('numbered');
    const revised=(await get()).db;
    assert.equal(revised.pots.length,0);
    assert.equal(revised.units[0].models.length,15);
    for(const m of revised.units[0].models){
      assert.deepEqual(m.steps.map(s=>s.title),['Black undercoat','Check coverage','Grey zenithal']);
      assert.equal(m.steps[0].done.id,before.id);assert.equal(m.steps[0].done.date,before.date);
      assert.equal(m.steps[0].done.applications[0].method,'Airbrush');
    }
    await act('history');assert.match(await p.innerText('.historyPosition'),/Priming · Step 3/);
    await act('editLog');await fill('logNote','Sprayed from above');await act('complete');await noModal();
    assert.equal((await get()).db.units[0].models[14].steps[2].done.note,'Sprayed from above');
    assert.equal(await p.locator('[data-act=free]').count(),0);
    await act('step','0');await snap('step-delete');await act('reviewDelete');
    assert.match(await p.innerText('dialog[open]'),/15 models/);await snap('delete-review');
    await act('close',undefined,'.foot ');await noModal();
    assert.equal((await get()).db.units[0].models[0].steps.length,3);
    await act('step','0');await act('reviewDelete');await act('confirmDelete');await noModal();
    assert.deepEqual(await p.locator('.node').allTextContents(),['01','02']);
    assert.ok((await get()).db.units[0].models.every(m=>m.steps.length===2));
    await act('undo',undefined,'footer ');await p.waitForSelector('.step:nth-child(3)');
    await act('step','1');await act('reviewDelete');await act('confirmDelete');await noModal();
    assert.ok((await get()).db.units[0].models.every(m=>m.steps.every(s=>s.done)));
    await act('step','0');await act('editLog');await snap('simple-edit');
    assert.equal(await p.locator('.partPicker[open]').count(),0);
    await p.click('.partPicker summary');await p.selectOption('#logPartChoice','__new__');
    await fill('logPartText','Wolf saddle');await p.locator('#logPartText').blur();
    await p.locator('[data-act=complete]').scrollIntoViewIfNeeded();
    await act('complete');await noModal();
    await act('insert');await p.click('.partPicker summary');await p.selectOption('#partChoice','Wolf saddle');
    await fill('steps','Prime buckle');await act('addSteps');await noModal();
    for(const stage of ['Basecoats','Washes','Highlights','Varnish','Basing','Priming']){
      await act('pass',stage);assert.equal(await p.innerText('[data-act=log]'),'Log step');
    }
    await act('log');await fill('logNote','Extra pass');await act('complete');await noModal();
    assert.ok((await get()).db.units[0].models.every(m=>m.steps.some(s=>s.title==='Prime buckle'&&!s.done)));
    assert.ok((await put((await get()).db.rev,afterAdd)).ok);
    await p.reload();await p.waitForSelector('body[data-access=owner]');
    await act('newUnit');await fill('name','QA unit');await fill('count','2');
    await choose('faction','Faction one',true);await choose('army','Army one',true);await choose('tribe','North',true);await act('quickTag','Infantry');await choose('tags','Metal',true);
    await act('create');await noModal();
    await p.waitForSelector('[data-v=Priming].active');await snap('unit');
    await act('tab','units');await act('newUnit');await act('reuseGroup');
    assert.equal(await pickText('tribe'),'North');await act('close');
    await act('tab','units');await act('collectionMode','list');await act('editModel');await fill('mname','Captain');await choose('tribe','South',true);await choose('tags','character');await act('updateModel');await noModal();
    await fill('collectionQuery','south #character');assert.equal(await p.locator('.modelrow').count(),1);
    await snap('search');await act('collectionMode','formations');
    assert.equal(await p.locator('.baseCell:disabled').count(),1);
    assert.match(await p.innerText('.armyProgress'),/0 \/ 1 · 0%/);
    await p.click('[data-all]');assert.equal(await p.locator('.baseCell[aria-pressed=true]').count(),1);
    await act('collectionMode','list');await act('resetFilters');
    await p.selectOption('[data-facet=tribe]','North');assert.equal(await p.locator('.modelrow').count(),1);
    await act('resetFilters');await act('pick');
    await act('log');await fill('logNote','Airbrushed Vallejo 74.602. Next check the missed edges.');
    const tool=(index,key)=>'[data-tool="'+index+'"][data-setting="'+key+'"]';
    await act('method','0|Airbrush');
    await p.fill(tool(0,'psi'),'18.5');await p.fill(tool(0,'nozzleMm'),'0,35');
    await p.selectOption(tool(0,'consistency'),'Very thin');await p.fill(tool(0,'mix'),'3 paint to 1 thinner');
    await p.locator('.toolSettings').scrollIntoViewIfNeeded();await snap('airbrush');
    await act('findPaint');
    await p.selectOption('#brand','AK');await p.selectOption('#category','Pigments');
    await fill('paintQuery','AK 042');await p.locator('#matches .potrow').first().waitFor();await snap('pigment');
    await p.locator('#matches .potrow').first().click();await act('method','1|Paintbrush');
    await p.fill('[data-size="1"]','00');await p.selectOption(tool(1,'consistency'),'Thick');
    await p.locator('.toolSettings').last().scrollIntoViewIfNeeded();await snap('tools');
    await p.setInputFiles('#photoInput',path.resolve('app/mark-192.png'));
    await p.waitForSelector('#photo img');await p.getByText('Private draft saved',{exact:true}).waitFor();
    const draft=(await get()).draft;
    assert.equal(draft.uses[0].method,'Airbrush');assert.equal(draft.uses[1].brushSize,'00');
    assert.ok(draft.photo);assert.ok(draft.next);assert.equal((await call('journal')).body.draft,null);
    assert.equal((await fetch(url+draft.photo)).status,404);await snap('priming');
    await act('close');await noModal();
    await desk.act('tab','bench');await desk.p.evaluate(()=>window.dispatchEvent(new Event('online')));
    await desk.act('draft');assert.equal(await desk.p.inputValue('[data-size="1"]'),'00');
    assert.equal(await desk.p.inputValue(tool(0,'nozzleMm')),'0,35');
    assert.equal(await desk.p.inputValue(tool(1,'consistency')),'Thick');
    await desk.act('complete');await desk.noModal();
    const saved=(await get()).db;
    assert.equal(saved.units[0].models[0].stage,'Primed');
    assert.deepEqual(saved.units[0].models[0].steps[0].done.applications,[
      {name:'Vallejo 70.602 · Black',method:'Airbrush',psi:18.5,nozzleMm:0.35,consistency:'Very thin',mix:'3 paint to 1 thinner'},
      {name:'AK042 · European Earth',method:'Paintbrush',brushSize:'00',consistency:'Thick'}
    ]);
    assert.equal(saved.pots.length,0);
    assert.ok(saved.units[0].models.every(m=>m.steps[0].pass==='Priming'));
    assert.equal((await fetch(url+draft.photo)).status,200);
    await p.reload();await p.waitForSelector('.thumb');
    await act('step','0');await act('editLog');
    assert.equal(await p.inputValue(tool(0,'nozzleMm')),'0.35');
    await p.fill(tool(0,'psi'),'21');await p.selectOption(tool(1,'consistency'),'Thin');
    await act('complete');await noModal();await act('history');
    assert.match(await p.innerText('.history'),/21 PSI · 0.35 mm nozzle · Very thin/);
    assert.match(await p.innerText('.history'),/size 00 · Thin/);await snap('settings-history');await act('close');
    await act('pass','Basecoats');await act('insert');await fill('steps','Use Khorne Red');await act('addSteps');await noModal();
    await act('logRow');await act('scan','log');await scanPhoto('5011921196166');await scan('confirm');
    await p.selectOption('[data-pot]','new');await act('complete');await noModal();
    assert.equal((await get()).db.paintCodes['5011921196166'],'Khorne Red');
    assert.equal((await get()).db.pots.length,1);
    await act('settings');await act('snapshots');await act('snapshot');await act('replace');await noModal();
    assert.equal((await get()).db.pots.length,0);
    // Export from a separate owner session, reset the fixture and restore the file with photos.
    await desk.p.reload();await desk.p.waitForSelector('.thumb');
    const file=path.join(root,'test-export.json');
    await desk.act('settings');
    const [download]=await Promise.all([desk.p.waitForEvent('download',{timeout:8000}),desk.act('backup')]);
    await download.saveAs(file);
    const exported=JSON.parse(fs.readFileSync(file,'utf8'));
    assert.match(Object.values(exported.db.photos)[0],/^data:image\/jpeg;base64,/);
    assert.ok((await put((await get()).db.rev,empty)).ok);
    assert.equal((await fetch(url+draft.photo)).status,404);
    await desk.p.reload();await desk.act('settings');await desk.act('restore');
    await desk.p.setInputFiles('#restore',file);
    await desk.act('replace');await desk.noModal();
    assert.equal((await fetch(url+draft.photo)).status,200);
    assert.deepEqual((await get()).db.units,exported.db.units);
    assert.deepEqual((await get()).db.savedChoices,exported.db.savedChoices);
    await p.reload();await p.waitForSelector('img.thumb');
    await act('tab','rack');await snap('rack');
    await act('addPot');await p.selectOption('#brand','AMMO by MIG');
    await fill('paintQuery','MIG-3002');await p.locator('#matches .potrow').first().click();
    assert.match(await p.innerText('dialog[open]'),/Light Dust/);await act('close');
    assert.equal((await get()).db.pots.length,0);
    await act('scan','rack');
    await p.evaluate(()=>{if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{throw Error('Permission denied')}});
    await scan('camera');await p.getByText(/Camera unavailable/).waitFor();
    await scanPhoto('5011921196166');
    await p.waitForSelector('.scanMatch');await snap('known');
    assert.match(await p.innerText('.scanMatch'),/Khorne Red/);
    await scan('confirm');await noModal();
    await act('scan','rack');await scanPhoto('5011921185948');
    await scan('confirm');await p.waitForSelector('.scanError:not(:empty)');
    assert.equal((await get()).db.pots.length,1);
    await p.selectOption('#whichPot',{index:1});await p.selectOption('#scanCondition','Low');
    await scan('again');await p.waitForSelector('#barcodeFile',{state:'attached'});
    await scanPhoto('4006381333931');
    await fill('identify','My custom ink');await scan('paint0');await scan('confirm');await noModal();
    await p.reload();await act('tab','rack');await act('scan','rack');await fill('barcodeNumber','4006381333931');
    await scan('check');assert.match(await p.innerText('.scanMatch'),/My custom ink/);await scan('close');
    assert.equal((await get()).db.pots.length,2);
    await act('settings');await act('issues',undefined,'dialog ');await p.fill('[name=summary]','A & B');await p.fill('[name=details]','Steps');
    const outbound=phone.context.waitForEvent('request',{predicate:r=>r.url().startsWith('https://github.com/')});
    await p.click('#sendIssue');assert.equal(new URL((await outbound).url()).searchParams.get('title'),'[Bug] A & B');
    await act('close');await noModal();await act('settings');await act('logout');await p.waitForSelector('body[data-access=reader]');
    await p.waitForSelector('img.thumb');
    assert.equal(await p.locator('[data-act=log],[data-act=addPot],[data-act=editModel]').count(),0);
    assert.match(await p.innerText('body'),/size 00/);
    await act('tab','units');assert.equal(await p.locator('[data-apply],[data-act=editUnit],[data-act=editRanks]').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Passed: empty start, reader permissions, owner login, tags, inventory-driven ranks, uneven layouts, cross-device formation progress, mixed paint tools, inheritance, search, private photo draft, box and paint scanning, retakes, code reuse, cross-device priming, paint logging, rollback, reporting and sign-out.');
  }catch(e){
    console.log('Form error',await phone?.p.locator('#err').allTextContents());
    console.error(errors,e);
    for(const item of [phone,desk])if(item)await item.snap('failure').catch(()=>{});
    throw e;
  }finally{
    await Promise.all(browsers.map(b=>b.close()));
    const state=await get();await put(state.db.rev,empty);
  }
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
