'use strict';
const $=s=>document.querySelector(s), sheet=$('#sheet'), main=$('#main');
const C=Desk, catalogue=C.catalogue(paintSource), palette=new Map(catalogue.map(p=>[p.name,p]));
for(const p of catalogue)for(const code of p.barcodes)Products.paints[code]=p.name;
// A few barcode-only Citadel variants have no reference swatch.
for(const name of Object.values(Products.paints)){
  const range=name.match(/\((Contrast|Spray)\)$/)?.[1];
  if(range&&!palette.has(name)){
    const p={name,range,brand:'Citadel',category:'Paints'};
    palette.set(name,p);catalogue.push(p);
  }
}
C.extendCatalogue(catalogue,palette,Products,paintLibrary);
let editor=false,refreshing=false,collectionQuery='',facets={},phase='Priming';
let db, tab='home', undo, draft=null, progress=false, search='', filter='', pending, timer;
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const day=t=>t?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
const paths={
  archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
  formation:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  airbrush:'M2 10h15l3 2-3 2H2m4-4L4 4h7l-2 6m2 4 2 6h3l-1-6m5-6 2-1m-1 5h2m-3 4 2 1',
  spraycan:'M8 8h9l1 3v10H7V11l1-3Zm2-1V4h5v3M7 12h11M3 5H1m3-2L2 2m2 5L2 8',
  sponge:'M3 8Q3 4 7 4h10q4 0 4 4v8q0 4-4 4H7q-4 0-4-4Zm5 1h1m5 5h1m0-5h1m-8 6h1',
  barcode:'M3 8V3H8M16 3h5v5M21 16v5h-5M8 21H3v-5M6 7v10M9 7v10M13 7v10M15 7v10M18 7v10',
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
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  branch:'M6 3v18M6 15q0-4 5-4h1q6 0 6-5V3M15 6l3-3 3 3',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  more:'M5 7h14M5 12h14M5 17h14',
  flag:'M5 22V3c4-3 10 3 15 0v11c-5 3-11-3-15 0',
  commander:'M3 11l9-7 9 7M3 19l9-7 9 7',
  star:'M12 2l3 6.5 7 .9-5.2 5 1.4 7-6.2-3.5-6.2 3.5 1.4-7-5.2-5 7-.9z',
  champion:'M3 21l5-5m-4-4 8 8m-5-6L17 4l4-1-1 5L10 17',
  music:'M9 17V6l12-3v11M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m12-3a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
  specialist:'M12 2l10 10-10 10L2 12zM9 12h6m-3-3v6',
  circle:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  file:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
  settings:'M3 7h3m4 0h11M3 17h10m4 0h4M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m7 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
};
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const editOnly=new Set(['manageParts','editComponent','deleteComponent','renameComponent','removeComponent','scheme','saveScheme','markScheme','reviewDelete','confirmDelete','editLog','editPlan','savePlan','sortSteps','saveOrder','scan','chooseGroup','unitPick','dropTag','quickTag','clearKit','newUnit','editUnit','editRanks','saveRanks','editModel','log','logRow','batch','insert','skip','finishes','addPot','import','restore','backup','undo','draft','snapshots','finish']);
for(const action of ['fixScheme','moveLog','clearLog','confirmLogChange','followStep','editScope','saveScope','renameStep','saveStepTitle','complete','saveNext'])editOnly.add(action);
for(const action of ['reviewArchive','confirmArchive'])editOnly.add(action);
for(const action of ['joinUnit','attachCharacter','saveAttachment','detachCharacter'])editOnly.add(action);
for(const action of Object.keys(RecipeVersions.actions))editOnly.add(action);
// One glyph per action, including buttons rendered with different labels.
const actionIcons=Object.freeze({
  addPot:'plus',newUnit:'plus',findPaint:'plus',finishes:'plus',followStep:'plus',insert:'plus',log:'plus',logRow:'plus',create:'plus',
  editRanks:'edit',editComponent:'edit',editLog:'edit',editModel:'edit',editPlan:'edit',editScope:'edit',editUnit:'edit',renameStep:'edit',draft:'edit',manageParts:'edit',
  deleteComponent:'trash',removeComponent:'trash',reviewDelete:'trash',confirmDelete:'trash',clearLog:'trash',discard:'trash',discardNow:'trash',
  partRecipes:'layers',scan:'barcode',resizeBack:'back',undo:'undo',removeUse:'close',removePhoto:'close',access:'shield',
  complete:'check',updateUnit:'check',updateModel:'check',applyFinish:'check',renameComponent:'check',addSteps:'check'
});
function actionIcon(action,fallback){
  const key=actionIcons[action]||(/^save[A-Z]/.test(action)?'check':fallback);
  return key?icon(key):'';
}
const btn=(a,txt,ico='',cls='plain',v='',label='')=>!editor&&editOnly.has(a)?'':`<button type="button" data-act="${a}" data-v="${esc(v)}" class="${cls}" ${label?'aria-label="'+esc(label)+'" title="'+esc(label)+'"':''}>${actionIcon(a,ico)}${txt}</button>`;
const opts=(list,value,label=esc)=>list.map(x=>`<option ${x===value?'selected':''} value="${esc(x)}">${label(x)}</option>`).join('');
const conditionOptions=(value,keys=C.modes)=>keys.map(k=>'<option value="'+k+'" '+(value===k?'selected':'')+'>'+esc(C.potLabels[k])+'</option>').join('');
const potLabel=(p,i)=>'Pot '+(i+1)+(p.label?' · '+p.label:'');
const potWarning=stock=>stock.warnings.length?'<small class="potWarning">'+esc(stock.warnings.join(' · '))+'</small>':'';
const badge=state=>`<span class="status ${state.toLowerCase()}">${esc(state)}</span>`;
const dot=(name,large=false)=>`<i class="daub ${large?'big':''}" style="--paint:${palette.get(name)?.hex||'var(--unknown-paint)'}"></i>`;
const methodIcon=m=>({'Airbrush':'airbrush','Paintbrush':'brush','Spray can':'spraycan','Sponge':'sponge','Other':'more'})[m];
const swatch=name=>{
  const p=palette.get(name);
  const kind=p?.category==='Primers'&&!/primer/i.test(name)?' · Primer':p?.category==='Pigments'?' · Pigment':'';
  return '<span class="colour" title="'+esc([p?.range,p?.hex,p?.source==='Estimate'?'Estimated':''].filter(Boolean).join(' · '))+'">'+dot(name)+esc(name+kind)+(p?.source==='Estimate'?' <small>est.</small>':'')+'</span>';
};
function usedSwatch(name,event){
  const a=event?.applications?.find(x=>x.name===name);
  if(!a)return swatch(name);
  const settings=[a.brushType&&a.brushType!=='Other'?a.brushType:a.method,a.brushSize&&'size '+a.brushSize,a.psi&&a.psi+' PSI',a.nozzleMm&&a.nozzleMm+' mm nozzle',a.consistency].filter(Boolean);
  return '<span class="usedPaint">'+swatch(name)+'<small>'+icon(methodIcon(a.method),16)+esc(settings.join(' · '))+'</small>'+
    (a.mix?'<small>Mix · '+esc(a.mix)+'</small>':'')+'</span>';
}
const labelOf=u=>u.army||u.faction||u.tribe||'Collection';
const header=$('#header');
const navs=[['home','Home','book'],['bench','Workbench','dial'],['units','Collection','layers'],['rack','Paint rack','pots']];

function toast(msg){
  const t=$('#toast');t.textContent=msg;t.className='on';clearTimeout(timer);
  if(undo&&['Unit archived','Unit restored','Archived unit removed','Unit resized','Models moved','Saved to journal','Step deleted','Part deleted','Scheme deleted','Part renamed','Scheme renamed','Pot corrected','Pot removed'].includes(msg))t.insertAdjacentHTML('beforeend',btn('undo','Undo',''));
  timer=setTimeout(()=>t.className='',3300);
}
function error(e){
  const msg=e.message||'Could not save to the journal.';
  if(sheet.open){$('#err').textContent=msg;$('#err').scrollIntoView({block:'nearest'})}
  else toast(msg);
}
function show(title,body,footer=''){
  sheet.innerHTML=`<div class="dialoghead"><h2 tabindex="-1" autofocus>${esc(title)}</h2>${btn('close','','close','round','','Close')}</div><div class="inside">${body}<div id="err" role="alert"></div></div>${footer?'<div class="foot">'+footer+'</div>':''}`;
  if(!sheet.open)sheet.showModal();
  else $('.dialoghead h2').focus({preventScroll:true});
  sheet.scrollTop=0;
}
function close(){
  if(!sheet.open)return;
  sheet.close();sheet.innerHTML='';
  if(dirtyDraft&&!draftFailure)flushDraft().catch(error);
  if(draft)render();
}

const unit=()=>C.active(db), models=()=>C.group(db), lead=()=>C.current(db);
const unitLabel=u=>[u.loreName,u.name].filter(Boolean).join(' · ');
// Transfers may bring two models with the same name together. Show formation numbers
// to disambiguate them without renaming anyone's miniatures.
const modelLabel=(m,u=unit())=>u.models.some(other=>other!==m&&other.name===m.name)?
  '#'+(u.models.indexOf(m)+1)+' · '+m.name:m.name;
const roleIcons=new Map([['Unit commander','commander'],['Champion','champion'],['Musician','music'],['Banner bearer','flag']]);
const characterMark=()=>'<span class="badgeBox characterMark">'+icon('star',15)+'</span>';
const roleMark=role=>'<span class="badgeBox roleMark">'+icon(roleIcons.get(role)||'specialist',15)+'</span>';
const characterBadge=(label='Character')=>'<span class="characterBadge">'+characterMark()+esc(label)+'</span>';
const specialBadge=role=>'<span class="specialBadge">'+roleMark(role)+esc(role)+'</span>';
const badgeRow=(a,b)=>a||b?'<span class="badgeRow">'+a+b+'</span>':'';
const modelBadges=m=>badgeRow(m.character?characterBadge(m.characterType):'',m.specialRole?specialBadge(m.specialRole):'');
function schemeSummary(m){
  const pairs=Object.entries(m.choices).filter(([,name])=>name);
  if(!pairs.length)return '';
  const text=pairs.slice(0,2).map(([part,name])=>part+' · '+name).join(' / ');
  return '<small class="schemeSummary">'+esc(text)+(pairs.length>2?' +'+(pairs.length-2):'')+'</small>';
}
function unitBadge(u){
  const n=u.models.filter(m=>m.character).length;
  const special=u.models.filter(m=>m.specialRole);
  return badgeRow(u.character?characterBadge(u.characterType||'Character unit'):n?characterBadge(n+(n===1?' character':' characters')):'',
    special.length?specialBadge(special.length+(special.length===1?' special model':' special models')):'');
}
function characterOptions(game,selected){
  const types=C.characterTypes(db,game);
  // A transfer can put an existing character into another game. Keep its saved type on unrelated edits.
  if(selected&&!types.includes(selected))types.push(selected);
  return '<option value="">Unspecified</option>'+opts(types,selected)+'<option data-custom value="">+ Add a type…</option>';
}
function refreshCharacterTypes(game){
  const select=$('#characterType');
  if(!select||select.dataset.game===game)return;
  const previous=select.value,custom=select.selectedOptions[0]?.hasAttribute('data-custom');
  select.dataset.game=game;
  select.innerHTML=characterOptions(game);
  if(custom)select.selectedIndex=select.options.length-1;
  else select.value=Array.from(select.options).some(o=>o.value===previous)?previous:'';
}
function characterField(item,whole=false,game=item?.game||''){
  return '<label class="checkrow roleField"><input type="checkbox" id="character" '+(item?.character?'checked':'')+'>'+
    characterBadge(whole?'Character unit':'Character')+'</label>'+
    '<div id="characterFields" '+(item?.character?'':'hidden')+'>'+
    field('Character type','<select id="characterType" data-game="'+esc(game)+'">'+characterOptions(game,item?.characterType)+'</select>')+
    '<div id="customCharacter" hidden>'+field('New character type',input('characterName','','e.g. Captain',36))+'</div></div>';
}
function saveCharacter(item){
  const enabled=$('#character').checked;
  C.setCharacter(db,item,enabled,enabled&&!$('#customCharacter').hidden?requireText(val('characterName')):val('characterType'),$('#characterType').dataset.game);
}
const recipeModels=()=>C.peers(db,unit()).flatMap(u=>u.models);
let paintDB,paintList;
function listPaints(){
  if(paintDB!==db){
    paintDB=db;
    paintList=catalogue.concat(C.unique(db.pots.map(p=>p.name)).filter(n=>!palette.has(n)).map(name=>({name,range:'Personal',brand:'Personal'})));
  }
  return paintList;
}
function summary(){
  const g=models();
  return g.length===1?modelLabel(g[0]):g.length===unit().models.length?'All '+g.length+' models':g.length+' of '+unit().models.length+' models';
}
let capacityNotice='';
function loadData(data,keepView=false){
  const old=db;
  editor=data.editor;
  db=Library.validate(data.db);
  if(editor)Library.trackJournal(db);
  capacityNotice=editor?Library.capacityWarning(db):'';
  C.syncUnits(db);
  draft=data.draft;
  recoverPending();
  undo=null;
  if(draft){
    const u=db.units.find(u=>u.id===draft.unit);
    if(u)C.focus(db,u,draft.selection||draft.ids);
    phase=draft.pass;
  }else if(old&&keepView){
    const u=db.units.find(u=>u.id===old.unit);
    if(u&&old.selection.every(i=>u.models.some(m=>m.id===i)))C.focus(db,u,old.selection);
  }
  if(keepView)render();
  else Navigation.restore(true);
}
async function refresh(){
  if(!db||refreshing||progress||$('dialog[open]')||document.hidden||draftTimer||savingDraft||dirtyDraft||document.activeElement?.matches('input,select,textarea'))return;
  const before=db.rev;
  refreshing=true;
  try {
    const data=await Library.api('journal?since='+before+'&editor='+editor);
    if(data&&db.rev===before&&!$('dialog[open]')&&!progress&&!draftTimer&&!savingDraft&&!dirtyDraft){
      loadData(data,true);
      toast('Journal refreshed');
    }
    draftStatus();
  }catch{if($('#syncState'))$('#syncState').textContent='Connection lost · retrying'}
  finally{refreshing=false}
}
function focusModels(u,ids){
  if(draft&&editor)return draftBlock();
  C.focus(db,u,ids);
  phase=C.next(lead())?.pass||'Priming';
  tab='bench';close();render(true,true);
}
async function change(fn,message='',options={}){
  if(!editor)return unlock();
  if(progress)return;
  progress=true;
  try{
    await flushDraft();
    const prior=db, next=structuredClone(db);
    await fn(next);
    C.validateAttachments(next);
    C.syncUnits(next);
    const result=await Library.saveJournal(next,db.rev,!!options.clear);
    next.rev=result.rev;
    capacityNotice=Library.capacityWarning(next);
    undo=options.noUndo?null:prior;
    db=next;
    if(options.clear){clearPending();draft=null;editing=null}
    if(options.tab){tab=options.tab;if(db.unit!==prior.unit)phase='Priming'}
    if(!options.keepForm)close();
    render(Boolean(options.top),Boolean(options.tab));
    if(message)toast(message);
  }catch(e){
    if(draft&&e.status===409&&!draftFailure)draftFailed(e);
    throw e;
  }finally{progress=false}
}
function unlock(){
  if(editor)return settings();
  show('Owner sign-in',sub('Anyone can read saved entries. Enter your owner code once on this device to edit the shared journal.')+
    '<form id="accessForm">'+field('Owner code','<input type="password" autocomplete="current-password" id="ownerCode" required autocapitalize="none" spellcheck="false">')+'</form>',
    '<button class="primary" type="submit" form="accessForm">Unlock editing</button>');
  $('#accessForm').onsubmit=async e=>{
    e.preventDefault();
    try{await Library.api('session','POST',val('ownerCode'));const state=await Library.api('journal');
      if(!state.editor)throw Error('Allow cookies on this site to stay signed in.');
      close();loadData(state,true);toast('Editing unlocked');
    }catch(err){error(err)}
  };
}
async function logout(){
  await flushDraft();
  await Library.api('session','DELETE');
  clearPending();
  close();location.reload();
}
const displays={
  sacea:{name:'Sa’cea',desc:'Fenrisian blue panels and orange controls',chrome:'#0b1a2b'},
  halo:{name:'Hologram',desc:'Frosted glass, pale grey and sky blue',chrome:'#e5f1f9'},
  night:{name:'Night watch',desc:'Black panels with luminous cyan markings',chrome:'#030c13'},
  mooncap:{name:'Mooncap Hollow',desc:'Violet stone, moonlit gold and glowing green',chrome:'#211a38'}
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
function sigil(){
  const src=display()==='mooncap'?'mooncap.png':'mark.webp';
  return '<img src="'+src+'" class="sigil" alt="">';
}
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
  <g stroke="var(--accent)" stroke-width="4"><path d="M28 120a92 92 0 0 1 27-65M212 120a92 92 0 0 1-27 65"/></g>
  <path d="M120 25l-4-7h8zm0 190-4 7h8zM25 120l-7 4v-8zm190 0 7 4v-8z" stroke="none" fill="currentColor"/>
</svg>`;
const glyphs=`<svg aria-hidden="true" viewBox="0 0 110 15" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M1 2h9v5H1m4 2v5M16 1v13m5-13v12h7m5-12v13m6-13v13m6-13v6h8V1m-4 7v6M59 2h9v11h-9m5-8v5m10-9v13m5-13v6h7v7m5-12h7v11h-7zM104 1v13m5-13v5"/></svg>`;
function holo(rows){
  const {count,all}=stats(rows);
  return `<div class="holograph" aria-hidden="true">${cartography}<div class="graticule"></div>
   <div class="sight">${scope}${sigil()}</div>
   <div class="callout"><span>KAUYON</span>${glyphs}</div></div>
   <div class="tracker"><span><b>${count}</b> / ${all} steps</span><i><s style="width:${all?100*count/all:0}%"></s></i></div>`;
}


function render(top=false,push=false){
  document.body.dataset.access=editor?'owner':'reader';
  const headKey=editor+'-'+display();
  if(header.dataset.mode!==headKey){
    header.dataset.mode=headKey;
    header.innerHTML=`<div class="wrap head"><a class="brand" data-act="tab" data-v="home">${sigil()}<span>Patient <b>Hunter</b></span></a>
    <nav aria-label="Journal">${navs.map(([key,title,ico])=>`<a data-act="tab" data-v="${key}">${icon(ico)}${title}</a>`).join('')}</nav>
    <div class="right">${displayButton()}${btn('access',editor?'Owner':'Sign in','','mode','',editor?'Owner settings':'Owner sign-in')}${btn('settings','','settings','gear','','Settings and backup')}</div></div>`;
  }
  Navigation.sync(push,top);
  main.innerHTML=`<div class="wrap"><div id="pendingDraft" role="status"></div>${capacityNotice?'<p class="tip" role="alert">'+esc(capacityNotice)+'</p>':''}
  ${tab==='home'?journalHome():tab==='bench'?bench():tab==='units'?unitsPage():rackPage()}
  <footer><span id="syncState">${editor?'Saved on the website':'Public journal'}</span><div>${undo?btn('undo','Undo',''):''}${btn('issues','Report an issue','flag')}${editor?btn('settings','Backup','save'):''}</div></footer></div>`;
  draftStatus();
  if(top)window.scrollTo(0,0);
}
const journalTitle=item=>item.steps.size>1?item.step.done.action||countSteps(item.steps.size):item.step.title;
function journalCard(item,featured=false){
  const {unit:u,step:s,models:members}=item,d=s.done;
  const paints=d.paints;
  const colours=paints.map(n=>palette.get(n)).filter(p=>p?.hex&&p.range!=='Tech Pro');
  const artwork=featured&&colours.length?'<span class="journalSwatches">'+colours.map(p=>
    '<i style="background:'+p.hex+'">'+(colours.length<=3?'<span>'+esc(p.hex.toUpperCase())+'</span>':'')+'</i>').join('')+'</span>':'';
  const scope=[u.loreName||u.name,modelCount(members.size),s.finish].filter(Boolean).join(' · ');
  return `<button class="journalCard ${featured?'latestLog':''}" data-act="journalEntry" data-v="${d.id}">
    ${artwork}<span class="journalText">
    <span class="journalMeta"><b>${esc([s.pass,!genericPart(s.part,s.pass)&&s.part].filter(Boolean).join(' · '))}</b><time datetime="${esc(d.date)}">${day(d.date)}</time></span>
    <strong>${!featured?paints.slice(0,3).map(n=>dot(n)).join(''):''}${esc(journalTitle(item))}</strong><small>${esc(scope)}</small>
    ${d.note?'<span class="journalNote">'+esc(d.note)+'</span>':''}
    ${featured&&paints.length?'<span class="paints">'+paints.slice(0,4).map(n=>usedSwatch(n,d)).join('')+(paints.length>4?' +'+(paints.length-4):'')+'</span>':''}
    ${featured&&d.next?'<span class="reminder"><b>Next time</b>'+esc(d.next)+'</span>':''}
    </span>${icon('next',18)}</button>`;
}
function projectCards(logs){
  const projects=C.continuingProjects(logs);
  if(!projects.length)return '';
  const cards=projects.map(({unit:u,row,completed,skipped})=>{
    const label=[row.pass,!C.genericPart(row.part,row.pass)&&row.part].filter(Boolean).join(' · ');
    const segments=row.members.map((_,i)=>'<i class="'+(i<completed?'painted':i<completed+skipped?'skipped':'')+'"></i>').join('');
    return `<button class="projectCard" data-act="continueProject" data-v="${u.id}">
      <span class="projectName"><strong>${esc(u.loreName||u.name)}</strong>${icon('next',18)}</span>
      <small>${esc([u.loreName&&u.name,modelCount(u.models.length)].filter(Boolean).join(' · '))}</small>
      <span class="projectStep"><b>${esc(label)}</b>${esc(row.title)}</span>
      <span class="projectMeter" aria-hidden="true">${segments}</span>
      <span class="projectCounts">${completed} completed${skipped?' · '+skipped+' skipped':''}<b>${row.waiting.length} pending</b></span>
    </button>`;
  }).join('');
  return '<section class="projects"><h2>Continue painting</h2><div>'+cards+'</div></section>';
}
function continueProject(id){
  if(draft)return draftBlock();
  const project=C.continuingProjects(C.recentLogs(db)).find(p=>p.unit.id===id);
  if(!project)return;
  C.focus(db,project.unit);
  phase=project.row.pass;tab='bench';render(true,true);
  const step=main.querySelector('.step[data-step="'+project.row.id+'"]');
  if(step){step.open=true;step.scrollIntoView({block:'start'})}
}
function journalHome(){
  if(JournalSearch.active())return JournalSearch.page();
  const findLogs=btn('searchHistory','Search history','search','secondary');
  const logs=C.recentLogs(db);
  if(!db.units.length)return empty()+(db.archivedUnits?.length?findLogs:'');
  const photos=logs.filter(x=>x.step.done.photo).slice(0,4);
  const gallery=photos.length?'<section class="journalGallery"><h2>Recent photos</h2><div>'+photos.map(x=>
    '<button data-act="journalEntry" data-v="'+x.step.done.id+'"><img src="'+db.photos[x.step.done.photo]+'" alt="'+esc(journalTitle(x))+'"><span>'+esc(x.unit.loreName||x.unit.name)+'</span></button>').join('')+'</div></section>':'';
  const recent=logs.length?'<div class="recentLogs">'+journalCard(logs[0],true)+
    (logs.length>1?'<div class="earlierLogs">'+logs.slice(1,4).map(x=>journalCard(x)).join('')+'</div>':'')+'</div>':
    sub('Saved painting steps and photos will appear here.');
  return `<div class="journalHome"><div class="pageTitle"><h1>Painting journal</h1>${findLogs}</div>${gallery}
    <section><h2>Recent entries</h2>${recent}</section>
    ${projectCards(logs)}
    ${editor?'<section class="journalLinks"><div class="actions">'+btn('newUnit','New unit','','secondary')+btn('scan','Bulk scan','','secondary','bulk')+'</div></section>':''}</div>`;
}
function journalEntry(id){
  const item=C.recentLogs(db).find(x=>x.step.done.id===id);
  const s=item.step;
  show(journalTitle(item),sub(unitLabel(item.unit)+' · '+s.pass+' · '+modelCount(item.models.size))+
    entryHTML({...s,sessionSteps:item.unit.models.flatMap(m=>m.steps.filter(step=>step.done?.id===id))}),btn('openRecipe','Open recipe','dial','primary',id));
}
function openRecipe(id,matchedItem){
  if(draft)return draftBlock();
  const item=matchedItem||C.recentLogs(db).find(x=>x.step.done.id===id);
  close();
  C.focus(db,item.unit,[...item.models]);
  phase=item.step.pass;tab='bench';render(true,true);
  for(const el of main.querySelectorAll('.step'))if(item.steps.has(el.dataset.step))el.open=true;
  $('.step[open]')?.scrollIntoView({block:'start'});
}
function empty(){
  return `<section class="empty paper welcome">
    <div class="welcomeMap" aria-hidden="true">${cartography}${scope}${sigil()}</div>
    <div class="welcomeBody"><div class="eyebrow"><i></i>Painting journal</div>
    <h1>${editor?'Start your collection':'Patient Hunter'}</h1>
    <p>${editor?'Add your first unit or stock the paint rack. You can record a primer, add a photo and build the recipe as you go.':'The collection is empty. Saved models and painting sessions will appear here.'}</p>
    <div class="actions">${editor?btn('newUnit','New unit','','primary')+btn('addPot','Add paint','','secondary')+btn('import','Import list','file','plain'):btn('access','Owner sign-in','','primary')}</div></div>
  </section>`;
}
function art(u){
  const group=u===unit()&&tab==='bench'?models():u.models;
  const recent=group.flatMap(m=>m.steps).map(s=>s.done).filter(d=>d?.photo).sort((a,b)=>b.date.localeCompare(a.date))[0];
  if(recent)return `<figure class="reference ownpic"><img loading="lazy" src="${db.photos[recent.photo]}" alt="Latest saved step for ${esc(u.name)}"><figcaption>Last session</figcaption></figure>`;
  return '';
}
const currentRows=()=>C.planned(models(),recipeModels()).filter(s=>C.pass(s)===phase);
const stats=rows=>{
  const all=rows.reduce((n,r)=>n+r.members.length,0),left=rows.reduce((n,r)=>n+r.waiting.length,0);
  return {all,count:all-left};
};
function bench(){
  if(!unit())return empty();
  const u=unit(), m=lead(), g=models(), all=C.planned(g,recipeModels()),linked=C.peers(db,u);
  const recent=all.flatMap(x=>x.events).sort((a,b)=>b.date.localeCompare(a.date))[0];
  const rows=all.filter(s=>C.pass(s)===phase);
  const chosen=rows.find(r=>r.waiting.length);

  const grouped=all;
  const tabs=C.passes.map((p,i)=>{
    const {count,all}=stats(grouped.filter(r=>C.pass(r)===p));
    const glyph=['layers','brush','wash','spark','shield','grass'][i];
    return `<button class="pass ${phase===p?'active':''}" data-act="pass" data-v="${p}" aria-pressed="${phase===p}">${icon(glyph,21)}<span>${p}</span><small>${all&&all===count?icon('check',14):''}${count}/${all}</small><i style="width:${all?100*count/all:0}%"></i></button>`
  }).join('');
  return `<section class="hero">${holo(grouped)}
    <div class="intro">
    <div class="eyebrow"><i></i> ${esc(labelOf(u))} &nbsp; / &nbsp; ${u.models.length} ${u.models.length===1?'model':'models'}</div>
    <button class="unitSwitch" data-act="pickUnit"><h1>${esc(u.loreName||u.name)}</h1>${icon('down',21)}</button>
    <div class="unitMeta">${unitBadge(u)}${u.loreName?'<span>Product · '+esc(u.name)+'</span>':''}${btn('editUnit','Edit unit','','plain',u.id)}
    ${linked.length>1?btn('pickUnit','Shared recipe · '+linked.length+' units','layers','plain'):''}</div>
    <div class="actions">${btn(draft?'draft':'log',draft?'Resume draft':'Log step','','primary') + btn('select',esc(summary())+icon('down',14),'models','secondary') +btn('history','History','circle','plain','','Painting history')}</div>
    </div>
  </section>
  <div class="passbar" aria-label="Painting passes">${tabs}</div>
  <div class="board"><div class="sequence"><div class="sectionhead"><h2>${phase}</h2>
  <div class="links">${rows.filter(r=>r.waiting.length).length>1?btn('batch','Log together','layers'):''}${btn('insert','Plan steps','')}</div></div>
  ${recent?.next?`<div class="reminder"><b>Next time</b> ${esc(recent.next)}</div>`:''}
   ${rows.length?'<div class="orderHeading"><small>'+countSteps(rows.length)+'</small><div class="links">'+btn('toggleSteps','Expand all','down')+(rows.length>1?btn('sortSteps','Reorder','layers'):'')+'</div></div>':''}
  <div class="timeline">${stepList(rows,chosen)||sub(editor?(phase==='Priming'?'Log the primer, application method and coverage, or plan the steps first.':'Log a step now or add instructions to plan this stage.'):'No entries in this stage yet.')}</div>
  <div class="rowActions">${btn('history','View history','circle')}${btn('versions',u.recipePin?'Pinned recipe':'Recipe versions','branch')}</div>
  </div>
  <aside>
  ${g.length===1&&m.notes?`<section class="paper"><h2>${esc(modelLabel(m))}</h2>${sub(m.notes)}</section>`:''}
  ${schemePanel()}
  ${supplyPanel(g)}
  ${art(u)}
  </aside>
  </div>`;
}
const modelCount=n=>n+(n===1?' model':' models');
function rowFor(ref){
  const [i,j]=String(ref).split(':');
  const row=currentRows()[i];
  return j===undefined?row:row.variants[j];
}
function stageChoices(){
  return currentRows().flatMap(row=>row.variants.filter(x=>x.waiting.length));
}
function schemeProgress(group){
  const waiting=group.waiting.length,skipped=group.skipped??group.groups.reduce((n,g)=>n+g.skipped,0);
  return (group.members.length-waiting-skipped)+' completed · '+waiting+' pending'+(skipped?' · '+skipped+' skipped':'');
}
function recipeBody(x,recipe){
  const d=recipe||x.done;
  return '<div class="paints">'+(d?.applied??d?.paints??x.paints).map(n=>usedSwatch(n,d)).join('')+'</div>'+
    (d?.note?'<p class="desc">'+esc(d.note)+'</p>':'')+
    (d?.photo?'<img class="thumb" src="'+db.photos[d.photo]+'" alt="Recipe photograph">':'');
}
// Different sessions on the same unassigned part also share one progress line.
function displayGroups(row){
  const groups=new Map();
  for(const g of row.groups){
    const {part,finish,title}=g.entries[0].v;
    const key=JSON.stringify([part,finish||'',finish?'':title]);
    if(!groups.has(key))groups.set(key,{recipe:g.recipe,entries:[],members:[],waiting:[],skipped:0});
    const group=groups.get(key);
    group.entries.push(...g.entries);group.members.push(...g.members);
    group.waiting.push(...g.waiting);group.skipped+=g.skipped;
  }
  return [...groups.values()];
}
const schemeLabel=x=>x.finish||(genericPart(x.part,x.pass)?'Whole model':x.part);
const memberNames=x=>x.members.map(id=>modelLabel(modelBy(id))).join(', ');
function viewSessions(i){
  const row=rowFor(i);
  const sections=displayGroups(row).map(group=>{
    const items=group.entries.map(({v,index})=>{
      const status=v.done?v.done.skipped?'Skipped':'Completed':'Pending';
      return '<div class="schemeSession"><span class="grow"><strong>'+status+(v.done?' · '+day(v.done.date):'')+'</strong><small>'+esc(memberNames(v))+'</small></span>'+
        btn('step',v.done&&editor?'View / edit':'View',v.done&&editor?'edit':'','plain',i+':'+index)+'</div>';
    }).join('');
    return '<h3>'+esc(schemeLabel(group.entries[0].v))+'</h3>'+items;
  }).join('');
  show('Step '+(Number(i)+1)+' · '+row.title,sub(schemeProgress(row))+sections);
}
function schemeEntry(group,i,title,single,onlyGroup){
  const {entries,recipe}=group;
  const x=entries[0].v,label=schemeLabel(x);
  const action=entries.filter(e=>!e.v.done).map(({index})=>
    btn('logRow',recipe&&entries.length>1?'Log remaining':'Log','','secondary',single?String(i):i+':'+index,'Log '+label)).join('');
  const pending=single&&!x.done;
  const assign=pending&&C.schemes(unit()).some(s=>s.part===x.part);
  return '<section class="variantEntry"><div class="variantHeading"><span class="grow"><strong>'+esc(label)+'</strong>'+
    (onlyGroup?'':'<small>'+schemeProgress(group)+'</small>')+'</span>'+action+'</div>'+
    (title!==x.title?'<b>'+esc(x.title)+'</b>':'')+recipeBody(x,single&&x.done?x.done:recipe)+
    (pending&&recipe?sub('Shared recipe · Pending'):'')+
    (assign?'<div class="links">'+btn('finish',x.finish?'Change scheme':'Choose scheme','','plain',x.part)+btn('partRecipes','View recipes','','plain',x.part)+'</div>':'')+'</section>';
}
function scopeActions(row){
  if(!editor)return '';
  const schemes=C.schemes(unit()).some(s=>s.part===row.part);
  return '<div class="scopeActions">'+btn('renameStep','Rename step','','plain',row.id)+
    (schemes?btn('editScope','Edit schemes','','plain',row.id):'')+
    (!genericPart(row.part,row.pass)?btn('followStep','Add '+esc(row.part)+' step','','plain',row.id):'')+'</div>';
}
const countSteps=n=>n+(n===1?' step':' steps');
function stepList(rows,chosen){
  return C.stepRuns(rows).map(run=>{
    const items=run.rows.map((row,j)=>stepRow(row,run.start+j,chosen)).join('');
    return run.rows.length===1?items:'<section class="stepRun" aria-label="'+esc(run.part)+' · '+countSteps(run.rows.length)+'">'+items+'</section>';
  }).join('');
}
function stepRow(row,i,chosen){
  const state=row.done?'done':row===chosen?'current':'future';
  const v=row.variants,parts=C.unique(v.map(x=>x.part)),title=C.unique(v.map(x=>x.title)).length===1?row.title:parts.join(' / ')+' · '+row.pass;
  const count=row.members.length,groups=displayGroups(row);
  const names=C.unique(v.map(x=>x.finish).filter(Boolean));
  const paints=C.unique(v.flatMap(x=>x.done?.applied??x.done?.paints??x.paints));
  const photo=row.events.find(d=>d.photo)?.photo;
  const part=parts.length===1&&genericPart(row.part,row.pass)?'Whole model':parts.join(' / ');
  const progress=schemeProgress(row),resolved=count-row.waiting.length;
  const brief=resolved+' / '+count+(groups.some(g=>g.skipped)?' resolved':' complete');
  const caption=[row.variationName,modelCount(count),names.length>1?names.length+' schemes':names[0],paints.join(' · ')].filter(Boolean).join(' · ');
  return `<details class="step variantStep ${state}" data-step="${row.id}">
    <summary title="${esc(title)}"><span class="node">${String(i+1).padStart(2,'0')}</span>
    <span class="steptext"><span class="stepMeta"><b>${esc(part)}</b><small>${brief}</small></span>
    <strong>${esc(title)}</strong><span class="stepCaption">${paints.slice(0,5).map(n=>dot(n)).join('')}<span>${esc(caption)}</span></span></span>
    ${photo?'<img class="thumb" alt="Step photograph" src="'+db.photos[photo]+'">':''}${icon('down',18)}</summary>
    <div class="stepbody"><div class="sessionSummary"><strong>${progress}</strong>${btn(v.length===1?'step':'viewSessions','View','','secondary',i)}</div>
    ${groups.map(group=>schemeEntry(group,i,title,v.length===1,groups.length===1)).join('')}
    ${scopeActions(row)}
    ${btn('reviewDelete','Delete whole step','','plain deleteLink',row.id)}</div></details>`;
}
function stepToggleLabel(){
  const button=$('[data-act=toggleSteps]');
  if(!button)return;
  const expanded=!$('.timeline .step:not([open])');
  button.innerHTML=icon('down')+(expanded?'Collapse all':'Expand all');
  button.classList.toggle('expanded',expanded);
}
function toggleSteps(){
  const expand=!!$('.timeline .step:not([open])');
  for(const step of main.querySelectorAll('.timeline .step'))step.open=expand;
  stepToggleLabel();
}
function partRecipes(part){
  const content=C.componentRecipes(db,part).map(({name,steps})=>{
    const entries=steps.map(({v,group,position,shared})=>{
      const heading=esc(v.pass)+' · '+(shared?'Shared recipe':'Step '+position);
      return '<section class="history"><small class="historyPosition">'+heading+'</small>'+
        '<strong>'+esc(v.title)+'</strong>'+(shared?'':sub(schemeProgress(group)))+
        (v.detail?sub(v.detail):'')+recipeBody(v,group.recipe)+'</section>';
    }).join('');
    return '<details class="componentRecipe" open><summary><strong>'+esc(name||'Unassigned')+'</strong>'+
      '<small>'+countSteps(steps.length)+'</small>'+icon('down',16)+'</summary>'+entries+'</details>';
  }).join('');
  show(part+' recipes',content||sub('No steps for this part yet. Choose this part when logging or planning a step.'));
}
function batchForm(){
  if(draft)return draftBlock();
  const rows=stageChoices();
  show('Log together',sub('Select the parts you worked on in this pass. One note and photograph will apply to all selected parts. Confirm the paints on the next screen.')+
  rows.map((s,i)=>s.done?'':`<label class="checkrow"><input type="checkbox" data-row="${i}"><span class="grow"><strong>${esc(s.title)}</strong><small>${esc(s.finish||s.part)} · ${s.waiting.length} model(s)</small><span class="paints">${s.paints.map(swatch).join('')}</span></span></label>`).join(''),primary('batchLog','Review shared step'));
}
function paintRow(n){
  const stock=C.stock(db,n),{pots,state,counts}=stock;
  const p=palette.get(n);
  const info=[productInfo(p),pots.length?pots.length+' pot'+(pots.length===1?'':'s'):'No pot recorded'].join(' · ');
  const levels=C.modes.filter(k=>counts[k]).map(k=>(pots.length>1?counts[k]+' × ':'')+C.potLabels[k]).join(' · ');
  return `<button class="potrow" data-act="pot" data-v="${esc(n)}">${dot(n,true)}<span class="grow"><strong>${esc(n)}</strong><small>${esc(info)}</small>${levels?'<small class="potLevels">'+esc(levels)+'</small>':''}${potWarning(stock)}</span>${badge(state)}</button>`
}


const field=(name,input)=>`<label class="field"><span>${name}</span>${input}</label>`;
const input=(id,value='',placeholder='',limit=100)=>`<input id="${id}" maxlength="${limit}" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
const primary=(action,title,v='')=>btn(action,title,'','primary',v);
const sub=t=>`<p class="tip">${esc(t)}</p>`;
const groupFields=['game','faction','army','tribe','tag'];
const cap=s=>s[0].toUpperCase()+s.slice(1);
function groupOptions(k){
  if(k==='tag')return C.collectionTags(db.units);
  return C.unique(db.units.flatMap(u=>[u,...u.models].flatMap(item=>item[k]||[]))).sort((a,b)=>a.localeCompare(b));
}
const organisation=Choices.form,readGroup=Choices.read;
function chips(g){
  const group=[g.game,g.faction,g.army,g.tribe].filter(Boolean);
  const tags=(g.tags||[]).map(t=>'<span>'+Choices.tagLabel(t)+'</span>').join('');
  return (group.length?'<small class="groupPath">'+esc(group.join(' · '))+'</small>':'')+
    (tags?'<span class="labels">'+tags+'</span>':'');
}
const openFilters=new Set();
function filterLabel(){
  const values=tab==='rack'?[...Object.values(rackFilters),filter==='All stock'?'':filter]:Object.values(facets);
  const count=values.filter(Boolean).length;
  return count?'Filters ('+count+')':'Filters';
}
function searchPanel(fields){
  const rack=tab==='rack',expanded=openFilters.has(tab);
  return `<div class="searchPanel">
    <div class="searchRow">
      <input id="${rack?'rackSearch':'collectionQuery'}" type="text" inputmode="search" ${rack?'maxlength="100"':''} value="${esc(rack?search:collectionQuery)}"
        placeholder="${rack?'Search paints…':'Search units…'}" aria-label="${rack?'Search paints and supplies':'Search units, games and roles'}">
      <button type="button" class="secondary" data-act="toggleFilters" aria-controls="filterPanel" aria-expanded="${expanded}"><span>${filterLabel()}</span>${icon('down')}</button>
      ${btn(rack?'clearRack':'resetFilters','Clear','','plain','','Clear search and filters')}
    </div>
    <div id="filterPanel" ${expanded?'':'hidden'}>
      <div class="filterFields">${fields}</div>
      ${rack?'':'<p class="tip">Search matches partial words. Filters match exactly. Tags include character types and special roles.</p>'}
    </div>
  </div>`;
}
function toggleFilters(){
  const panel=$('#filterPanel'),expanded=panel.hidden;
  if(expanded)openFilters.add(tab);else openFilters.delete(tab);
  panel.hidden=!expanded;
  $('[data-act=toggleFilters]').setAttribute('aria-expanded',String(expanded));
}
function titleActions(title,tools,actions){
  const group=(label,buttons)=>buttons?`<div class="titlePair" role="group" aria-label="${label}">${buttons}</div>`:'';
  return `<div class="pageTitle"><h1>${title}</h1><div class="titleActions">${group(title+' tools',tools)}${group(title+' actions',actions)}</div></div>`;
}
function unitsPage(){
  const filters=groupFields.map(k=>`<select data-facet="${k}" aria-label="Filter by ${k}"><option value="">All ${k==='army'?'armies':k+'s'}</option>${opts(groupOptions(k),facets[k],k==='tag'?Choices.tagLabel:esc)}</select>`).join('');
  const archived=db.archivedUnits?.length;
  return `${titleActions('Collection',
      archived?btn('archives','Archive · '+archived,'archive','plain','','Archived units · '+archived):'',
      editor?btn('importUnits','Import units','file')+btn('newUnit','New unit','','featured'):'')}
    ${db.units.length?searchPanel(filters):''}
    ${db.units.length?Formation.tabs():''}<div id="collectionResults">${collectionResults()}</div>`
}
function collectionResults(){
  if(Formation.active())return Formation.board();
  return Formation.board((u,rows)=>{
    return `<article class="paper tile" data-unit="${u.id}">${art(u)}
      ${Formation.unitHeader(u,rows)}
      ${rows.map(m=>`<div class="modelrow"><button data-act="single" data-v="${m.id}"><span class="grow"><strong>${esc(modelLabel(m,u))}</strong>${modelBadges(m)}${schemeSummary(m)}<small>${esc(C.milestone(m))} · ${esc(C.next(m)?.title||'No planned steps')}</small>${chips(m)}</span></button>
      ${btn('editModel','','','round',m.id,'Edit '+m.name)}</div>`).join('')}</article>`
  });
}
let rackFilters={},closedGroups=new Set(),rackSort='colour';
const rackNames=()=>C.rackNames(db);
const rackColours=name=>C.colourFamilies(palette.get(name)||{name});
function rackPage(){
  const choices=rackNames().map(n=>({...C.paintGroup(palette.get(n)),colour:rackColours(n)}));
  const {count,content}=rackList();
  const facet=(key,label)=>'<select data-rack="'+key+'" aria-label="'+label+'"><option value="">All '+label+'</option>'+
    opts(C.unique([...choices.flatMap(x=>x[key]),rackFilters[key]].filter(Boolean)).sort(),rackFilters[key])+'</select>';
  return `${titleActions('Paint rack',
      btn('browsePaints','Catalogue','search')+btn('import','Check a list','file'),
      btn('addPot','Add paint')+btn('scan','Scan','','featured','bulk'))}
    ${searchPanel(facet('colour','colours')+facet('maker','makers')+facet('type','types')+`<select id="stockFilter" aria-label="Filter by stock">${opts(['All stock','Restock','Ready','Check','Missing'],filter,k=>k==='Check'?'Check level':k)}<optgroup label="Pot condition">${conditionOptions(filter,C.modes.filter(k=>k!=='Check'))}</optgroup></select>`)}
    <div class="rackOrder"><small><span id="rackCount" aria-live="polite">${count}</span> · includes planned paints</small>
      <label>Sort<select id="rackSort" aria-label="Sort within each paint type">${Object.entries(C.rackOrders).map(([value,label])=>`<option value="${value}" ${value===rackSort?'selected':''}>${label}</option>`).join('')}</select></label></div>
    <div id="potlist">${content}</div>`
}
function rackTile(name){
  const p=palette.get(name),{state,pots,counts,restock,warnings}=C.stock(db,name);
  const levels=C.modes.filter(k=>counts[k]).map(k=>counts[k]+' × '+C.potLabels[k]);
  const detail=esc([name,productInfo(p),rackColours(name).join(' / '),...(pots.length?levels:['No pot recorded']),...warnings].join(' · '));
  const maker=[p?.brand||'Personal',p?.code].filter(Boolean).join(' · ');
  const status=!pots.length?'No pot':restock?(state==='Low'?'Restock':counts.Empty?'Empty':'Replace'):
    state==='Ready'&&warnings.length?'Spare ready':
    pots.length===1?({Away:'Away'}[pots[0].status]||C.potLabels[pots[0].status]):state==='Check'?'Check level':state;
  return `<button class="potrow" data-act="pot" data-v="${esc(name)}" title="${detail}" aria-label="${detail}">
    <span class="tileSwatch" style="--paint:${p?.hex||'var(--unknown-paint)'}">
      ${counts.Dry?'<span>Dried out</span>':''}<span>${icon('pots',13)}${pots.length}</span>
    </span>
    <small>${esc(maker)}</small><strong>${esc(p?.title||name)}</strong>
    <span class="status ${state.toLowerCase()}">${esc(status)}</span>
  </button>`;
}
function rackList(){
  const names=rackNames()
   .filter(n=>{
     const group=C.paintGroup(palette.get(n));
     const colours=rackColours(n);
     if(Object.entries(rackFilters).some(([key,value])=>value&&(key==='colour'?!colours.includes(value):group[key]!==value)))return false;
     if(search&&!colours.some(c=>C.lookup(c)===C.lookup(search))&&!C.searchPaints([palette.get(n)||{name:n}],search).length)return false;
     const stock=C.stock(db,n);
     return !filter||filter==='All stock'||(filter==='Restock'?stock.restock:stock.state===filter||stock.counts[filter]);
   });
  const types=new Map();
  for(const name of names){
    const {type}=C.paintGroup(palette.get(name));
    if(!types.has(type))types.set(type,[]);
    types.get(type).push(name);
  }
  const sections=[...types].sort(([a],[b])=>a.localeCompare(b)).map(([type,items])=>
    '<details '+(closedGroups.has(type)?'':'open')+' class="rackGroup" data-type="'+esc(type)+'"><summary>'+esc(type)+' · '+items.length+'</summary><div class="rackgrid">'+C.sortSwatches(items,palette,rackSort).map(rackTile).join('')+'</div></details>').join('');
  return {count:names.length+(names.length===1?' item':' items'),content:sections||sub('No matching paints. Try clearing the filters.')};
}
function refreshRack(){
  const {count,content}=rackList();
  $('#rackCount').textContent=count;
  $('#potlist').innerHTML=content;
  Navigation.sync();
}
function modelBy(id){return db.units.flatMap(u=>u.models).find(m=>m.id===id)}
function openUnit(target,one){
  if(draft)return draftBlock();
  const [id,...matches]=target.split(',');
  const u=db.units.find(u=>u.id===id||u.models.some(m=>m.id===id));
  return focusModels(u,one?[id]:matches.length?matches:undefined);
}
function selection(){
  if(draft)return draftBlock();
  show('Choose models',`<div class="sectionhead"><b>${esc(unit().name)}</b>${btn('all','Select all')}</div>
  ${unit().models.map(m=>`<label class="checkrow"><input type="checkbox" class="choose" value="${m.id}" ${db.selection.includes(m.id)?'checked':''}><span class="grow"><strong>${esc(modelLabel(m))}</strong>${modelBadges(m)}${schemeSummary(m)}<small>${esc(C.next(m)?.title||'No planned steps')}${chips(m)}</small></span></label>`).join('')}`,primary('setSelection','Apply selection'));
}
function modelSchemeFields(u,m){
  const rows=C.modelSchemes(u,m);
  if(!rows.length)return '';
  return '<section class="modelSchemes"><h3>Component schemes</h3>'+rows.map(({part,names,choice,logs})=>{
    const history=C.unique(logs.map(s=>s.finish||'Unassigned')).join(', ');
    const control=names.length?field(esc(part),'<select data-model-part="'+esc(part)+'" data-original="'+esc(choice)+'">'+
      '<option value="">Unassigned</option>'+opts(names,choice)+'</select>'):'<strong>'+esc(part)+'</strong>';
    const steps=logs.map(s=>{
      const paints=s.done.applied??s.done.paints;
      return '<div class="schemeLog" data-finish="'+esc(s.finish)+'"><strong>'+esc(s.pass+' · '+s.title)+'</strong>'+
        '<small>'+esc([s.finish||'Unassigned',...paints].join(' · '))+'</small>'+
        '<label hidden><input type="checkbox" value="'+esc(s.id)+'"><span></span></label></div>';
    }).join('');
    return '<div class="modelScheme">'+control+(steps?'<details><summary>Logged · '+esc(history)+' · '+logs.length+
      (logs.length===1?' step':' steps')+'</summary>'+steps+'</details>':'<small>No steps logged</small>')+'</div>';
  }).join('')+'<small>Pending steps follow your selection. Check a logged step to change its label too.</small></section>';
}
function showSchemeCorrections(select,changed){
  const box=select.closest('.modelScheme'),details=box.querySelector('details');
  if(!details)return;
  let different=false;
  for(const row of box.querySelectorAll('.schemeLog')){
    const label=row.querySelector('label');
    label.hidden=!select.value||row.dataset.finish===select.value;
    row.querySelector('input').checked=false;
    row.querySelector('span').textContent='Relabel this step as '+select.value;
    if(!label.hidden)different=true;
  }
  details.classList.toggle('different',different);
  if(changed)details.open=different;
}
function saveModelSchemes(u,m){
  for(const select of sheet.querySelectorAll('[data-model-part]')){
    const checked=select.closest('.modelScheme').querySelectorAll('.schemeLog input:checked');
    if(!checked.length&&select.value===select.dataset.original)continue;
    if(draft?.unit===u.id)throw Error('Finish or discard the draft for this unit before changing schemes.');
    C.updateModelScheme(u,m,select.dataset.modelPart,select.value,Array.from(checked,el=>el.value));
  }
}
function modelForm(m,promote=false){
  const parent=db.units.find(u=>u.models.includes(m));
  const role=field('Special role','<select id="specialRole"><option value="">No special role</option>'+
    opts(C.specialRoles(db),m.specialRole)+'<option data-custom value="">+ Add a role…</option></select>')+
    '<div id="roleCustom" hidden>'+field('New role',input('roleName','','e.g. Vox operator',36))+'</div>';
  show('Model details',field('Name',input('mname',m.name))+modelSchemeFields(parent,m)+
    field('Current milestone',`<select id="mstage">${opts(C.stages,m.stage)}</select>`)+
    role+characterField(m,false,m.game||parent.game||'')+Formation.independenceFields(parent,m)+field('Story and notes (public)',`<textarea id="mnotes" rows="3">${esc(m.notes)}</textarea>`)+
    '<h3>Organisation</h3>'+organisation(m,parent),
    primary('updateModel','Save model',m.id));
  if($('#independent')){
    $('#independent').onchange=()=>{
      const on=$('#independent').checked;
      $('#independentFields').hidden=!on;
      if(on){$('#character').checked=true;$('#characterFields').hidden=false}
      $('#character').disabled=on;
      $('[data-act=updateModel]').innerHTML=icon('check')+(on?'Make independent':'Save model');
    };
    if(promote){$('#independent').click();$('#leaderProduct').focus()}
  }
  for(const select of sheet.querySelectorAll('[data-model-part]')){
    showSchemeCorrections(select,false);
    select.onchange=()=>showSchemeCorrections(select,true);
  }
  $('#specialRole').onchange=e=>{
    const custom=e.target.selectedOptions[0].hasAttribute('data-custom');
    $('#roleCustom').hidden=!custom;
    if(custom)$('#roleName').focus();
  };
}
const loreField=u=>field('In-game / lore name (optional)',input('loreName',u?.loreName||'','Your name for this unit'));
function newUnit(){
  if(draft)return draftBlock();
  show('New unit','<div class="newHeader">'+btn('scan','Scan box barcode','','secondary','kit')+'<small>or enter a name</small></div>'+
    '<div class="nameAndCount">'+field('Product name',input('name','','Search for a kit'))+field('Models','<input id="count" inputmode="numeric" type="number" min="1" max="50" value="1">')+'</div><div id="unitSuggestions"></div>'+loreField()+Formation.baseField()+
    characterField(null,true)+field('Starting stage','<select id="startStage">'+opts(C.stages,'Unpainted')+'</select>')+
    organisation()+Formation.fields()+sub('Choose an army to fill in the game and faction. You can override these for individual models.'),primary('create','Create unit'));
}
function editUnit(id){
  const u=db.units.find(u=>u.id===id);
  show('Edit unit · '+modelCount(u.models.length),'<div id="unitFields"><div class="nameAndCount">'+field('Product name',input('name',u.name))+
    field('Models','<input id="unitSize" inputmode="numeric" type="number" min="1" max="50" value="'+u.models.length+'">')+'</div>'+
    '<div id="unitSuggestions"></div>'+loreField(u)+'<div id="resizeOptions"></div>'+characterField(u,true)+Formation.baseField(u)+
    sub('Units share recipes when product, game, faction, army, tribe and tags match. A lore name or base change keeps the link.')+organisation(u)+
    '<details><summary>Archive options</summary>'+sub('Archive the entire saved unit, including all models. Save any edits first. You can restore it later or remove a mistaken entry from the archive.')+
    btn('reviewArchive','Review archive','archive','secondary','archive|'+id)+'</details></div><div id="resizeReview" hidden></div>',primary('updateUnit','Save unit',id));
  $('#unitSize').oninput=()=>resizeOptions(u);
}
function modelSummary(u,m){
  const entries=m.steps.filter(s=>s.done&&!s.done.skipped);
  const logs=new Set(entries.map(s=>s.done.id)).size;
  const details=[C.milestone(m),logs+(logs===1?' log':' logs'),entries.some(s=>s.done.photo)?'Photo':'',m.notes?'Notes':''].filter(Boolean);
  const schemes=Object.entries(m.choices).map(([p,s])=>p+' · '+s).join(' / ');
  return '<span class="grow"><strong>#'+(u.models.indexOf(m)+1)+' · '+esc(m.name)+'</strong>'+modelBadges(m)+
    (schemes?'<span>'+esc(schemes)+'</span>':'')+'<small>'+esc(details.join(' · '))+'</small></span>';
}
function resizeOptions(u){
  const count=Number(val('unitSize')),delta=u.models.length-count,box=$('#resizeOptions'),save=$('[data-act=updateUnit]');
  $('#err').textContent='';box.innerHTML='';
  save.textContent='Save unit';save.disabled=false;
  if(!delta)return;
  let widths;
  try{widths=C.resizedWidths(u,count)}
  catch(e){save.disabled=true;box.innerHTML=sub(e.message);return}
  if(draft){save.disabled=true;box.innerHTML=sub('Finish or discard your draft before resizing.');return}
  box.innerHTML='<b class="rankPreview">'+u.models.length+' → '+modelCount(count)+' · Ranks '+widths.join(' + ')+'</b>';
  if(delta<0){
    box.innerHTML+=sub('Add '+modelCount(-delta)+' as Unpainted with the shared steps ready to follow.');
    return;
  }
  const targets=db.units.filter(t=>t!==u&&!t.attachment).map(t=>'<option value="'+t.id+'" '+(t.models.length+delta>50?'disabled':'')+'>'+
    esc(unitLabel(t)+' · '+t.models.length+' → '+modelCount(t.models.length+delta)+(t.models.length+delta>50?' (over 50)':''))+'</option>').join('');
  box.innerHTML+=field('What happens to the other '+modelCount(delta)+'?', '<select id="destination"><option value="">Choose an action</option>'+
    '<option value="new">Move to a new unit</option>'+(targets?'<optgroup label="Move to an existing unit">'+targets+'</optgroup>':'')+
    '<option value="delete">Delete from collection</option></select>')+
    '<div id="splitFields" hidden>'+field('New unit’s in-game name',input('splitName','','Name the new unit'))+'</div>'+
    '<div id="resizeHelp"></div><b>Select '+modelCount(delta)+'</b>'+
    u.models.map(m=>'<label class="checkrow resizeRow"><input type="checkbox" data-resize value="'+m.id+'">'+modelSummary(u,m)+'</label>').join('');
  function update(){
    const where=val('destination'),n=box.querySelectorAll('[data-resize]:checked').length;
    $('#splitFields').hidden=where!=='new';
    $('#resizeHelp').innerHTML=!where?'':sub(where==='delete'?'Only checked models will be deleted. You’ll review them before saving.':
      'Painting history, photos, schemes and notes move with each selected model.');
    for(const el of box.querySelectorAll('[data-resize]'))el.disabled=n===delta&&!el.checked;
    save.textContent='Review · '+n+' / '+delta+' selected';
    save.disabled=n!==delta||!where||where==='new'&&!val('splitName');
  }
  box.oninput=update;
  update();
}
function updateUnit(id,confirm=false){
  const u=db.units.find(u=>u.id===id),count=Number(val('unitSize')),shrinking=count<u.models.length;
  const name=requireText(val('name')),loreName=val('loreName'),where=shrinking?val('destination'):'';
  const splitName=where==='new'?val('splitName'):'';
  const ids=Array.from(sheet.querySelectorAll('[data-resize]:checked'),el=>el.value);
  if(draft&&count!==u.models.length)return draftBlock();
  if(shrinking&&!confirm){
    const target=db.units.find(t=>t.id===where),deleting=where==='delete';
    const summary=deleting?'Delete from the collection. Notes, logs and photos unique to these models will leave the journal.':
      target?'Move to '+unitLabel(target)+' · '+target.models.length+' → '+modelCount(target.models.length+ids.length)+' · '+C.layout(target).base:
      'Create '+splitName+' · '+modelCount(ids.length)+' with the same product and army.';
    $('#unitFields').hidden=true;
    const review=$('#resizeReview');
    review.innerHTML='<strong>'+esc(loreName||name)+'</strong>'+sub(u.models.length+' → '+modelCount(count)+' · Ranks '+C.resizedWidths(u,count).join(' + '))+
      '<p class="'+(deleting?'deleteWarning':'tip')+'">'+esc(summary)+'</p>'+
      u.models.filter(m=>ids.includes(m.id)).map(m=>'<div class="resizeRow">'+modelSummary(u,m)+'</div>').join('');
    review.hidden=false;
    $('#sheet .foot').innerHTML=btn('resizeBack','Back','','plain',id)+btn('confirmResize',(deleting?'Delete ':'Move ')+modelCount(ids.length),deleting?'trash':'branch',deleting?'primary destructive':'primary',id);
    $('.dialoghead h2').textContent=deleting?'Review deletion':'Review transfer';
    sheet.scrollTop=0;$('.dialoghead h2').focus();
    return;
  }
  const message=count===u.models.length?'Unit saved':shrinking&&where!=='delete'?'Models moved':'Unit resized';
  return change(d=>{
    const item=d.units.find(v=>v.id===id);delete item.barcode;
    Object.assign(item,{name,loreName,...readGroup()});saveCharacter(item);
    const base=Formation.baseFor(item);
    item.formation={...(item.formation?.order?{order:item.formation.order}:{}),widths:C.layout(item).widths,...(base?{base}:{})};
    C.resizeUnit(d,item,count,ids,where,splitName);
  },message);
}
const genericPart=C.genericPart;
function partNames(){
  const u=unit(),here=C.parts(u);
  return C.unique([...here,...db.units.flatMap(C.parts),'Armour','Boots','Cloak','Fur','Mount','Rider','Shield','Skin','Weapon'])
    .filter(p=>here.includes(p)||!u.hiddenParts?.includes(p)).sort((a,b)=>a.localeCompare(b));
}
function partPicker(id,part,pass,required=false){
  const specific=required?part:genericPart(part,pass)?'':part;
  const choices=C.unique([specific,...partNames()].filter(Boolean));
  const selector='<select id="'+id+'Choice" data-part-choice="'+id+'"><option value="">'+(required?'Choose a part':'Whole model')+'</option>'+
    opts(choices,specific)+'<option value="__new__">+ Add a part</option></select>';
  const contents=field('Model part',selector)+'<div hidden id="'+id+'New">'+field('New part',input(id+'Text','','e.g. Saddle'))+'</div>';
  return required?contents:'<details class="partPicker" '+(specific?'open':'')+'><summary>Specific part (optional)</summary>'+contents+'</details>';
}
function readPart(id,pass,required=false){
  const choice=val(id+'Choice');
  if(choice==='__new__'){
    const raw=val(id+'Text').replace(/\s+/g,' ');
    return partNames().find(n=>n.toLowerCase()===raw.toLowerCase())||raw;
  }
  return choice||(required?'':defaultPart(pass));
}
function reviewDelete(id){
  if(draft)return draftBlock();
  const x=currentRows().find(s=>s.id===id);
  if(!x)throw Error('Reopen the step.');
  const count=x.members.length,scope=count===1?modelBy(x.members[0]).name:count+' models';
  const shared=x.events.some(event=>unit().models.some(m=>m.steps.some(s=>s.done?.id===event.id&&(s.id!==id||!x.members.includes(m.id)))));
  show('Delete step?', '<strong>'+esc(x.title)+'</strong>'+
    sub('Remove this step and its recorded work from '+scope+' in '+unit().name+'? The other steps will be renumbered.')+
    (shared?sub('Shared log details will remain on the other steps or models.'):'')+
    sub('Paint stock and model milestones stay unchanged.'),
    btn('close','Cancel')+btn('confirmDelete','Delete step','','primary destructive',id));
}
let partSpacing='roomy';
try{if(localStorage.getItem('ph-part-spacing')==='compact')partSpacing='compact'}catch{}
function setPartSpacing(value){
  partSpacing=value==='compact'?'compact':'roomy';
  try{localStorage.setItem('ph-part-spacing',partSpacing)}catch{}
  for(const el of document.querySelectorAll('[data-part-spacing]'))el.dataset.partSpacing=partSpacing;
  for(const b of document.querySelectorAll('[data-act=partSpacing]'))b.setAttribute('aria-pressed',String(b.dataset.v===partSpacing));
}
function schemeRows(part=''){
  const g=models(),list=C.schemes(unit());
  function rows(p,all){
    return list.map((s,i)=>{
      if(p!==s.part)return '';
      const count=g.filter(m=>C.assigned(m,s)).length;
      if(!all&&g.length===1&&!count)return '';
      return '<button class="finish schemeRow" data-act="scheme" data-v="'+i+'" '+(editor?'':'disabled')+'>'+
        '<span class="grow"><strong>'+esc(s.name)+'</strong></span>'+
        '<span>'+count+' / '+g.length+'</span>'+icon('next',15)+'</button>';
    }).join('');
  }
  if(part)return rows(part,true);
  const parts=C.unique([...list.map(s=>s.part),...g.flatMap(m=>m.steps.filter(s=>!genericPart(s.part,s.pass)).map(s=>s.part))]);
  return parts.map(p=>{
    const used=g.filter(m=>Object.hasOwn(m.choices,p)&&m.choices[p]);
    const count=C.unique(used.map(m=>m.choices[p])).length;
    const options=list.filter(s=>s.part===p).length;
    const label=g.length===1?(used.length?esc(used[0].choices[p]):'Unassigned'):count+' of '+options+' schemes in use';
    if(g.length===1&&!used.length&&!g[0].steps.some(s=>s.part===p))return '';
    return '<details class="schemeCluster" data-part-spacing="'+partSpacing+'"><summary><span class="grow"><strong>'+esc(p)+'</strong>'+
      '<small>'+label+'</small></span><span class="assignmentCount">'+used.length+' / '+g.length+'</span>'+icon('down',16)+'</summary>'+
      rows(p,false)+'<div class="clusterActions">'+btn('partRecipes','View recipes','','plain',p)+
      (g.length===1||!options?btn('finish','Choose scheme','','plain',p):'')+'</div></details>';
  }).join('');
}
function manageParts(){
  if(draft)return draftBlock();
  const u=unit(),list=C.schemes(u);
  function controls(key,description){
    return '<div class="partActions">'+btn('editComponent','','','plain',key,'Rename '+description)+
      btn('deleteComponent','','','plain deleteLink',key,'Delete '+description)+'</div>';
  }
  const spacing='<div class="spacingBar"><span>Spacing</span><div role="group" aria-label="Component spacing">'+
    ['compact','roomy'].map(v=>'<button data-act="partSpacing" data-v="'+v+'" aria-pressed="'+(partSpacing===v)+'">'+cap(v)+'</button>').join('')+'</div></div>';
  show('Manage components',sub('Changes apply to all models in '+u.name+'. Completed logs keep their original labels.')+spacing+
    '<div data-part-spacing="'+partSpacing+'">'+C.parts(u).map((p,i)=>{
      const rows=list.map((s,j)=>s.part===p?'<li><span>'+esc(s.name)+'</span>'+controls('s'+j,'scheme '+s.name+' for '+p)+'</li>':'').filter(Boolean);
      return '<section class="partGroup" aria-labelledby="partHeading'+i+'">'+
        '<header><div><small>Component</small><h3 id="partHeading'+i+'">'+esc(p)+'</h3></div>'+controls('p'+i,'component '+p)+'</header>'+
        (rows.length?'<div class="schemeCaption">'+rows.length+(rows.length===1?' scheme':' schemes')+'</div><ul>'+rows.join('')+'</ul>':
          '<p class="tip">No schemes yet.</p>')+'</section>';
    }).join('')+'</div>');
}
function componentInfo(key){
  const u=unit(),list=C.schemes(u),index=Number(key.slice(1)),isPart=key[0]==='p';
  const s=isPart?null:list[index],part=isPart?C.parts(u)[index]:s.part;
  const count=u.models.filter(m=>isPart?Object.hasOwn(m.choices,part):C.assigned(m,s)).length;
  const total=list.filter(item=>item.part===part).length;
  return {index,isPart,part,label:isPart?part:s.name,kind:isPart?'part':'scheme',
    scope:u.name+' · '+(isPart?total+' scheme(s) · ':part+' · ')+count+' assigned model(s)'};
}
function componentForm(key,deleting){
  const {label,kind,scope,isPart}=componentInfo(key);
  const effect=deleting?(isPart?'This removes the part, its schemes and assignments from this unit. Pending instructions stay in the recipe as whole-model steps.':
    'This removes the scheme and clears its assignments across the unit. Other schemes stay available.'):
    'Assignments and pending steps will use the new name throughout this unit.';
  show((deleting?'Delete ':'Rename ')+kind+(deleting?'?':''),sub(scope)+
    (deleting?'<strong>'+esc(label)+'</strong>':field('New name',input('componentName',label)))+
    sub(effect+' Completed logs stay unchanged.')+(C.peers(db,unit()).length>1?sub('This also updates the component library and affected assignments in all matching units.'):''),
    btn('manageParts','Cancel')+
    (deleting?btn('removeComponent','Delete '+kind,'','primary destructive',key):primary('renameComponent','Save name',key)));
}
function saveComponent(key,name){
  const {isPart,part,label,kind}=componentInfo(key);
  return change(d=>{
    for(const u of C.peers(d,C.active(d))){
      if(isPart){if(C.parts(u).includes(part))C.updatePart(u,label,name)}
      else{
        const i=C.schemes(u).findIndex(s=>s.part===part&&s.name.toLowerCase()===label.toLowerCase());
        if(i>=0)C.updateScheme(u,i,name);
      }
    }
  },(isPart?'Part':'Scheme')+(name===null?' deleted':' renamed'));
}
function schemePanel(){
  const rows=schemeRows();
  return '<section class="paper"><div class="sectionhead"><h2>'+icon('layers',19)+'Component schemes</h2>'+btn('finishes','Add','')+'</div>'+
    (editor&&C.parts(unit()).length?btn('manageParts','Manage components','','plain manageParts'):'')+
    (rows?sub(editor?'Expand a part to see recipes and assignments.':'Counts reflect selected models.')+rows:
    sub('Save colour options for a part, then assign them to models.'))+'</section>';
}
function finishForm(part=''){
  if(draft)return draftBlock();
  show('Add scheme',sub('Save another option for '+unit().name+'. Current assignments will stay in place.')+
    partPicker('part',part,phase,true)+field('Scheme name',input('finishName','','e.g. Orange wolf')),
    primary('applyFinish','Save scheme'));
}
function finishOptions(part){
  if(draft)return draftBlock();
  show(part+' schemes',schemeRows(part)||sub('No schemes saved for this part.'),btn('finishes','Add scheme','','primary',part));
}
function scheme(i){
  if(draft)return draftBlock();
  const s=C.schemes(unit())[i],g=models();
  show(s.part+' · '+s.name,'<div class="links">'+btn('editComponent','Rename scheme','','plain','s'+i)+btn('deleteComponent','Delete scheme','','plain deleteLink','s'+i)+'</div>'+sub('Check models to assign this scheme in place of their current '+s.part+' scheme. Unchecking removes this assignment. Completed steps keep their original colours.')+
    '<div class="rowActions">'+btn('markScheme','Select all','','plain','yes')+btn('markScheme','Clear','','plain','no')+'</div>'+
    g.map(m=>'<label class="checkrow"><input type="checkbox" data-scheme-model value="'+m.id+'" '+(C.assigned(m,s)?'checked':'')+'><span class="grow"><strong>'+esc(modelLabel(m))+'</strong><small>'+esc(Object.hasOwn(m.choices,s.part)?m.choices[s.part]:'Unassigned')+'</small></span></label>').join(''),
    primary('saveScheme','Save assignments',i));
}
function supplyPanel(g){
  const {used,planned}=C.stageSupplies(g,phase,recipeModels());
  const section=(label,names)=>names.length?'<p class="supplyLabel">'+label+'</p>'+names.map(n=>paintRow(n)).join(''):'';
  return '<section class="paper stageSupplies"><div class="sectionhead"><h2>'+icon('pots',19)+'Supplies · '+esc(phase)+'</h2></div>'+
    btn('projectSupplies','Project supplies','layers','plain wide')+
    (section('Used',used)+section('Planned',planned)||sub('Paints from logged or planned steps will appear here.'))+'</section>';
}
const defaultPart=(pass=phase)=>({Priming:'Primer',Varnish:'Varnish',Basing:'Base'})[pass]||'General';
function schemeChecks(part,except=[]){
  const schemes=C.schemes(unit()).filter(s=>s.part===part);
  if(!schemes.length)return '';
  return '<fieldset class="schemeChecks"><legend>Applies to · '+esc(part)+'</legend>'+
    schemes.map(s=>'<label class="checkrow"><input type="checkbox" data-scope value="'+esc(s.name)+'" '+
      (except.includes(s.name)?'':'checked')+'><span class="grow">'+esc(s.name)+'</span><small>'+
      modelCount(models().filter(m=>C.assigned(m,s)).length)+'</small></label>').join('')+'</fieldset>'+
    sub('Uncheck schemes that do not need this step. New schemes are included automatically. With exclusions, unassigned models wait for a scheme.');
}
function readScope(){
  const checks=[...sheet.querySelectorAll('[data-scope]')];
  if(checks.length&&!checks.some(el=>el.checked))throw Error('Choose at least one scheme.');
  return checks.filter(el=>!el.checked).map(el=>el.value);
}
function scopeStep(key){
  const s=models().flatMap(m=>m.steps).find(s=>s.pass===phase&&s.id===key);
  if(!s)throw Error('Reopen this stage.');
  return s;
}
function renameStep(key){
  if(draft)return draftBlock();
  const step=scopeStep(key),targets=C.titleTargets(db,key);
  const units=C.peers(db,unit()).filter(u=>u.models.some(m=>m.steps.some(s=>s.id===key)));
  const scope=modelCount(targets.length)+(units.length>1?' across '+units.length+' linked units':' in this unit');
  show('Rename step',sub([step.pass,genericPart(step.part,step.pass)?'':step.part].filter(Boolean).join(' · '))+
    field('Step title',input('stepTitle',step.title,'',Math.max(200,step.title.length)))+
    sub('Renames this step for '+scope+', including all schemes. Saved logs and progress stay unchanged.')+
    (C.unique(targets.map(s=>s.title)).length>1?sub('These models currently have different titles. Saving will give them all the same title.'):''),
    primary('saveStepTitle','Save title',key)+btn('close','Cancel'));
  $('#stepTitle').select();
}
async function saveStepTitle(key){
  const title=requireText(val('stepTitle'));
  const open=new Set([...main.querySelectorAll('.step[open]')].map(el=>el.dataset.step));
  await change(d=>C.renameStep(d,key,title),'Step renamed');
  for(const el of main.querySelectorAll('.step'))el.open=open.has(el.dataset.step);
  stepToggleLabel();
}
function editScope(key){
  if(draft)return draftBlock();
  const step=scopeStep(key);
  show('Edit step schemes',sub(step.pass+' · '+step.title)+btn('renameStep','Rename step','','plain',key)+schemeChecks(step.part,step.exceptSchemes)+
    sub('Updates this step across matching units. Completed logs stay in your history.'),primary('saveScope','Save schemes',key));
}
function saveScope(key){
  if(draft)return draftBlock();
  const step=scopeStep(key),except=readScope();
  return change(d=>C.setScope(d,key,step.part,except),'Step schemes saved');
}
function insertForm(after=''){
  if(draft)return draftBlock();
  const prev=after?scopeStep(after):null;
  const hidden=new Map(models().flatMap(m=>m.steps.filter(s=>s.pass===phase&&s.exceptSchemes?.length).map(s=>[s.id,s])));
  for(const row of currentRows())hidden.delete(row.id);
  show('Plan steps · '+phase,sub(prev?'After '+prev.title+' · '+prev.part:'Write instructions for later. Use Log step to record work you have already done.')+field('Which models?',`<select id="target"><option value="">${esc(summary())}</option>${models().length===1?'':models().map(m=>`<option value="${m.id}">${esc(modelLabel(m))} only</option>`).join('')}</select>`)+
  field('One instruction per line','<textarea id="steps" rows="2" placeholder="e.g. Top Coat"></textarea>')+
  (prev?'':partPicker('part','',phase))+'<div id="schemeChecks">'+(prev?schemeChecks(prev.part):'')+'</div>'+
  (hidden.size?sub('Outside the current selection')+[...hidden.values()].map(s=>btn('editScope',esc(s.title)+' · Edit schemes','','plain',s.id)).join(''):'')+
  sub('Recognised paints appear when you log the step.'),primary('addSteps','Save plan',after));
}
function partLabel(s){
  return C.unique([s.part,s.finish,s.title].filter(Boolean)).join(' · ');
}
function entryPaints(x){
  const steps=[...new Map((x.sessionSteps||[x]).map(s=>[s.id,s])).values()];
  return steps.map(s=>{
    const d=s.done,paints=d?.applied??d?.paints??s.paints;
    return (steps.length>1?'<p><strong>'+esc(partLabel(s))+'</strong></p>':'')+
      '<div class="paints">'+paints.map(n=>usedSwatch(n,d)).join('')+'</div>';
  }).join('');
}
function entryHTML(x){
  const d=x.done;
  return `<small>${[genericPart(x.part,x.pass)?'':x.part,x.finish].filter(Boolean).map(esc).join(' · ')}</small>
  <p>${esc(x.detail)}</p>
  ${d?`<p class="entry">${esc(d.note)}</p><small>${day(d.date)} · ${new Date(d.date).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})} · ${d.skipped?'Skipped':'Completed'}</small>`:''}
  ${entryPaints(x)}
  ${d?.photo?`<img class="fullphoto" alt="Step photograph" src="${db.photos[d.photo]}">`:''}
  ${d?.next?sub('Next time · '+d.next):''}`
}
function schemeFix(row,i){
  const {sync}=C.logOptions(db,row);
  if(!sync.length)return '';
  const names=C.unique(sync.map(x=>x.name));
  return sub('Current assignment · '+names.join(', '))+
    btn('fixScheme',names.length===1?'Correct log to '+esc(names[0]):'Match current schemes','edit','secondary',i);
}
function reviewLogChange(i,mode){
  if(draft)return draftBlock();
  const row=rowFor(i),{source,sync,pending}=C.logOptions(db,row);
  const moving=mode==='move',matching=mode==='sync';
  const title=matching?'Correct scheme':moving?'Move log':'Delete log';
  const name=row.finish||row.part;
  const body=matching?sub('Keep this log on the same models and correct only its scheme.')+
    sync.map(x=>sub(modelLabel(x.m)+' · '+name+' → '+x.name)).join(''):
    sub(name+' · '+source.map(x=>modelLabel(x.m)).join(', '))+
    (moving?field('Move to pending models','<select id="moveTarget"><option value="">Choose a scheme</option>'+
      [...pending].map(([n,list])=>'<option value="'+esc(n)+'">'+esc(n)+' · '+modelCount(list.length)+'</option>').join('')+'</select>')+
      sub('The paints, notes, settings, photo and date will move together. Completed entries stay untouched.'):'')+
    sub('The original models return to pending for this step. Other logs, the step number and inventory remain unchanged.');
  show(title+'?',body+entryHTML(row),btn('step','Back','back','plain',i)+
    btn('confirmLogChange',title,mode==='clear'?'trash':moving?'branch':'edit',mode==='clear'?'primary destructive':'primary',mode+'|'+i));
}
function confirmLogChange(ref){
  if(draft)return draftBlock();
  const [mode,i]=ref.split('|'),row=rowFor(i),to=mode==='move'?val('moveTarget'):'';
  return change(d=>C.correctLog(d,row,mode,to),{sync:'Scheme corrected',move:'Log moved',clear:'Log deleted'}[mode]);
}
function viewStep(i){
  const x=rowFor(i);
  const edits=editor?x.events.filter(d=>!d.skipped).map(d=>btn('editLog','Edit log','','secondary',d.id+'|'+i)).join(''):'';
  const corrections=editor&&x.done?schemeFix(x,i)+
    (!x.done.skipped&&C.logOptions(db,x).pending.size?btn('moveLog','Move to another scheme','','secondary',i):'')+
    btn('clearLog',x.done.skipped?'Remove skip':'Delete only this log','','plain deleteLink',i):'';
  show('Step '+(Number(i.split(':')[0])+1)+' · '+x.title,sub(memberNames(x))+(x.recipe?sub("Shared recipe · Pending")+recipeBody(x,x.recipe):entryHTML(x))+edits+corrections+(x.waiting.length?btn('editPlan','Edit planned step','','plain',i):''),
    (i.includes(':')?btn('viewSessions','Back','back','plain',i.split(':')[0]):btn('reviewDelete','Delete step','','plain deleteLink',x.id))+(x.done?'':primary('logRow','Log this step',i)+btn('skip','Skip step','','plain',i)));
}
function editPlan(i){
  if(draft)return draftBlock();
  const x=rowFor(i);
  const count=C.planTargets(db,x).length;
  show('Edit planned step',sub('Applies to '+count+' pending model(s)'+(count>x.waiting.length?' across matching units':'')+'.')+
    partPicker('planPart',x.part,x.pass)+field('Instruction','<textarea id="planTitle" rows="3">'+esc(x.title)+'</textarea>'),
    primary('savePlan','Save changes',i));
}
function savePlan(i){
  const row=rowFor(i),part=requireText(readPart('planPart',row.pass)),title=requireText(val('planTitle'));
  const paints=C.detect(title,listPaints()).names;
  return change(d=>{
    for(const m of C.planTargets(d,row)){
      const s=m.steps.find(x=>x.id===row.id&&!x.done);
      if(s.title!==title||s.part!==part)delete s.pinnedRecipe;
      if(s.title!==title)s.paints=paints;
      if(s.part!==part){
        delete s.finish;
        delete s.exceptSchemes;
        if(Object.hasOwn(m.choices,part))s.finish=m.choices[part];
      }
      Object.assign(s,{part,title});
    }
  },'Step updated');
}
function sortSteps(){
  if(draft)return draftBlock();
  show('Reorder · '+phase,sub(summary()+' · Move steps into recipe order. History keeps the original dates.'+(models().length===unit().models.length&&C.peers(db,unit()).length>1?' Shared steps will follow this order in matching units.':''))+
    '<div class="orderList">'+currentRows().map(x=>'<div class="orderItem" data-key="'+x.id+'"><div class="grow"><small>'+esc(genericPart(x.part,x.pass)?(x.done?x.done.skipped?'Skipped':'Completed':'Planned'):x.part)+'</small><strong>'+esc(x.title)+'</strong>'+
      (x.done?.note?'<span>'+esc(x.done.note)+'</span>':'')+'</div>'+
      btn('moveStep','','back','round earlier','up','Move earlier')+btn('moveStep','','next','round later','down','Move later')+'</div>').join('')+'</div>',
    primary('saveOrder','Save order'));
  orderButtons();
}
function orderButtons(){
  for(const el of document.querySelectorAll('.orderItem')){
    el.querySelector('.earlier').disabled=!el.previousElementSibling;
    el.querySelector('.later').disabled=!el.nextElementSibling;
  }
}
function moveStep(direction,b){
  const el=b.closest('.orderItem');
  if(direction==='up')el.previousElementSibling.before(el);
  else el.nextElementSibling.after(el);
  orderButtons();
  el.scrollIntoView({block:'nearest'});
  (b.disabled?el.querySelector('button:enabled'):b)?.focus({preventScroll:true});
}
function saveOrder(){
  const order=Array.from(document.querySelectorAll('.orderItem'),el=>el.dataset.key);
  return change(d=>C.orderRecipe(d,phase,order),'Recipe order saved');
}
function editLog(ref){
  if(draft)return draftBlock();
  const [id,index]=ref.split('|');
  editing=C.editDraft(db,id,index===undefined?undefined:rowFor(index));
  editing.selection=[...db.selection];
  logForm();
}
function paintingHistory(){
  const events=new Map();
  const plan=C.planned(models(),recipeModels());
  const positions=new Map();
  for(const pass of C.passes)plan.filter(s=>s.pass===pass).forEach((s,i)=>positions.set(s.id,i+1));
  for(const m of models()) for(const s of m.steps) if(s.done){
    if(!events.has(s.done.id)) events.set(s.done.id,{s:{...s},names:[],numbers:new Set()});
    const record=events.get(s.done.id);
    record.numbers.add(positions.get(s.id));
    const name=modelLabel(m);
    if(!record.names.includes(name))record.names.push(name);
    if(s.done.applied){(record.s.sessionSteps??=[]).push(s);record.s.finish='';record.s.detail=''}
    record.s.part=s.done.parts||s.part;
    record.s.title=s.done.action||s.title;
  }
  show('Painting history',sub('Newest first · original log dates')+([...events.values()].sort((a,b)=>b.s.done.date.localeCompare(a.s.done.date)).map(({s,names,numbers})=>`<div class="history"><strong class="historyPosition">${esc(s.pass)} · ${numbers.size===1?'Step':'Steps'} ${[...numbers].sort((a,b)=>a-b).join(', ')}</strong><small>${names.map(esc).join(', ')}</small><h3>${esc(s.title)}</h3>${entryHTML(s)}${s.done.skipped?'':btn('editLog','Edit log','','secondary',s.done.id)}</div>`).join('')||sub('No completed steps for this selection yet.')));
}


let editing,readToken=0,writing=Promise.resolve(),photoReading=false,draftTimer,savingDraft=0,dirtyDraft=false;
// Only unacknowledged work lives in the owner tab. Never turn a reload or
// a newer server revision into permission to overwrite the other draft.
const pendingKey='ph-pending-step-v1';
let draftFailure='',pendingStep,comparison;
function rememberPending(){
  pendingStep=draft;
  try{sessionStorage.setItem(pendingKey,JSON.stringify(pendingStep))}catch{
    try{sessionStorage.removeItem(pendingKey)}catch{}
  }
}
function clearPending(){
  try{sessionStorage.removeItem(pendingKey)}catch{}
  dirtyDraft=false;draftFailure='';pendingStep=comparison=null;
  writing=Promise.resolve();
}
function recoverPending(){
  if(!editor){clearPending();return}
  try{pendingStep??=JSON.parse(sessionStorage.getItem(pendingKey))}catch{}
  if(!pendingStep)return;
  if(JSON.stringify(draft)===JSON.stringify(pendingStep)){clearPending();return}
  dirtyDraft=true;
  draftFailure='Unsaved draft recovered in this tab';
}
function draftStatus(){
  const failure=editor&&draftFailure;
  const status=failure||(savingDraft||dirtyDraft?'Saving draft…':draft?'Private draft saved':'Saved steps are public');
  noteState(status);
  if($('#syncState'))$('#syncState').textContent=!editor?'Public journal':failure||dirtyDraft||savingDraft?status:'Saved on the website';
  const review=failure?btn('recoverDraft','Review unsaved draft','edit','secondary'):'';
  if($('#draftReview'))$('#draftReview').innerHTML=review;
  if($('#pendingDraft'))$('#pendingDraft').innerHTML=failure?'<div class="links">'+review+sub(failure)+'</div>':'';
}
function draftFailed(e){
  clearTimeout(draftTimer);draftTimer=null;
  dirtyDraft=true;
  if(!pendingStep)rememberPending();
  draftFailure=e.status===409?'Draft conflict · not saved':'Draft not saved';
  draftStatus();
}
function draftCopy(d,data,label){
  if(!d)return '<h3>'+label+'</h3>'+sub('No draft on the website.');
  const u=data.units.find(x=>x.id===d.unit);
  const scope=(d.variantIds||d.ids).map(id=>u?.models.find(m=>m.id===id)?.name||id);
  const text=[u?unitLabel(u):d.unit,scope.join(', '),d.pass,d.part,d.title,d.note,d.next,JSON.stringify(d,null,2)].filter(Boolean).join('\n');
  return '<h3>'+label+'</h3>'+sub([u?unitLabel(u):d.unit,d.pass,d.part,d.title].filter(Boolean).join(' · '))+
    sub(scope.join(', '))+sub(d.note||'No note')+sub(d.uses.map(x=>x.name).join(', '))+
    (d.next?sub('Next time · '+d.next):'')+
    (d.photo&&Library.media(d.photo)?'<img class="thumb" src="'+esc(d.photo)+'" alt="Draft photo">':'')+
    '<details><summary>View or copy full details</summary><textarea readonly rows="7" aria-label="'+label+'">'+esc(text)+'</textarea>'+
    btn('copyDraft','Copy details')+'</details>';
}
async function reviewPending(){
  if(!editor||!pendingStep||!draftFailure)return;
  const local=pendingStep;
  comparison=null;
  show('Review unsaved draft',draftCopy(local,db,'This tab')+sub('Checking the website…'));
  const sheetBody=$('#sheet .inside');
  let latest;
  try{latest=await Library.api('journal')}
  catch{
    if(sheetBody.isConnected)show('Review unsaved draft',draftCopy(local,db,'This tab')+sub('Cannot reach the website. Copy your work or retry when connected.'),primary('recoverDraft','Retry'));
    return;
  }
  if(!sheetBody.isConnected||pendingStep!==local)return;
  if(!latest.editor){sheet.close();sheet.innerHTML='';loadData(latest,true);return unlock()}
  comparison=latest;
  const valid=Library.validDraft(local,latest.db,C);
  show('Review unsaved draft',draftCopy(local,db,'This tab')+draftCopy(latest.draft,latest.db,'Website')+
    sub(valid?'Keeping this tab saves its private draft in place of the website draft. Keeping the website discards the unsaved copy here. Copy any details you need first.':
    'The original selection or draft is no longer valid. Copy the details before keeping the website version.'),
    btn('useWebsite','Keep website')+(valid?primary('usePending',latest.draft?'Keep this tab':'Retry save'):''));
}
async function resolvePending(local){
  if(!editor||!pendingStep||!comparison)return;
  const latest=comparison;
  progress=true;
  try{
    if(local){
      const saved=await Library.api('draft','PUT',{draft:pendingStep,rev:latest.db.rev});
      latest.db.rev=saved.rev;latest.draft=pendingStep;
    }
    clearPending();editing=null;sheet.close();sheet.innerHTML='';
    loadData(latest,true);
    if(draft)startLog();else toast('Website version kept');
  }catch(e){
    if(e.status===409){await reviewPending();throw Error('Another change arrived. Review the latest draft before choosing again.')}
    throw e;
  }finally{progress=false}
}
function noteState(msg){if($('#draftStatus'))$('#draftStatus').textContent=msg}
function keep(){
  $('#continuationNotice')?.remove();
  draft=structuredClone(editing);
  dirtyDraft=true;
  rememberPending();
  draftStatus();
  if(draftFailure)return;
  clearTimeout(draftTimer);
  draftTimer=setTimeout(()=>flushDraft().catch(error),550);
}
async function flushDraft(){
  clearTimeout(draftTimer);draftTimer=null;
  if(draftFailure)throw Error('Review your unsaved draft before making another change.');
  if(dirtyDraft){
    const snap=structuredClone(draft);
    dirtyDraft=false;savingDraft++;
    writing=writing.then(async()=>{
      const saved=await Library.api('draft','PUT',{draft:snap,rev:db.rev});
      db.rev=saved.rev;
      if(!dirtyDraft&&savingDraft===1)clearPending();
    }).catch(e=>{draftFailed(e);throw e}).finally(()=>{savingDraft--;draftStatus()});
  }
  await writing;
}
function draftBlock(){
  if(draftFailure)return reviewPending();
  show('A step is in progress',sub('Finish your draft or discard it before changing models or their recipes.'),primary('draft','Resume draft')+btn('discard','Discard draft'));
}
function use(name){
  // Every new use, including scans and reused plans, follows the same rule.
  // Never resolve an ambiguous choice by preferring an open pot over a spare.
  const pots=C.stock(db,name).pots.filter(p=>C.onRack(p.status));
  return {name,pot:pots.length===1?pots[0].id:'',status:''};
}
function startLog(chosen=[],continuation=null){
  if(draftFailure)return reviewPending();
  if(draft)editing=structuredClone(draft);
  else {
    const s=chosen[0],ids=s?C.unique(chosen.flatMap(r=>r.waiting)):continuation?.ids||db.selection;
    const title=chosen.length>1?phase+' · '+chosen.length+' parts':s?.title||(phase==='Priming'?'Prime the model':'');
    const part=s?C.unique(chosen.map(r=>r.part)).join(', '):continuation?.part||defaultPart();
    const recipe=chosen.length===1?s.recipe:null;
    editing={unit:unit().id,ids,pass:phase,keys:C.unique(chosen.map(r=>r.id)),step:s?.id||'',title,part,
      selection:[...db.selection],scheme:s&&chosen.length===1?s.finish||'':'',
      targets:chosen.map(r=>({id:r.id,ids:r.waiting})),
      uses:C.plannedUses(chosen,use),
      removed:[],note:recipe?.note||'',next:'',photo:'',reuse:!!recipe};
  }
  logForm(!!continuation);
}
// Follow only the models just painted, even when the Workbench shows the whole unit.
// Rebuild the plan after sync so exclusions, shared recipes and earlier skips apply.
function continueLog(previous,eventId){
  // A draft can be resumed after viewing a different stage.
  if(phase!==previous.pass){phase=previous.pass;render(false,true)}
  const ids=previous.variantIds||previous.ids;
  const plan=C.planned(models().filter(m=>ids.includes(m.id)),recipeModels()).filter(s=>C.pass(s)===phase);
  const last=plan.findLastIndex(row=>row.events.some(event=>event.id===eventId));
  const parts=plan.filter(row=>row.events.some(event=>event.id===eventId)).map(row=>row.part);
  const next=plan.slice(last+1).flatMap(row=>row.variants).find(v=>v.waiting.length&&parts.includes(v.part));
  startLog(next?[next]:[],{ids,part:parts[0]||defaultPart()});
}
function logSchemes(e){
  const groups=new Map();
  if(genericPart(e.part,e.pass))return [];
  for(const id of e.ids){
    const m=modelBy(id),name=Object.hasOwn(m.choices,e.part)?m.choices[e.part]:'';
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name).push(id);
  }
  return [...groups];
}
function variantPicker(e){
  const groups=logSchemes(e);
  if(groups.length<2)return groups[0]?.[0]?sub('Scheme · '+groups[0][0]):'';
  return field('Which scheme did you paint?','<select id="logScheme"><option value="">Choose a scheme</option>'+
    groups.map(([name,ids],i)=>'<option value="'+i+'" '+(e.variantIds?.includes(ids[0])?'selected':'')+'>'+esc(name||'Unassigned')+' · '+modelCount(ids.length)+'</option>').join('')+
    '<option value="all" '+(e.allSchemes?'selected':'')+'>All schemes · same recipe</option></select>')+
    sub('Choosing one scheme leaves the others pending under this same step.');
}
function logForm(continuing=false){
  const e=editing;
  const action=e.event?'Updating '+esc(e.pass)+(e.split?' · '+esc(e.split.finish||'Unassigned')+' only':''):e.step?esc([e.title,e.scheme].filter(Boolean).join(' · ')):esc(e.pass)+' · New entry';
  const who=e.ids.length<=3?e.ids.map(i=>esc(modelLabel(modelBy(i)))).join(', '):e.ids.length+' models';
  show(e.event?'Edit log':e.pass==='Priming'?'Log priming':'Log step',`<div class="context"><strong>${action}</strong><p>${who} · ${esc(unit().name)}</p></div>
  ${continuing===true?'<div id="continuationNotice" class="rowActions"><small role="status">Saved · '+(e.step?'Next planned step':'New entry for this part')+'</small>'+btn('undo','Undo')+'</div>':''}
  ${e.reuse?sub("Shared recipe loaded. Saving records progress only for the pending models shown above."):""}
  ${e.event?sub('Changes apply to the original '+e.ids.length+' model'+(e.ids.length===1?'':'s')+'. Stock and the log date stay unchanged.'+(e.keys.length>1?' This shared log covers '+e.keys.length+' parts. Each part keeps its own instruction.':'')):''}
  ${!e.step?(e.keys?.length>1?'':partPicker('logPart',e.part,e.pass))+field('Title',input('logTitle',e.title,'Painting note')):sub((genericPart(e.part,e.pass)?'':e.part+' · ')+(e.pass||phase)+'. Remove any paints you did not use.')}
  ${e.keys.length>1?sub('New paints start on all parts. Untick any parts where you did not use that colour.'):''}
  ${!e.step&&!e.event?'<div id="variantPicker">'+variantPicker(e)+'</div>':''}
  ${!e.step&&!e.event&&currentRows().some(x=>x.waiting.length)?sub('This adds a new entry. To complete a planned step, use Log on its row.'):''}
  <div id="photo">${photoHTML()}</div>
  ${field('What did you do?',`<textarea id="logNote" rows="3" placeholder="Type or dictate a note, including paints and results…">${esc(e.note)}</textarea>`)}
  <div class="sectionhead"><b>Paints & materials</b><div class="links">${(e.event?'':btn('scan','Scan','','plain','log'))+btn('findPaint','Add paint','')}</div></div>
  <datalist id="brushSizes">${opts(['Small','Medium','Large','XL','10/0','5/0','3/0','000','00','0','1','2','3','4','5','6','8','10','12'])}</datalist><div id="uses">${usesHTML()}</div>
  ${field('Next time (optional)',input('logNext',e.next,'What should you do next?',500))}
  <div class="rowActions">${btn('discard','Discard draft')}<small role="status" id="draftStatus"></small></div><div id="draftReview"></div>`,
  e.event?primary('complete','Save changes'):btn('complete','Save','','secondary')+primary('saveNext','Save & next'));
  draftStatus();
}
function photoHTML(){
  return editing.photo?`<div class="photoBox"><img alt="Attached photo" src="${editing.photo}">${btn('removePhoto','Remove','')}</div>`:
   `<label class="addPhoto">${icon('camera',21)} Add photo<input id="photoInput" type="file" accept="image/*"></label>`;
}
function applicationHTML(u,i){
  const methods=['Airbrush','Paintbrush'].map(m=>'<button type="button" class="toolChoice" data-act="method" data-v="'+i+'|'+m+'" aria-pressed="'+(u.method===m)+'">'+icon(methodIcon(m),18)+m+'</button>').join('');
  const more='<select data-method="'+i+'" aria-label="Other method for '+esc(u.name)+'"><option value="">'+(C.methods.slice(2).includes(u.method)?'Clear':'More…')+'</option>'+opts(C.methods.slice(2),u.method)+'</select>';
  const setting=(key,label,attrs)=>field(label,'<input data-tool="'+i+'" data-setting="'+key+'" value="'+esc(u[key])+'" autocomplete="off" '+attrs+'>');
  const consistency=field('Consistency','<select data-tool="'+i+'" data-setting="consistency"><option value="">Unspecified</option>'+opts(C.consistencies,u.consistency)+'</select>');
  const air=u.method==='Airbrush';
  const settings=!C.adjustable(u.method)?'':'<div class="toolSettings">'+
    (air?setting('psi','Pressure (PSI)','inputmode="decimal" maxlength="12" placeholder="e.g. 18"')+
         setting('nozzleMm','Nozzle (mm)','inputmode="decimal" maxlength="12" placeholder="e.g. 0.3"'):
         field('Brush type','<select data-tool="'+i+'" data-setting="brushType"><option value="">Unspecified</option>'+opts(C.brushTypes,u.brushType)+'</select>')+
         setting('brushSize','Brush size','data-size="'+i+'" maxlength="24" list="brushSizes" placeholder="e.g. 2 or Small"'))+
    consistency+setting('mix','Mix (optional)','maxlength="100" placeholder="Paint and thinner ratio"')+'</div>';
  return '<div class="toolOptions" role="group" aria-label="Application for '+esc(u.name)+'">'+methods+more+'</div>'+settings;
}
function setTool(i,method){
  const u=editing.uses[i];
  if(!u)return;
  C.setMethod(u,u.method===method?'':method);
  u.auto=false;
  $('#uses').innerHTML=usesHTML();keep();
}
function useWarning(u){
  const {pots}=C.stock(db,u.name);
  const i=pots.findIndex(p=>p.id===u.pot);
  const status=C.condition(u.status)||C.afterUse(pots[i]?.status);
  const items=pots.map((p,j)=>j===i?{...p,status}:p);
  if(u.pot==='new')items.push({name:u.name,status});
  const label=i>=0?potLabel(pots[i],i):u.pot==='new'?'New pot':'';
  const preview=label?'After saving · '+label+' → '+C.potLabels[status]:
    pots.length>1?'Choose a pot to update it. Log only leaves stock unchanged.':'Log only · Stock stays unchanged.';
  return sub(preview)+potWarning(C.stock({pots:items},u.name));
}
function paintParts(u,i,steps){
  if(!steps.length)return '';
  if(steps.some(s=>!s))return sub('The chosen steps have changed. Reopen the pass.');
  if(!u.stepIds){
    // A draft created before per-part controls may already have planned colours.
    const assigned=steps.filter(s=>editing.event?(s.done.applied??s.done.paints).includes(u.name):s.paints.includes(u.name));
    u.stepIds=assigned.length?assigned.map(s=>s.id):[...editing.keys];
  }
  return '<fieldset class="schemeChecks"><legend>Used on · '+esc(u.name)+'</legend>'+
    steps.map(s=>'<label class="checkrow"><input type="checkbox" data-use-step="'+i+'" value="'+s.id+'" '+
      (u.stepIds.includes(s.id)?'checked':'')+'><span class="grow">'+esc(partLabel(s))+'</span></label>').join('')+'</fieldset>';
}
function usesHTML(){
  const choices=new Map();
  if(editing.keys.length>1)for(const model of unit().models){
    if(!editing.ids.includes(model.id))continue;
    for(const s of model.steps){
      const chosen=editing.event?s.done?.id===editing.event:!s.done&&C.applies(s)&&
        (!editing.targets||editing.targets.some(t=>t.id===s.id&&t.ids.includes(model.id)));
      if(chosen&&!choices.has(s.id))choices.set(s.id,s);
    }
  }
  const steps=editing.keys.length>1?editing.keys.map(id=>choices.get(id)):[];
  return editing.uses.map((u,i)=>{
    const stock=C.stock(db,u.name),{pots}=stock, found=pots.find(p=>p.id===u.pot);
    return `<div class="use">
    <div class="sectionhead"><strong>${swatch(u.name)}</strong>${btn('removeUse','','','round',i,'Remove '+u.name)}</div>
    ${paintParts(u,i,steps)}
    ${applicationHTML(u,i)}
    ${editing.event?'':`<div class="potselect"><select aria-label="Pot for ${esc(u.name)}" data-pot="${i}">
    <option value="">Log only / borrowed</option>
    ${pots.map((p,j)=>`<option value="${p.id}" ${p.id===u.pot?'selected':''}>${esc(potLabel(p,j))} · ${esc(C.potLabels[p.status])}</option>`).join('')}
    <option value="new" ${u.pot==='new'?'selected':''}>Add my pot</option></select>
    ${u.pot?`<select aria-label="Condition of ${esc(u.name)}" data-condition="${i}">${conditionOptions(C.condition(u.status)||C.afterUse(found?.status),['Check','Fresh','Half','Low','Empty','Dry','Expired'])}</select>`:''}</div><div class="useAdvice" aria-live="polite">${useWarning(u)}</div>`}</div>`
  }).join('')||sub('No paint selected. Add a name to the note or pick a paint.');
}
function productInfo(p,withHex=false){
  if(p?.productId)return [p.code,withHex&&(p.range==='Tech Pro'?'Clear medium':'≈ '+p.hex),withHex&&'GW '+p.productId].filter(Boolean).join(' · ');
  return p?[p.brand,p.range,withHex&&(p.clear?'Clear':p.hex||'No swatch'),p.source==='Estimate'&&'Estimated',
    p.status==='discontinued'&&'Discontinued',p.status==='suspected-discontinued'&&'Possibly discontinued'].filter(Boolean).join(' · '):'Personal';
}
const releaseLabels={current:'Current',discontinued:'Discontinued','suspected-discontinued':'Possibly discontinued',unknown:'Status unknown'};
const paintBrands=C.unique(catalogue.map(p=>p.brand)).sort();
const paintCategories=C.unique(catalogue.map(p=>p.category)).sort();
function exportCatalogue(){
  // Only published product data. Never include the journal or learned mappings.
  const products=catalogue.map(p=>({name:p.name,title:p.title||p.name,brand:p.brand,range:p.range,category:p.category,
    type:p.type,finish:p.finish,hex:p.hex||null,clear:p.clear,status:p.status,source:p.source||'Barcode reference',
    code:p.code||null,releases:p.releases,identifiers:p.references,barcodes:p.barcodes}));
  const data={version:1,documentation:'https://github.com/DimaTheMongol/patient-hunter/blob/main/reference/PRODUCTS.md',licenses:paintLicence,products};
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.download='patient-hunter-paint-catalogue.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function referenceRow(p){
  const identifiers=C.unique([p.code,...p.references].filter(Boolean));
  return '<details class="referenceRow"><summary>'+dot(p.name,true)+'<span><strong>'+esc(p.name)+'</strong><small>'+
    esc([p.brand,p.range,releaseLabels[p.status]].join(' · '))+'</small></span></summary>'+
    sub([p.clear?'Clear':p.hex?'Approx. '+p.hex:'No swatch',p.type,p.finish,p.source||'Barcode reference'].filter(Boolean).join(' · '))+
    sub(identifiers.length?'Product codes · '+identifiers.join(', '):'No product code recorded')+
    sub(p.barcodes.length?'Barcodes · '+p.barcodes.join(', '):'No confirmed barcode')+
    (p.releases||[]).map(r=>sub([r.id.startsWith('citadel-colour/')?'Citadel':r.id.startsWith('warhammer-colour/')?'Warhammer':p.brand,r.title,r.code,releaseLabels[r.status],r.introduced,r.ean].filter(Boolean).join(' · '))).join('')+
    (editor?btn('pot','Open in rack','pots','secondary',p.name):'')+'</details>';
}
const resultLimits={rack:24,catalogue:24};
for(const action of ['correctPot','removePot','replacePot','confirmPotCorrection'])editOnly.add(action);
function paintSearch(log=true,correction=null,browse=false){
  const controls='<div class="paintFilters"><select id="brand" aria-label="Paint brand"><option value="">All brands</option>'+opts(browse?paintBrands:[...paintBrands,'Personal'])+'</select>'+
    '<select id="category" aria-label="Product type"><option value="">All products</option>'+opts(paintCategories)+'</select></div>'+
    (browse?'<div class="paintFilters"><select id="releaseState" aria-label="Release status"><option value="">All releases</option>'+opts(Object.keys(releaseLabels),'',k=>releaseLabels[k])+'</select>'+
      '<select id="coverage" aria-label="Reference coverage"><option value="">All records</option><option value="coded">With barcode</option><option value="uncoded">Missing barcode</option><option value="unsampled">Missing swatch</option></select></div>':'');
  const intro=correction?PotCorrections.description(correction)+sub('Choose the correct paint below, or remove a duplicate pot.')+
    '<div class="links">'+btn('removePot','Remove pot','trash','plain deleteLink')+'</div>':log?'':btn('scan','Look up barcode','','secondary','rack');
  const back=correction?btn('pot','Back to pots','back','plain',correction.name):log?btn('returnLog','Back to step','back'):'';
  show(browse?'Paint catalogue':correction?'Correct pot':log?'Choose a paint':'Add paint',(browse?
    '<div class="matchCount"><small>'+paintBrands.length+' brands · '+Object.keys(Products.paints).length.toLocaleString('en')+' barcodes</small>'+btn('exportCatalogue','Export JSON','file')+'</div>':intro)+
    field('Paint or material',input('paintQuery','','Name, range, barcode, SKU or hex'))+controls+'<div id="matches"></div>',back);
  if(correction)$('#matches').dataset.correction=correction.id;
  matches();
  if(!log&&!correction)$('#paintQuery').focus();
}
function paintMatch(p,log,correction){
  const stock=log?C.stock(db,p.name):null;
  const selected=log&&editing.uses.some(u=>u.name===p.name);
  const status=selected?'In step':stock?.pots.length?({Check:'Check level',Low:'Running low',Ready:'Ready',Missing:'Unavailable'}[stock.state]):'';
  const detail=status?'<small class="status '+(selected?'ready':stock.state.toLowerCase())+'">'+status+'</small>':'';
  return '<button class="potrow" data-act="'+(correction?'replacePot':'choosePaint')+'" data-v="'+esc(p.name)+'" '+(selected?'disabled':'')+'>'+dot(p.name,true)+
    '<span class="grow"><strong>'+esc(p.name)+'</strong><small>'+esc(productInfo(p,true))+'</small>'+detail+'</span>'+icon(correction?'next':selected?'check':'plus')+'</button>';
}
function matches(more){
  if(more)resultLimits[more]+=40;
  else resultLimits.rack=resultLimits.catalogue=24;
  const q=$('#paintQuery').value.trim();
  const log=!!sheet.querySelector('[data-act=returnLog]');
  const id=$('#matches').dataset.correction,correction=id&&db.pots.find(p=>p.id===id);
  const browse=$('#releaseState'),coverage=$('#coverage')?.value;
  const choices=browse?catalogue.filter(p=>(!browse.value||p.status===browse.value)&&
    (!coverage||(coverage==='unsampled'?!p.hex&&!p.clear:coverage==='coded'?p.barcodes.length:!p.barcodes.length))):
    correction?listPaints().filter(p=>p.name!==correction.name):listPaints();
  const list=C.searchPaints(choices,q,$('#brand').value,$('#category').value);
  const rack=log?C.rackPaints(db,list):[],owned=new Set(rack);
  const other=rack.length?list.filter(p=>!owned.has(p)):list;
  const exact=q&&(list.some(p=>C.normal(p.name)===C.normal(q)||p.productId&&C.lookup(p.title)===C.lookup(q))||list[0]?.codes?.includes(C.lookup(q)));
  const custom=q&&!exact&&!correction&&!browse?btn('choosePaint','Add custom “'+esc(q)+'”','plus','plain',q):'';
  function section(key,title,items){
    if(!items.length)return '';
    const limit=resultLimits[key];
    return '<section data-results="'+key+'">'+
      (log?'<h3>'+title+' <span>'+items.length+'</span></h3>':'')+
      items.slice(0,limit).map(p=>browse?referenceRow(p):paintMatch(p,log,correction)).join('')+
      (items.length>limit?btn('morePaints','Show more','down','wide secondary',key):'')+'</section>';
  }
  const count=list.length+(list.length===1?' match':' matches');
  $('#matches').innerHTML=(!log||custom||!list.length?'<div class="matchCount"><small>'+count+'</small>'+custom+'</div>':'')+
    section('rack','My rack',rack)+section('catalogue','Catalogue',other);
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
  const t=++readToken;
  photoReading=true;
  noteState('Uploading photo…');
  try{
    const url=await Library.photo(file);
    if(t===readToken){
      editing.photo=url;keep();
      if($('#photo'))$('#photo').innerHTML=photoHTML();
    }
  }finally{if(t===readToken)photoReading=false}
}
async function complete(continuePainting=false){
  if(photoReading)throw Error('Your photo is still loading.');
  if($('#logPartChoice'))editing.part=requireText(readPart('logPart',editing.pass));
  if($('#logScheme')&&!val('logScheme'))throw Error('Choose a scheme or apply the same recipe to all.');
  if(editing.event){
    editing.title=requireText(editing.title.trim());
    editing.part=requireText(editing.part.trim());
    return change(d=>C.revise(d,editing),'Log updated',{clear:true});
  }
  if(editing.step&&!editing.uses.length&&!editing.note.trim()&&!editing.photo)throw Error('Add a note or confirm the paint used.');
  if(!editing.step&&!editing.note.trim()&&!editing.photo&&!editing.uses.length&&(!editing.title.trim()||editing.title==='Prime the model'))throw Error('Add a paint, a photo, a title or a note.');
  const previous=editing;
  let event;
  await change(d=>{event=C.finishLog(d,previous)},'Saved to journal',{clear:true,top:!continuePainting,keepForm:continuePainting});
  if(continuePainting&&event)continueLog(previous,event.id);
}
function showPot(name){
  const usage=btn('searchHistory','Where used','search','plain',name);
  if(!editor){
    const p=palette.get(name);
    const pots=C.stock(db,name).pots;
    return show(name,swatch(name)+sub(productInfo(p,true))+usage+potWarning(C.stock(db,name))+
      (pots.map((v,i)=>sub(potLabel(v,i)+' · '+C.potLabels[v.status]+' · checked '+day(v.checked)+(v.used?' · used '+day(v.used):''))).join('')||sub('No pot recorded.')));
  }
  const p=palette.get(name);
  const {pots}=C.stock(db,name);
  show(name,`<div class="sectionhead"><strong>${swatch(name)}</strong><small>${esc(productInfo(p,true))}</small></div>
  ${usage}
  <div class="potAdd">${PotQuantity.picker(pots.length)}
  ${field('New pot condition',`<select id="plusPot">${conditionOptions('Check')}</select>`)}</div>
  ${pots.map((v,i)=>`<section class="potDetail"><strong>Pot ${i+1}</strong><small>Checked ${day(v.checked)}${v.used?' · Used '+day(v.used):''} ${btn('correctPot','Correct pot','edit','plain',v.id,'Correct pot '+(i+1))}</small>
    <select aria-label="Pot ${i+1} condition" data-potid="${v.id}">${conditionOptions(v.status)}</select>
    <input aria-label="Pot ${i+1} label" data-potlabel="${v.id}" maxlength="50" value="${esc(v.label||'')}" placeholder="Optional label, e.g. Desk or spare"></section>`).join('')}
  <div id="stockAdvice" aria-live="polite"></div>${sub('Each pot has its own condition and usage dates.')}`,primary('savePots','Save pots',name))
  PotQuantity.bind(pots.length);
  const advice=()=>{
    const items=[...sheet.querySelectorAll('[data-potid]')].map(el=>({name,status:el.value}));
    if(Number(val('potQuantity'))>0)items.push({name,status:val('plusPot')});
    $('#stockAdvice').innerHTML=potWarning(C.stock({pots:items},name));
  };
  for(const el of sheet.querySelectorAll('[data-potid],#potQuantity,#plusPot'))el.onchange=advice;
  advice();
}
function importList(){
  show('Check a list',sub('Paste one paint per line, with an optional count. You can also open a plain CSV or text file. This checks totals against your rack.')+
    field('Paints and quantities','<textarea rows="7" id="paste" placeholder="Paint name, quantity"></textarea>')+
    '<input type="file" id="csv" accept=".csv,.txt,text/plain,text/csv">',primary('preview','Review counts'));
}
function preview(){
  pending=C.preview($('#paste').value,listPaints(),db);
  if(!pending.length) throw Error('Paste at least one paint.');
  show('Check the shelf',sub('Only additions are proposed. Uncheck any uncertain matches. Existing pots stay unchanged. New pots start as “Check level” unless you confirm them.')+
    pending.map((r,i)=>`<label class="checkrow"><input type="checkbox" data-count="${i}" ${r.add?'checked':'disabled'}><span class="grow"><strong>${swatch(r.name)}</strong><small>Listed ${r.count} · Already recorded ${r.existing} · Add ${r.add}</small></span></label>`).join('')+field('Condition for additions',`<select id="bulk">${conditionOptions('Check')}</select>`),
    primary('importSave','Confirm additions')+btn('import','Back','back'));
}


function settings(){
  show('Settings & backup',`<div class="context"><strong>${editor?'Owner · editing enabled':'Public journal'}</strong>
    <p>Saved models, notes, stock and photos are visible to visitors. Only the owner can make changes.</p></div>
    <div class="links">${editor?btn('logout','Sign out','shield','secondary'):btn('access','Owner sign-in','','secondary')}${btn('display','Display theme','dial','secondary')}</div>
    ${btn('issues','Report an issue or suggest a change','flag','wide plain')}
    ${editor?`<h3>Automatic backups</h3>${sub('The website keeps the last 20 saved versions. Export a copy with photos for long-term storage. Finish drafts before exporting.')}
    ${btn('snapshots','Restore an earlier version','circle','wide secondary')}
    <div class="links">${btn('backup','Export backup','save','primary')+btn('restore','Import backup','file','secondary')}</div>`:''}
    <h3>About Patient Hunter</h3>${sub('An independent painting journal inspired by Sa’cea. Colour swatches are approximate. This project is unaffiliated with Games Workshop.')}
    <p class="tip">Barcode scanning uses <a href="/zxing-licenses.txt" target="_blank" rel="noopener">ZXing JS</a>. Photos are decoded on this device. Product matches are suggestions.</p><details><summary>Catalogue & credits</summary><p>Old World names adapted from <a href="https://github.com/nthiebes/old-world-builder">Old World Builder</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). 40K names and base suggestions adapted from <a href="https://github.com/wn-mitch/40kdc-data">40kdc core data</a>, © 2026 Alpaca Software and community contributors (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Check suggested bases against your kit.</p><p>Paint data from WarHub, Miniature Painter Pro and Paintdex. Swatches are approximate. <a href="https://github.com/DimaTheMongol/patient-hunter/blob/main/reference/PRODUCTS.md">Sources and coverage</a>. Supplementary pigment swatches use Railwaymates references or estimates marked “est.”</p><pre>${esc(paintLicence)}</pre></details>`);
}
async function snapshots(){
  if(draft)return draftBlock();
  const rows=await Library.api('backups');
  show('Earlier versions',rows.map(r=>btn('snapshot','Version '+r.rev+' · '+new Date(r.at).toLocaleString('en-GB'),'circle','wide secondary',r.rev)).join('')||sub('Restore points will appear after your first save.'));
}
async function reviewBackup(source,label){
  show('Checking backup',sub('Checking all model milestones, records and photos before restoring…'),btn('close','Cancel'));
  const review=sheet.querySelector('.inside');
  try{
    const {copy,counts}=await Library.preflightRestore(await source,db,C);
    if(!review.isConnected||!sheet.open)return;
    pending=copy;
    const rows=counts.map(({label,total,added,removed})=>
      '<p><strong>'+label+' · '+total+'</strong><br>'+added+' added · '+removed+' removed</p>').join('');
    show('Restore this version?',sub(label)+rows+
      sub('Totals include archived units. Existing records with the same ID will also revert to their saved contents.')+
      sub('This replaces the shared journal on every device. The current version will be backed up.'),
      primary('replace','Restore for everyone')+btn('close','Cancel'));
  }catch(e){
    if(review.isConnected&&sheet.open)show('Cannot restore backup',sub(e.message),btn('close','Close'));
  }
}
async function replaceJournal(){
  const confirm=$('[data-act=replace]');
  confirm.textContent='Restoring…';confirm.disabled=true;
  try{
    const source=pending;
    await change(async d=>Object.assign(d,{paintCodes:{},savedChoices:[],archivedUnits:[]},await Library.restoreMedia({...source,photos:{...source.photos}})),'Journal restored',{tab:'bench',top:true});
  }finally{
    confirm.textContent='Restore for everyone';confirm.disabled=false;
  }
}
async function backup(){
  if(draft)return draftBlock();
  const text=JSON.stringify({format:'patient-hunter-2',date:C.now(),db:await Library.archive(db)});
  const file=new File([text],'Patient-Hunter-'+C.now().slice(0,10)+'.json',{type:'application/json'});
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
  const field=$('#restore');
  let data;
  try{data=JSON.parse(await file.text())}
  catch{throw Error('This file could not be read. Choose a JSON backup from Patient Hunter.')}
  if(!field?.isConnected||field.files[0]!==file)return;
  if(data?.format!=='patient-hunter-2')throw Error('Choose a backup from the shared journal.');
  await reviewBackup(data.db,'Backup from '+day(data.date));
}
const val=id=>$('#'+id).value.trim();
function requireText(s){ if(!s)throw Error('Enter a name.');return s }
const actions={
  ...RecipeVersions.actions,
  archives:UnitArchive.list,archivedDetails:UnitArchive.details,reviewArchive:UnitArchive.review,confirmArchive:UnitArchive.confirm,
  projectSupplies:()=>ProjectSupplies.open(),
  recoverDraft:reviewPending,usePending:()=>resolvePending(true),useWebsite:()=>resolvePending(false),
  copyDraft:async b=>{
    const box=b.previousElementSibling;
    box.focus();box.select();
    try{await navigator.clipboard.writeText(box.value);b.textContent='Copied'}
    catch{b.textContent='Copy the selected text'}
  },
  journalEntry,openRecipe,continueProject,
  searchHistory:JournalSearch.open,exitHistory:JournalSearch.exit,foundRecipe:JournalSearch.view,
  moreHistory:JournalSearch.more,allHistory:JournalSearch.allPaints,
  fixScheme:i=>reviewLogChange(i,'sync'),moveLog:i=>reviewLogChange(i,'move'),clearLog:i=>reviewLogChange(i,'clear'),confirmLogChange,
  reviewDelete,confirmDelete:id=>draft?draftBlock():change(d=>C.deleteStep(d,id),'Step deleted'),
  editLog,editPlan,savePlan,sortSteps,saveOrder,toggleSteps,renameStep,saveStepTitle,
  collectionMode:v=>{Formation.switchTo(v);render(false,true)},editRanks:Formation.edit,saveRanks:Formation.save,
  joinUnit:id=>Formation.link(id,false),attachCharacter:id=>Formation.link(id,true),saveAttachment:Formation.saveAttachment,
  detachCharacter:id=>change(d=>C.attach(d,id,''),'Character detached'),
  scan:v=>{if(v==='rack')close();Scanner.open(v)},chooseGroup:v=>Choices.choose(v),unitPick:i=>Choices.select(i),
  dropTag:i=>Choices.drop(i),quickTag:v=>Choices.tag(v),quickTribe:Choices.quickTribe,clearKit:Choices.unlink,reuseGroup:Choices.reuse,
  display:displayForm,
  theme:v=>{setDisplay(v);close();render()},
  close,
  toggleFilters,
  clearRack:()=>{filter='';search='';rackFilters={};closedGroups.clear();render()},
  tab:Navigation.visit,
  access:unlock, logout, snapshots, snapshot:v=>reviewBackup(Library.api('backups/'+v),'Version '+v),
  resetFilters:()=>{collectionQuery='';facets={};render()},
  settings,backup,
  issues:()=>IssueReport.open(navs.find(n=>n[0]===tab)[1]),
  restore:()=>draft?draftBlock():show('Restore a backup','<input type="file" id="restore" accept=".json,application/json">'),
  replace:replaceJournal,
  undo:()=>draft?draftBlock():change(d=>Object.assign(d,{paintCodes:{},savedChoices:[],archivedUnits:[]},undo),'Undone',{noUndo:true}),
  pickUnit:()=>show('Choose a unit',db.units.map(u=>btn('pick',esc(unitLabel(u)+' · '+modelCount(u.models.length)),'layers','secondary wide',u.id)).join('')+btn('newUnit','New unit','','wide')),
  pick:v=>openUnit(v,false),single:v=>openUnit(v,true),
  select:selection,
  all:()=>document.querySelectorAll('.choose').forEach(el=>el.checked=true),
  setSelection:()=>focusModels(unit(),Array.from(document.querySelectorAll('.choose:checked'),el=>el.value)),
  importUnits:()=>!editor?unlock():draft?draftBlock():UnitImport.open(),
  newUnit,create:()=>{
    const count=Number(val('count'));
    if(!Number.isInteger(count)||count<1||count>50)throw Error('Choose between 1 and 50 models.');
    const u=C.unit(requireText(val('name')),count,readGroup());
    saveCharacter(u);
    for(const m of u.models)m.stage=val('startStage');
    if(val('loreName'))u.loreName=val('loreName');
    u.formation=Formation.read(u);
    return change(d=>{d.units.push(u);C.focus(d,u)},'Unit created',{tab:'bench',top:true});
  },
  editUnit,updateUnit,confirmResize:id=>updateUnit(id,true),
  resizeBack:id=>{
    $('#unitFields').hidden=false;$('#resizeReview').hidden=true;$('#err').textContent='';
    $('.dialoghead h2').textContent='Edit unit · '+modelCount(db.units.find(u=>u.id===id).models.length);
    $('#sheet .foot').innerHTML=primary('updateUnit','Save unit',id);
    $('#resizeOptions').oninput();$('#destination').focus();
  },
  saveMilestone:v=>{
    const stage=val('bulkStage'),ids=new Set(v.split(','));
    if(!C.stages.includes(stage))throw Error('Choose a stage.');
    return change(d=>{for(const u of d.units)for(const m of u.models)if(ids.has(m.id))m.stage=stage},'Collection updated');
  },
  editModel:v=>modelForm(modelBy(v)),
  updateModel:v=>change(d=>{
    const parent=d.units.find(u=>u.models.some(m=>m.id===v)),m=parent.models.find(m=>m.id===v);
    saveModelSchemes(parent,m);
    Object.assign(m,{name:requireText(val('mname')),notes:val('mnotes'),stage:val('mstage'),...readGroup()});
    C.setSpecialRole(d,m,$('#roleCustom').hidden?val('specialRole'):requireText(val('roleName')));
    saveCharacter(m);
    if($('#independent')?.checked){
      if(draft)throw Error('Finish or discard your painting draft before splitting the unit.');
      C.makeIndependent(d,parent,m,{product:requireText(val('leaderProduct')),loreName:val('leaderLore'),
        base:val('leaderBase'),stay:$('#stayAttached').checked});
    }
  },$('#independent')?.checked?'Independent character saved':'Model saved'),
  partRecipes,manageParts,partSpacing:setPartSpacing,editComponent:key=>componentForm(key,false),deleteComponent:key=>componentForm(key,true),
  renameComponent:key=>saveComponent(key,val('componentName')),removeComponent:key=>saveComponent(key,null),
  finishes:finishForm,finish:finishOptions,scheme,
  markScheme:v=>document.querySelectorAll('[data-scheme-model]').forEach(el=>el.checked=v==='yes'),
  saveScheme:i=>{
    const ids=Array.from(document.querySelectorAll('[data-scheme-model]:checked'),el=>el.value);
    return change(d=>C.assignScheme(d,i,ids),'Assignments saved');
  },
  applyFinish:()=>{
    const part=requireText(readPart('part',phase,true)),name=requireText(val('finishName'));
    return change(d=>C.addScheme(C.active(d),part,name),'Scheme saved');
  },
  insert:()=>insertForm(),followStep:insertForm,editScope,saveScope,
  addSteps:after=>{
    const part=after?scopeStep(after).part:requireText(readPart('part',phase)),target=val('target'),except=readScope();
    const steps=val('steps').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(title=>({title,part,paints:C.detect(title,listPaints()).names,detail:''}));
    if(!steps.length)throw Error('Enter at least one step.');
    return change(d=>{if(target)d.selection=[target,...d.selection.filter(id=>id!==target)];C.insert(C.group(d).filter(m=>!target||m.id===target),steps.map(s=>({...s,pass:phase,...(except.length?{exceptSchemes:except}:{})})),phase,after)},'Steps added',{top:true});
  },
  pass:v=>{phase=v;render(false,true)},
  step:viewStep,viewSessions,
  logRow:v=>startLog([rowFor(v)]),
  batch:batchForm,
  batchLog:()=>{
    const rows=stageChoices();
    const chosen=Array.from(document.querySelectorAll('[data-row]:checked'),el=>rows[Number(el.dataset.row)]);
    if(!chosen.length)throw Error('Select the parts you painted.');
    if(C.unique(chosen.map(x=>x.id)).length!==chosen.length)throw Error('Log each scheme separately for the same step.');
    startLog(chosen);
  },
  history:paintingHistory, log:()=>startLog(),draft:()=>startLog(),
  skip:i=>{
    if(draft)return draftBlock();
    const s=rowFor(i);
    show('Skip this step?',sub('Record a skip for '+s.waiting.length+' model(s). No paint use will be recorded.'),primary('confirmSkip','Skip without paint',i)+btn('close','Cancel'));
  },
  confirmSkip:i=>change(d=>{
    const row=rowFor(i);
    const event={id:C.id(),date:C.now(),note:'Skipped',next:'',photo:'',paints:[],skipped:true};
    for(const m of C.group(d))if(row.waiting.includes(m.id))m.steps.find(s=>s.id===row.id).done=event;
  },'Step skipped'),
  findPaint:()=>paintSearch(true),returnLog:logForm,
  method:v=>setTool(...v.split('|')),morePaints:matches,
  choosePaint:n=>{
    editing.removed=editing.removed.filter(x=>x!==n);
    if(!editing.uses.some(u=>u.name===n))editing.uses.push(use(n));
    keep();logForm()
  },
  removeUse:i=>{editing.removed.push(editing.uses.splice(Number(i),1)[0].name);keep();$('#uses').innerHTML=usesHTML()},
  removePhoto:()=>{editing.photo='';keep();$('#photo').innerHTML=photoHTML()},
  discard:()=>draftFailure?reviewPending():show('Discard this draft?',sub('The unsaved step and its photo will be removed.'),primary('discardNow','Discard draft')+btn('draft','Keep editing')),
  discardNow:async()=>{
    readToken++;await flushDraft();
    let result;
    try{result=await Library.api('draft','PUT',{draft:null,rev:db.rev})}
    catch(e){if(e.status===409&&draft)draftFailed(e);throw e}
    db.rev=result.rev;draft=null;editing=null;close();render();
  },
  complete:()=>complete(),saveNext:()=>complete(true),
  correctPot:PotCorrections.start,removePot:()=>PotCorrections.review(null),
  replacePot:PotCorrections.review,confirmPotCorrection:PotCorrections.confirm,
  pot:showPot,savePots:n=>change(d=>{
    for(const el of document.querySelectorAll('[data-potid]')) {
      const p=d.pots.find(p=>p.id===el.dataset.potid);
      const label=sheet.querySelector('[data-potlabel="'+p.id+'"]').value.trim();
      if(label)p.label=label;else delete p.label;
      if(p.status!==el.value){p.status=el.value;p.checked=C.now()}
    }
    const count=Number(val('potQuantity'));
    if(!count&&!C.stock(d,n).pots.length)throw Error('Add at least one pot.');
    C.addPots(d,n,val('plusPot'),count);
  },'Rack updated'),
  browsePaints:()=>paintSearch(false,null,true),exportCatalogue,
  addPot:()=>paintSearch(false),
  import:importList,preview,
  importSave:()=>change(d=>{
    for(const el of document.querySelectorAll('[data-count]:checked')){
      const r=pending[el.dataset.count];
      for(let j=0;j<r.add;j++)d.pots.push(C.paint(r.name,val('bulk')));
    }
  },'Counts saved')
};
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-act],a[data-act]');
  if(!b)return;
  if(b.tagName==='A'){
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault();
  }
  if(progress)return;
  const a=b.dataset.act,v=b.dataset.v;
  try{
    if(!editor&&editOnly.has(a))return unlock();
    if(photoReading&&a!=='removePhoto')throw Error('Please wait for the photo to load.');
    if(a==='choosePaint'&&!$('[data-act=returnLog]'))return showPot(v);
    if(a==='moveStep')return moveStep(v,b);
    await actions[a](a==='copyDraft'?b:v);
  }catch(err){error(err)}
});
main.addEventListener('toggle',e=>{
  const group=e.target;
  if(group.matches('.step'))return stepToggleLabel();
  if(!group.matches('.rackGroup'))return;
  const type=group.dataset.type;
  if(group.open!==closedGroups.has(type))return;
  if(group.open)closedGroups.delete(type);else closedGroups.add(type);
  Navigation.sync();
},true);
sheet.addEventListener('cancel',e=>{e.preventDefault();if(!progress&&!photoReading)close()});
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='name'&&$('#unitSuggestions'))Choices.suggest();
  if(el.id==='collectionQuery'){collectionQuery=el.value;$('#collectionResults').innerHTML=collectionResults();Navigation.sync()}
  if(el.id==='rackSearch'){search=el.value;refreshRack()}
  if(el.id==='journalQuery')JournalSearch.update(el.value);
  if(el.id==='paintQuery')matches();
  if(el.hasAttribute('data-setting')){
    const u=editing.uses[el.dataset.tool],key=el.dataset.setting;
    if(el.value)u[key]=el.value;else delete u[key];
    keep();
  }
  if(el.id==='logNote')updateNote();
  if((el.id==='partChoice'||el.id==='partText')&&$('#schemeChecks'))$('#schemeChecks').innerHTML=schemeChecks(readPart('part',phase));
  if(el.dataset.partChoice){
    const custom=$('#'+el.dataset.partChoice+'New');
    custom.hidden=el.value!=='__new__';
    if(!custom.hidden)custom.querySelector('input').focus();
  }
  if(el.id==='logPartText'||el.id==='logPartChoice'){
    editing.part=readPart('logPart',editing.pass);
    delete editing.variantIds;delete editing.allSchemes;
    if($('#variantPicker'))$('#variantPicker').innerHTML=variantPicker(editing);
    keep();
  }
  if(el.id==='logScheme'){
    editing.allSchemes=el.value==='all';
    editing.variantIds=el.value&&!editing.allSchemes?logSchemes(editing)[Number(el.value)][1]:undefined;
    keep();
  }
  if(['logTitle','logNext'].includes(el.id)){
    editing[el.id.slice(3).toLowerCase()]=el.value;
    if(el.id==='logNext')editing.manualNext=true;
    keep()
  }
});
document.addEventListener('change',async e=>{
  const el=e.target;
  try{
    if(el.id==='character')$('#characterFields').hidden=!el.checked;
    if(el.id==='characterType'){
      const custom=el.selectedOptions[0].hasAttribute('data-custom');
      $('#customCharacter').hidden=!custom;
      if(custom)$('#characterName').focus();
    }
    if(['brand','category','releaseState','coverage'].includes(el.id))matches();
    if(el.hasAttribute('data-method'))setTool(el.dataset.method,el.value);
    if(el.id==='photoInput')await photo(el.files[0]);
    if(el.id==='restore')await restore(el.files[0]);
    if(el.id==='csv'&&el.files[0])$('#paste').value=await el.files[0].text();
    if(el.dataset.facet){facets[el.dataset.facet]=el.value;$('#collectionResults').innerHTML=collectionResults();Navigation.sync()}
    if(el.id==='stockFilter'){filter=el.value;refreshRack()}
    if(el.id==='rackSort'){rackSort=el.value;refreshRack()}
    if(el.dataset.rack){rackFilters[el.dataset.rack]=el.value;refreshRack()}
    if(el.closest('#filterPanel'))$('[data-act=toggleFilters] span').textContent=filterLabel();
    if(el.hasAttribute('data-use-step')){
      const u=editing.uses[el.dataset.useStep];
      u.stepIds=Array.from(el.closest('fieldset').querySelectorAll('input:checked'),box=>box.value);
      u.auto=false;keep();
    }
    if(el.hasAttribute('data-pot')){const u=editing.uses[el.dataset.pot];u.pot=el.value;u.status='';u.manualStatus=false;u.auto=false;$('#uses').innerHTML=usesHTML();keep()}
    if(el.hasAttribute('data-condition')){const u=editing.uses[el.dataset.condition];u.status=el.value;u.manualStatus=true;u.auto=false;el.closest('.use').querySelector('.useAdvice').innerHTML=useWarning(u);keep()}
  }catch(err){error(err)}
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(dirtyDraft&&!draftFailure)flushDraft().catch(error)}
  else refresh();
});
window.addEventListener('focus',refresh);
window.addEventListener('online',refresh);
window.addEventListener('beforeunload',event=>{
  if(dirtyDraft||savingDraft||photoReading||progress){event.preventDefault();event.returnValue=''}
});
setInterval(refresh,30000);
(async()=>{
  const browse=location.pathname.replace(/\/$/,'')==='/paint-rack'&&new URLSearchParams(location.search).get('catalogue')==='1';
  const bulk=location.pathname.replace(/\/$/,'')==='/paint-rack'&&new URLSearchParams(location.search).get('scan')==='bulk';
  try{loadData(await Library.api('journal'))}
  catch(e){main.innerHTML='<div class="wrap empty"><h2>Journal unavailable</h2><p>Check your connection and reload the page. No data has been replaced.</p><a href="/">Try again</a></div>'}
  if(browse&&db&&!$('dialog[open]'))paintSearch(false,null,true);
  if(bulk&&editor&&!$('dialog[open]'))Scanner.open('bulk');
})();
