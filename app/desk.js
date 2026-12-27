'use strict';
const $=s=>document.querySelector(s), sheet=$('#sheet'), main=$('#main');
const C=Desk, catalogue=C.catalogue(paintSource), palette=new Map(catalogue.map(p=>[p.name,p]));
let db, space='sample', tab='bench', undo, draft=null, progress=false, search='', filter='', pending, timer;
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const day=t=>t?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
const paths={
  brush:'M14 8 20 2l2 2-6 7-5 5-4-4 7-4ZM7 14c-5 0-2 5-5 7 6 1 9-1 8-5',
  wash:'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13ZM9 14c-.5 2 .5 4 2 4',
  spark:'M10 4Q9 12 2 13q7 1 8 9 2-8 9-9-7-1-9-9ZM18 2v6m-3-3h6',
  shield:'M12 2 4 5v6q0 6 8 11 8-5 8-11V5L12 2ZM8 12l3 3 5-6',
  grass:'M2 19q10 3 20 0M11 20Q10 12 3 8q6 1 8 5 0-7 5-11-2 6-1 10 3-4 7-4-6 6-7 12',
  fur:'M3 3l5 4 4-3 4 3 5-4-1 8 1 4-4-1-1 4-4 4-4-4-1-4-4 1 1-4-1-8Zm4 7 2 2m8-2-2 2m-5 4h4',
  shirt:'M8 3 2 6l2 6 3-2v11h10V10l3 2 2-6-6-3q-4 6-8 0Z',
  legs:'M6 3h12l2 18h-6l-2-10-2 10H4L6 3Zm0 4h12',
  boot:'M4 3h9v8l3 3 5 1 1 5H3l1-7V3Zm0 4h9M4 17h17',
  weapon:'M3 21l11-11m-4-1 5 5M13 7l8-5-3 8-4 1z',
  dial:'M12 2v4m0 12v4M2 12h4m12 0h4m-2 0a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  desk:'M4 19h16M5 16l1-4L17 1l4 4L10 16l-5 1zM14 4l4 4M6 12l4 4',
  book:'M3 4q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1zM12 5v15',
  layers:'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  pots:'M6 3h12v4H6zM7 7v2l-2 3v8q0 1 1 1h12q1 0 1-1v-8l-2-3V7M5 13h14M5 18h14',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  plus:'M12 5v14M5 12h14', down:'m6 9 6 6 6-6', next:'m9 6 6 6-6 6',back:'m15 6-6 6 6 6',check:'m4 12 5 5L20 6',close:'M6 6l12 12M6 18 18 6',
  models:'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m2 3q4 1 4 6',
  camera:'M3 6h4l2-3h6l2 3h4q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V7q0-1 1-1zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  undo:'M8 4l-6 6 6 6M2 10h12a7 7 0 0 1 7 7v2',
  edit:'m4 15-1 6 6-1L21 8l-5-5zM13 6l5 5',
  branch:'M6 3v18M6 15q0-4 5-4h1q6 0 6-5V3M15 6l3-3 3 3',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  more:'M5 7h14M5 12h14M5 17h14',
  flag:'M5 22V3c4-3 10 3 15 0v11c-5 3-11-3-15 0',
  circle:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  file:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
  settings:'M3 7h3m4 0h11M3 17h10m4 0h4M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m7 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
};
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const btn=(a,txt,ico='',cls='plain',v='',label='')=>`<button type="button" data-act="${a}" data-v="${esc(v)}" class="${cls}" ${label?'aria-label="'+esc(label)+'" title="'+esc(label)+'"':''}>${ico?icon(ico):''}${txt}</button>`;
const opts=(list,value)=>list.map(x=>`<option ${x===value?'selected':''} value="${esc(x)}">${esc(x)}</option>`).join('');
const badge=state=>`<span class="status ${state.toLowerCase()}">${esc(state)}</span>`;
const dot=(name,large=false)=>`<i class="daub ${large?'big':''}" style="--paint:${palette.get(name)?.hex||'#a29d8c'}"></i>`;
const swatch=name=>`<span class="colour">${dot(name)}${esc(name)}</span>`;
const labelOf=u=>({ork:'Orks',wolf:'Goblins',blank:'Custom unit'})[u.type];
const header=$('#header');
const navs=[['bench','Workbench','dial'],['units','Collection','layers'],['rack','Paint rack','pots']];
const libraryNames={sample:'Sample journal',own:'My journal'};
function toast(msg){
  const t=$('#toast');t.textContent=msg;t.className='on';clearTimeout(timer);
  if(undo&&msg==='Saved on this device')t.insertAdjacentHTML('beforeend',btn('undo','Undo','undo'));
  timer=setTimeout(()=>t.className='',3300);
}
function error(e){
  const msg=e.name==='QuotaExceededError'?'Device storage full. Export your journal before adding more photos.':e.message||'Could not save on this device.';
  if(sheet.open){$('#err').textContent=msg;$('#err').scrollIntoView({block:'nearest'})}
  else toast(msg);
}
function show(title,body,footer=''){
  sheet.innerHTML=`<div class="dialoghead"><h2 tabindex="-1" autofocus>${esc(title)}</h2>${btn('close','','close','round','','Close')}</div><div class="inside">${body}<div id="err" role="alert"></div></div>${footer?'<div class="foot">'+footer+'</div>':''}`;
  if(!sheet.open)sheet.showModal();
  else $('.dialoghead h2').focus({preventScroll:true});
  sheet.scrollTop=0;
}
function close(){sheet.close();sheet.innerHTML=''}

const unit=()=>C.active(db), models=()=>C.group(db), lead=()=>C.current(db);
const listPaints=()=>catalogue.concat(C.unique(db.pots.map(p=>p.name)).filter(n=>!palette.has(n)).map(name=>({name,range:'Personal'})));
function summary(){
  const g=models();
  return g.length===1?g[0].name:g.length===unit().models.length?'All '+g.length+' models':g.length+' of '+unit().models.length+' models';
}
async function load(which){
  space=which;
  db=await Library.read(space);
  if(!db){
    db=C.fresh(space==='sample','wolf');
    db.rev=1;await Library.write(space,db,0);
  }
  draft=await Library.read(space+'-draft')||null;
  undo=null;tab='bench';filter='';search='';
  phase='Basecoats';
  try{
    localStorage.setItem('ph-space',space);
    const pass=localStorage.getItem('ph-pass-'+space);
    if(C.passes.includes(pass))phase=pass;
  }catch{}
  render(true);
}
async function change(fn,message='',options={}){
  if(progress)return;
  progress=true;
  try{
    const prior=db, next=structuredClone(db);
    fn(next);
    next.rev=db.rev+1;
    await Library.write(space,next,db.rev,options.clear?{[space+'-draft']:null}:{});
    undo=options.noUndo?null:prior;
    db=next;
    if(options.clear) draft=null;
    if(options.tab) {tab=options.tab;filter='';search='';if(db.unit!==prior.unit)actions.pass('Basecoats')}
    close(); render(Boolean(options.top));
    if(message)toast(message);
  }finally{progress=false}
}

const displays={
  sacea:{name:'Sa’cea',desc:'Fenrisian blue panels and orange controls',chrome:'#0b1a2b'},
  halo:{name:'Hologram',desc:'Frosted glass, pale grey and sky blue',chrome:'#e5f1f9'},
  night:{name:'Night watch',desc:'Black panels with luminous cyan markings',chrome:'#030c13'}
};
const display=()=>document.documentElement.dataset.display;
function setDisplay(key){
  if(!Object.hasOwn(displays,key))return;
  document.documentElement.dataset.display=key;
  $('meta[name="theme-color"]').content=displays[key].chrome;
  try{localStorage.setItem('ph-display',key)}catch{}
}
setDisplay(display());
function displayForm(){
  show('Display theme',`<div class="themes">${Object.entries(displays).map(([key,theme])=>
    `<button class="preset" data-display="${key}" data-act="theme" data-v="${key}" aria-pressed="${display()===key}">
    <span class="mini" aria-hidden="true"><i></i><b></b><em></em></span>
    <span class="grow"><strong>${theme.name}</strong><small>${theme.desc}</small></span>${display()===key?icon('check',22):''}</button>`).join('')}</div>`);
}
const displayButton=()=>btn('display',`<i class="lens"></i><span>${displays[display()].name}</span>${icon('down',13)}`,'','displayButton','','Display theme · '+displays[display()].name);
const sigil=`<svg viewBox="0 0 84 84" class="sigil" fill="none" aria-hidden="true">
  <circle cx="42" cy="42" r="37" stroke="currentColor" stroke-width="6"/>
  <path stroke="currentColor" stroke-width="6" d="M42 5v25M42 55v24"/>
  <path stroke="currentColor" stroke-width="4" d="M16 42a26 26 0 0 0 52 0"/>
  <circle cx="42" cy="42" r="12" stroke="var(--hot)" stroke-width="7"/>
</svg>`;
// Original map contours and range marks stay sharp at any zoom.
function terrain(){
  let lines='';
  for(let j=0;j<33;j++){
    let path='';
    for(let i=0;i<=96;i++){
      const a=i*Math.PI/48;
      const r=(21+j*8.3)*(1+.091*Math.cos(a*4-j*.041)+.043*Math.sin(6*a+j*.082)+.032*Math.sin(9*a)+.018*Math.cos(13*a-.2*j));
      const x=384+1.92*r*Math.cos(a)+.64*r*Math.sin(a),y=119+r*Math.sin(a)-.28*r*Math.cos(a);
      path+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
    }
    lines+=`<path d="${path}Z" stroke-width="${j%5===0?1.25:.65}"/>`
  }
  return `<svg class="terrain" aria-hidden="true" viewBox="0 0 780 230" preserveAspectRatio="none" fill="none" stroke="currentColor">
  ${lines}<g stroke-dasharray="4 5" stroke-width="1.2"><path d="M0 210 179 116 297 158 458 95 592 148 760 48"/></g>
  <g fill="currentColor">${[[179,116],[297,158],[592,148],[760,48]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3"/>`).join('')}</g>
  </svg>`;
}
const cartography=terrain();
const scope=`<svg viewBox="0 0 240 240" class="scope" fill="none" stroke="currentColor" aria-hidden="true">
  <circle cx="120" cy="120" r="111" opacity=".45" stroke-dasharray="44 4 19 3 142 7"/>
  <circle cx="120" cy="120" r="101" opacity=".7" stroke-dasharray=".9 4.39" stroke-width="5"/>
  <circle cx="120" cy="120" r="92" opacity=".72" stroke-dasharray="86 8 41 9 1 144" stroke-width="2.2" transform="rotate(-68 120 120)"/>
  <circle cx="120" cy="120" r="83" opacity=".37" />
  <circle cx="120" cy="120" r="74" opacity=".6" stroke-dasharray="3 4"/>
  <path d="M120 0v36m0 168v36M0 120h36m168 0h36M43 43l14 14m126 126 14 14M43 197l14-14M183 57l14-14" opacity=".8"/>
  <g stroke="var(--hot)" stroke-width="4"><path d="M28 120a92 92 0 0 1 27-65M212 120a92 92 0 0 1-27 65"/></g>
  <path d="M120 25l-4-7h8zm0 190-4 7h8zM25 120l-7 4v-8zm190 0 7 4v-8z" stroke="none" fill="currentColor"/>
</svg>`;
const glyphs=`<svg aria-hidden="true" viewBox="0 0 110 15" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M1 2h9v5H1m4 2v5M16 1v13m5-13v12h7m5-12v13m6-13v13m6-13v6h8V1m-4 7v6M59 2h9v11h-9m5-8v5m10-9v13m5-13v6h7v7m5-12h7v11h-7zM104 1v13m5-13v5"/></svg>`;
function holo(rows){
  const {count,all}=stats(rows);
  return `<div class="holograph" aria-hidden="true">${cartography}<div class="graticule"></div>
   <div class="sight">${scope}${sigil}</div>
   <div class="callout"><span>KAUYON</span>${glyphs}</div></div>
   <div class="tracker"><span><b>${count}</b> / ${all} steps</span><i><s style="width:${all?100*count/all:0}%"></s></i></div>`;
}
const symbols={'Wolf fur':'fur',Skin:'fur',Shirt:'shirt',Trousers:'legs',Boots:'boot',Weapon:'weapon',Varnish:'shield',Base:'grass',Armour:'shield',Teeth:'spark'};

function render(top=false){
  const sample=space==='sample';
  header.innerHTML=`<div class="wrap head"><button class="brand" data-act="tab" data-v="bench">${sigil}<span>Patient <b>Hunter</b></span></button>
  <nav aria-label="Journal">${navs.map(([key,title,ico])=>btn('tab',title,ico,key===tab?'selected':'',key)).join('')}</nav>
  <div class="right">${displayButton()}${btn('space',(sample?'Sample':'My')+'<span>journal</span>'+icon('down',13),'','mode '+(sample?'demo':''),'',libraryNames[space])}${btn('settings','','settings','gear','','Settings and backup')}</div></div>`;
  main.innerHTML=`<div class="wrap">${tab==='bench'?bench():tab==='units'?unitsPage():rackPage()}
  <footer><span>${space==='sample'?'Sample journal · separate from My journal':'My journal · this browser only'}</span><div>${undo?btn('undo','Undo','undo'):''}${btn('issues','Report an issue','flag')}${btn('settings','Backup','save')}</div></footer></div>`;
  const activeFur=$('.variation.active');
  if(activeFur)activeFur.parentElement.scrollLeft=Math.max(0,activeFur.offsetLeft-activeFur.parentElement.offsetLeft-70);
  if(top)window.scrollTo(0,0);
}
function empty(){
  return `<section class="empty"><div class="eyebrow">My journal</div><h1>Your first unit</h1><p>Choose a starting recipe or begin with a blank page. Add a photo and a note whenever you paint.</p>${btn('newUnit','New unit','plus','primary')} ${btn('import','Add paints','pots','secondary')}</section>`;
}
function variations(m){
  if(!m.choices['Wolf fur']||unit().models.length>10)return '';
  return '<div class="variations" aria-label="Choose a rider by fur finish">'+unit().models.map((r,i)=>{
    const fur=r.choices['Wolf fur'];
    if(!fur)return '';
    const title=r.name+' · '+fur;
    return btn('single',dot(C.finishes['Wolf fur'][fur][2][1])+esc(fur),'','variation '+(m.id===r.id?'active':''),r.id,title);
  }).join('')+'</div>';
}

let phase='Basecoats';
const product={
  wolf:{name:'Goblin Wolf Riders',site:'https://www.warhammer.com/shop/orc-and-goblin-tribes-goblin-wolf-rider-mob-2024',photo:'https://assets.warhammer-community.com/articles/93478d62-8e0f-4ce2-9fa0-2937e47e3434/7sloeujkndo1j0ax.jpg'},
  ork:{name:'Ork Nobz',site:'https://www.warhammer-community.com/en-gb/articles/ovhxxpnh/revealed-new-ork-nobz-and-warbikes-are-coming/',photo:'https://assets.warhammer-community.com/articles/0-2026/august/wc10-08/image2-aqdichwqzt.jpg'}
};
function art(u){
  const ref=product[u.type];
  const group=u===unit()&&tab==='bench'?models():u.models;
  const recent=group.flatMap(m=>m.steps).map(s=>s.done).filter(d=>d?.photo).sort((a,b)=>b.date.localeCompare(a.date))[0];
  if(recent)return `<figure class="reference ownpic"><img src="${db.photos[recent.photo]}" alt="Latest saved step for ${esc(u.name)}"><figcaption>Last session</figcaption></figure>`;
  if(!ref)return '';
  return `<a class="reference" href="${ref.site}" target="_blank" rel="noopener noreferrer"><span class="fallback">${icon('camera',24)} View miniature</span><img referrerpolicy="no-referrer" alt="${ref.name} miniature reference" src="${ref.photo}"><span class="credit">Games Workshop · Reference</span></a>`;
}
document.addEventListener('error',e=>{if(e.target.matches?.('.reference img'))e.target.hidden=true},true);
const currentRows=()=>C.planned(models()).filter(s=>C.pass(s)===phase);
const currentRow=()=>currentRows().find(x=>!x.done);
const stats=rows=>{
  const all=rows.reduce((n,r)=>n+r.members.length,0),left=rows.reduce((n,r)=>n+r.waiting.length,0);
  return {all,count:all-left};
};
function bench(){
  if(!unit())return empty();
  const u=unit(), m=lead(), g=models(), all=C.planned(g);
  const recent=all.flatMap(x=>x.events).sort((a,b)=>b.date.localeCompare(a.date))[0];
  const supplies=C.supplies(g);
  const rows=all.filter(s=>C.pass(s)===phase);
  const chosen=rows.find(r=>r.waiting.length);

  const grouped=all;
  const tabs=C.passes.map((p,i)=>{
    const {count,all}=stats(grouped.filter(r=>C.pass(r)===p));
    const glyph=['brush','wash','spark','shield','grass'][i];
    return `<button class="pass ${phase===p?'active':''}" data-act="pass" data-v="${p}" aria-pressed="${phase===p}">${icon(glyph,21)}<span>${p}</span><small>${all&&all===count?icon('check',14):''}${count}/${all}</small><i style="width:${all?100*count/all:0}%"></i></button>`
  }).join('');
  return `<section class="hero">${holo(grouped)}
    <div class="intro">
    <div class="eyebrow"><i></i> ${esc(labelOf(u))} &nbsp; / &nbsp; ${u.models.length} ${u.models.length===1?'model':'models'}</div>
    <button class="unitSwitch" data-act="pickUnit"><h1>${esc(u.name)}</h1>${icon('down',21)}</button>
    <div class="actions">${btn(draft?'draft':'log',draft?'Resume draft':'Log step',draft?'edit':'plus','primary') + btn('select',esc(summary())+icon('down',14),'models','secondary') +btn('history','History','circle','plain','','Painting history')}</div>
    </div>
  </section>
  <div class="passbar" aria-label="Painting passes">${tabs}</div>
  <div class="board"><div class="sequence"><div class="sectionhead"><h2>${phase}</h2>
  <div class="links">${rows.filter(r=>r.waiting.length).length>1?btn('batch','Log together','layers'):''}${btn('insert','Add steps','plus')}</div></div>
  ${recent?.next?`<div class="reminder"><b>Next time</b> ${esc(recent.next)}</div>`:''}
  ${phase==='Basing'||phase==='Varnish'?'':variations(m)}
  <div class="timeline">${rows.map((x,i)=>stepRow(x,i,chosen)).join('')||sub('No steps in this pass. Add instructions or record a note.')}</div>
  <div class="rowActions">${btn('free','Separate note','plus')+btn('history','View history','circle')}</div>
  </div>
  <aside>
  <section class="paper"><div class="sectionhead"><h2>${icon("layers",19)}Finishes</h2>${btn('finishes','Edit','edit')}</div>
    ${Object.entries(m.choices).map(([part,finish])=>{
      const mixed=g.some(z=>z.choices[part]!==finish);
      return `<button class="finish" data-act="finish" data-v="${part}">${icon(symbols[part]||"layers",17)}<span>${part}</span><span>${mixed?'Mixed':esc(finish)}</span>${icon('down',15)}</button>`
    }).join('')||'<p class="tip">Add a method for a part of your model.</p>'}
  </section>
  <section class="paper"><div class="sectionhead"><h2>${icon("pots",19)}Supplies</h2>${btn('supplies','See all')}</div>
  ${supplies.slice(0,5).map(n=>paintRow(n)).join('')||'<p class="tip">No paints planned.</p>'}</section>
  ${art(u)}
  </aside>
  </div>`;
}
function stepRow(x,i,chosen){
  const state=x.done?'done':x===chosen?'current':'future';
  const p=x.done?.applied||x.done?.paints||x.paints;
  const scope=x.waiting.length===1&&models().length>1?modelBy(x.waiting[0]).name:x.waiting.length>1?x.waiting.length+' models':'';
  return `<article class="step ${state} ${x.extra?'extra':''}">
  <span class="node">${x.done?(x.done.skipped?'–':icon('check',18)):String(i+1).padStart(2,'0')}</span>
  <div class="stepbody"><button class="stepopen" data-act="step" data-v="${i}">
  <span class="steptext"><small>${esc(x.part)}${x.extra?' · Extra step':''}${x.done?' · '+(x.done.skipped?'Skipped':day(x.done.date)):scope?' · '+esc(scope):''}</small><strong>${esc(x.title)}</strong></span>
  ${x.done?.photo?`<img class="thumb" alt="Step photograph" src="${db.photos[x.done.photo]}">`:''}</button>
  <div class="paints">${p.map(swatch).join('')}${!x.done&&x.finish?btn('finish',esc(x.finish)+icon('down',13),'','method',x.part):''}</div>
  ${x.done?.note?`<p class="desc">${esc(x.done.note)}</p>`:''}</div>
  ${x.done?btn('step','View','','plain',i):btn('logRow','Log','plus','secondary',i,'Log '+x.title)}</article>`
}
function batchForm(){
  if(draft)return draftBlock();
  const rows=currentRows();
  show('Log together',sub('Select the parts you worked on in this pass. One note and photograph will apply to all selected parts. Confirm the paints on the next screen.')+
  rows.map((s,i)=>s.done?'':`<label class="checkrow"><input type="checkbox" data-row="${i}"><span class="grow"><strong>${esc(s.title)}</strong><small>${esc(s.finish||s.part)} · ${s.waiting.length} model(s)</small><span class="paints">${s.paints.map(swatch).join('')}</span></span></label>`).join(''),primary('batchLog','Review shared step'));
}
function paintRow(n){
  const {pots,state}=C.stock(db,n);
  const p=palette.get(n);
  return `<button class="potrow" data-act="pot" data-v="${esc(n)}">${dot(n,true)}<span class="grow"><strong>${esc(n)}</strong><small>${esc(p?.range||'Personal')}${pots.length?' · '+pots.length+' pot'+(pots.length===1?'':'s'):''}</small></span>${badge(state)}</button>`
}


const field=(name,input)=>`<label class="field"><span>${name}</span>${input}</label>`;
const input=(id,value='',placeholder='',limit=100)=>`<input id="${id}" maxlength="${limit}" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
const primary=(action,title,v='')=>btn(action,title,'','primary',v);
const sub=t=>`<p class="tip">${esc(t)}</p>`;
function unitsPage(){
  return `<div class="pageTitle"><h1>Collection</h1>${btn('newUnit','New unit','plus','primary')}</div>
    ${db.units.length?'':'<p>Add your first unit to start painting.</p>'}
    <div class="unitgrid">${db.units.map(u=>`<article class="paper tile">${art(u)}
    <button class="unitCard" data-act="pick" data-v="${u.id}"><div class="grow"><small>${labelOf(u)} · ${u.models.length} models</small><h2>${esc(u.name)}</h2></div>${''}</button>
    ${u.models.map(m=>`<div class="modelrow"><button data-act="single" data-v="${m.id}"><span class="grow"><strong>${esc(m.name)}</strong><small>${esc(m.stage)} · ${esc(C.next(m)?.title||'No planned steps')}</small></span></button>${btn('editModel','','edit','round',m.id,'Edit '+m.name)}</div>`).join('')}</article>`).join('')}</div>`
}
function rackPage(){
  return `<div class="pageTitle"><h1>Paint rack</h1><div class="links">${btn('import','Check a list','file','secondary')+btn('addPot','Add paint','plus','primary')}</div></div>
    <div class="filters">${input('rackSearch',search,'Search paints and supplies…')}<select id="stockFilter" aria-label="Filter by stock">${opts(['All stock','Ready','Low','Check','Missing'],filter)}</select></div>
    <div id="potlist">${rackList()}</div>`
}
function rackList(){
  const names=C.unique(db.pots.map(x=>x.name).concat(db.units.flatMap(u=>C.supplies(u.models)))).sort()
   .filter(n=>C.normal(n).includes(C.normal(search))&&(!filter||filter==='All stock'||C.stock(db,n).state===filter));
  return `<p class="tip">${names.length} colours and supplies · includes planned paints</p><div class="rackgrid">${names.map(paintRow).join('')||'Nothing here yet.'}</div>`
}
function modelBy(id){return db.units.flatMap(u=>u.models).find(m=>m.id===id)}
function openUnit(id,one){
  if(draft)return draftBlock();
  const u=db.units.find(u=>u.id===id||u.models.some(m=>m.id===id));
  return change(d=>C.focus(d,u,one?[id]:undefined),'',{tab:'bench',top:true});
}
function selection(){
  if(draft)return draftBlock();
  show('Choose models',`<div class="sectionhead"><b>${esc(unit().name)}</b>${btn('all','Select all')}</div>
  ${unit().models.map(m=>`<label class="checkrow"><input type="checkbox" class="choose" value="${m.id}" ${db.selection.includes(m.id)?'checked':''}><span class="grow"><strong>${esc(m.name)}</strong><small>${esc(C.next(m)?.title||'No planned steps')}${m.choices['Wolf fur']?' · '+esc(m.choices['Wolf fur']):''}</small></span></label>`).join('')}`,primary('setSelection','Apply selection'));
}
function modelForm(m){
  const stages=['On sprue','Assembled','Unpainted','Primed','Painting','Painted','Based','Game-ready','Showcase-ready'];
  show('Model details',field('Name',input('mname',m.name))+field('Current milestone',`<select id="mstage">${opts(stages,m.stage)}</select>`)+field('Story and personal notes',`<textarea id="mnotes" rows="5">${esc(m.notes)}</textarea>`),primary('updateModel','Save model',m.id));
}
function newUnit(){
  if(draft)return draftBlock();
  show('New unit',sub('Adding to '+libraryNames[space]+'.')+field('Unit name',input('name','','e.g. Winter riders'))+field('Number of models','<input id="count" type="number" min="1" max="50" value="1">')+
   field('Start with',`<select id="template"><option value="blank">Blank journal</option><option value="wolf">Goblin riders · ash grey fur</option><option value="ork">Ork Nobz · red armour</option></select>`)+sub('Start with one to fifty models. You can rename them and adjust their finishes later.'),primary('create','Create unit'));
}
function finishMenu(){
  show('Component finishes',sub('Applies to '+summary()+'. Pick a part to change its method.')+
    Object.keys(C.finishes).map(k=>`<button class="finish" data-act="finish" data-v="${k}"><span>${k}</span><span>${esc(C.unique(models().map(m=>m.choices[k]||'Add')).length>1?'Mixed':lead().choices[k]||'Add')}</span>${icon('next',15)}</button>`).join(''));
}
function finishForm(part){
  if(draft)return draftBlock();
  const choices=C.finishes[part];
  show(part,sub('Choose a method for '+summary()+'. Completed coats stay in the journal. This replaces the remaining steps for this part, including any extra steps.')+
    Object.entries(choices).map(([name,items])=>`<label class="checkrow"><input type="radio" name="finish" value="${name}" ${models().every(m=>m.choices[part]===name)?'checked':''}><span class="grow"><strong>${name}</strong><small>${items.map(s=>s[1]).join(' · ')}</small></span><span class="palette">${items.map(s=>dot(s[1])).join('')}</span></label>`).join('')+
    `<div class="links">${btn('select','Choose models','models')}</div>`,primary('applyFinish','Apply to '+esc(summary()),part));
}
function insertForm(){
  if(draft)return draftBlock();
  const s=currentRow();
  show('Add steps here',field('Which models?',`<select id="target"><option value="">${esc(summary())}</option>${models().length===1?'':models().map(m=>`<option value="${m.id}">${esc(m.name)} only</option>`).join('')}</select>`)+
  field('Component',input('part',s?.part||'Skin'))+
  field('One instruction per line',`<textarea id="steps" rows="4" placeholder="Highlight the brows with Skarsnik Green&#10;Pick out the ears with Nurgling Green"></textarea>`)+
  btn('example','Use two example highlights','plus')+sub('Recognised paints appear when you log each step. Afterwards, each model returns to its own next step.'),primary('addSteps','Insert before next step'));
}
function entryHTML(x){
  const d=x.done;
  return `<small>${esc(x.part)}${x.finish?' · '+esc(x.finish):''}${x.extra?' · Extra step':''}</small>
  <p>${esc(x.detail)}</p>
  ${d?`<p class="entry">${esc(d.note)}</p><small>${day(d.date)} · ${new Date(d.date).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})} · ${d.skipped?'Skipped':'Completed'}</small>`:''}
  <div class="paints">${(d?.applied||d?.paints||x.paints).map(swatch).join('')}</div>
  ${d?.photo?`<img class="fullphoto" alt="Step photograph" src="${db.photos[d.photo]}">`:''}
  ${d?.next?sub('Next time · '+d.next):''}`
}
function viewStep(i){
  const x=currentRows()[i];
  show(x.title,entryHTML(x),x.done?'':primary('logRow','Log this step',i)+btn('skip','Skip step','','plain',i));
}
function history(){
  const events=new Map();
  for(const m of models()) for(const s of m.steps) if(s.done){
    if(!events.has(s.done.id)) events.set(s.done.id,{s:{...s},names:[]});
    const record=events.get(s.done.id);
    if(!record.names.includes(m.name))record.names.push(m.name);
    if(s.done.applied){record.s.done={...s.done,applied:undefined};record.s.finish='';record.s.detail=''}
    record.s.part=s.done.parts||s.part;
    record.s.title=s.done.action||s.title;
  }
  show('Painting history',[...events.values()].sort((a,b)=>b.s.done.date.localeCompare(a.s.done.date)).map(({s,names})=>`<div class="history"><small>${names.map(esc).join(', ')}</small><h3>${esc(s.title)}</h3>${entryHTML(s)}</div>`).join('')||sub('No completed steps for this selection yet.'));
}


let editing,readToken=0,writing=Promise.resolve(),photoReading=false;
function keep(){
  draft=structuredClone(editing);
  const snap=draft,lib=space;
  writing=writing.then(()=>Library.saveDraft(lib,snap)).catch(error);
}
function draftBlock(){
  show('A step is in progress',sub('Finish your draft or discard it before changing models or their recipes.'),primary('draft','Resume draft')+btn('discard','Discard draft'));
}
function use(name){
  const pots=C.stock(db,name).pots.filter(p=>['Open','Low'].includes(p.status));
  return {name,pot:pots.length===1?pots[0].id:'',status:''};
}
function startLog(free,rows){
  if(draft)editing=structuredClone(draft);
  else {
    const chosen=rows||(free?[]:[currentRow()].filter(Boolean));
    const s=chosen[0],ids=s?C.unique(chosen.flatMap(r=>r.waiting)):db.selection;
    const title=chosen.length>1?phase+' · '+chosen.length+' parts':s?.title||'';
    const part=s?C.unique(chosen.map(r=>r.part)).join(', '):'General';
    editing={ids,pass:phase,keys:chosen.map(r=>r.id),step:s?.id||'',title,part,
      uses:C.unique(chosen.flatMap(x=>x.paints)).map(use),removed:[],note:'',next:'',photo:''};
  }
  logForm();
}
function logForm(){
  const e=editing;
  const action=e.step?esc(e.title):'Separate entry';
  const who=e.ids.length<=3?e.ids.map(i=>esc(modelBy(i).name)).join(', '):e.ids.length+' models';
  show('Log step',`<div class="context"><strong>${action}</strong><p>${who} · ${esc(unit().name)}</p></div>
  ${!e.step?field('Component',input('logPart',e.part))+field('Title',input('logTitle',e.title,'Painting note')):sub(e.part+' · '+(e.pass||phase)+'. Remove any paints you did not use.'+(e.keys?.length>1?' Each part keeps its selected colours. New colours apply to all selected parts.':''))}
  <div id="photo">${photoHTML()}</div>
  ${field('What did you do?',`<textarea id="logNote" rows="3" placeholder="Type or dictate a note, including paints and results…">${esc(e.note)}</textarea>`)}
  <div class="sectionhead"><b>Paints & materials</b>${btn('findPaint','Add paint','plus')}</div>
  <div id="uses">${usesHTML()}</div>
  ${field('Next time (optional)',input('logNext',e.next,'What should you do next?',500))}
  <div class="rowActions">${btn('discard','Discard draft')}<small>This browser · ${libraryNames[space]}</small></div>`,
  primary('complete','Save & next'));
}
function photoHTML(){
  return editing.photo?`<div class="photoBox"><img alt="Attached photo" src="${editing.photo}">${btn('removePhoto','Remove','close')}</div>`:
   `<label class="addPhoto">${icon('camera',21)} Add photo<input id="photoInput" type="file" accept="image/*"></label>`;
}
function usesHTML(){
  return editing.uses.map((u,i)=>{
    const {pots}=C.stock(db,u.name), found=pots.find(p=>p.id===u.pot);
    return `<div class="use">
    <div class="sectionhead"><strong>${swatch(u.name)}</strong>${btn('removeUse','','close','round',i,'Remove '+u.name)}</div>
    <div class="potselect"><select aria-label="Pot for ${esc(u.name)}" data-pot="${i}">
    <option value="">Log only / borrowed</option>
    ${pots.map((p,j)=>`<option value="${p.id}" ${p.id===u.pot?'selected':''}>Pot ${j+1} · ${p.status}</option>`).join('')}
    <option value="new" ${u.pot==='new'?'selected':''}>Add my pot</option></select>
    ${u.pot?`<select aria-label="Condition of ${esc(u.name)}" data-condition="${i}">${opts(['Open','Low','Empty'],u.status|| (found?.status==='Low'?'Low':'Open'))}</select>`:''}</div></div>`
  }).join('')||sub('No paint selected. Add a name to the note or pick a paint.');
}
function paintSearch(){
  show('Choose a paint',field('Citadel or personal paint',input('paintQuery','','Type a colour or material'))+'<div id="matches"></div>',btn('returnLog','Back to step','back'));
  matches();$('#paintQuery').focus();
}
function matches(){
  const q=$('#paintQuery').value.trim(), n=C.normal(q);
  const list=listPaints().filter(p=>C.normal(p.name).includes(n));
  $('#matches').innerHTML=(q&&!list.some(p=>C.normal(p.name)===n)?btn('choosePaint','Use “'+esc(q)+'”','plus','plain',q):'')+
    list.slice(0,12).map(p=>`<button class="potrow" data-act="choosePaint" data-v="${esc(p.name)}">${dot(p.name,true)}<strong class="grow">${esc(p.name)}</strong><small>${esc(p.range)}</small></button>`).join('');
}
function updateNote(){
  const e=editing, note=$('#logNote').value;
  const found=C.detect(note,listPaints());
  e.note=note;
  e.uses=e.uses.filter(p=>!p.auto || found.names.includes(p.name));
  for(const name of found.names)if(!e.removed.includes(name)&&!e.uses.some(u=>u.name===name))
    e.uses.push({...use(name),auto:true});
  if(!e.manualNext) e.next=$('#logNext').value=found.next;
  for(const u of e.uses) if(!u.manualStatus)u.status=found.low&&e.uses.length===1?'Low':'';
  $('#uses').innerHTML=usesHTML();keep();
}
async function photo(file){
  if(!file)return;
  if(!/^image\/(jpeg|jpg|png|webp|gif|heic|heif)$/i.test(file.type))throw Error('Choose a camera photo, JPEG, PNG or WebP file.');
  if(file.size>18*1024*1024)throw Error('Choose a photo smaller than 18 MB for this journal.');
  const t=++readToken;
  photoReading=true;
  try{
    const data=await new Promise((ok,no)=>{
      const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(file)
    });
    if(t===readToken){
      editing.photo=data;
      if($('#photo'))$('#photo').innerHTML=photoHTML();
      keep();
    }
  }finally{photoReading=false}
}
async function complete(){
  if(photoReading)throw Error('Your photo is still loading.');
  if(editing.step&&!editing.uses.length&&!editing.note.trim()&&!editing.photo)throw Error('Add a note or confirm the paint used.');
  if(!editing.step&&!editing.note.trim()&&!editing.photo&&!editing.title.trim())throw Error('Start with a photo, a title or a note.');
  await writing;
  return change(d=>C.finishLog(d,editing),'Saved on this device',{clear:true,top:true});
}
function showPot(name){
  const p=palette.get(name);
  const {pots}=C.stock(db,name);
  show(name,`<div class="sectionhead"><strong>${swatch(name)}</strong><small>${esc(p?.range||'Personal')} ${esc(p?.hex||'')}</small></div>
  ${pots.length?'':sub('No pot recorded. Add one if you have it at home.')}
  ${pots.map((v,i)=>field('Pot '+(i+1)+' · checked '+day(v.checked)+(v.used?' · used '+day(v.used):''),`<select data-potid="${v.id}">${opts(C.modes,v.status)}</select>`)).join('')}
  ${field('Additional pot',`<select id="plusPot">${opts(['None',...C.modes],pots.length?'None':'Open')}</select>`)}
  ${sub('Only confirm pots you checked. Low or dry stock never hides a usable spare.')}`,primary('savePots','Confirm pots',name))
}
function importList(){
  show('Check a list',sub('Paste one paint per line, with an optional count. You can also open a plain CSV or text file. This checks totals against your rack.')+
    field('Paints and quantities','<textarea rows="7" id="paste" placeholder="Khorne Red,2&#10;Agrax Earthshade,1"></textarea>')+
    '<input type="file" id="csv" accept=".csv,.txt,text/plain,text/csv">'+btn('demoPaste','Try sample list'),primary('preview','Review counts'));
}
function preview(){
  pending=C.preview($('#paste').value,listPaints(),db);
  if(!pending.length) throw Error('Paste at least one paint.');
  show('Check the shelf',sub('Only additions are proposed. Uncheck any uncertain matches. Existing pots stay unchanged. New pots start as “Check” unless you confirm them.')+
    pending.map((r,i)=>`<label class="checkrow"><input type="checkbox" data-count="${i}" ${r.add?'checked':'disabled'}><span class="grow"><strong>${swatch(r.name)}</strong><small>Listed ${r.count} · Already recorded ${r.existing} · Add ${r.add}</small></span></label>`).join('')+field('Condition for additions',`<select id="bulk">${opts(['Check','Open','Sealed','Low'],'Check')}</select>`),
    primary('importSave','Confirm additions')+btn('import','Back','back'));
}


function settings(){
  show('Settings & backup',`<div class="context"><strong>${libraryNames[space]}</strong><p>Saved on this device. No cloud sync.</p></div>
  <div class="links">${btn('space','Switch journal','book','secondary')}${btn('display','Display theme','dial','secondary')}</div>
  ${btn('issues','Report an issue or suggest a change','flag','wide plain')}
  <h3>Keep a copy</h3>${sub('The backup includes photos, stock and completed entries. Save any draft first. Keep a copy outside the app and check that the file opens.')}
  <div class="links">${btn('backup','Export backup','save','primary')+btn('restore','Restore','file','secondary')}</div>
  <h3>About Patient Hunter</h3>${sub('Use your keyboard microphone for dictation. Your work is saved in this browser. Model reference photos are linked from Warhammer Community. Sample recipes and colour swatches are illustrative. The display colours are inspired by Sa’cea and the Kauyon strategy. This independent fan journal is unaffiliated with Games Workshop.')}
  <details><summary>Paint catalogue & credits</summary><p>Miniature Painter Pro · Citadel Colour table · December 2026</p><pre>${esc(paintLicence)}</pre></details>`);
}
async function backup(){
  if(draft)return draftBlock();
  const text=JSON.stringify({format:'patient-hunter-1',space,date:C.now(),db});
  const file=new File([text],'Patient-Hunter-'+space+'-'+C.now().slice(0,10)+'.json',{type:'application/json'});
  if(navigator.canShare?.({files:[file]})){
    try { await navigator.share({files:[file]});return }
    catch(e){if(e.name==='AbortError')return}
  }
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);a.download=file.name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
async function restore(file){
  if(!file)return;
  const data=JSON.parse(await file.text());
  if(data.format!=='patient-hunter-1'||data.space!==space)throw Error('Use a backup from '+libraryNames[space]+'. Switch journals first if needed.');
  pending=Library.validate(data.db);
  show('Replace this journal?',sub('This replaces '+libraryNames[space]+' on this device with '+pending.units.length+' units and '+pending.pots.length+' pots from '+day(data.date)+'. Export a copy first if you need it.'),primary('replace','Replace journal')+btn('close','Cancel'));
}
const val=id=>$('#'+id).value.trim();
function requireText(s){ if(!s)throw Error('Enter a name.');return s }
const actions={
  display:displayForm,
  theme:v=>{setDisplay(v);close();render()},
  close,
  tab:v=>{tab=v;filter='';search='';render(true)},
  space:()=>show('Choose journal',sub('Your journal and the sample have separate photos, entries and stock in this browser.')+Object.entries(libraryNames).map(([k,n])=>btn('switch',n+(k===space?' · current':''),'book','wide secondary',k)).join('')),
  switch:async v=>{await writing;close();await load(v)},
  settings,backup,
  issues:()=>IssueReport.open(navs.find(n=>n[0]===tab)[1]),
  restore:()=>draft?draftBlock():show('Restore a backup','<input type="file" id="restore" accept=".json,application/json">'),
  replace:()=>change(d=>{Object.assign(d,pending)},'Journal restored',{tab:'bench',top:true}),
  undo:()=>draft?draftBlock():change(d=>Object.assign(d,undo),'Undone',{noUndo:true}),
  pickUnit:()=>show('Choose a unit',db.units.map(u=>btn('pick',esc(u.name),'layers','secondary wide',u.id)).join('')+btn('newUnit','New unit','plus','wide')),
  pick:v=>openUnit(v,false),single:v=>openUnit(v,true),
  select:selection,
  all:()=>document.querySelectorAll('.choose').forEach(el=>el.checked=true),
  setSelection:()=>change(d=>C.focus(d,unit(),Array.from(document.querySelectorAll('.choose:checked'),el=>el.value)),'Selection saved',{top:true}),
  newUnit,create:()=>{
    const count=Number(val('count'));
    if(!Number.isInteger(count)||count<1||count>50)throw Error('Choose between 1 and 50 models.');
    const u=C.unit(requireText(val('name')),val('template'),count);
    return change(d=>{d.units.push(u);C.focus(d,u)},'Unit created',{tab:'bench',top:true});
  },
  editModel:v=>modelForm(modelBy(v)),
  updateModel:v=>change(d=>Object.assign(d.units.flatMap(u=>u.models).find(m=>m.id===v),{name:requireText(val('mname')),notes:val('mnotes'),stage:val('mstage')}),'Model saved'),
  finishes:finishMenu, finish:finishForm,
  applyFinish:v=>{
    const value=$('input[name=finish]:checked')?.value;
    if(!value)throw Error('Choose a method.');
    return change(d=>C.group(d).forEach(m=>C.changeFinish(m,v,value)),'Finish saved');
  },
  insert:insertForm,
  example:()=>{$('#steps').value='Highlight the brows with Skarsnik Green\\nPick out the ears with Nurgling Green'.replace('\\n','\n');$('#part').value='Skin'},
  addSteps:()=>{
    const part=requireText(val('part')),target=val('target');
    const steps=val('steps').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(title=>({title,part,paints:C.detect(title,listPaints()).names,detail:''}));
    if(!steps.length)throw Error('Enter at least one step.');
    return change(d=>{if(target)d.selection=[target,...d.selection.filter(id=>id!==target)];C.insert(C.group(d).filter(m=>!target||m.id===target),steps.map(s=>({...s,pass:phase})),phase)},'Steps added',{top:true});
  },
  pass:v=>{phase=v;try{localStorage.setItem('ph-pass-'+space,v)}catch{};render()},
  step:viewStep,
  logRow:v=>startLog(false,[currentRows()[Number(v)]]),
  batch:batchForm,
  batchLog:()=>{
    const rows=currentRows();
    const chosen=Array.from(document.querySelectorAll('[data-row]:checked'),el=>rows[Number(el.dataset.row)]);
    if(!chosen.length)throw Error('Select the parts you painted.');
    startLog(false,chosen);
  },
  history, log:()=>startLog(false),free:()=>startLog(true),draft:()=>startLog(false),
  skip:i=>{
    if(draft)return draftBlock();
    const s=currentRows()[i];
    show('Skip this step?',sub('Record a skip for '+s.waiting.length+' model(s). No paint use will be recorded.'),primary('confirmSkip','Skip without paint',i)+btn('close','Cancel'));
  },
  confirmSkip:i=>change(d=>{
    const row=currentRows()[i];
    const event={id:C.id(),date:C.now(),note:'Skipped',next:'',photo:'',paints:[],skipped:true};
    for(const m of C.group(d))if(row.waiting.includes(m.id))m.steps.find(s=>s.id===row.id).done=event;
  },'Step skipped'),
  findPaint:paintSearch,returnLog:logForm,
  choosePaint:n=>{
    editing.removed=editing.removed.filter(x=>x!==n);
    if(!editing.uses.some(u=>u.name===n))editing.uses.push(use(n));
    keep();logForm()
  },
  removeUse:i=>{editing.removed.push(editing.uses.splice(Number(i),1)[0].name);keep();$('#uses').innerHTML=usesHTML()},
  removePhoto:()=>{editing.photo='';keep();$('#photo').innerHTML=photoHTML()},
  discard:()=>show('Discard this draft?',sub('The unsaved step and its photo will be removed.'),primary('discardNow','Discard draft')+btn('draft','Keep editing')),
  discardNow:async()=>{readToken++;await writing;await Library.write(space,db,db.rev,{[space+'-draft']:null});draft=null;close();render()},
  complete,
  supplies:()=>show('Paints needed',sub('Remaining steps for '+summary()+'. Each product appears once.')+C.supplies(models()).map(paintRow).join('')),
  pot:showPot,savePots:n=>change(d=>{
    for(const el of document.querySelectorAll('[data-potid]')) {
      const p=d.pots.find(p=>p.id===el.dataset.potid);p.status=el.value;p.checked=C.now();
    }
    if(val('plusPot')!=='None')d.pots.push(C.paint(n,val('plusPot')));
  },'Rack updated'),
  addPot:()=>show('Add paint',field('Paint or material',input('paintQuery','','Start typing…'))+'<div id="matches"></div>'),
  import:importList,preview,demoPaste:()=>{$('#paste').value='Khorne Red,2\nAgrax Earthshade,1\nCorax White,1'},
  importSave:()=>change(d=>{
    for(const el of document.querySelectorAll('[data-count]:checked')){
      const r=pending[el.dataset.count];
      for(let j=0;j<r.add;j++)d.pots.push(C.paint(r.name,val('bulk')));
    }
  },'Counts saved')
};
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-act]');
  if(!b||progress)return;
  const a=b.dataset.act,v=b.dataset.v;
  try{
    if(photoReading&&a!=='removePhoto')throw Error('Please wait for the photo to load.');
    if(a==='choosePaint'&&!$('[data-act=returnLog]'))return showPot(v);
    await actions[a](v);
  }catch(err){error(err)}
});
sheet.addEventListener('close',()=>{if(!sheet.open){sheet.innerHTML='';render()}});
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='rackSearch'){search=el.value;$('#potlist').innerHTML=rackList()}
  if(el.id==='paintQuery')matches();
  if(el.id==='logNote')updateNote();
  if(['logPart','logTitle','logNext'].includes(el.id)){
    editing[el.id.slice(3).toLowerCase()]=el.value;
    if(el.id==='logNext')editing.manualNext=true;
    keep()
  }
});
document.addEventListener('change',async e=>{
  const el=e.target;
  try{
    if(el.id==='photoInput')await photo(el.files[0]);
    if(el.id==='restore')await restore(el.files[0]);
    if(el.id==='csv'&&el.files[0])$('#paste').value=await el.files[0].text();
    if(el.id==='stockFilter'){filter=el.value;$('#potlist').innerHTML=rackList()}
    if(el.hasAttribute('data-pot')){const u=editing.uses[el.dataset.pot];u.pot=el.value;u.status='';u.auto=false;$('#uses').innerHTML=usesHTML();keep()}
    if(el.hasAttribute('data-condition')){const u=editing.uses[el.dataset.condition];u.status=el.value;u.manualStatus=true;u.auto=false;keep()}
  }catch(err){error(err)}
});
(async()=>{
  try{
    await Library.open();
    let which;try{which=localStorage.getItem('ph-space')}catch{}
    await load(which==='own'?'own':'sample');
  }catch(e){main.innerHTML=`<div class="wrap empty"><h2>Storage unavailable</h2><p>Use a browser with local storage and IndexedDB enabled. Changes are not being saved.</p><p>${esc(e.message)}</p></div>`}
})();

