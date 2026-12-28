'use strict';
// Two browsers share only the in-memory SQLite journal. No external requests.
const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),bwip=require('bwip-js');
const {chromium,webkit,devices}=require('playwright');
const workerFixture=require('./worker-fixture');
const origin='https://journal.invalid';

test('Resume private scans on another device, rescan to match, correct and dismiss',async t=>{
  const {worker}=workerFixture(t);
  const errors=[];
  async function device(phone){
    const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
    t.after(()=>browser.close());
    const page=await browser.newPage(phone?devices['iPhone 13']:{});
    page.setDefaultTimeout(5500);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(url.protocol==='blob:')return route.continue();
      if(url.pathname.startsWith('/api/')){
        assert.ok(['/api/journal','/api/unmatched'].includes(url.pathname));
        const response=await worker.fetch(new Request(url,{method:req.method(),body:req.postData()||undefined,
          headers:{'X-Journal-Access':'edit'}}));
        return route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
      }
      return route.fulfill({path:path.join(__dirname,'../app',url.pathname==='/paint-rack'?'index.html':path.basename(url.pathname))});
    });
    const scan=id=>page.click('[data-scan="'+id+'"]');
    const read=async digits=>{
      await page.fill('#barcodeNumber',digits);
      await scan('check');
    };
    const start=async()=>{
      await page.goto(origin+'/paint-rack');
      await page.click('[data-act=scan][data-v=bulk]');
    };
    await start();
    return {page,scan,read,start};
  }
  const phone=await device(true);
  await phone.page.setViewportSize({width:375,height:630});
  const visibleReader=async ()=>{
    const rect=await phone.page.locator('.dialoghead .scanRead').boundingBox();
    assert.ok(rect&&rect.y>=0&&rect.y+rect.height<=630&&rect.x+rect.width<=375);
  };
  await visibleReader();
  await phone.page.selectOption('#batchCondition','Half');
  const buffer=await bwip.toBuffer({bcid:'ean8',text:'12345670',scale:4,height:16,padding:20,backgroundcolor:'FFFFFF'});
  await phone.page.setInputFiles('#barcodeFile',{name:'test.png',mimeType:'image/png',buffer});
  await phone.page.waitForSelector('[data-scan=matchLast]');
  await visibleReader();
  assert.equal(await phone.page.getAttribute('.scanRead','data-code'),'12345670');
  await phone.read('96385074');
  await phone.page.waitForSelector('.unmatched summary:has-text("(2)")');
  await phone.page.click('.unmatched summary');
  await phone.page.evaluate(()=>{document.querySelector('#scanner').scrollTop=1000});
  await visibleReader();
  await phone.scan('queueLabel12345670');
  assert.match(await phone.page.innerText('.scanMark'),/12345670/);
  // Constrain the visible area as if a phone keyboard were open. Use raw
  // coordinates for the tap so Playwright cannot scroll a hidden result in.
  const narrow=async(selector,term)=>{
    const page=phone.page;
    await page.focus(selector);
    await page.setViewportSize({width:375,height:380});
    await page.keyboard.type(term[0]);
    const start=await page.locator(selector).boundingBox();
    for(const letter of term.slice(1)){
      await page.keyboard.type(letter);
      assert.equal((await page.locator(selector).boundingBox()).y,start.y);
    }
    const box=await page.locator('#scanner .pickOption').first().boundingBox();
    assert.ok(box.y>=start.y+start.height&&box.y+box.height<=380);
    return box;
  };
  await narrow('#labelText','Layer Krieg Khaki');
  await phone.page.waitForSelector('#labelResults button:has-text("Krieg Khaki")');
  await phone.scan('manual');
  const option=await narrow('#identify','Militarum Green');
  await phone.page.touchscreen.tap(option.x+option.width/2,option.y+option.height/2);
  await phone.page.waitForSelector('.scanMatch:has-text("Militarum Green")');
  await phone.page.setViewportSize({width:375,height:630});
  await phone.page.goto(origin+'/paint-rack?scan=bulk');
  await phone.page.waitForSelector('.dialoghead .scanRead');
  await visibleReader();
  await phone.scan('close');
  await phone.page.reload();
  const desk=await device(false);
  await desk.page.waitForSelector('.unmatched summary:has-text("(2)")');
  // The same barcode at the camera should offer that exact code for matching
  // without another list entry or owner input of the digits.
  await desk.page.evaluate(async data=>{
    const img=new Image();
    img.src='data:image/png;base64,'+data;
    await img.decode();
    const canvas=document.createElement('canvas');
    canvas.width=img.width;canvas.height=img.height;
    const draw=()=>canvas.getContext('2d').drawImage(img,0,0);
    navigator.mediaDevices.getUserMedia=async()=>{
      const stream=canvas.captureStream(12);
      window.scanTrack=stream.getVideoTracks()[0];
      window.frameTimer=setInterval(draw,80);
      return stream;
    };
  },buffer.toString('base64'));
  await desk.scan('camera');
  await desk.page.waitForSelector('[data-scan=matchLast]');
  assert.equal(await desk.page.evaluate(()=>window.scanTrack.readyState),'live');
  assert.match(await desk.page.innerText('.unmatched summary'),/\(2\)/);
  await desk.scan('matchLast');
  assert.equal(await desk.page.evaluate(()=>{clearInterval(window.frameTimer);return window.scanTrack.readyState}),'ended');
  await desk.page.fill('#identify','Khorne Red');
  await desk.scan('paint0');
  await desk.scan('change');
  await desk.page.fill('#identify','Fenrisian Grey');
  await desk.scan('paint0');
  assert.equal(await desk.page.inputValue('#scanCondition'),'Half');
  await desk.scan('confirm');
  await desk.page.waitForSelector('#batchResult:has-text("1 saved")');
  await desk.page.click('.unmatched summary');
  await desk.scan('match96385074');
  await desk.scan('dismiss');
  await desk.page.waitForSelector('#batchCondition');
  assert.equal(await desk.page.locator('.unmatched').count(),0);
  await phone.start();
  await phone.read('12345670');
  await phone.page.waitForSelector('#batchResult:has-text("already on rack")');
  await phone.read('12345670');
  await phone.page.waitForSelector('#scanStatus:has-text("Already read")');
  await phone.scan('extra');
  await phone.page.waitForSelector('#batchResult:has-text("1 saved")');
  const {db}=await (await worker.fetch(new Request(origin+'/api/journal'))).json();
  assert.equal(db.pots.length,2);
  assert.equal(db.paintCodes['12345670'],'Fenrisian Grey');
  assert.equal(db.pots[0].status,'Half');
  // A barcode queued before a catalogue update should be reviewable without typing.
  const code='5011921185504';
  const queued=await worker.fetch(new Request(origin+'/api/unmatched',{method:'PUT',
    headers:{'X-Journal-Access':'edit'},body:JSON.stringify({code,condition:'Half',rev:db.rev})}));
  assert.equal(queued.status,200);
  await phone.start();
  await phone.page.click('.unmatched summary');
  assert.match(await phone.page.innerText('[data-scan=match'+code+']'),/Review Militarum Green/);
  await phone.scan('match'+code);
  assert.equal(await phone.page.inputValue('#scanCondition'),'Half');
  await phone.scan('confirm');
  await phone.page.waitForSelector('#batchResult:has-text("1 saved")');
  await phone.start();
  await phone.read('5011921262069');
  await phone.page.waitForSelector('#batchResult:has-text("already on rack")');
  const after=await (await worker.fetch(new Request(origin+'/api/journal'))).json();
  assert.equal(after.db.pots.length,3);
  assert.equal(after.db.paintCodes[code],'Militarum Green');
  assert.equal(await phone.page.locator('.unmatched').count(),0);
  assert.deepEqual(errors,[]);
});
