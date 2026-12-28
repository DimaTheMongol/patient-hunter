'use strict';
// Formation settings only describe the ranks. The inventory owns identity and progress.
const Formation=(()=>{
  let view='formations';
  const baseOf=u=>u.formation?.base||C.matchingBase(db,u)||C.layout(u).base;
  const findUnit=id=>db.units.find(u=>u.id===id);
  function independenceFields(u,m){
    if(u.models.length===1)return sub(u.attachment?'Attached to '+unitLabel(findUnit(u.attachment.unit))+'. Manage this link in Collection.':'A single-model character can join another unit from Collection.');
    return '<label class="checkrow"><input type="checkbox" id="independent">Make independent</label>'+
      '<div id="independentFields" hidden>'+sub('Move this model into its own inventory entry with a pinned recipe, notes, schemes, photos and painting history. The original unit will have '+modelCount(u.models.length-1)+' of its own.')+
      field('Character product name',input('leaderProduct','','e.g. Goblin Warboss on Wolf'))+
      field('In-game / lore name (optional)',input('leaderLore',/^Model \d+$/.test(m.name)?'':m.name))+
      field('Character base','<select id="leaderBase">'+opts(C.bases,baseOf(u))+'</select>')+
      '<label class="checkrow"><input id="stayAttached" type="checkbox" checked>Stay attached to this unit</label></div>';
  }
  function links(u){
    const host=findUnit(u.attachment?.unit);
    if(C.independent(u)){
      const action=btn('joinUnit',host?'Manage attachment':'Join unit','branch','plain',u.id);
      return host||action?'<div class="formationEdit"><span>'+esc(host?'Attached to '+unitLabel(host):'Independent character')+'</span>'+action+'</div>':'';
    }
    const leaders=C.attached(db,u);
    const rows=leaders.map((v,i)=>'<div class="formationEdit attachmentRow">'+
      btn('pick',characterBadge('A'+(i+1))+'<span>'+esc(unitLabel(v))+'<small>'+esc(baseOf(v))+' · '+esc(C.milestone(v.models[0]))+'</small></span>','','plain',v.id)+
      btn('joinUnit','Manage','branch','plain',v.id)+'</div>').join('');
    return rows+(editor||leaders.length?'<div class="formationEdit"><span>'+esc(leaders.length?modelCount(u.models.length+leaders.length)+' · '+u.models.length+' permanent + '+leaders.length+' attached':'Independent characters')+'</span>'+
      btn('attachCharacter','Attach character','plus','plain',u.id)+'</div>':'');
  }
  function link(id,fromHost){
    const u=findUnit(id);
    const choices=db.units.filter(v=>fromHost?C.compatible(v,u)&&v.attachment?.unit!==id:C.compatible(u,v));
    if(!choices.length&&!u.attachment)return show(fromHost?'Attach character':'Join unit',
      sub(fromHost?'No available independent characters in this game. Select one model in the formation and choose Make independent, or create a one-model character unit.':'Add a regular unit in the same game to attach this character.'));
    const options=choices.map(v=>'<option value="'+v.id+'" '+(v.id===u.attachment?.unit?'selected':'')+'>'+esc(unitLabel(v)+' · '+modelCount(v.models.length)+' · '+baseOf(v))+'</option>').join('');
    show(fromHost?'Attach character':u.attachment?'Manage attachment':'Join unit',sub(unitLabel(u))+
      field(fromHost?'Independent character':'Unit','<select id="attachmentTarget" data-host="'+fromHost+'">'+
      (fromHost||u.attachment?'':'<option value="">Choose a unit</option>')+options+'</select>')+
      '<div id="placement"></div>'+sub('The character keeps its own base, recipe and progress. Rank selection and unit painting apply only to permanent members.'),
      (u.attachment?btn('detachCharacter','Detach','close','plain',id):'')+primary('saveAttachment','Save attachment',id));
    const picker=$('#attachmentTarget'),panel=$('#placement'),save=$('[data-act=saveAttachment]');
    picker.onchange=()=>{
      const other=findUnit(picker.value);
      save.disabled=!other;
      if(!other){panel.innerHTML='';save.innerHTML=icon('check')+'Attach';return}
      const leader=fromHost?other:u,host=fromHost?u:other,a=leader.attachment;
      const current=a&&a.unit===host.id,widths=C.layout(host).widths;
      save.innerHTML=icon('check')+(current?'Save position':a?'Transfer':'Attach');
      panel.innerHTML=sub((a&&!current?'Transfer from '+unitLabel(findUnit(a.unit))+' to '+unitLabel(host)+' · ':'')+baseOf(leader)+' alongside '+baseOf(host))+
        field('Rank','<select id="attachRank">'+opts(widths.map((_,i)=>i),current?Math.min(a.rank,widths.length-1):0,i=>'Rank '+(i+1))+'</select>')+
        field('Position','<select id="attachSlot"></select>');
      const rank=$('#attachRank');
      rank.onchange=()=>{
        const n=widths[rank.value];
        $('#attachSlot').innerHTML=opts(Array.from({length:n+1},(_,i)=>i),current?Math.min(a.slot,n):0,
          i=>i===0?'Left flank':i===n?'Right flank':'After '+modelCount(i));
      };
      rank.onchange();
    };
    picker.onchange();
  }
  function saveAttachment(id){
    const target=val('attachmentTarget'),fromHost=$('#attachmentTarget').dataset.host==='true';
    return change(d=>C.attach(d,fromHost?target:id,fromHost?id:target,Number($('#attachRank')?.value||0),Number($('#attachSlot')?.value||0)),
      target?'Attachment saved':'Character detached');
  }
  const percent=s=>s.done+' / '+s.all+' · '+s.percent+'%';
  function baseField(u){
    const current=u?.formation?.base||'';
    const hint=u?C.matchingBase(db,u)||Ranges.suggestedBase(u)||C.layout({...u,formation:undefined}).base:'match product or game';
    return field('Base size & shape','<select id="unitBase"><option value="">Auto · '+esc(hint)+'</option>'+opts(C.bases,current)+'</select>');
  }
  function baseFor(u){
    return val('unitBase')||C.matchingBase(db,u)||Ranges.suggestedBase(u);
  }
  const countField=(id,n,count)=>'<input type="number" min="1" max="'+count+'" inputmode="numeric" id="'+id+'" value="'+n+'">';
  const widthFields=(widths,count)=>widths.map((n,i)=>field('Rank '+(i+1),countField('rowWidth'+i,n,count))).join('');
  function fields(u){
    const count=u?.models.length||1,widths=u?C.layout(u).widths:[1];
    const controls='<div class="rankConfig" data-count-models="'+count+'">'+
      '<div class="orgFields">'+field('Ranks',countField('rankCount',widths.length,count))+
      field('Models per rank',countField('rankWidth',Math.max(...widths),count))+'</div>'+
      '<p class="tip" id="rankSummary" aria-live="polite">'+summaryText(widths,count)+'</p>'+
      '<details class="rankDetails" '+(widths.length===1?'hidden':'')+'><summary>Adjust individual widths</summary>'+
      '<div class="widthFields">'+widthFields(widths,count)+'</div></details></div>';
    return u?controls:'<details class="formConfig"><summary>Formation</summary>'+controls+'</details>';
  }
  function edit(id){
    const u=db.units.find(x=>x.id===id);
    show('Formation',sub(unitLabel(u)+' · '+modelCount(u.models.length))+
      (C.attached(db,u).length?sub('Arrange permanent members here. Use Manage on the unit card to place attached characters.'):'')+
      (u.models.length>1?'<section id="arrangeBases"><div class="orderModes"><button type="button" data-sort="progress">Progress</button><button type="button" data-sort="number">Model number</button><button type="button" data-sort="manual">Manual</button></div>'+
        '<p class="tip" aria-live="polite"></p><div class="positionScroll"></div></section>':'')+baseField(u)+fields(u),
      primary('saveRanks','Save formation',id));
    if($('#arrangeBases'))arrange(u);
  }
  function baseMarks(m){
    const marks=(m.specialRole?roleMark(m.specialRole):'')+(m.character?characterMark():'');
    return marks?'<span class="baseMarks">'+marks+'</span>':'';
  }
  function arrange(u){
    const panel=$('#arrangeBases'),board=panel.querySelector('.positionScroll');
    const progress=C.ranks({...u,formation:{...u.formation,order:undefined}}).flat();
    let models=C.ranks(u).flat(),selected=null,mode=u.formation?.order?'manual':'progress';
    const number=m=>u.models.indexOf(m)+1;
    function draw(){
      panel.querySelectorAll('[data-sort]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sort===mode)));
      panel.querySelector('.tip').textContent=selected!==null?
        'Model '+number(models[selected])+' selected. Tap another base to swap or tap again to cancel.':
        (mode==='progress'?'More advanced models move to the front. ':'Positions stay fixed as you paint. ')+'Tap two bases to swap.';
      panel.order=mode==='progress'?undefined:models.map(m=>m.id);
      const widths=widthsOf($('.rankConfig'));
      if(!C.validWidths(widths,models.length))return;
      let offset=0;
      board.innerHTML=widths.map((width,i)=>{
        const cells=models.slice(offset,offset+width).map(m=>{
          const pos=offset++,stage=C.milestone(m);
          const info=['Rank '+(i+1),'Model '+number(m),m.name,m.specialRole,m.characterType,stage].filter(Boolean).join(' · ');
          return `<button type="button" data-pos="${pos}" aria-pressed="${selected===pos}" title="${esc(info)}" aria-label="${esc(info)}" style="--milestone:${colour(stage)}">${number(m)}${baseMarks(m)}</button>`;
        }).join('');
        return '<div class="positionRank"><span>R'+(i+1)+'</span>'+cells+'</div>';
      }).join('');
    }
    panel.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const pos=Number(b.dataset.pos);
      if(b.dataset.sort){
        mode=b.dataset.sort;
        if(mode!=='manual')models=(mode==='number'?u.models:progress).slice();
        selected=null;
      }else if(selected===null)selected=pos;
      else{
        if(selected!==pos){
          [models[selected],models[pos]]=[models[pos],models[selected]];
          mode='manual';
        }
        selected=null;
      }
      draw();
      board.querySelector('[data-pos="'+pos+'"]')?.focus({preventScroll:true});
    };
    panel.redraw=draw;
    draw();
  }
  function summaryText(widths,count){
    if(!C.validWidths(widths,count)){
      const total=widths.reduce((a,b)=>a+b,0);
      return 'Use all '+count+' models across the ranks. Currently allocated '+total+'.';
    }
    if(widths.length===1)return count+(count===1?' model in one rank':' models in one rank');
    if(widths.length>8)return widths.length+' ranks · '+count+' models';
    return widths.join(' + ')+' = '+count+' models';
  }
  const widthsOf=root=>Array.from(root.querySelectorAll('.widthFields input'),el=>Number(el.value));
  function read(unit){
    const root=$('.rankConfig'),count=unit.models.length,widths=widthsOf(root);
    if(!C.validWidths(widths,count)||Number(val('rankCount'))!==widths.length||Number(val('rankWidth'))!==Math.max(...widths)){
      throw Error('Each rank needs at least one model. Use exactly '+count+' in total.');
    }
    const base=baseFor(unit);
    return base?{widths,base}:{widths};
  }
  function save(id){
    return change(d=>{
      const u=d.units.find(x=>x.id===id);
      u.formation=read(u);
      if($('#arrangeBases')?.order)u.formation.order=$('#arrangeBases').order;
    },'Formation saved');
  }
  document.addEventListener('input',e=>{
    const el=e.target,root=$('.rankConfig');
    if(!root||(!root.contains(el)&&el.id!=='count'))return;
    const count=Number($('#count')?.value??root.dataset.countModels);
    if(!Number.isInteger(count)||count<1||count>50)return;
    const rows=$('#rankCount'),wide=$('#rankWidth'),info=$('#rankSummary');
    let widths;
    if(el.closest('.widthFields')){
      widths=widthsOf(root);
      wide.value=Math.max(...widths);
    }else{
      const n=Number(el.value);
      if(!Number.isInteger(n)||n<1||n>count){
        info.textContent='Use a whole number from 1 to '+count+'.';
        return;
      }
      widths=C.rankWidths(count,el===rows?{rows:n}:{wide:el===wide?n:5});
      rows.max=wide.max=count;
      if(el!==rows)rows.value=widths.length;
      if(el!==wide)wide.value=Math.max(...widths);
      root.querySelector('.rankDetails').hidden=widths.length===1;
      root.querySelector('.widthFields').innerHTML=widthFields(widths,count);
    }
    info.textContent=summaryText(widths,count);
    $('#arrangeBases')?.redraw();
    $('#err').textContent='';
  });
  function tabs(){
    return '<div class="collectionModes" role="group" aria-label="Collection view">'+
      ['formations','list'].map(k=>btn('collectionMode',k==='list'?'Model list':'Formations',k==='list'?'layers':'formation',view===k?'selected':'',k)).join('')+'</div>'+stageKey();
  }
  const included=(u,m)=>C.matchModel(u,m,collectionQuery,facets);
  const colours=['#525f73','#687891','#899db6','#a6b8cb','#a89ced','#779bf1','#59b5fa','#359bc8','#56d8e8','#65e0c6','#9cd6a1','#90e688','#bae76e','#ffcf68','#ff9852'];
  const colour=stage=>colours[C.stages.indexOf(stage)]||colours[0];
  let keyOpen=false;
  function stageKey(){
    const swatch=stage=>'<i style="background:'+colour(stage)+'" aria-hidden="true"></i>';
    return '<details class="stageKey"'+(keyOpen?' open':'')+'><summary>Stage colour key'+
      '<span aria-hidden="true">'+C.stages.map(swatch).join('')+'</span>'+icon('down')+'</summary>'+
      '<ul>'+C.stages.map(stage=>'<li>'+swatch(stage)+esc(stage)+'</li>').join('')+'</ul>'+
      '<p>Models count as complete from <strong>Painted</strong> onwards.</p></details>';
  }
  function distribution(models){
    const counts=new Map();
    for(const m of models){
      const stage=C.milestone(m);
      counts.set(stage,(counts.get(stage)||0)+1);
    }
    const parts=C.stages.filter(s=>counts.has(s)).map(s=>[s,counts.get(s)]);
    let at=0;
    const stops=parts.map(([stage,n])=>{
      const start=at;at+=n;
      return colour(stage)+' '+100*start/models.length+'% '+100*at/models.length+'%';
    });
    return {parts,fill:parts.length===1?colour(parts[0][0]):'linear-gradient(to right,'+stops.join(',')+')'};
  }
  // Collection view state belongs to the address, never to the shared journal.
  let closed=new Set(),expanded=new Set();
  function restore(q){
    closed=new Set(q.getAll('closed'));
    expanded=new Set(q.getAll('open'));
  }
  function write(q){
    for(const key of closed)q.append('closed',key);
    for(const key of expanded)q.append('open',key);
  }
  function foldLabel(){
    const b=document.querySelector('[data-fold-roster]');
    if(b)b.innerHTML=icon('down')+(document.querySelector('.rosterGame[open] .rosterArmy[open]')?'Collapse all':'Expand all');
  }
  document.addEventListener('toggle',e=>{
    const el=e.target;
    if(el.isConnected&&el.matches('.stageKey')){keyOpen=el.open;return}
    if(!el.isConnected||!el.matches('[data-section],[data-row]'))return;
    const row=el.hasAttribute('data-row'),set=row?expanded:closed;
    const key=row?el.dataset.row:el.dataset.section;
    const active=row?el.open:!el.open;
    if(active===set.has(key))return;
    if(active)set.add(key);else set.delete(key);
    foldLabel();
    Navigation.sync();
  },true);
  const tally=(units,n)=>units+' '+(units===1?'unit':'units')+' · '+modelCount(n);
  const section=key=>'data-section="'+esc(key)+'"'+(closed.has(key)?'':' open');
  function armySection(group,renderCard){
    const {army,faction,key,units}=group,entries=[...units.values()];
    const total=C.totals(entries.flatMap(x=>x.models));
    const segments=entries.map(({u,models})=>{
      const {parts,fill}=distribution(models);
      const title=cardLabel(u)+' · '+parts.map(([s,n])=>n+' '+s).join(', ');
      return '<button data-jump="'+u.id+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" style="flex:'+models.length+' 1 0;background:'+fill+'"></button>';
    }).join('');
    const cards=entries.map(({u,models})=>renderCard(u,models,key)).join('');
    return '<details class="rosterArmy" '+section(key)+'><summary class="armyProgress">'+
      '<span>'+esc(army||'Unassigned army')+(faction?'<small>'+esc(faction)+'</small>':'')+'</span>'+
      '<span class="unitSegments">'+segments+'</span><strong>'+percent(total)+'</strong></summary>'+
      '<div class="'+(view==='list'?'unitgrid':'rosterRows')+'">'+cards+'</div></details>';
  }
  function board(renderCard=card){
    // Group each matching model exactly once, respecting overrides on individual models.
    const games=new Map(),units=new Set(),all=[];
    for(const u of db.units)for(const m of u.models){
      if(!included(u,m))continue;
      const {game,faction,army}=C.groupsOf(u,m);
      if(!games.has(game))games.set(game,{units:new Set(),count:0,armies:new Map()});
      const g=games.get(game),key=JSON.stringify([game,faction,army]);
      if(!g.armies.has(key))g.armies.set(key,{key,faction,army,units:new Map()});
      const members=g.armies.get(key).units;
      if(!members.has(u))members.set(u,{u,models:[]});
      members.get(u).models.push(m);
      g.units.add(u);g.count++;units.add(u);all.push(m);
    }
    if(!all.length)return sub(db.units.length?'No matches. Try clearing a filter.':'No models yet.');
    let anyOpen=false;
    const groups=[...games].map(([game,g])=>{
      const key=JSON.stringify([game]);
      const armies=[...g.armies.values()].sort((a,b)=>a.faction.localeCompare(b.faction)||a.army.localeCompare(b.army));
      if(!closed.has(key)&&armies.some(a=>!closed.has(a.key)))anyOpen=true;
      return '<details class="rosterGame" '+section(key)+'><summary>'+esc(C.collectionGame(game))+
        '<small>'+tally(g.units.size,g.count)+'</small></summary>'+armies.map(a=>armySection(a,renderCard)).join('')+'</details>';
    }).join('');
    return '<div class="rosterTotal"><span>'+tally(units.size,all.length)+' · '+C.totals(all).percent+'% complete</span>'+
      '<button class="plain" data-fold-roster>'+icon('down')+(anyOpen?'Collapse all':'Expand all')+'</button></div>'+groups;
  }
  let previewIndex=0;
  // Lay out both views in millimetres. An oversized base sets its rank's depth.
  function geometry(u,leaders){
    function footprint(owner){
      const [dims,,shape]=baseOf(owner).split(' '),[w,h=w]=dims.split('×').map(Number);
      return {owner,shape,w,h};
    }
    const standard=footprint(u);
    const rows=C.ranks(u).map(row=>row.map(m=>({...standard,m})));
    const additions=leaders.map((v,i)=>({...footprint(v),m:v.models[0],index:i+1,rank:v.attachment.rank,slot:v.attachment.slot}));
    // Slots are relative to permanent models, even with multiple attachments.
    for(const entry of additions.reverse().sort((a,b)=>b.slot-a.slot)){
      rows[Math.min(entry.rank,rows.length-1)].splice(entry.slot,0,entry);
    }
    let width=0,height=0;
    for(const row of rows){
      let x=0;
      for(const c of row){c.x=x;c.y=height;x+=c.w+5}
      width=Math.max(width,x-5);
      height+=Math.max(...row.map(c=>c.h))+5;
    }
    return {rows,width,height:height-5};
  }
  function preview({rows,width,height},visible){
    const scale=Math.max(1,(width+12)/212,(height+12)/124);
    const vw=224*scale,vh=136*scale;
    function badge(x,side,color,glyph){
      return '<svg class="previewBadge" x="'+x+'" y="-3" width="'+side+'" height="'+side+'" viewBox="0 0 24 24">'+
        '<rect x="1" y="1" width="22" height="22" rx="4" fill="var(--'+color+')" stroke="var(--panel)" stroke-width="2"/>'+
        '<path transform="translate(3 3) scale(.75)" d="'+paths[glyph]+'" fill="'+(glyph==='star'?'var(--panel)':'none')+
        '" stroke="var(--panel)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    const cells=rows.flat().map(({owner,m,w,h,shape,x,y,index})=>{
      const size=Math.min(16*scale,w,h);
      const c=colour(C.milestone(m)),rx=shape==='round'||shape==='oval'?'50%':'2';
      const character=m.character||owner.character;
      const side=character&&m.specialRole?Math.min(size,w/2):size;
      const marks=(m.specialRole?badge(w-side*(character?2:1),side,'good',roleIcons.get(m.specialRole)||'specialist'):'')+
        (character?badge(w-side,side,'gold','star'):'');
      return '<g transform="translate('+x+' '+y+')" opacity="'+(index||visible.has(m)?1:.18)+'">'+
        '<rect width="'+w+'" height="'+h+'" rx="'+rx+'" stroke="'+c+'" stroke-width="1.6" fill="'+c+'" fill-opacity="'+(C.complete(m)?1:.36)+'"/>'+marks+'</g>';
    }).join('');
    const pattern='grid'+(++previewIndex);
    return '<span class="rosterMap" aria-hidden="true"><svg viewBox="0 0 '+vw+' '+vh+'">'+
      '<defs><pattern id="'+pattern+'" width="5" height="5" patternUnits="userSpaceOnUse">'+
      '<path d="M5 0H0V5" fill="none" stroke="var(--line)" stroke-width="1.4"/></pattern></defs>'+
      '<g transform="translate('+((vw-width)/2)+' '+((vh-height)/2)+')">'+
      '<rect x="'+(-vw)+'" y="'+(-vh)+'" width="'+3*vw+'" height="'+3*vh+'" fill="url(#'+pattern+')"/>'+cells+'</g></svg></span>';
  }
  const cardLabel=u=>[u.loreName,u.name].filter(Boolean).join(' · ');
  function cardTitle(u){
    const lore=u.loreName?.trim();
    return '<strong class="cardTitle'+(lore?'':' unnamed')+'">'+esc(lore||'Unnamed unit')+'</strong><small class="groupPath">'+esc(u.name)+'</small>';
  }
  // Both Collection views open the models represented by this row. A single
  // unit may span multiple army headings even with no active filters.
  function unitHeader(u,matches){
    const partial=matches.length!==u.models.length;
    const target=partial?[u.id,...matches.map(m=>m.id)].join(','):u.id;
    const count=(partial?matches.length+' of ':'')+modelCount(u.models.length);
    const caption=partial?'Workbench · '+count:count;
    const whole=partial?'<div class="badgeRow">'+btn('pick','Open whole unit · '+modelCount(u.models.length),'layers','plain',u.id)+'</div>':'';
    const open=view==='list'?'<button class="unitCard" data-act="pick" data-v="'+target+'"><span class="grow">'+cardTitle(u)+'<small>'+esc(caption)+'</small>'+
      chips({tribe:u.tribe,tags:u.tags})+'</span></button>':
      btn('pick',partial?caption:'Workbench','dial','plain unitCard',target);
    return '<div class="cardHead">'+open+
      btn('editUnit','Edit unit','edit','plain',u.id)+unitBadge({...u,models:matches})+whole+'</div>'+links(u);
  }
  function card(u,matches,key){
    const f=C.layout(u),stats=C.totals(matches);
    if(!u.formation?.base)f.base=C.matchingBase(db,u)||f.base;
    const [dims,,shape]=f.base.split(' ');
    const columns=Math.max(...f.widths),visible=new Set(matches);
    const widthLabel=(f.widths.some(n=>n!==columns)?'up to ':'')+columns+' wide';
    const numbers=new Map(u.models.map((m,i)=>[m,i+1]));
    const {parts,fill}=distribution(matches);
    const upcoming=matches.map(m=>C.next(m)?.pass);
    const next=C.passes.map(pass=>[pass,upcoming.filter(p=>p===pass).length]).filter(([,n])=>n)
      .map(([pass,n])=>n+' '+pass).join(' · ');
    const stages=parts.map(([stage,count])=>'<span><i style="background:'+colour(stage)+'"></i>'+count+' '+esc(stage)+'</span>').join('');
    const gridMm=5,gridPx=8,px=mm=>mm*gridPx/gridMm+'px';
    const roles=C.unique(matches.map(m=>m.specialRole).filter(Boolean));
    const types=C.unique(matches.filter(m=>m.character).map(m=>m.characterType||'Character'));
    const leaders=C.attached(db,u),layout=geometry(u,leaders),ranks=layout.rows;
    const grid=ranks.map((rank,i)=>{
      const active=rank.some(({m})=>visible.has(m));
      const cells=rank.map(({m,owner,index,w,h,shape})=>{
        const stage=C.milestone(m),number=index?'A'+index:numbers.get(m),character=m.character||owner.character;
        const info=[index?'Attached · '+unitLabel(owner)+' · '+baseOf(owner):'#'+number,m.name,stage,character?'Character':'',m.characterType||owner.characterType,m.specialRole].filter(Boolean).join(' · ');
        const marker=baseMarks({character,specialRole:m.specialRole});
        const classes=[shape,C.complete(m)&&'complete',character&&'characterBase',m.specialRole&&'specialBase'].filter(Boolean).join(' ');
        const action=index?'data-act="pick" data-v="'+owner.id+'"':'data-model="'+m.id+'" aria-pressed="false" '+(visible.has(m)?'':'disabled');
        return '<button type="button" style="--milestone:'+colour(stage)+';width:'+px(w)+';height:'+px(h)+'" class="baseCell '+classes+'" '+action+' title="'+esc(info)+'" aria-label="'+esc(info)+'">'+number+marker+'</button>';
      }).join('');
      return '<div class="rank"><button class="rankToggle" data-rank="'+i+'" aria-label="Select rank '+(i+1)+'" '+(active?'':'disabled')+'>R'+(i+1)+'</button>'+cells+'</div>';
    }).join('');
    const row=u.id+':'+key;
    const rankLabel=ranks.length+(ranks.length===1?' rank':' ranks');
    const count=matches.length===u.models.length?matches.length:matches.length+' / '+u.models.length;
    const characters=matches.filter(m=>m.character).length;
    const role=u.attachment?'Attached':leaders.length?'+'+leaders.length+' attached':u.character?u.characterType||'Character':characters?characters+(characters===1?' character':' characters'):'';
    const summary='<summary class="rosterRow" title="'+esc(cardLabel(u))+'">'+preview(layout,visible)+
      '<span class="rosterName">'+cardTitle(u)+'<span>'+icon('models',15)+count+(role?'<b>★ '+esc(role)+'</b>':'')+(u.tribe?' <small>· '+esc(u.tribe)+'</small>':'')+'</span></span>'+
      '<span class="rosterSize">'+esc(dims)+' mm'+(shape==='round'||shape==='oval'?' '+shape:'')+'<br>'+rankLabel+'</span>'+
      '<span class="rosterStats"><span>'+stats.done+' / '+stats.all+' painted <b>'+stats.percent+'%</b></span>'+
      '<span class="unitMeter" style="background:'+fill+'"></span><span class="rankStages">'+stages+'</span></span>'+icon('next')+'</summary>';
    return '<details class="paper formationCard" data-unit="'+u.id+'" data-row="'+esc(row)+'" '+(expanded.has(row)?'open':'')+'>'+summary+
      unitHeader(u,matches)+
      '<div class="formationEdit"><span>'+esc(f.base)+(u.models.length>1?(u.formation?.order?' · Manual':' · By progress'):'')+'</span>'+btn('editRanks','Edit formation','','plain',u.id)+'</div>'+
      '<div class="formationBody"><div class="rankInfo"><span>'+f.widths.length+(f.widths.length===1?' rank':' ranks')+' · '+widthLabel+'</span><b>'+percent(stats)+'</b></div>'+
      '<div class="unitMeter" style="background:'+fill+'"></div><div class="rankLegend"><span>Front</span><span>Grid · '+gridMm+' × '+gridMm+' mm</span></div>'+
      '<div class="rankScroll"><div class="rankBoard" style="--grid-size:'+gridPx+'px;--board-width:'+px(layout.width)+'">'+grid+'</div></div>'+
      (types.length||roles.length?'<div class="rankRoles">'+types.map(characterBadge).join('')+roles.map(specialBadge).join('')+'</div>':'')+
      '<div class="rankStages">'+stages+'</div>'+
      (next?sub('Next planned · '+next):'')+
      (stats.all!==u.models.length?sub('Dimmed bases are outside this group or filter and excluded from totals.'):'')+
      '<div class="rankHint">'+sub(leaders.length?'A marks an attached character. Tap it to open its own Workbench. Rank and All select permanent members only.':'Select a model or rank to view its progress.')+'<button class="plain" data-all>'+(matches.length===u.models.length?'All':'All shown')+'</button></div>'+
      '<div class="rankTools" hidden><div class="rankSelection" aria-live="polite"></div><div class="links">'+
      '<button class="secondary" data-work>Workbench</button>'+(editor?'<button class="plain" data-edit-model hidden>'+icon('edit')+'Edit model</button><button class="plain" data-milestone>Set stage</button>':'')+'<button class="plain" data-clear-selection>Clear</button></div>'+
      (editor&&u.models.length>1?'<button class="plain" data-promote hidden>'+icon('branch')+'Make independent</button>':'')+'</div></div></details>';
  }
  function selected(root){
    const ids=Array.from(root.querySelectorAll('[data-model][aria-pressed=true]'),b=>b.dataset.model);
    const unit=db.units.find(u=>u.id===root.dataset.unit);
    return [unit,ids.map(id=>unit.models.find(m=>m.id===id))];
  }
  function update(root){
    const [,picked]=selected(root);
    root.querySelector('.rankTools').hidden=!picked.length;
    if(editor)root.querySelector('[data-edit-model]').hidden=picked.length!==1;
    const promote=root.querySelector('[data-promote]');
    if(promote)promote.hidden=picked.length!==1;
    const next=picked.length===1&&C.next(picked[0]);
    const summary=picked.length===1?[picked[0].name,C.milestone(picked[0]),picked[0].character?picked[0].characterType||'Character':'',picked[0].specialRole,
      next?'Next planned · '+next.pass+' / '+next.title:''].filter(Boolean).join(' · '):picked.length+' selected · '+C.totals(picked).done+' painted or later';
    root.querySelector('.rankSelection').textContent=summary;
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button'),root=b?.closest('.formationCard');
    if(b?.hasAttribute('data-fold-roster')){
      const open=!document.querySelector('.rosterGame[open] .rosterArmy[open]');
      for(const group of document.querySelectorAll('[data-section]'))group.open=open;
      return;
    }
    if(b?.dataset.jump){
      e.preventDefault();
      const army=b.closest('.rosterArmy');
      const card=army.querySelector('[data-unit="'+b.dataset.jump+'"]');
      army.open=true;
      if(card?.matches('.formationCard'))card.open=true;
      card?.scrollIntoView({block:'center'});card?.querySelector('.unitCard').focus({preventScroll:true});
      return;
    }
    if(!root||b.hasAttribute('data-act')||progress)return;
    const [unit,picked]=selected(root);
    try{
      if(b.matches('[data-work]'))return focusModels(unit,picked.map(m=>m.id));
      if(editor&&b.matches('[data-edit-model]')&&picked.length===1)return modelForm(picked[0]);
      if(editor&&b.matches('[data-promote]')&&picked.length===1)return modelForm(picked[0],true);
      if(editor&&b.matches('[data-milestone]')){
        const ids=picked.map(m=>m.id);
        show('Set collection stage',sub(unitLabel(unit)+' · '+modelCount(ids.length))+
          field('Current stage','<select id="bulkStage"><option value="">Choose stage</option>'+opts(C.stages)+'</select>')+
          sub('Updates only the selected models. Recipe logs are preserved.'),primary('saveMilestone','Save stage',ids.join(',')));
        return;
      }
      const region=b.matches('[data-rank]')?b.parentElement:root;
      const targets=b.matches('[data-model]')?[b]:Array.from(region.querySelectorAll('[data-model]:enabled'));
      const on=!b.matches('[data-clear-selection]')&&targets.some(t=>t.getAttribute('aria-pressed')!=='true');
      for(const t of targets)t.setAttribute('aria-pressed',String(on));
      update(root);
    }catch(e){error(e)}
  });
  return {independenceFields,link,saveAttachment,restore,write,fields,baseField,baseFor,read,edit,save,tabs,board,unitHeader,active:()=>view==='formations',switchTo:k=>{view=k==='list'?'list':'formations'}};
})();
