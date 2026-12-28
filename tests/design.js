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
    const errors=[],icons=new Map(),violations=new Set();
    let editor=true;
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.origin!=='https://journal.invalid'||r.request().method()!=='GET')return r.abort();
      if(url.pathname==='/api/journal')return r.fulfill({json:{editor,draft:null,db}});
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
        const issues=[];
        for(const svg of document.querySelectorAll(':is(.plain,.secondary,.primary,.round,.chip,.gear)>svg')){
          const {width,height}=svg.getBoundingClientRect();
          if(width&&height&&(width!==18||height!==18))issues.push(svg.parentElement.className+' icon '+width+'x'+height);
        }
        // Measure the content box, including states without a scheme button.
        for(const child of document.querySelectorAll('aside .paper > :is(.sectionhead,h2,.tip,.supplyLabel,.potrow),aside .schemeCluster > summary')){
          const panel=child.closest('.paper').getBoundingClientRect(),r=child.getBoundingClientRect(),css=getComputedStyle(child);
          const left=r.left-panel.left+parseFloat(css.paddingLeft);
          const right=panel.right-r.right+parseFloat(css.paddingRight);
          const target=innerWidth>790&&innerWidth<=960?13:17; // includes 1px border
          if(Math.abs(left-target)>1||Math.abs(right-target)>1)issues.push(child.className+' inset '+left+'/'+right);
        }
        const root=document.querySelector('dialog[open]')||document.body;
        const sizes=new Set(['caption','label','body','subhead','heading','section','page'].map(key=>
          parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--type-'+key))*16));
        const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
        const range=document.createRange();
        while(walker.nextNode()){
          const node=walker.currentNode,el=node.parentElement;
          if(el.closest('details:not([open])>:not(summary)')||!node.data.trim()||el.closest('script,style,select,svg,textarea'))continue;
          range.selectNodeContents(node);
          const rects=Array.from(range.getClientRects()).filter(r=>r.width&&r.height);
          if(!rects.length)continue;
          const style=getComputedStyle(el),label=el.className||el.tagName;
          if(rects.length>1)for(const word of node.data.matchAll(/[a-zA-Z]{2,}/g)){
            range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);
            const lines=Array.from(range.getClientRects()).filter(r=>r.width&&r.height);
            if(lines.length>1&&Math.abs(lines[0].top-lines.at(-1).top)>5)issues.push(label+' split word '+word[0]);
          }
          if(!sizes.has(parseFloat(style.fontSize))||!['400','600'].includes(style.fontWeight))
            issues.push(label+' type '+style.fontSize+'/'+style.fontWeight);
          if(!el.getClientRects().length)continue;
          const panel=el.closest('.paper,.step,.partGroup,.componentRecipe,.modelSchemes,.journalCard,.projectCard,.hero,dialog');
          if(!panel)continue;
          const box=panel.getBoundingClientRect();
          for(const r of rects){
            const inset=Math.min(r.left-box.left,box.right-r.right);
            if(inset<11.9||(!panel.matches('dialog')&&(r.top-box.top<5||box.bottom-r.bottom<5)))
              issues.push((panel.className||panel.tagName)+' > '+label+' edge '+Math.round(inset));
          }
        }
        return {actions,fields,issues,width:document.documentElement.scrollWidth-innerWidth,
          dialog:document.querySelector('dialog[open]')?.scrollWidth-innerWidth};
      });
      assert.deepEqual(result.fields,[],view+' field styling');
      for(const issue of result.issues)violations.add(view.split(' ').at(-1)+' '+issue);
      assert.ok(result.width<=1 && !(result.dialog>1),view+' overflow '+result.width+' / '+result.dialog);
      for(const [name,glyph] of result.actions){
        const group=/^(Add\b|New unit|Log step|Create unit)/i.test(name)?'add':/^(Edit |Rename )/i.test(name)?'edit':/^Scan\b|^Bulk scan/.test(name)?'scan':/^Delete /.test(name)?'delete':/^Save\b/.test(name)?'save':null;
        if(!group)continue;
        assert.ok(glyph,view+' missing icon '+name);
        if(icons.has(group))assert.equal(glyph,icons.get(group),name);
        icons.set(group,glyph);
      }
    }
    // Theme rules can supply artwork and colours, never override individual components.
    const overrides=await p.evaluate(()=>{
      const bad=[];
      function check(rules){
        for(const rule of rules){
          if(rule.cssRules)check(rule.cssRules);
          if(!rule.selectorText?.includes('[data-display'))continue;
          if(!/^\[data-display=["']?[a-z]+["']?\]$/.test(rule.selectorText)||
            [...rule.style].some(name=>!name.startsWith('--')&&name!=='color-scheme'))bad.push(rule.selectorText);
        }
      }
      for(const sheet of document.styleSheets)check(sheet.cssRules);
      return bad;
    });
    assert.deepEqual(overrides,[]);
    const layouts=new Map();
    for(const theme of ['sacea','halo','night','mooncap']){
      const accent={sacea:'rgb(255, 156, 85)',halo:'rgb(3, 107, 158)',night:'rgb(99, 234, 255)',mooncap:'rgb(255, 227, 105)'}[theme];
      await p.evaluate(theme=>document.documentElement.dataset.display=theme,theme);
      for(const tab of ['home','bench','units','rack']){
        await p.click('nav [data-v='+tab+']');
        if(tab==='units'&&!await p.locator('.formationCard[open]').count())await p.click('.rosterRow');
        await inspect(theme+' '+tab);
        assert.equal(await p.locator('.brand .sigil').getAttribute('src'),theme==='mooncap'?'mooncap.png':'mark.webp');
        const appearance=await p.evaluate(()=>{
          const nav=getComputedStyle(document.querySelector('nav .selected'),'::after');
          const marks=[];
          for(const [selector,pseudo] of [['.pageTitle h1','::after'],['.hero','::after'],['.rosterGame>summary small','::before']]){
            for(const el of document.querySelectorAll(selector)){
              const style=getComputedStyle(el,pseudo);
              marks.push([style.width,style.height,style.transform,style.backgroundImage]);
            }
          }
          const layout=Array.from(document.querySelectorAll('main :is(h1,.paper,.pass,.step,.armyProgress,.rosterMap,.primary,.secondary,.rosterGame>summary small)'),el=>{
            const style=getComputedStyle(el);
            return [style.fontFamily,style.fontSize,style.fontWeight,style.padding,style.borderWidth,style.borderRadius,style.gap];
          });
          return {marks,layout,underline:[nav.height,nav.backgroundColor]};
        });
        assert.deepEqual(appearance.underline,['3px',accent]);
        assert.ok(appearance.marks.length>=(tab==='units'?2:1));
        for(const [w,h,angle,image] of appearance.marks){
          assert.deepEqual([w,h],['20px','14px']);
          assert.ok(image.includes(accent)&&image.includes('4px')&&image.includes('8px'));
          if(!layouts.has('angle'))layouts.set('angle',angle);
          assert.equal(angle,layouts.get('angle'));
        }
        if(!layouts.has(tab))layouts.set(tab,appearance.layout);
        assert.deepEqual(appearance.layout,layouts.get(tab),theme+' '+tab+' shared layout');
        if(tab==='units'||tab==='rack'){
          const prev=p.viewportSize();
          const primary=p.locator('.titlePair .featured');
          assert.equal(await primary.evaluate(el=>getComputedStyle(el).borderRadius),'6px');
          assert.equal(await primary.locator('svg').evaluate(el=>getComputedStyle(el).color),accent);
          if(tab==='units'){
            const army=p.locator('.armyProgress').first();
            for(const open of [true,false]){
              assert.equal(await army.evaluate(el=>el.parentElement.open),open);
              assert.ok(await army.evaluate(el=>{
                const bar=el.querySelector('.unitSegments').getBoundingClientRect();
                const style=getComputedStyle(el);
                const width=el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
                return Math.abs(bar.width-width)<1&&bar.top>=el.querySelector('strong').getBoundingClientRect().bottom;
              }),theme+' full-width army bar below totals');
              const band=await army.evaluate(el=>getComputedStyle(el).boxShadow);
              assert.ok(band.includes(accent)&&band.includes('4px 0px'),theme+' army accent: '+band);
              await army.locator(':scope > span:first-child').click();
            }
            const card=await p.locator('.formationCard[open]').first().getAttribute('data-unit');
            const toggle=p.locator('.formationCard[data-unit="'+card+'"]>.rosterRow').first();
            const arrow=()=>toggle.locator(':scope > svg').evaluate(el=>{
              const style=getComputedStyle(el);
              return {fill:style.backgroundColor,stroke:style.color,shadow:style.boxShadow,width:style.strokeWidth};
            });
            const opened=await arrow();
            assert.equal(opened.stroke,({halo:'rgb(138, 81, 0)',night:'rgb(255, 204, 108)'})[theme]||accent,theme+' expanded '+card);
            assert.equal(opened.fill,'rgba(0, 0, 0, 0)');
            assert.equal(opened.shadow,'none');
            await toggle.click();
            const folded=await arrow();
            assert.notEqual(folded.stroke,opened.stroke);
            assert.equal(folded.width,opened.width);
            await toggle.click();
            assert.deepEqual(await arrow(),opened,theme+' reopened '+card);
            const corners=await p.locator('.rosterMap').first().evaluate(el=>getComputedStyle(el,'::after').backgroundImage);
            assert.ok(corners.includes(accent),theme+' formation corners: '+corners);
          }
          const actions=p.locator('.titlePair button');
          assert.deepEqual(await actions.allTextContents(),tab==='rack'?['Catalogue','Check a list','Add paint','Scan']:['Import units','New unit']);
          if(tab==='rack')assert.equal(await primary.getAttribute('data-v'),'bulk');
          for(const width of phone?[320,390,430]:[768,960,1320]){
            await p.setViewportSize({width,height:800});
            const size=await actions.evaluateAll(buttons=>buttons.map(b=>[b.offsetWidth,b.offsetHeight,b.scrollWidth-b.clientWidth]));
            const reference='size '+width;
            if(!layouts.has(reference))layouts.set(reference,size[0][0]);
            for(const [w,h,overflow] of size){
              assert.deepEqual([w,h],[phone?layouts.get(reference):140,44]);
              assert.ok(overflow<=1);
            }
            const edge=await primary.evaluate(b=>b.closest('.pageTitle').getBoundingClientRect().right-b.closest('.titlePair').getBoundingClientRect().right);
            assert.ok(Math.abs(edge)<1,'Title actions aligned right');
          }
          await p.setViewportSize(prev);
          await p.click('[data-act=toggleFilters]');
          if(phone)await p.setViewportSize({width:320,height:800});
          await inspect(theme+' filters '+tab);
          await p.setViewportSize(prev);
          await p.click('[data-act=toggleFilters]');
        }
        const action={home:'newUnit',bench:'log',units:'editUnit',rack:'addPot'}[tab];
        await p.locator('[data-act='+action+']').first().click();
        await p.waitForSelector('#sheet[open]');
        await inspect(theme+' '+action);
        await p.click('#sheet [data-act=close]');
      }
    }
    u.models[0].notes='Paint the saddle straps last.';
    D.focus(db,u,[u.models[0].id]);
    D.finishLog(db,{ids:db.selection,part:'Fur',pass:'Basecoats',title:'Undercoat',note:'Two coats',next:'Check the second coat',uses:[{name:'Griff-charger Grey',pot:'new'}]});
    const openBench=async()=>{
      await p.goto('https://journal.invalid/');
      await inspect('populatedHome');
      await p.click('nav [data-v=rack]');
      await inspect('stockedRack');
      await p.click('nav [data-v=bench]');
      await p.waitForSelector('aside .paper');
    };
    await openBench();
    await p.waitForSelector('aside .paper > h2');
    await inspect('unassigned');
    const snap=async name=>{
      if(process.env.PH_QA)await p.locator('aside').screenshot({path:path.join(process.env.PH_QA,(phone?'phone':'desktop')+'-'+name+'.png')});
    };
    await snap('no-options');
    u.schemes=[{part:'Fur',name:'Light grey'},{part:'Fur',name:'Orange fox'}];
    u.models[0].choices.Fur='Light grey';
    for(const isOwner of [true,false]){
      editor=isOwner;
      await openBench();
      await p.click('[data-act=pass][data-v=Basecoats]');
      await p.waitForSelector('.stageSupplies .potrow');
      await p.locator('.variantStep>summary').first().click();
      await p.locator('.schemeCluster>summary').first().click();
      if(!phone){
        const fallback=await p.addStyleTag({content:':root{--ui:Verdana,system-ui;--title:Verdana,system-ui}'});
        await p.setViewportSize({width:791,height:900});
        await inspect('wide font 791');
        await fallback.evaluate(el=>el.remove());
        for(const width of [360,790,791,900,960,961,1024,1141,1280]){
          await p.setViewportSize({width,height:900});
          await inspect('breakpoint '+width);
        }
      }
      for(const theme of ['sacea','halo','night','mooncap']){
        await p.evaluate(theme=>document.documentElement.dataset.display=theme,theme);
        await inspect(theme+' expanded');
        if(editor&&theme==='sacea')await snap('with-options');
        await p.click('[data-act=partRecipes]');
        await inspect(theme+' recipes');
        await p.click('#sheet [data-act=close]');
        if(editor){
          await p.click('[data-act=manageParts]');
          for(const value of ['compact','roomy']){
            await p.click('[data-act=partSpacing][data-v='+value+']');
            await inspect(theme+' '+value);
          }
          await p.click('#sheet [data-act=close]');
        }
      }
    }
    assert.equal(new Set(icons.values()).size,5);
    assert.deepEqual([...violations],[]);
    assert.deepEqual(errors,[]);
    console.log(phone?'WebKit':'Chrome','passed 4 themes, 4 pages, dialogs, owner and reader panels');
  }finally{await browser.close()}
}
(async()=>{await run(true);await run(false)})().catch(e=>{console.error(e);process.exitCode=1});
