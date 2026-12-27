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
    const noModal=()=>p.waitForSelector('dialog',{state:'hidden'});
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
    await act('newUnit');await fill('name','QA unit');await fill('count','2');
    await fill('org-faction','Faction one');await fill('org-army','Army one');await fill('org-tribe','North');await fill('org-tags','infantry, metal, Metal');
    await act('create');await noModal();
    await p.waitForSelector('[data-v=Priming].active');await snap('unit');
    await act('tab','units');await act('editModel');await fill('mname','Captain');await fill('org-tribe','South');await fill('org-tags','character');await act('updateModel');await noModal();
    await fill('collectionQuery','south #character');assert.equal(await p.locator('.modelrow').count(),1);
    await snap('search');await act('resetFilters');
    await p.selectOption('[data-facet=tribe]','North');assert.equal(await p.locator('.modelrow').count(),1);
    await act('resetFilters');await act('pick');
    await act('log');await fill('logNote','Applied Chaos Black. Next check the missed edges.');
    await p.setInputFiles('#photoInput',path.resolve('app/mark-192.png'));
    await p.waitForSelector('#photo img');await p.getByText('Private draft saved',{exact:true}).waitFor();
    const draft=(await get()).draft;
    assert.ok(draft.photo);assert.ok(draft.next);assert.equal((await call('journal')).body.draft,null);
    assert.equal((await fetch(url+draft.photo)).status,404);await snap('priming');
    await act('close');await noModal();
    await desk.p.evaluate(()=>window.dispatchEvent(new Event('online')));
    await desk.act('draft');await desk.act('complete');await desk.noModal();
    const saved=(await get()).db;
    assert.equal(saved.units[0].models[0].stage,'Primed');
    assert.ok(saved.units[0].models.every(m=>m.steps[0].pass==='Priming'));
    assert.equal((await fetch(url+draft.photo)).status,200);
    await p.reload();await p.waitForSelector('.thumb');
    await act('pass','Basecoats');await act('insert');await fill('steps','Use Khorne Red');await act('addSteps');await noModal();
    await act('log');await p.selectOption('[data-pot]','new');await act('complete');await noModal();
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
    await p.reload();await p.waitForSelector('img.thumb');
    await act('settings');await act('issues',undefined,'dialog ');await p.fill('[name=summary]','A & B');await p.fill('[name=details]','Steps');
    const outbound=phone.context.waitForEvent('request',{predicate:r=>r.url().startsWith('https://github.com/')});
    await p.click('#sendIssue');assert.equal(new URL((await outbound).url()).searchParams.get('title'),'[Bug] A & B');
    await act('close');await noModal();await act('settings');await act('logout');await p.waitForSelector('body[data-access=reader]');
    await p.waitForSelector('img.thumb');
    assert.equal(await p.locator('[data-act=log],[data-act=addPot],[data-act=editModel]').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Passed: empty start, reader permissions, owner login, tags, inheritance, search, private photo draft, cross-device priming, paint logging, rollback, reporting and sign-out.');
  }catch(e){
    console.error(errors,e);
    for(const item of [phone,desk])if(item)await item.snap('failure').catch(()=>{});
    throw e;
  }finally{
    await Promise.all(browsers.map(b=>b.close()));
    const state=await get();await put(state.db.rev,empty);
  }
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
