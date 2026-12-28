'use strict';

// This is a read-only projection of the same requirements used by the rack.
const ProjectSupplies=(()=>{
  const core=typeof module==='undefined'?Desk:require('./core');
  const groups=[
    ['replace','Unavailable','Replace or recover'],
    ['low','Running low','Restock soon'],
    ['unknown','No pot recorded','Check before buying'],
    ['verify','Needs checking','Verify condition'],
    ['away','Away','Retrieve'],
    ['ready','Ready']
  ];
  function category(stock){
    if(!stock.pots.length)return 'unknown';
    if(stock.state==='Ready')return 'ready';
    if(stock.state==='Low')return 'low';
    if(stock.state==='Check')return 'verify';
    return stock.counts.Away?'away':'replace';
  }
  function check(journal,selected,library,repeat=false){
    const steps=core.requirements(selected,library,repeat);
    const materials=new Map(),unspecified=new Map(),stages=new Set();
    // Group repeated models, keeping separate steps even if their titles match.
    for(const s of steps){
      const key=JSON.stringify([s.pass,s.id,s.part,s.finish,s.title]);
      const source=[s.pass,s.part,s.finish,s.title].filter(Boolean).join(' · ');
      stages.add(s.pass);
      if(!s.paints.length)unspecified.set(key,source);
      for(const name of s.paints){
        if(!materials.has(name))materials.set(name,new Map());
        materials.get(name).set(key,source);
      }
    }
    const items=[];
    for(const [name,sources] of materials){
      const stock=core.stock(journal,name);
      items.push({name,group:category(stock),sources:[...sources.values()],warnings:stock.warnings});
    }
    items.sort((a,b)=>a.name.localeCompare(b.name));
    return {items,unspecified:[...unspecified.values()],stages:stages.size};
  }
  function shoppingList(report,describe=name=>name){
    const sections=[];
    for(const [group,,heading] of groups){
      if(!heading)continue;
      const lines=report.items.filter(i=>i.group===group).map(i=>'• '+describe(i.name));
      if(lines.length)sections.push([heading,...lines].join('\n'));
    }
    if(report.unspecified.length)sections.push(['Materials to confirm',...report.unspecified.map(x=>'• '+x)].join('\n'));
    return sections.join('\n\n');
  }
  function open(){
    const selected=models(),library=recipeModels(),title=unitLabel(unit())+' · '+summary();
    show('Project supplies','<div class="context"><strong>'+esc(title)+'</strong><p>All stages · Priming through Basing</p></div>'+
      field('Check supplies for','<select id="supplyScope"><option value="remaining">Remaining steps</option><option value="repeat">Another pack · entire recipe</option></select>')+
      '<label class="checkrow"><input type="checkbox" id="supplyExceptions">Only show what needs attention</label>'+
      '<div id="supplyReport"></div>',
      '<button type="button" id="copySupplies" class="primary">Copy shopping list</button>');
    const scope=$('#supplyScope'),exceptions=$('#supplyExceptions'),output=$('#supplyReport'),copy=$('#copySupplies');
    function update(){
      const repeat=scope.value==='repeat';
      const report=check(db,selected,library,repeat),{items,unspecified,stages}=report;
      const attention=items.filter(i=>i.group!=='ready').length;
      const text=shoppingList(report,name=>palette.has(name)?name+' · '+productInfo(palette.get(name)):name);
      const list=[title,repeat?'Another pack · entire recipe':'Remaining steps',text].join('\n');
      copy.disabled=!text;
      copy.textContent='Copy shopping list';
      const hint=!stages?(repeat?'No applicable steps recorded for these models.':'No remaining steps recorded. Choose Another pack to check a repeat project.'):
        items.length+' known '+(items.length===1?'material':'materials')+' · '+attention+(attention===1?' needs':' need')+' attention · '+stages+' of '+core.passes.length+' stages represented';
      let html='<p role="status" class="tip">'+esc(hint)+'</p>';
      if(repeat&&stages)html+=sub('Includes completed and planned steps for the selected models and their schemes. Skipped steps are excluded.');
      if(unspecified.length)html+='<div class="context"><strong>Materials unknown · '+unspecified.length+'</strong>'+
        sub('Check these steps before shopping. The list is incomplete.')+unspecified.map(s=>sub(s)).join('')+'</div>';
      for(const [key,label] of groups){
        if(key==='ready'&&exceptions.checked)continue;
        const entries=items.filter(i=>i.group===key);
        if(!entries.length)continue;
        html+='<h3>'+label+' · '+entries.length+'</h3>';
        for(const item of entries){
          html+='<details class="componentRecipe"><summary>'+dot(item.name)+'<strong>'+esc(item.name)+'</strong>'+icon('down',16)+'</summary>'+
            '<div class="history">'+item.warnings.map(sub).join('')+item.sources.map(sub).join('')+'</div></details>';
        }
      }
      if(text)html+='<details id="supplyPreview"><summary>Shopping list preview</summary>'+
        '<textarea readonly aria-label="Shopping list" rows="7">'+esc(list)+'</textarea></details>';
      output.innerHTML=html;
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(list);copy.textContent='Shopping list copied'}
        catch{
          const preview=output.querySelector('#supplyPreview');
          preview.open=true;
          const box=preview.querySelector('textarea');
          box.focus();box.select();
          box.scrollIntoView({block:'center'});
          preview.querySelector('summary').textContent='Copy the selected text';
        }
      };
    }
    scope.onchange=exceptions.onchange=update;
    update();
  }
  return {check,shoppingList,open};
})();
if(typeof module!=='undefined')module.exports=ProjectSupplies;
