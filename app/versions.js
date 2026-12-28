'use strict';
// Keep named instructions compact. A saved variation owns no progress, media
// or pot records. Each use gets new step IDs confined to its selected models.
const RecipeVersions=(D=>{
  const family=(db,u)=>db.units.filter(v=>D.recipeFamily(v)===D.recipeFamily(u));
  const templates=(db,u)=>family(db,u).flatMap(v=>(v.variations||[]).map(t=>({...t,source:v})));
  const versionName=t=>t.name+' · v'+t.revision;
  const checkName=value=>{
    const name=value.trim();
    if(!name||name.length>64)throw Error('Use a name between 1 and 64 characters.');
    return name;
  };
  function saveVersion(db,data){
    const u=D.active(db),name=checkName(data.name);
    const revision=Math.max(0,...templates(db,u).filter(t=>t.name.toLowerCase()===name.toLowerCase()).map(t=>t.revision))+1;
    const template={id:D.id(),name,revision,date:D.now(),after:data.after,pass:data.pass,part:data.part,
      exceptSchemes:[...data.exceptSchemes],steps:structuredClone(data.steps)};
    (u.variations??=[]).push(template);
    return template;
  }
  function targetPlan(db,data){
    const result=[];
    for(const m of D.group(db)){
      const start=m.steps.findIndex(s=>s.pass===data.pass);
      const index=data.after?m.steps.findIndex(s=>s.id===data.after&&s.pass===data.pass&&D.applies(s)):
        (start<0?m.steps.length:start);
      if(index<0)continue;
      const finish=Object.hasOwn(m.choices,data.part)?m.choices[data.part]:'';
      if(!D.applies({finish,exceptSchemes:data.exceptSchemes}))continue;
      const at=index+(data.after?1:0);
      const next=m.steps.slice(at).find(s=>s.pass===data.pass&&D.applies(s));
      result.push({m,at,next,finish});
    }
    return result;
  }
  function apply(db,data,save=false){
    const targets=targetPlan(db,data);
    if(!targets.length)throw Error('No selected model matches that step and scheme.');
    if(!data.steps.length)throw Error('Enter at least one instruction.');
    const template=save?saveVersion(db,data):data;
    const variationId=D.id(),label=template.name?versionName(template):'One-off';
    const rows=template.steps.map(s=>({id:D.id(),pass:data.pass,part:data.part,detail:'',title:s.title,
      paints:[...s.paints],extra:true,variationId,variationName:label,
      ...(data.exceptSchemes.length?{exceptSchemes:[...data.exceptSchemes]}:{})}));
    for(const {m,at,finish} of targets){
      m.steps.splice(at,0,...structuredClone(rows).map(s=>finish?{...s,finish}:s));
      m.steps.sort((a,b)=>D.passes.indexOf(a.pass)-D.passes.indexOf(b.pass));
    }
    return variationId;
  }
  function cancel(db,key){
    for(const m of D.group(db))m.steps=m.steps.filter(s=>s.variationId!==key||s.done);
  }
  // A pin suspends automatic sharing for this unit only. Materialise only
  // inherited methods that would otherwise disappear when the link is cut.
  function pin(db,value){
    const u=D.active(db),name=checkName(value);
    if(u.recipePin)throw Error('This unit already has a pinned recipe.');
    const external=D.recipeIndex(D.peers(db,u).filter(v=>v!==u).flatMap(v=>v.models));
    for(const m of u.models)for(const s of m.steps){
      const r=external.get(D.recipeKey(s));
      if(!r||s.done)continue;
      s.pinnedRecipe={note:r.note,paints:[...(r.applied??r.paints)],date:r.date,finish:s.finish||'',
        applications:structuredClone(r.applications||[])};
    }
    u.recipePin={name,date:D.now(),baseline:D.sharedSteps(u).map(s=>s.id)};
  }
  function rejoin(db){
    const u=D.active(db),pin=u.recipePin;
    if(!pin)throw Error('This unit is already following the common recipe.');
    const sources=family(db,u).filter(v=>!v.recipePin);
    const plan=new Map();
    for(const v of sources)for(const s of D.sharedSteps(v))if(!plan.has(s.id))plan.set(s.id,s);
    const baseline=new Set(pin.baseline),changes=new Set();
    const original=new Set(D.sharedSteps(u).map(s=>s.id));
    const localId=D.id();
    const describe=s=>[s.pass,s.part,s.title].join(' · ');
    for(const m of u.models){
      const kept=[];
      for(const step of m.steps){
        delete step.pinnedRecipe;
        const newer=plan.get(step.id);
        if(!sources.length||step.variationId){kept.push(step);continue}
        if(!newer){
          if(baseline.has(step.id)&&!step.done){changes.add('Remove pending · '+describe(step));continue}
          // Never publish a pinned-only addition or resurrect deleted shared work.
          if(!step.variationId&&(original.has(step.id)||baseline.has(step.id))){
            step.variationId=localId;step.variationName=pin.name;
          }
          kept.push(step);continue;
        }
        if(step.done){kept.push(step);continue}
        const replacement=D.instruction(newer);
        if(Object.hasOwn(m.choices,replacement.part))replacement.finish=m.choices[replacement.part];
        if(JSON.stringify(D.instruction(step))!==JSON.stringify(replacement))changes.add('Update · '+describe(step)+' → '+describe(replacement));
        kept.push(replacement);
      }
      m.steps=kept;
    }
    delete u.recipePin;
    D.syncUnits(db);
    const positions=new Map([...plan.keys()].map((key,i)=>[key,i]));
    for(const m of u.models){
      // Carry each local detour with its preceding common step when the
      // shared order changes. Preserve the actual historical step objects.
      const common=m.steps.filter(s=>positions.has(s.id));
      const ordered=common.slice().sort((a,b)=>positions.get(a.id)-positions.get(b.id));
      if(ordered.some((s,i)=>s!==common[i]))changes.add('Follow the current shared order');
      const prefix=[],tails=new Map();
      let tail=prefix;
      for(const step of m.steps){
        if(positions.has(step.id)){tail=[];tails.set(step.id,tail)}
        else tail.push(step);
      }
      m.steps=[...prefix,...ordered.flatMap(s=>[s,...tails.get(s.id)])];
      m.steps.sort((a,b)=>D.passes.indexOf(a.pass)-D.passes.indexOf(b.pass));
      for(const s of ordered)if(!baseline.has(s.id))changes.add('Add · '+describe(s));
    }
    return [...changes];
  }
  const actions={};
  const action=(key,fn)=>{actions[key]=fn};
  const sourceText=()=>unitLabel(unit())+' · '+phase+' · '+summary();
  const section=(name,detail,buttons)=>'<section class="history"><strong>'+esc(name)+'</strong>'+sub(detail)+'<div class="links">'+buttons+'</div></section>';
  const back=()=>btn('versions','Back','back');
  function menu(){
    if(draft)return draftBlock();
    const u=unit(),pin=u.recipePin;
    const saved=templates(db,u).filter(t=>t.pass===phase);
    const current=new Map();
    for(const m of models())for(const s of m.steps){
      if(!s.variationId||s.pass!==phase||s.done)continue;
      if(!current.has(s.variationId))current.set(s.variationId,s);
    }
    show('Recipe versions',sub(sourceText())+
      btn('variationNew','Add variation','plus','secondary')+
      sub('Insert extra coats for this selection, then continue the common sequence. Select models in Workbench first.')+
      (current.size?'<h3>In progress</h3>'+[...current.values()].map(s=>section(s.variationName,s.title,btn('variationStop','Cancel remaining','close','plain',s.variationId))).join(''):'')+
      (saved.length?'<h3>Saved for '+esc(phase)+'</h3>'+saved.map(t=>section(versionName(t),unitLabel(t.source)+' · '+t.part+' · '+countSteps(t.steps.length),
        btn('variationUse','Review','branch','plain',t.id)+btn('variationNew','New revision','plus','plain',t.id))).join(''):'')+
      '<h3>Whole unit</h3>'+(pin?sub('Pinned · '+pin.name+' · '+day(pin.date))+btn('variationRejoin','Review shared updates','layers','secondary'):
        sub('Matching units share edits automatically. Pin this unit to keep its current instructions until you review changes.')+
        field('Version name',input('pinName','','e.g. First campaign',64))+btn('variationPin','Pin current version','branch','secondary')));
  }
  const lookup=id=>templates(db,unit()).find(t=>t.id===id);
  function create(id){
    const template=lookup(id),anchors=currentRows().filter(r=>!r.variationId);
    const after=anchors.find(r=>r.id===template?.after);
    const part=template?.part||after?.part||anchors[0]?.part||defaultPart();
    show('Add variation',sub(sourceText())+
      field('After','<select id="variationAfter"><option value="">Start of stage</option>'+anchors.map(r=>'<option value="'+r.id+'" '+(r===after?'selected':'')+'>'+esc(r.title)+'</option>').join('')+'</select>')+
      field('Component',input('variationPart',part))+'<div id="variationScope">'+schemeChecks(part,template?.exceptSchemes)+'</div>'+
      field('Extra instructions · one per line','<textarea rows="3" id="variationLines" placeholder="Edge highlight&#10;Fine highlights">'+esc(template?.steps.map(s=>s.title).join('\n')||'')+'</textarea>')+
      field('Name to reuse · optional',input('variationName',template?.name||'','Leave blank for a one-off',64))+
      sub('A repeated name saves a new revision. Earlier versions and completed logs stay intact.'),
      back()+btn('variationReview','Review variation','next','primary'));
    $('#variationPart').onchange=()=>{$('#variationScope').innerHTML=schemeChecks(val('variationPart'))};
    $('#variationAfter').onchange=()=>{
      const row=anchors.find(r=>r.id===val('variationAfter'));
      if(row){$('#variationPart').value=row.part;$('#variationScope').innerHTML=schemeChecks(row.part,row.exceptSchemes)}
    };
  }
  let reviewed;
  function review(data,save){
    const targets=targetPlan(db,data);
    if(!targets.length)throw Error('No matching models. Check the selected component, step or scheme.');
    const anchor=currentRows().find(r=>r.id===data.after);
    reviewed={data,save};
    show('Review variation',sub('Source · '+unitLabel(data.source||unit())+' · '+data.pass+' · '+data.part)+
      sub('After · '+(anchor?.title||'Start of stage'))+
      '<strong>'+esc(data.name?(save?data.name+' · new revision':versionName(data)):'One-off')+'</strong>'+
      data.steps.map(s=>sub(s.title)).join('')+
      '<h3>'+modelCount(targets.length)+' of '+models().length+' selected</h3>'+
      targets.map(({m,next,finish})=>sub([modelLabel(m),finish,'Return to '+(next?.title||'end of stage')].filter(Boolean).join(' · '))).join('')+
      sub('Only these models receive the extra instructions. No steps are completed automatically.'),back()+primary('variationApply','Apply variation'));
  }
  action('versions',menu);
  action('variationNew',create);
  action('variationUse',id=>review(lookup(id),false));
  action('variationReview',()=>{
    const steps=val('variationLines').split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(title=>({title,paints:D.detect(title,listPaints()).names}));
    if(!steps.length)throw Error('Enter at least one extra instruction.');
    const name=val('variationName');
    review({after:val('variationAfter'),part:requireText(val('variationPart')),name,pass:phase,steps,exceptSchemes:readScope()},!!name);
  });
  action('variationApply',()=>change(d=>{apply(d,reviewed.data,reviewed.save)},'Variation added'));
  action('variationStop',key=>show('Cancel remaining steps?',sub(sourceText())+sub('Remove only pending steps from this variation for the selected models. Completed logs and saved versions stay intact.'),back()+btn('variationCancel','Remove pending steps','trash','primary destructive',key)));
  action('variationCancel',key=>change(d=>cancel(d,key),'Pending variation steps removed'));
  action('variationPin',()=>change(d=>pin(d,val('pinName')),'Unit pinned'));
  action('variationRejoin',()=>{
    const copy=structuredClone(db);
    const changes=rejoin(copy);
    const u=D.active(copy);
    const projected=D.planned(u.models,D.peers(copy,u).flatMap(v=>v.models));
    show('Review shared updates',sub(unitLabel(u)+' · '+modelCount(u.models.length))+
      sub('Resume sharing the whole recipe. Pending instructions follow the linked units. Keep all completed logs and local variations. Close to stay pinned.')+
      (changes.map(sub).join('')||sub('No structural changes. Shared paint and method updates will resume.'))+
      '<h3>Resulting recipe</h3>'+projected.map(r=>sub([r.pass,r.title,...D.unique(r.variants.flatMap(v=>v.paints))].join(' · '))).join(''),
      back()+primary('variationAdopt','Resume sharing'));
  });
  action('variationAdopt',()=>change(d=>{rejoin(d)},'Shared recipe resumed'));
  return {actions,pin,rejoin,templates,apply,cancel,targetPlan};
})(typeof module!=='undefined'?require('./core.js'):Desk);
if(typeof module!=='undefined')module.exports=RecipeVersions;
