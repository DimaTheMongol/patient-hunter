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
  function board(){
    const all=[],groups=new Map(),cards=[];
    for(const u of db.units){
      const matches=[];
      for(const m of u.models){
        if(!included(u,m))continue;
        const g=C.groupsOf(u,m),group=[g.game,g.faction,g.army].filter(Boolean).join(' · ')||'Unassigned';
        if(!groups.has(group))groups.set(group,[]);
        groups.get(group).push(m);matches.push(m);all.push(m);
      }
      if(matches.length)cards.push(card(u,matches));
    }
    if(!all.length)return sub(db.units.length?'No matches. Try clearing a filter.':'No models yet.');
    const overall=C.totals(all);
    const breakdown=[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([label,matches])=>{
      const n=C.totals(matches);
      return '<div class="armyProgress"><span>'+esc(label)+'</span><strong>'+percent(n)+'</strong><progress max="'+n.all+'" value="'+n.done+'"></progress></div>';
    }).join('');
    return '<section class="paper overview"><div class="sectionhead"><h2>'+cards.length+' '+(cards.length===1?'unit':'units')+' · '+all.length+' '+(all.length===1?'model':'models')+'</h2><b>'+overall.percent+'% complete</b></div>'+
      '<div class="breakdown">'+breakdown+'</div></section><div class="unitgrid">'+cards.join('')+'</div>';
  }
  function card(u,matches){
    const f=C.layout(u),stats=C.totals(matches);
    if(!u.formation?.base)f.base=C.matchingBase(db,u)||f.base;
    const [dims,,shape]=f.base.split(' '),[w,h=w]=dims.split('×').map(Number);
    const columns=Math.max(...f.widths),visible=new Set(matches);
    const widthLabel=(f.widths.some(n=>n!==columns)?'up to ':'')+columns+' wide';
    const numbers=new Map(u.models.map((m,i)=>[m,i+1]));
    const stages=C.stages.slice().reverse().map(stage=>{
      const count=matches.filter(m=>m.stage===stage).length;
      return count?'<span>'+count+' '+esc(stage)+'</span>':'';
    }).join('');
    const size=Math.max(36,Math.min(65,Math.round(37*Math.sqrt(w/25))));
    const grid=C.ranks(u).map((rank,i)=>{
      const active=rank.some(m=>visible.has(m));
      const cells=rank.map(m=>{
        const number=numbers.get(m),info='#'+number+' · '+m.name+' · '+m.stage;
        return '<button type="button" class="baseCell '+shape+(C.complete(m)?' complete':'')+'" data-model="'+m.id+'" title="'+esc(info)+'" aria-label="'+esc(info)+'" aria-pressed="false" '+(visible.has(m)?'':'disabled')+'>'+number+'</button>';
      }).join('');
      return '<div class="rank"><button class="rankToggle" data-rank="'+i+'" aria-label="Select rank '+(i+1)+'" '+(active?'':'disabled')+'>R'+(i+1)+'</button>'+cells+'</div>';
    }).join('');
    return '<article class="paper formationCard" data-unit="'+u.id+'">'+
      '<div class="cardHead"><button class="unitCard" data-act="pick" data-v="'+u.id+'"><span class="grow"><small>'+esc([u.army,u.tribe].filter(Boolean).join(' · ')||'Unit')+'</small>'+unitTitle(u)+'</span></button>'+
      btn('editUnit','Edit unit','edit','plain',u.id)+'</div>'+
      '<div class="formationEdit"><span>'+esc(f.base)+'</span>'+btn('editRanks','Edit formation','','plain',u.id)+'</div>'+
      '<div class="formationBody"><div class="rankInfo"><span>'+f.widths.length+(f.widths.length===1?' rank':' ranks')+' · '+widthLabel+'</span><b>'+percent(stats)+'</b></div>'+
      '<div class="rankLegend"><span>Front</span><span><i></i>Painted or later</span></div>'+
      '<div class="rankScroll"><div class="rankBoard" style="--unit-size:'+size+'px;--ratio:'+w+'/'+h+';--cols:'+columns+'">'+grid+'</div></div>'+
      '<div class="rankStages">'+stages+'</div>'+
      (stats.all!==u.models.length?sub('Dimmed bases are outside the filter and excluded from totals.'):'')+
      '<div class="rankHint">'+sub('Select a model or rank to view its progress.')+'<button class="plain" data-all>All</button></div>'+
      '<div class="rankTools" hidden><div class="rankSelection" aria-live="polite"></div><div class="links">'+
      '<button class="secondary" data-work>Workbench</button><button class="plain" data-clear-selection>Clear</button></div>'+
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
    const summary=picked.length===1?picked[0].name+' · '+picked[0].stage:picked.length+' selected · '+C.totals(picked).done+' painted or later';
    root.querySelector('.rankSelection').textContent=summary;
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button'),root=b?.closest('.formationCard');
    if(!root||b.hasAttribute('data-act')||progress)return;
    const [unit,picked]=selected(root);
    try{
      if(b.matches('[data-work]'))return focusModels(unit,picked.map(m=>m.id));
      const region=b.matches('[data-rank]')?b.parentElement:root;
      const targets=b.matches('[data-model]')?[b]:Array.from(region.querySelectorAll('[data-model]:enabled'));
      const on=!b.matches('[data-clear-selection]')&&targets.some(t=>t.getAttribute('aria-pressed')!=='true');
      for(const t of targets)t.setAttribute('aria-pressed',String(on));
      update(root);
    }catch(e){error(e)}
  });
  return {fields,baseField,baseFor,read,edit,save,tabs,board,active:()=>view==='formations',switchTo:k=>{view=k;render()}};
})();
