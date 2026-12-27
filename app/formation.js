'use strict';
// A formation is a view of the existing model IDs, in unit order.
const Formation=(()=>{
  let view='formations';
  const percent=s=>s.done+' / '+s.all+' · '+s.percent+'%';
  function fields(u){
    const f=u?.formation;
    return '<details class="formConfig" '+(u?'open':'')+'><summary>Formation &amp; base size</summary>'+
      field('Base footprint','<select id="baseShape">'+(f?'':'<option value="">Default by game</option>')+opts(C.bases,f?.base)+'</select>')+
      '<div class="orgFields">'+field('Models per rank','<input type="number" min="1" max="50" inputmode="numeric" id="rankWidth" value="'+(f?.wide||5)+'">')+
      field('Complete from','<select id="goal">'+opts(C.thresholds,f?.goal||'Painted')+'</select>')+'</div>'+
      sub('The front rank starts at the top. Defaults are 32 mm round for 40K and Age of Sigmar, 25 mm square otherwise. Each model counts once at the chosen milestone or later.')+'</details>';
  }
  function read(unit){
    const wide=Number(val('rankWidth'));
    if(!Number.isInteger(wide)||wide<1||wide>50)throw Error('Choose 1–50 models per rank.');
    return {base:val('baseShape')||C.layout(unit).base,wide,goal:val('goal')};
  }
  function tabs(){
    return '<div class="collectionModes" role="group" aria-label="Collection view">'+
      ['formations','list'].map(k=>btn('collectionMode',k==='list'?'Model list':'Formations',k==='list'?'layers':'formation',view===k?'selected':'',k)).join('')+'</div>';
  }
  const included=(u,m)=>C.matchModel(u,m,collectionQuery,facets);
  function board(){
    const all=[],groups=new Map(),cards=[];
    for(const u of db.units){
      const pairs=[];
      for(const m of u.models){
        if(!included(u,m))continue;
        const g=C.groupsOf(u,m),group=[g.game,g.faction,g.army].filter(Boolean).join(' · ')||'Unassigned';
        if(!groups.has(group))groups.set(group,[]);
        const pair=[u,m];groups.get(group).push(pair);pairs.push(pair);all.push(pair);
      }
      if(pairs.length)cards.push(card(u,pairs));
    }
    if(!all.length)return sub(db.units.length?'No matches. Try clearing a filter.':'No models yet.');
    const overall=C.totals(all);
    const breakdown=[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([label,pairs])=>{
      const n=C.totals(pairs);
      return '<div class="armyProgress"><span>'+esc(label)+'</span><strong>'+percent(n)+'</strong><progress max="'+n.all+'" value="'+n.done+'"></progress></div>';
    }).join('');
    return '<section class="paper overview"><div class="sectionhead"><h2>'+cards.length+' '+(cards.length===1?'unit':'units')+' · '+all.length+' '+(all.length===1?'model':'models')+'</h2><b>'+overall.percent+'% complete</b></div>'+
      '<div class="breakdown">'+breakdown+'</div></section><div class="unitgrid">'+cards.join('')+'</div>';
  }
  function card(u,pairs){
    const f=C.layout(u),stats=C.totals(pairs);
    const [dims,mm,shape]=f.base.split(' '),[w,h=w]=dims.split('×').map(Number);
    const columns=Math.min(u.models.length,f.wide);
    const size=Math.max(36,Math.min(65,Math.round(37*Math.sqrt(w/25))));
    const grid=C.ranks(u).map((rank,i)=>{
      const filtered=rank.filter(m=>included(u,m));
      const cells=rank.map((m,j)=>{
        const number=i*f.wide+j+1,info=number+' · '+m.name+' · '+m.stage;
        return '<button type="button" class="baseCell '+shape+(C.complete(u,m)?' complete':'')+'" data-model="'+m.id+'" title="'+esc(info)+'" aria-label="'+esc(info)+'" aria-pressed="false" '+(filtered.includes(m)?'':'disabled')+'>'+number+'</button>';
      }).join('');
      return '<div class="rank"><button class="rankToggle" data-rank="'+i+'" aria-label="Select rank '+(i+1)+'" '+(filtered.length?'':'disabled')+'>R'+(i+1)+'</button>'+cells+'</div>';
    }).join('');
    return '<article class="paper formationCard" data-unit="'+u.id+'">'+
      '<div class="cardHead"><button class="unitCard" data-act="pick" data-v="'+u.id+'"><span class="grow"><small>'+esc([u.army,u.tribe].filter(Boolean).join(' · ')||'Unit')+'</small><strong class="cardTitle">'+esc(u.name)+'</strong></span></button>'+
      btn('editUnit','','edit','round',u.id,'Edit formation and unit '+u.name)+'</div>'+
      '<div class="formationBody"><div class="rankInfo"><span>'+esc(f.base)+' · '+columns+' wide</span><b>'+percent(stats)+'</b></div>'+
      '<div class="rankLegend"><span>Front</span><span><i></i>'+esc(f.goal)+' or later</span></div>'+
      '<div class="rankScroll"><div class="rankBoard" style="--unit-size:'+size+'px;--ratio:'+w+'/'+h+';--cols:'+columns+'">'+grid+'</div></div>'+
      (stats.all!==u.models.length?sub('Dimmed bases are outside the filter and excluded from totals.'):'')+
      '<div class="rankHint">'+sub('Tap a base or rank to select models.')+'<button class="plain" data-all>All</button></div>'+
      '<div class="rankTools" hidden><div class="rankSelection" aria-live="polite"></div><div class="links">'+
      '<button class="secondary" data-work>Workbench</button><button class="plain" data-clear-selection>Clear</button></div>'+
      (editor?'<div class="rankUpdate"><select aria-label="New milestone" data-stage><option value="">Set milestone…</option>'+opts(C.stages)+'</select><button class="primary" data-apply disabled>Apply</button></div>':'')+
      '</div></div></article>';
  }
  function selected(root){
    const ids=new Set(Array.from(root.querySelectorAll('[data-model][aria-pressed=true]'),b=>b.dataset.model));
    const unit=db.units.find(u=>u.id===root.dataset.unit);
    return [unit,unit.models.filter(m=>ids.has(m.id))];
  }
  function update(root){
    const [,picked]=selected(root);
    root.querySelector('.rankTools').hidden=!picked.length;
    const summary=picked.length===1?picked[0].name+' · '+picked[0].stage:picked.length+' selected';
    root.querySelector('.rankSelection').textContent=summary;
    const apply=root.querySelector('[data-apply]');
    if(apply){
      apply.disabled=!picked.length||!root.querySelector('[data-stage]').value;
      apply.textContent='Apply to '+picked.length;
    }
  }
  document.addEventListener('change',e=>{
    if(e.target.matches('[data-stage]'))update(e.target.closest('.formationCard'));
  });
  document.addEventListener('click',async e=>{
    const b=e.target.closest('button'),root=b?.closest('.formationCard');
    if(!root||b.hasAttribute('data-act')||progress)return;
    const [unit,picked]=selected(root);
    try{
      if(b.matches('[data-work]'))return focusModels(unit,picked.map(m=>m.id));
      if(b.matches('[data-apply]')){
        const stage=root.querySelector('[data-stage]').value,ids=picked.map(m=>m.id);
        if(!editor||!ids.length||!C.stages.includes(stage))return;
        return await change(d=>{
          for(const m of d.units.find(u=>u.id===unit.id).models)if(ids.includes(m.id))m.stage=stage;
        },ids.length+' updated · '+stage);
      }
      const region=b.matches('[data-rank]')?b.parentElement:root;
      const targets=b.matches('[data-model]')?[b]:Array.from(region.querySelectorAll('[data-model]:enabled'));
      const on=!b.matches('[data-clear-selection]')&&targets.some(t=>t.getAttribute('aria-pressed')!=='true');
      for(const t of targets)t.setAttribute('aria-pressed',String(on));
      update(root);
    }catch(e){error(e)}
  });
  return {fields,read,tabs,board,active:()=>view==='formations',switchTo:k=>{view=k;render()}};
})();
