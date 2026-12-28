'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),http=require('node:http'),fs=require('node:fs');
const {chromium,webkit,devices}=require('playwright');
const fixture=require('./worker-fixture');
const dir=path.resolve(__dirname,'../output/patient-hunter.space');
const kinds={js:'text/javascript',css:'text/css',html:'text/html',woff2:'font/woff2',gz:'application/gzip'};
for(const phone of [true,false])test((phone?'WebKit':'Chrome')+' local label reading and confirmation',async t=>{
  const {worker}=fixture(t),errors=[],writes=[],gets=[];
  const server=http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,origin);
      if(url.pathname.startsWith('/api/')){
        const chunks=[];for await(const chunk of req)chunks.push(chunk);
        const body=Buffer.concat(chunks).toString();
        if(req.method!=='GET')writes.push({path:url.pathname,body});
        const response=await worker.fetch(new Request(url,{method:req.method,body:body||undefined,headers:{'X-Journal-Access':'edit'}}));
        res.writeHead(response.status,{'Content-Type':'application/json'});return res.end(await response.text());
      }
      assert.equal(req.method,'GET');
      const name=url.pathname==='/paint-rack'?'index.html':path.basename(url.pathname);
      if(!fs.readdirSync(dir).includes(name)){res.writeHead(404);return res.end()}
      gets.push(url.pathname+url.search);
      res.writeHead(200,{'Content-Type':kinds[name.split('.').pop()]||'application/octet-stream'});
      res.end(fs.readFileSync(path.join(dir,name)));
    }catch(e){errors.push(e.message);res.writeHead(500);res.end()}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  t.after(()=>server.close());
  const b=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
  t.after(()=>b.close());
  const p=await b.newPage(phone?devices['iPhone 13']:{});
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.context().route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.origin===origin||url.protocol==='data:')return r.continue();
    errors.push(url.origin);return r.abort();
  });
  const scan=id=>p.click('[data-scan="'+id+'"]');
  const start=async()=>{await p.click('[data-act=addPot]');await p.click('[data-act=scan][data-v=rack]')};
  const label=async text=>Buffer.from(await p.evaluate(text=>{
    const c=document.createElement('canvas');c.width=1000;c.height=240;
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    ctx.font='bold 78px sans-serif';ctx.fillStyle='#000';ctx.textAlign='center';ctx.fillText(text,500,148,940);
    return c.toDataURL().split(',')[1];
  },text),'base64');
  await p.goto(origin+'/paint-rack');await start();await scan('label');
  await p.fill('#labelText','CITADEL BASE Khorne Red');
  await p.waitForSelector('#labelResults button:has-text("Khorne Red")');
  assert.ok(!gets.some(x=>x.includes('ocr-')||x.includes('traineddata')));
  const before=gets.length;
  // Synthetic curved lettering with a bright reflection across the title.
  const curved=await p.evaluate(async()=>{
    const curvature=2;
    const c=document.createElement('canvas'); c.width=720;c.height=288;
    const ctx=c.getContext('2d');ctx.fillStyle='#101520';ctx.fillRect(0,0,720,288);
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold italic 42px serif';ctx.fillText('CITADEL',360,48);
    ctx.fillStyle='#ab2222';ctx.fillRect(130,70,460,55);ctx.fillStyle='#fff';ctx.font='bold 33px sans-serif';ctx.fillText('CONTRAST',360,109);
    ctx.font='bold 37px sans-serif';const title='MILITARUM GREEN';
    for(let k=0;k<title.length;k++){ctx.save();const x=(k-7)/7;ctx.translate(360+192*Math.sin(x*1.1),205-curvature*5*x*x);ctx.rotate(-x*curvature*.045);ctx.scale(Math.cos(x*.85),1);ctx.fillText(title[k],0,0);ctx.restore()}
    ctx.font='21px sans-serif';ctx.fillText('12 ml',360,267);
    const grad=ctx.createLinearGradient(0,0,720,0);
    grad.addColorStop(0,'#000c');grad.addColorStop(.32,'#0007');grad.addColorStop(.62,'#fff9');grad.addColorStop(.84,'#000a');grad.addColorStop(1,'#000c');ctx.fillStyle=grad;ctx.fillRect(0,0,720,288);
    const raw=await LabelReader.read(c,new AbortController().signal,()=>{},s=>LabelMatch.rank(catalogue,s).length>0);
    return LabelMatch.rank(catalogue,raw)[0]?.name;
  });
  assert.equal(curved,'Militarum Green');
  assert.deepEqual(writes,[]);
  const begin=Date.now();
  await p.setInputFiles('#labelFile',{name:'sample.png',mimeType:'image/png',buffer:await label('FENRISIAN GREY')});
  try{await p.waitForSelector('#labelResults button:has-text("Fenrisian Grey")',{timeout:45000})}
  catch(e){console.log(gets.slice(before),errors,await p.innerText('#scanStatus'),await p.inputValue('#labelText'));throw e}
  console.log('Flat label read (ms)',Date.now()-begin);
  assert.ok(await p.locator('#labelResults button').count()<=3);
  assert.deepEqual([...new Set(gets.slice(before))].sort(),['/eng.traineddata.gz','/ocr-core.js','/ocr-engine.js','/ocr-worker.js']);
  assert.deepEqual(writes,[]);
  assert.ok(await p.evaluate(()=>document.querySelector('#scanner').scrollWidth<=innerWidth));
  await scan('paint0');
  assert.equal(await p.inputValue('#scanCondition'),'Check');
  assert.deepEqual(writes,[]);
  await scan('confirm');await p.waitForSelector('#scanner',{state:'hidden'});
  assert.equal(writes.length,1);
  assert.doesNotMatch(writes[0].body,/FENRISIAN GREY|data:image|sample.png/);
  const state=async()=> (await (await worker.fetch(new Request(origin+'/api/journal'))).json()).db;
  const db=await state();
  assert.equal(db.pots[0].name,'Fenrisian Grey');assert.equal(db.pots[0].status,'Check');
  assert.deepEqual(db.paintCodes||{},{});
  await p.locator('[data-act=pot]').first().click();
  assert.equal(await p.inputValue('#plusPot'),'Check');
  await p.click('#sheet [data-act=close]');
  await start();await p.fill('#barcodeNumber','12345670');await scan('check');await scan('label');
  if(!phone){
    await p.evaluate(async data=>{
      const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
      const c=document.createElement('canvas');c.width=1200;c.height=600;
      const draw=()=>c.getContext('2d').drawImage(image,100,180);
      navigator.mediaDevices.getUserMedia=async()=>{
        const stream=c.captureStream(10);window.track=stream.getVideoTracks()[0];
        window.clock=setInterval(draw,75);return stream;
      };
    },(await label('KHORNE RED')).toString('base64'));
    await p.fill('#labelText','stale result');
    await scan('labelCamera');
    assert.equal(await p.inputValue('#labelText'),'');
    await scan('capture');
    await p.waitForSelector('#labelResults button:has-text("Khorne Red")',{timeout:30000});
    assert.equal(await p.evaluate(()=>{clearInterval(window.clock);return window.track.readyState}),'ended');
  }else await p.fill('#labelText','KHORNE RED');
  await scan('paint0');assert.equal(writes.length,1);await scan('confirm');
  await p.waitForSelector('#scanner',{state:'hidden'});
  assert.equal((await state()).paintCodes['12345670'],'Khorne Red');
  // Confirm an existing colour from the label picker with no duplicate pot.
  await p.click('[data-act=scan][data-v=bulk]');
  await p.fill('#barcodeNumber','1234567890128');await scan('check');
  await p.waitForSelector('[data-scan=readLast]');
  await scan('matchLast');await scan('label');
  await p.fill('#labelText','CITADEL BASE Khorne Red');
  await p.waitForSelector('[data-scan=quick0]:has-text("Link only")');
  assert.ok(await p.evaluate(()=>document.querySelector('#scanner').scrollWidth<=innerWidth));
  await scan('quick0');
  await p.waitForSelector('#batchResult:has-text("stock unchanged")');
  const linked=await state();
  assert.equal(linked.pots.length,2);
  assert.equal(linked.paintCodes['1234567890128'],'Khorne Red');
  await scan('close');
  if(!phone){
    const barcode=await require('bwip-js').toBuffer({bcid:'ean8',text:'96385074',scale:6,height:16,padding:20,backgroundcolor:'FFFFFF'});
    await p.evaluate(async data=>{
      const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
      const c=document.createElement('canvas');c.width=1200;c.height=600;
      const ctx=c.getContext('2d');
      window.turned=false;
      const draw=()=>{
        ctx.fillStyle='white';ctx.fillRect(0,0,1200,600);
        if(!window.turned){ctx.drawImage(img,(1200-img.width)/2,(600-img.height)/2);return}
        ctx.textAlign='center';ctx.fillStyle='black';ctx.font='bold 52px sans-serif';
        ctx.fillText('LAYER',600,257);ctx.fillText('KRIEG KHAKI',600,350);
      };
      navigator.mediaDevices.getUserMedia=async()=>{
        const source=c.captureStream(12);clearInterval(window.clock);
        window.clock=setInterval(draw,70);return source;
      };
    },barcode.toString('base64'));
    await p.click('[data-act=scan][data-v=bulk]');await scan('camera');
    await p.waitForSelector('[data-scan=readLast]');
    const beforeFlip=writes.length;
    await scan('readLast');
    await p.waitForSelector('#scanStatus:has-text("Scanning…")',{timeout:30000});
    assert.equal(await p.locator('#labelResults button').count(),0);
    assert.equal(writes.length,beforeFlip);
    await p.evaluate(()=>{window.turned=true});
    await p.waitForSelector('[data-scan=quick0]:has-text("Confirm")',{timeout:30000});
    assert.match(await p.innerText('#labelResults'),/Krieg Khaki/,await p.inputValue('#labelText'));
    assert.match(await p.innerText('#labelResults'),/Layer/);
    assert.equal(writes.length,beforeFlip);
    assert.equal((await state()).pots.length,2);
    await scan('quick0');await p.waitForSelector('[data-scan=camera]:has-text("Stop camera")');
    const saved=await state();
    assert.equal(saved.paintCodes['96385074'],'Krieg Khaki');
    assert.equal(saved.pots.length,3);
    await scan('close');await p.evaluate(()=>clearInterval(window.clock));
  }
  assert.deepEqual(errors,[]);
});
