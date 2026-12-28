'use strict';
// Local synthetic owner journal, with no live API or external asset requests.
const {chromium,webkit,devices}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const D=require('../app/core');
async function run(phone){
  const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
  try{
    const p=await browser.newPage(phone?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1280,height:900}});
    p.setDefaultTimeout(5000);
    const db=D.fresh(),u=D.unit('Goblin Wolf Riders',10);
    db.units.push(u);D.focus(db,u);
    const errors=[],icons=new Map();
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.origin!=='https://journal.invalid'||r.request().method()!=='GET')return r.abort();
      if(url.pathname==='/api/journal')return r.fulfill({json:{editor:true,draft:null,db}});
      return r.fulfill({path:path.join(__dirname,'../app',path.basename(url.pathname)||'index.html')});
    });
    await p.goto('https://journal.invalid/');
    await p.waitForSelector('[data-act=newUnit]');
    async function inspect(view){
      const result=await p.evaluate(async()=>{
        await document.fonts.ready;
        const buttons=[...document.querySelectorAll('button')].filter(b=>b.offsetWidth);
        const actions=buttons.map(b=>[b.innerText.trim()||b.getAttribute('aria-label')||'',b.querySelector('svg path')?.getAttribute('d')]);
        const fields=[...document.querySelectorAll('input:not([type=hidden],[type=checkbox],[type=radio],[type=file]),select,textarea,.pickValue')].filter(el=>el.offsetWidth).flatMap(el=>{
          const css=getComputedStyle(el);
          return css.padding==='8px 12px'&&css.fontSize==='16px'&&el.offsetHeight>=44?[]:[[el.id||el.className,css.padding,css.fontSize,el.offsetHeight]];
        });
        return {actions,fields,width:document.documentElement.scrollWidth-innerWidth,
          dialog:document.querySelector('dialog[open]')?.scrollWidth-innerWidth};
      });
      assert.deepEqual(result.fields,[],view+' field styling');
      assert.ok(result.width<=1 && !(result.dialog>1),view+' overflow '+result.width+' / '+result.dialog);
      for(const [name,glyph] of result.actions){
        const group=/^(Add |New unit|Log step)/i.test(name)?'add':/^(Edit |Rename )/i.test(name)?'edit':/^Scan |^Bulk scan/.test(name)?'scan':null;
        if(!group)continue;
        assert.ok(glyph,view+' missing icon '+name);
        if(icons.has(group))assert.equal(glyph,icons.get(group),name);
        icons.set(group,glyph);
      }
    }
    for(const theme of ['sacea','halo','night']){
      await p.evaluate(theme=>document.documentElement.dataset.display=theme,theme);
      for(const tab of ['home','bench','units','rack']){
        await p.click('nav [data-v='+tab+']');
        if(tab==='units'&&!await p.locator('.formationCard[open]').count())await p.click('.rosterRow');
        await inspect(theme+' '+tab);
        const action={home:'newUnit',bench:'log',units:'editUnit',rack:'addPot'}[tab];
        await p.locator('[data-act='+action+']').first().click();
        await p.waitForSelector('#sheet[open]');
        await inspect(theme+' '+action);
        await p.click('#sheet [data-act=close]');
      }
    }
    assert.equal(new Set(icons.values()).size,3);
    assert.deepEqual(errors,[]);
    console.log(phone?'WebKit':'Chrome','passed 3 themes × 4 pages and dialogs');
  }finally{await browser.close()}
}
(async()=>{await run(true);await run(false)})().catch(e=>{console.error(e);process.exitCode=1});
