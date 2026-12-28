'use strict';
// Formation settings only describe the ranks. The inventory owns identity and progress.
const Formation=(()=>{
  let view='formations';
  const percent=s=>s.done+' / '+s.all+' · '+s.percent+'%';
  function baseField(u){
    const current=u?.formation?.base||'';
    const hint=u?C.matchingBase(db,u)||C.layout({...u,formation:undefined}).base:'match product or game';
    return field('Base size & shape','<select id="unitBase"><option value="">Auto · '+esc(hint)+'</option>'+opts(C.bases,current)+'</select>');
  }
  function baseFor(u){
    return val('unitBase')||C.matchingBase(db,u);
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
    show('Formation',sub(unitLabel(u)+' · '+u.models.length+(u.models.length===1?' model':' models'))+baseField(u)+fields(u)+
      sub('The most advanced models fill the front ranks first. Layout changes keep every model and its progress.'),
      primary('saveRanks','Save formation',id));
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
    $('#err').textContent='';
  });
  function tabs(){
    return '<div class="collectionModes" role="group" aria-label="Collection view">'+
      ['formations','list'].map(k=>btn('collectionMode',k==='list'?'Model list':'Formations',k==='list'?'layers':'formation',view===k?'selected':'',k)).join('')+'</div>';
  }
  const included=(u,m)=>C.matchModel(u,m,collectionQuery,facets);
  const colours=['#525f73','#687891','#899db6','#a6b8cb','#a89ced','#779bf1','#59b5fa','#359bc8','#56d8e8','#65e0c6','#9cd6a1','#90e688','#bae76e','#ffcf68','#ff9852'];
  const colour=stage=>colours[C.stages.indexOf(stage)]||colours[0];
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
  function progressBar(label,entries){
    const total=C.totals(entries.flatMap(x=>x.models));
    const segments=entries.map(({u,models})=>{
      const {parts,fill}=distribution(models);
      const title=unitLabel(u)+' · '+parts.map(([s,n])=>n+' '+s).join(', ');
      return '<button type="button" data-jump="'+u.id+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" style="flex:'+models.length+' 1 0;background:'+fill+'"></button>';
    }).join('');
    const key=entries.map(({u,models})=>'<button class="plain" data-jump="'+u.id+'">'+
      esc(u.loreName||u.name)+' · '+models.length+'</button>').join('');
    const legend=distribution(entries.flatMap(x=>x.models)).parts.map(([stage,n])=>
      '<span><i style="background:'+colour(stage)+'"></i>'+n+' '+esc(stage)+'</span>').join('');
    return '<div class="armyProgress"><span>'+esc(label)+'</span><strong>'+percent(total)+'</strong>'+
      '<div class="unitSegments">'+segments+'</div><div class="segmentsKey">'+key+'</div><div class="rankStages">'+legend+'</div></div>';
  }
  function board(){
    const all=[],groups=new Map(),cards=[];
    for(const u of db.units){
      const matches=[];
      for(const m of u.models){
        if(!included(u,m))continue;
        const g=C.groupsOf(u,m),group=[g.game,g.faction].filter(Boolean).join(' · ')||'Unassigned';
        if(!groups.has(group))groups.set(group,new Map());
        const armies=groups.get(group),army=g.army||'Other';
        if(!armies.has(army))armies.set(army,new Map());
        const units=armies.get(army);
        if(!units.has(u))units.set(u,{u,models:[]});
        units.get(u).models.push(m);matches.push(m);all.push(m);
      }
      if(matches.length)cards.push(card(u,matches));
    }
    if(!all.length)return sub(db.units.length?'No matches. Try clearing a filter.':'No models yet.');
    const overall=C.totals(all);
    const breakdown=[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([label,armies])=>{
      const byUnit=new Map();
      for(const units of armies.values())for(const {u,models} of units.values()){
        if(!byUnit.has(u))byUnit.set(u,{u,models:[]});
        byUnit.get(u).models.push(...models);
      }
      return (armies.size>1?progressBar(label,[...byUnit.values()]):'')+
        [...armies].map(([army,units])=>progressBar(armies.size===1?(army==='Other'?label:label+' · '+army):army,[...units.values()])).join('');
    }).join('');
    return '<section class="paper overview"><div class="sectionhead"><h2>'+cards.length+' '+(cards.length===1?'unit':'units')+' · '+all.length+' '+(all.length===1?'model':'models')+'</h2><b>'+overall.percent+'% complete</b></div>'+
      '<div class="breakdown">'+breakdown+'</div>'+sub('One segment per unit, sized by model count. Tap a segment to find its formation. Percentages count painted or later.')+'</section><div class="unitgrid">'+cards.join('')+'</div>';
  }
  function card(u,matches){
    const f=C.layout(u),stats=C.totals(matches);
    if(!u.formation?.base)f.base=C.matchingBase(db,u)||f.base;
    const [dims,,shape]=f.base.split(' '),[w,h=w]=dims.split('×').map(Number);
    const columns=Math.max(...f.widths),visible=new Set(matches);
    const widthLabel=(f.widths.some(n=>n!==columns)?'up to ':'')+columns+' wide';
    const numbers=new Map(u.models.map((m,i)=>[m,i+1]));
    const {parts,fill}=distribution(matches);
    const upcoming=matches.map(m=>C.next(m)?.pass);
    const next=C.passes.map(pass=>[pass,upcoming.filter(p=>p===pass).length]).filter(([,n])=>n)
      .map(([pass,n])=>n+' '+pass).join(' · ');
    const stages=parts.map(([stage,count])=>'<span><i style="background:'+colour(stage)+'"></i>'+count+' '+esc(stage)+'</span>').join('');
    const gridMm=25,gridPx=40,size=w*gridPx/gridMm;
    const roles=C.unique(matches.map(m=>m.specialRole).filter(Boolean));
    const types=C.unique(matches.filter(m=>m.character).map(m=>m.characterType||'Character'));
    const grid=C.ranks(u).map((rank,i)=>{
      const active=rank.some(m=>visible.has(m));
      const cells=rank.map(m=>{
        const stage=C.milestone(m),number=numbers.get(m);
        const info=['#'+number,m.name,stage,m.character?'Character':'',m.characterType,m.specialRole].filter(Boolean).join(' · ');
        const marks=(m.specialRole?roleMark(m.specialRole):'')+(m.character?characterMark():'');
        const marker=marks?'<span class="baseMarks">'+marks+'</span>':'';
        const classes=[shape,h<=25&&'shortBase',h<25&&'smallBase',C.complete(m)&&'complete',m.character&&'characterBase',m.specialRole&&'specialBase'].filter(Boolean).join(' ');
        return '<button type="button" style="--milestone:'+colour(stage)+'" class="baseCell '+classes+'" data-model="'+m.id+'" title="'+esc(info)+'" aria-label="'+esc(info)+'" aria-pressed="false" '+(visible.has(m)?'':'disabled')+'>'+number+marker+'</button>';
      }).join('');
      return '<div class="rank"><button class="rankToggle" data-rank="'+i+'" aria-label="Select rank '+(i+1)+'" '+(active?'':'disabled')+'>R'+(i+1)+'</button>'+cells+'</div>';
    }).join('');
    return '<article class="paper formationCard" data-unit="'+u.id+'">'+
      '<div class="cardHead"><button class="unitCard" data-act="pick" data-v="'+u.id+'"><span class="grow"><small>'+esc([u.army,u.tribe].filter(Boolean).join(' · ')||'Unit')+'</small>'+unitTitle(u)+'</span></button>'+
      btn('editUnit','Edit unit','edit','plain',u.id)+unitBadge(u)+'</div>'+
      '<div class="formationEdit"><span>'+esc(f.base)+'</span>'+btn('editRanks','Edit formation','','plain',u.id)+'</div>'+
      '<div class="formationBody"><div class="rankInfo"><span>'+f.widths.length+(f.widths.length===1?' rank':' ranks')+' · '+widthLabel+'</span><b>'+percent(stats)+'</b></div>'+
      '<div class="unitMeter" style="background:'+fill+'"></div><div class="rankLegend"><span>Front</span><span>Grid · '+gridMm+' × '+gridMm+' mm</span></div>'+
      '<div class="rankScroll"><div class="rankBoard" style="--grid-size:'+gridPx+'px;--unit-size:'+size+'px;--ratio:'+w+'/'+h+';--cols:'+columns+'">'+grid+'</div></div>'+
      (types.length||roles.length?'<div class="rankRoles">'+types.map(characterBadge).join('')+roles.map(specialBadge).join('')+'</div>':'')+
      '<div class="rankStages">'+stages+'</div>'+
      (next?sub('Next planned · '+next):'')+
      (stats.all!==u.models.length?sub('Dimmed bases are outside the filter and excluded from totals.'):'')+
      '<div class="rankHint">'+sub('Select a model or rank to view its progress.')+'<button class="plain" data-all>All</button></div>'+
      '<div class="rankTools" hidden><div class="rankSelection" aria-live="polite"></div><div class="links">'+
      '<button class="secondary" data-work>Workbench</button>'+(editor?'<button class="plain" data-edit-model hidden>Edit model</button><button class="plain" data-milestone>Set stage</button>':'')+'<button class="plain" data-clear-selection>Clear</button></div>'+
      '</div></div></article>';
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
    const next=picked.length===1&&C.next(picked[0]);
    const summary=picked.length===1?[picked[0].name,C.milestone(picked[0]),picked[0].character?picked[0].characterType||'Character':'',picked[0].specialRole,
      next?'Next planned · '+next.pass+' / '+next.title:''].filter(Boolean).join(' · '):picked.length+' selected · '+C.totals(picked).done+' painted or later';
    root.querySelector('.rankSelection').textContent=summary;
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button'),root=b?.closest('.formationCard');
    if(b?.dataset.jump){
      const card=document.querySelector('.formationCard[data-unit="'+b.dataset.jump+'"]');
      card?.scrollIntoView({block:'center'});card?.querySelector('.unitCard').focus({preventScroll:true});
      return;
    }
    if(!root||b.hasAttribute('data-act')||progress)return;
    const [unit,picked]=selected(root);
    try{
      if(b.matches('[data-work]'))return focusModels(unit,picked.map(m=>m.id));
      if(editor&&b.matches('[data-edit-model]')&&picked.length===1)return modelForm(picked[0]);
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
  return {fields,baseField,baseFor,read,edit,save,tabs,board,active:()=>view==='formations',switchTo:k=>{view=k==='list'?'list':'formations'}};
})();
