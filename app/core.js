'use strict';
const Desk = (() => {
  const id = () => {
    const b = new Uint8Array(12);
    crypto.getRandomValues(b);
    return Array.from(b, n => n.toString(16).padStart(2,'0')).join('');
  };
  const now = () => new Date().toISOString();
  const normal = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const unique = a => [...new Set(a)];
  // The retired Open status never included a fill estimate.
  const condition=value=>value==='Open'?'Check':value;
  const potLabels={Check:'Check level',Sealed:'Unopened',Fresh:'Nearly full',Half:'About half',Low:'Running low',
    Empty:'Empty',Dry:'Dried out',Expired:'Unusable',Away:'Not at home'};
  const modes=Object.keys(potLabels);
  const inUse=status=>['Fresh','Half','Low'].includes(status);
  const onRack=status=>inUse(status)||status==='Sealed'||condition(status)==='Check';
  function rackPaints(db,list){
    const owned=new Set(db.pots.filter(p=>onRack(p.status)).map(p=>p.name));
    return list.filter(p=>owned.has(p.name));
  }
  const afterUse=status=>status==='Sealed'?'Fresh':inUse(status)||['Dry','Empty','Expired'].includes(status)?status:'Check';
  function swatchValues(hex){
    if(!/^#[\da-f]{6}$/i.test(hex))return null;
    const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255);
    const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
    const h=d===0?0:((max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
    return {r,g,b,max,min,d,h};
  }
  function colourFamily(hex){
    const values=swatchValues(hex);
    if(!values)return 'Unclassified';
    const {max,min,d,h}=values;
    if(max<0.1)return 'Black';
    if(min>0.88)return 'White';
    if(d<0.065||d/max<0.11)return 'Grey';
    if(h>=12&&h<53&&max<0.76)return 'Brown';
    if(h>=20&&h<60&&d/max<0.45)return 'Tan & cream';
    if(h<15||h>=345)return 'Red';
    if(h<43)return 'Orange';
    if(h<68)return 'Yellow';
    if(h<163)return 'Green';
    if(h<195)return 'Teal';
    if(h<255)return 'Blue';
    if(h<300)return 'Purple';
    return 'Pink';
  }
  // Filters can overlap without changing primary families or swatch order.
  const colourWords={
    Red:'red burgundy crimson maroon scarlet carmine vermilion wine garnet',
    Pink:'pink rose magenta fuchsia salmon coral',
    Orange:'orange tangerine vermilion coral',
    Yellow:'yellow ochre ocher lemon amber',
    Green:'green olive emerald jade lime viridian chartreuse',
    Teal:'teal turquoise aqua cyan aquamarine',
    Blue:'blue azure navy cobalt indigo',
    Purple:'purple violet lilac lavender mauve indigo',
    Brown:'brown umber sienna sepia chestnut',
    'Tan & cream':'tan cream khaki beige ivory',
    Grey:'grey gray charcoal',White:'white',Black:'black'
  };
  const colourHints=Object.entries(colourWords).map(([name,words])=>[name,new Set(words.split(' '))]);
  function colourFamilies(p){
    if(p?.range==='Tech Pro'||p?.clear)return ['Clear'];
    const families=new Set([colourFamily(p?.hex)]);
    // "Tan" is also a common suffix in hyphenated fantasy place names.
    const words=normal((p?.title||p?.name||'').replace(/-tan\b/gi,'')).split(' ');
    for(const [family,hints] of colourHints)if(words.some(w=>hints.has(w)))families.add(family);
    const rgb=swatchValues(p?.hex);
    if(!rgb)return [...families];
    const {h,d,max,min}=rgb;
    // Near-neutral swatches get no arbitrary hue from tiny RGB differences.
    if(max>=.1&&min<=.88&&d>=.04&&d/max>=.16){
      if(h<19||h>=334||(h>=315&&max<.65))families.add('Red');
      if((h>=293&&h<350)||((h>=350||h<12)&&min>.45))families.add('Pink');
      if(h>=12&&h<49&&max>=.68&&d/max>=.45)families.add('Orange');
      if(h>=39&&h<74&&max>=.55)families.add('Yellow');
      if(h>=60&&h<177)families.add('Green');
      if(h>=153&&h<204)families.add('Teal');
      if(h>=184&&h<265)families.add('Blue');
      if(h>=246&&h<310)families.add('Purple');
      if(h>=4&&h<48&&max<.65&&d/max<.75)families.add('Brown');
    }
    return [...families];
  }
  const rackOrders={colour:'Colour wheel',light:'Light to dark',dark:'Dark to light',name:'Name A–Z',hex:'Hex code'};
  function sortSwatches(names,palette,order){
    const linear=v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;
    // Compute once per paint. Nearby hues form shade runs, with reds spanning 0°.
    const rows=names.map(name=>{
      const p=palette.get(name),row={name,title:p?.title||name,band:0,value:0};
      if(order==='name')return row;
      const rgb=swatchValues(p?.hex);
      if(!rgb||p.range==='Tech Pro')return {...row,band:25};
      if(order==='hex')return {...row,value:parseInt(p.hex.slice(1),16)};
      const {r,g,b,h,d,max}=rgb;
      const luminance=0.2126*linear(r)+0.7152*linear(g)+0.0722*linear(b);
      if(order==='colour')row.band=d<0.065||d/max<0.11?24:Math.round(h/15)%24;
      row.value=order==='light'?-luminance:luminance;
      return row;
    });
    return rows.sort((a,b)=>a.band-b.band||a.value-b.value||a.title.localeCompare(b.title,'en')||a.name.localeCompare(b.name,'en')).map(row=>row.name);
  }
  function paintGroup(p){
    if(!p)return {maker:'Personal',type:'Personal',colour:'Unclassified'};
    const maker=['Citadel','Warhammer'].includes(p.brand)?'Games Workshop':p.brand;
    const type=p.category==='Primers'?'Primer':p.category==='Washes'?'Wash / Shade':
      p.range.startsWith('Real Colors')?'Real Colors':
      p.range.includes(' / ')?'General':
      /\bAir(?:brush)?\b/i.test(p.range)?'Air':p.range;
    return {maker,type,colour:p.range==='Tech Pro'||p.clear?'Clear':colourFamily(p.hex)};
  }
  const paint = (name, status='Check') => ({id:id(),name,status:condition(status),checked:now(),used:''});
  const passes=['Priming','Basecoats','Washes','Highlights','Varnish','Basing'];
  const pass=s=>passes.includes(s.pass)?s.pass:'Basecoats';
  const stages=['In box','On sprue','Assembled','Unpainted','Primed','Painting','Basecoats','Washes','Highlights','Varnish','Basing','Painted','Based','Game-ready','Showcase-ready'];
  function milestone(m){
    if(m.stage!=='Painting')return m.stage;
    return m.steps.reduce((best,s)=>s.done&&!s.done.skipped&&stages.indexOf(s.pass)>stages.indexOf(best)?s.pass:best,'Painting');
  }
  const stageIndex=m=>stages.indexOf(milestone(m));
  const complete=m=>stageIndex(m)>=stages.indexOf('Painted');
  const methods=['Airbrush','Paintbrush','Spray can','Sponge','Other'];
  const brushTypes=['Round','Detail','Flat','Angled','Filbert','Liner','Round drybrush','Flat drybrush',
    'Weathering brush','Stippling brush','Wash brush','Fan brush','Basing brush','Other'];
  const consistencies=['Very thin','Thin','Medium','Thick','Viscous'];
  const adjustable=method=>method==='Airbrush'||method==='Paintbrush';
  function setMethod(u,method){
    u.method=method;
    if(method!=='Paintbrush'){delete u.brushType;delete u.brushSize}
    if(method!=='Airbrush'){delete u.psi;delete u.nozzleMm}
    if(!adjustable(method)){delete u.consistency;delete u.mix}
  }
  const sizes={Square:['20','25','30','40','50','60'],Rectangle:['25×50','30×60','40×60','50×75','50×100','60×100','100×150'],
    Round:['25','28','28.5','32','40','50','60','80','100','130','160'],Oval:['35×60','42×75','52×90','70×105','92×120','105×170']};
  const bases=Object.entries(sizes).flatMap(([shape,list])=>list.map(s=>s+' mm '+shape.toLowerCase()));
  // Width fills from the front. A specified rank count distributes the remainder
  // to the front ranks, so every rank has at least one real model.
  function rankWidths(count,{wide=5,rows}={}){
    if(!Number.isInteger(count)||count<1||!Number.isInteger(wide)||wide<1||
       (rows!==undefined&&(!Number.isInteger(rows)||rows<1||rows>count)))return [];
    if(rows!==undefined)return Array.from({length:rows},(_,i)=>Math.floor(count/rows)+(i<count%rows?1:0));
    return Array.from({length:Math.ceil(count/wide)},(_,i)=>Math.min(wide,count-i*wide));
  }
  function validWidths(widths,count){
    return Array.isArray(widths)&&widths.length>0&&widths.length<=count&&
      widths.every(n=>Number.isInteger(n)&&n>=1&&n<=50)&&widths.reduce((a,b)=>a+b,0)===count;
  }
  function layout(u){
    const f=u.formation||{},count=u.models.length;
    const base=f.base||(['40K','Age of Sigmar'].includes(u.game)?'32 mm round':'25 mm square');
    // Earlier journals stored a uniform width and a per-unit completion goal.
    const widths=validWidths(f.widths,count)?f.widths:rankWidths(count,{wide:f.wide||5});
    return {base,widths};
  }
  function orderedModels(u){
    const order=u.formation?.order;
    if(!order)return u.models.slice().sort((a,b)=>stageIndex(b)-stageIndex(a));
    // Keep existing positions relative to each other as models leave or join.
    const remaining=new Map(u.models.map(m=>[m.id,m])),placed=[];
    for(const id of order)if(remaining.has(id)){
      placed.push(remaining.get(id));
      remaining.delete(id);
    }
    return placed.concat([...remaining.values()]);
  }
  function ranks(u){
    const sorted=orderedModels(u);
    let offset=0;
    return layout(u).widths.map(width=>{
      const row=sorted.slice(offset,offset+width);
      offset+=width;
      return row;
    });
  }
  // A character owns its model. Only its position is borrowed by another unit.
  const independent=u=>u.models.length===1&&!!(u.character||u.models[0].character);
  const attached=(db,host)=>db.units.filter(u=>u.attachment?.unit===host.id);
  function compatible(leader,host){
    if(!host||leader===host||!independent(leader)||host.attachment||independent(host))return false;
    const game=groupsOf(leader,leader.models[0]).game;
    return !game||host.models.some(m=>!groupsOf(host,m).game||groupsOf(host,m).game===game);
  }
  function validateAttachments(db){
    for(const u of db.archivedUnits||[])if(u.attachment!==undefined)throw Error('Archived units cannot be attached.');
    const byId=new Map(db.units.map(u=>[u.id,u]));
    for(const leader of db.units){
      const a=leader.attachment;
      if(a===undefined)continue;
      if(!a||!compatible(leader,byId.get(a.unit))||![a.rank,a.slot].every(i=>Number.isSafeInteger(i)&&i>=0&&i<=50))
        throw Error('Invalid character attachment. Detach or transfer the character before changing its unit, game or character status.');
    }
  }
  function attach(db,id,unit,rank=0,slot=0){
    const leader=db.units.find(u=>u.id===id);
    if(!leader||!independent(leader))throw Error('Choose a single-model character.');
    if(unit===''){delete leader.attachment;return}
    const host=db.units.find(u=>u.id===unit);
    if(!compatible(leader,host))throw Error('Choose a regular unit in the same game.');
    const widths=layout(host).widths;
    if(!Number.isInteger(rank)||rank<0||rank>=widths.length||!Number.isInteger(slot)||slot<0||slot>widths[rank])
      throw Error('Choose a position in the formation.');
    leader.attachment={unit,rank,slot};
  }
  function makeIndependent(db,u,m,{product,loreName,base,stay}){
    if(!db.units.includes(u)||!u.models.includes(m)||u.models.length<2)throw Error('Choose a model in a larger unit.');
    if(!product.trim()||!bases.includes(base))throw Error('Choose a product name and base.');
    const rows=ranks(u),rank=rows.findIndex(row=>row.includes(m)),slot=rows[rank].indexOf(m);
    const widths=rows.map(row=>row.filter(v=>v!==m).length).filter(Boolean);
    const group=groupsOf(u,m);
    const family=peers(db,u).flatMap(v=>v.models);
    // Keep methods inherited in either direction, without marking a new log complete.
    retainMethods([m],family.filter(other=>other!==m));
    const remaining=family.filter(other=>other!==m);
    const available=recipeIndex(remaining);
    retainMethods(remaining,[m],available);
    resizeUnit(db,u,u.models.length-1,[m.id],'new',loreName.trim()||product.trim());
    u.formation.widths=widths;
    const leader=db.units.at(-1);
    delete leader.barcode;
    Object.assign(leader,group,{name:product.trim(),loreName:loreName.trim(),formation:{widths:[1],base}});
    // Move any model overrides up to its new inventory record.
    for(const k of ['game','faction','army','tribe'])delete m[k];
    m.tags=[];
    m.character=true;
    leader.recipePin={name:'Independent character',date:now(),baseline:sharedSteps(leader).map(s=>s.id)};
    if(stay)attach(db,leader.id,u.id,Math.min(rank,widths.length-1),slot);
    return leader;
  }
  function totals(models){
    const done=models.filter(complete).length,all=models.length;
    return {all,done,percent:all?Math.round(done*100/all):0};
  }
  function tags(value) {
    const seen=new Set();
    return String(value).split(/[,;\n]/).map(tag=>tag.trim().replace(/^#+/,'').replace(/\s+/g,' '))
      .filter(tag=>tag && !seen.has(tag.toLowerCase()) && seen.add(tag.toLowerCase()));
  }
  function groupsOf(u,m){
    const result={};
    for(const k of ['game','faction','army','tribe']) result[k]=m?.[k]||u[k]||'';
    result.tags=tags([...(u.tags||[]),...(m?.tags||[])].join(','));
    return result;
  }
  // Roles belong to individual models, independently of character status and shared recipes.
  const defaultRoles=['Unit commander','Champion','Musician','Banner bearer','Special weapon','Special model'];
  const mageType='Mage / Shaman';
  const isMage=name=>/^mage\s*\/\s*shaman$/i.test(name);
  function characterTypes(db,game=''){
    const saved=db.units.flatMap(u=>[u,...u.models].map(item=>item.characterType).filter(t=>t&&!isMage(t)));
    return unique(['Warlord','Commander','Battle standard bearer',...(game==='The Old World'?[mageType]:[]),...saved]);
  }
  function setCharacter(db,item,enabled,type='',game=item.game||db.units.find(u=>u.models.includes(item))?.game){
    if(!enabled){delete item.character;delete item.characterType;return}
    const name=type.trim().replace(/\s+/g,' ');
    if(name.length>36)throw Error('Use up to 36 characters for the character type.');
    if(isMage(name)&&game!=='The Old World'&&item.characterType!==name)throw Error('Choose The Old World to use Mage / Shaman.');
    item.character=true;
    if(name)item.characterType=isMage(name)?mageType:characterTypes(db,game).find(t=>t.toLowerCase()===name.toLowerCase())||name;
    else delete item.characterType;
  }
  function specialRoles(db){
    const assigned=db.units.flatMap(u=>u.models.map(m=>m.specialRole).filter(Boolean));
    return unique([...defaultRoles,...assigned]);
  }
  function setSpecialRole(db,m,value){
    const role=value.trim().replace(/\s+/g,' ');
    if(!role){delete m.specialRole;return}
    if(role.length>36)throw Error('Use up to 36 characters for the role.');
    m.specialRole=specialRoles(db).find(r=>r.toLowerCase()===role.toLowerCase())||role;
  }
  // Search-only tags must never change the stored recipe identity.
  function roleTags(u,m){
    const derived=[];
    if(u.character||m.character)derived.push('Character');
    if(u.characterType)derived.push(u.characterType);
    if(m.characterType)derived.push(m.characterType);
    if(m.specialRole){
      derived.push('Special',m.specialRole);
      if(m.specialRole==='Banner bearer')derived.push('Standard bearer');
    }
    return derived;
  }
  function collectionTags(units){
    const options=new Map();
    for(const u of units)for(const m of u.models){
      for(const name of [...groupsOf(u,m).tags,...roleTags(u,m)]){
        if(!options.has(name.toLowerCase()))options.set(name.toLowerCase(),name);
      }
    }
    return [...options.values()].sort((a,b)=>a.localeCompare(b));
  }
  const collectionGame=game=>game==='40K'?'Warhammer 40,000':game||'Unassigned game';
  function matchModel(u,m,term='',filter={}){
    const g=groupsOf(u,m);
    g.tags.push(...roleTags(u,m));
    if(Object.entries(filter).some(([k,t])=>t&&(k==='tag'?!g.tags.some(v=>v.toLowerCase()===t.toLowerCase()):g[k]!==t)))return false;
    const fold=s=>s.toLowerCase().normalize('NFKD').replace(/['’\u0300-\u036f]/g,'')
      .replace(/\b(warhammer[\s.,:–—-]*)?40[\s,.-]*(?:k|000)\b/g,(_,brand)=>brand?'warhammer 40k':'40k');
    const text=fold([u.name,u.loreName,m.name,m.notes,m.stage,milestone(m),collectionGame(g.game),g.faction,g.army,g.tribe,...g.tags].join(' '));
    return fold(term).trim().split(/\s+/).every(t=>t.startsWith('#')
      ?g.tags.some(tag=>fold(tag).includes(t.slice(1))):text.includes(t));
  }
  const identityText=s=>(s||'').trim().replace(/\s+/g,' ').toLowerCase();
  const recipeFamily=u=>JSON.stringify([...[u.name,u.game,u.faction,u.army,u.tribe].map(identityText),
    unique((u.tags||[]).map(identityText)).sort()]);
  const unitKey=u=>u.recipePin?u.id:recipeFamily(u);
  const peers=(db,u)=>db.units.filter(v=>unitKey(v)===unitKey(u));
  function matchingBase(db,u){
    const known=unique(db.units.filter(v=>v.id!==u.id&&identityText(v.name)===identityText(u.name)&&
      identityText(v.game)===identityText(u.game)).map(v=>v.formation?.base).filter(Boolean));
    return known.length===1?known[0]:'';
  }
  function sharedSteps(u){
    return u.models[0].steps.filter(s=>!s.variationId&&u.models.every(m=>m.steps.some(x=>!x.variationId&&x.id===s.id&&x.part===s.part&&x.pass===s.pass)));
  }
  function instruction(s){
    return {id:s.id,part:s.part,pass:s.pass,title:s.title,detail:s.detail,
      ...(s.exceptSchemes?{exceptSchemes:[...s.exceptSchemes]}:{}),
      paints:!s.extra&&(s.finish||s.id===s.done?.id)?[]:[...s.paints]};
  }
  function recipeGroups(db){
    const groups=new Map();
    for(const u of db.units){
      const key=unitKey(u);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(u);
    }
    return groups.values();
  }
  // Carry only full-unit instructions across a match. Model records and events stay local.
  function syncUnits(db){
    for(const units of recipeGroups(db)){
      if(units.length<2)continue;
      const library=new Map(),plan=new Map();
      for(const u of units){
        for(const s of schemes(u))library.set(JSON.stringify([s.part,s.name]),s);
        for(const s of sharedSteps(u))if(!plan.has(s.id))plan.set(s.id,{source:u.models[0].steps,template:instruction(s)});
      }
      for(const u of units){
        const known=schemes(u);
        for(const s of library.values())if(!known.some(x=>x.part===s.part&&schemeKey(x.name)===schemeKey(s.name)))known.push({...s});
        if(known.length)u.schemes=known;
        const existing=new Set(u.models.flatMap(m=>m.steps.map(s=>s.id)));
        for(const {source,template:s} of plan.values()){
          if(existing.has(s.id)||u.omittedSteps?.includes(s.id))continue;
          const later=source.slice(source.findIndex(x=>x.id===s.id)+1).find(x=>x.pass===s.pass&&existing.has(x.id));
          for(const m of u.models){
            const step=structuredClone(s);
            if(Object.hasOwn(m.choices,s.part))step.finish=m.choices[s.part];
            const at=m.steps.findIndex(x=>x.id===later?.id||passes.indexOf(x.pass)>passes.indexOf(s.pass));
            m.steps.splice(at<0?m.steps.length:at,0,step);
          }
        }
      }
    }
  }
  function planTargets(db,row){
    const u=active(db),whole=db.selection.length===u.models.length;
    return (whole?peers(db,u):[u]).flatMap(v=>v.models.filter(m=>{
      if(v===u)return row.waiting.includes(m.id);
      return m.steps.some(s=>s.id===row.id&&applies(s)&&!s.done&&s.part===row.part&&(s.finish||'')===(row.finish||''));
    }));
  }
  // A single log can appear on many models and on several steps logged together.
  function recentLogs(db){
    const events=new Map();
    for(const u of db.units)for(const m of u.models)for(const s of m.steps){
      const d=s.done;
      if(!d||d.skipped)continue;
      if(!events.has(d.id))events.set(d.id,{unit:u,step:s,models:new Set(),steps:new Set()});
      const item=events.get(d.id);
      item.models.add(m.id);
      item.steps.add(s.id);
    }
    return [...events.values()].sort((a,b)=>b.step.done.date.localeCompare(a.step.done.date));
  }
  // One project per recently logged unit. Counts refer only to its next open step.
  function continuingProjects(logs){
    const projects=[],seen=new Set();
    for(const {unit:u} of logs){
      if(seen.has(u.id))continue;
      seen.add(u.id);
      const unfinished=new Set(u.models.filter(m=>!complete(m)).map(m=>m.id));
      if(!unfinished.size)continue;
      const rows=planned(u.models);
      for(const phase of passes){
        const row=rows.find(r=>r.pass===phase&&r.waiting.some(id=>unfinished.has(id)));
        if(!row)continue;
        const skipped=row.groups.reduce((n,g)=>n+g.skipped,0);
        projects.push({unit:u,row,skipped,completed:row.members.length-row.waiting.length-skipped});
        break;
      }
      if(projects.length===3)break;
    }
    return projects;
  }
  // Group only adjacent, unambiguous components in the displayed recipe order.
  function stepRuns(rows){
    const runs=[];
    rows.forEach((row,i)=>{
      const part=!genericPart(row.part,row.pass)&&row.variants.every(v=>v.part===row.part)?row.part:'';
      const prev=runs.at(-1);
      if(part&&part===prev?.part&&row.pass===prev.pass)prev.rows.push(row);
      else runs.push({part,pass:row.pass,start:i,rows:[row]});
    });
    return runs;
  }
  function titleTargets(db,key){
    return peers(db,active(db)).flatMap(u=>u.models.flatMap(m=>m.steps.filter(s=>s.id===key)));
  }
  function renameStep(db,key,name){
    const title=name.trim(),targets=titleTargets(db,key);
    if(!targets.length)throw Error('Reopen the recipe to choose a step.');
    if(!title)throw Error('Enter a step title.');
    for(const s of targets)s.title=title;
  }
  function orderRecipe(db,phase,order){
    const u=active(db);
    reorder(group(db),phase,order);
    if(db.selection.length!==u.models.length)return;
    for(const v of peers(db,u))if(v!==u){
      const keys=planned(v.models).filter(s=>s.pass===phase).map(s=>s.id);
      const shared=order.filter(k=>keys.includes(k));
      let i=0;
      reorder(v.models,phase,keys.map(k=>order.includes(k)?shared[i++]:k));
    }
  }
  const recipeKey=s=>JSON.stringify([s.id,s.pass,s.part,s.finish||'']);
  function retainMethods(models,sources,available){
    const external=recipeIndex(sources);
    for(const m of models)for(const s of m.steps){
      const key=recipeKey(s),r=external.get(key);
      if(!r||s.done||available?.has(key))continue;
      s.pinnedRecipe={note:r.note,paints:[...(r.applied??r.paints)],date:r.date,finish:s.finish||'',
        applications:structuredClone(r.applications||[])};
    }
  }
  function recipeIndex(models){
    const index=new Map();
    for(const m of models)for(const s of m.steps){
      const source=s.done||(s.pinnedRecipe?.finish===(s.finish||'')?s.pinnedRecipe:null);
      if(!source||source.skipped)continue;
      const key=recipeKey(s),previous=index.get(key);
      // A repeat session records progress. It must not replace the original instructions.
      if(!previous||source.date<previous.date)index.set(key,source);
    }
    return index;
  }
  // Keep the rule on every model so a reassignment can activate a pending step.
  const applies=s=>!!s.done||!s.exceptSchemes?.length||!!s.finish&&!s.exceptSchemes.some(n=>schemeKey(n)===schemeKey(s.finish));
  function setScope(db,key,part,except){
    for(const u of peers(db,active(db)))for(const m of u.models){
      const s=m.steps.find(x=>x.id===key&&x.part===part);
      if(!s)continue;
      if(except.length)s.exceptSchemes=[...except];else delete s.exceptSchemes;
    }
  }
  function planned(group,unitModels=group) {
    const recipes=recipeIndex(unitModels);
    const map=new Map();
    for(const m of group)for(const step of m.steps){
      if(!map.has(step.id))map.set(step.id,null);
      if(!applies(step))continue;
      let row=map.get(step.id);
      if(!row){
        row={...step,members:[],waiting:[],events:[],variants:[]};
        map.set(step.id,row);
      }
      row.members.push(m.id);
      // A step number can cover several finishes and separate painting sessions.
      const key=JSON.stringify([step.part,step.finish||'',step.done?.id,step.title,step.paints]);
      let variant=row.variants.find(v=>v.variantKey===key);
      if(!variant){
        variant={...step,variantKey:key,members:[],waiting:[],events:step.done?[step.done]:[]};
        row.variants.push(variant);
      }
      variant.members.push(m.id);
      if(!step.done)variant.waiting.push(m.id);
      if(!step.done)row.waiting.push(m.id);
      else if(!row.events.some(e=>e.id===step.done.id))row.events.push(step.done);
    }
    // Model-only variations may first appear on a later model. Keep them at
    // their actual insertion point when viewing the entire unit.
    const ordered=[...map.values()].filter(Boolean);
    for(const m of group){
      let before=null;
      for(let i=m.steps.length-1;i>=0;i--){
        const step=m.steps[i],row=map.get(step.id);
        if(!row)continue;
        if(step.variationId&&before&&ordered.indexOf(row)>ordered.indexOf(before)){
          ordered.splice(ordered.indexOf(row),1);
          ordered.splice(ordered.indexOf(before),0,row);
        }
        before=row;
      }
    }
    return ordered.map(r=>{
      const groups=new Map();
      r.variants.forEach((v,index)=>{
        const key=v.finish?recipeKey(v):v.variantKey;
        const recipe=recipes.get(recipeKey(v));
        if(!groups.has(key))groups.set(key,{recipe,entries:[],members:[],waiting:[],skipped:0});
        const bucket=groups.get(key);
        bucket.entries.push({v,index});
        bucket.members.push(...v.members);
        bucket.waiting.push(...v.waiting);
        if(v.done?.skipped)bucket.skipped+=v.members.length;
        if(recipe&&!v.done){
          v.recipe=recipe;
          v.paints=recipe.applied??recipe.paints;
        }
      });
      if(r.variants.length===1&&r.variants[0].recipe){
        r.recipe=r.variants[0].recipe;
        r.paints=r.variants[0].paints;
      }
      return {...r,groups:[...groups.values()],done:r.waiting.length?null:r.events[0]};
    });
  }
  function componentRecipes(db,part){
    const u=active(db),selected=group(db),linked=peers(db,u).filter(v=>v!==u);
    const library=[...u.models,...linked.flatMap(v=>v.models)];
    const local=planned(selected,library),includeShared=selected.length===u.models.length&&linked.length;
    const all=includeShared?planned(library):local;
    const schemes=new Map(),seen=new Set();
    // Keep local numbering from the workbench. Use the combined plan only to
    // place a linked unit's extra instructions between the right steps.
    const order=new Map(all.map((row,i)=>[row.id,i]));
    function collect(rows,shared){
      for(const pass of passes)rows.filter(row=>row.pass===pass).forEach((row,i)=>{
        for(const g of row.groups){
          const v=g.entries[0].v;
          if(v.part!==part||shared&&(v.variationId||!v.finish||!g.recipe||seen.has(recipeKey(v))))continue;
          seen.add(recipeKey(v));
          const name=v.finish||'';
          if(!schemes.has(name))schemes.set(name,[]);
          schemes.get(name).push({v,group:g,shared,position:i+1});
        }
      });
    }
    collect(local,false);
    if(includeShared)collect(all,true);
    return [...schemes].map(([name,steps])=>{
      if(includeShared)steps.sort((a,b)=>passes.indexOf(a.v.pass)-passes.indexOf(b.v.pass)||order.get(a.v.id)-order.get(b.v.id));
      return {name,steps};
    });
  }
  function blankModel(number){
    return {id:id(),name:'Model '+number,stage:'Unpainted',notes:'',tags:[],choices:{},steps:[]};
  }
  function unit(name,count,group={}) {
    const models=Array.from({length:count},(_,i)=>blankModel(i+1));
    return {id:id(),name,type:'blank',models,...group};
  }
  function resizedWidths(u,count){
    if(!Number.isInteger(count)||count<1||count>50)throw Error('Choose between 1 and 50 models.');
    const widths=[...layout(u).widths],wide=widths[0];
    const delta=count-u.models.length;
    if(delta<0){
      let trim=-delta;
      while(trim>=widths.at(-1))trim-=widths.pop();
      widths[widths.length-1]-=trim;
    }
    if(delta>0){
      const fill=Math.min(delta,Math.max(0,wide-widths.at(-1)));
      widths[widths.length-1]+=fill;
      widths.push(...rankWidths(delta-fill,{wide}));
    }
    return widths;
  }
  // A log spanning both units needs independent editing and photo references.
  // Keep recipe step IDs stable so matching units still share instructions.
  function splitLogs(db,kept,moved){
    const retained=new Set(kept.flatMap(m=>m.steps.map(s=>s.done?.id).filter(Boolean)));
    const copies=new Map();
    for(const m of moved)for(const s of m.steps){
      const d=s.done;
      if(!d||!retained.has(d.id))continue;
      if(!copies.has(d.id))copies.set(d.id,id());
      const key=copies.get(d.id);
      if(d.photo)db.photos[key]=db.photos[d.photo];
      s.done={...d,id:key,photo:d.photo?key:''};
    }
  }
  function moveModels(db,u,moved,destination,loreName){
    let target=db.units.find(v=>v.id===destination&&v!==u);
    if(target?.attachment)throw Error('Detach that character before adding models.');
    if(destination==='new'){
      if(!loreName?.trim())throw Error('Name the new unit.');
      // Named variations remain available through the recipe family without
      // duplicating version IDs when splitting a unit.
      const {models,formation,character,characterType,variations,...metadata}=u;
      const widths=rankWidths(moved.length,{wide:layout(u).widths[0]});
      target={...structuredClone(metadata),id:id(),models:[],loreName:loreName.trim(),
        formation:{widths,...(formation?.order?{order:formation.order.filter(id=>moved.some(m=>m.id===id))}:{}),...(formation?.base?{base:formation.base}:{})}};
      db.units.push(target);
    }else{
      if(!target)throw Error('Choose another unit.');
      const widths=resizedWidths(target,target.models.length+moved.length);
      target.formation={widths,...(target.formation?.order?{order:[...target.formation.order,...moved.map(m=>m.id)]}:{}),...(target.formation?.base?{base:target.formation.base}:{})};
      if(db.unit===target.id&&db.selection.length===target.models.length)db.selection.push(...moved.map(m=>m.id));
    }
    splitLogs(db,u.models.filter(m=>!moved.includes(m)),moved);
    target.models.push(...moved);
  }
  function resizeUnit(db,u,count,remove=[],destination='',loreName=''){
    const widths=resizedWidths(u,count),old=u.models.length,ids=new Set(remove);
    const removed=u.models.filter(m=>ids.has(m.id));
    if(ids.size!==remove.length||removed.length!==ids.size||ids.size!==Math.max(0,old-count))
      throw Error('Choose exactly the models to remove from this unit.');
    if(count===old)return;
    if(u.attachment)throw Error('Detach this character before resizing.');
    if(count<old){
      if(!destination)throw Error('Choose where the selected models should go.');
      const known=schemes(u);
      if(destination!=='delete')moveModels(db,u,removed,destination,loreName);
      if(known.length)u.schemes=known;
      u.models=u.models.filter(m=>!ids.has(m.id));
      const photos=removed.flatMap(m=>m.steps.map(s=>s.done?.photo).filter(Boolean));
      for(const key of new Set(photos))releasePhoto(db,key);
    }else{
      const steps=sharedSteps(u).map(instruction),names=new Set(u.models.map(m=>identityText(m.name)));
      let n=old;
      while(u.models.length<count){
        do{n++}while(names.has('model '+n));
        const m=blankModel(n);
        m.steps=structuredClone(steps);
        u.models.push(m);
      }
    }
    u.formation={widths,...(u.formation?.order?{order:orderedModels(u).map(m=>m.id)}:{}),...(u.formation?.base?{base:u.formation.base}:{})};
    if(db.unit===u.id){
      const kept=db.selection.filter(id=>!ids.has(id));
      focus(db,u,db.selection.length===old?undefined:kept.length?kept:[u.models[0].id]);
    }
  }
  const active=db=>db.units.find(u=>u.id===db.unit);
  const group=db=>db.selection.map(i=>active(db)?.models.find(m=>m.id===i)).filter(Boolean);
  const next=m=>m.steps.find(s=>!s.done&&applies(s));
  const current=db=>group(db).find(m=>next(m)) || group(db)[0];
  const eligible=(db,key)=>group(db).filter(m=>next(m)?.id===key);
  function focus(db,u,ids=u.models.map(m=>m.id)) {
    if(!ids.length || !ids.every(i=>u.models.some(m=>m.id===i))) throw Error('Choose at least one model.');
    db.unit=u.id; db.selection=unique(ids);
  }
  function changeFinish(m,part,name){
    if(name)Object.defineProperty(m.choices,part,{value:name,enumerable:true,writable:true,configurable:true});
    else delete m.choices[part];
    for (const step of m.steps) if(!step.done && step.part===part)step.finish=name;
  }
  const schemeKey=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
  function schemes(u){
    const list=[];
    // Include the old single choices until they have been saved in the library.
    for(const {part,name} of [...(u.schemes||[]),...u.models.flatMap(m=>Object.entries(m.choices).map(([part,name])=>({part,name})))])
      if(name&&part&&!list.some(x=>x.part===part&&schemeKey(x.name)===schemeKey(name)))list.push({part,name});
    return list;
  }
  function addScheme(u,part,name){
    const list=schemes(u);
    part=part.trim().replace(/\s+/g,' ');name=name.trim().replace(/\s+/g,' ');
    if(!part||!name)throw Error('Choose a part and enter a scheme name.');
    part=list.find(x=>schemeKey(x.part)===schemeKey(part))?.part||part;
    if(list.some(x=>x.part===part&&schemeKey(x.name)===schemeKey(name)))throw Error('That scheme is already saved. Tap it to assign models.');
    u.schemes=[...list,{part,name}];
  }
  const assigned=(m,s)=>Object.hasOwn(m.choices,s.part)&&schemeKey(m.choices[s.part])===schemeKey(s.name);
  function modelSchemes(u,m){
    const list=schemes(u),logged=m.steps.filter(s=>s.done&&!s.done.skipped);
    const parts=unique([...list.map(s=>s.part),...logged.filter(s=>s.finish).map(s=>s.part)]);
    return parts.map(part=>{
      const options=list.filter(s=>s.part===part);
      return {part,names:options.map(s=>s.name),choice:options.find(s=>assigned(m,s))?.name||'',
        logs:logged.filter(s=>s.part===part)};
    }).sort((a,b)=>Number(!!b.choice)-Number(!!a.choice));
  }
  function updateModelScheme(u,m,part,name,correct=[]){
    const list=schemes(u),options=list.filter(s=>s.part===part);
    if(!u.models.includes(m)||!options.length||name&&!options.some(s=>s.name===name))
      throw Error('Reopen the model and choose a saved scheme.');
    const logs=m.steps.filter(s=>s.part===part&&s.done&&!s.done.skipped&&correct.includes(s.id));
    if(logs.length!==correct.length||!name&&logs.length)throw Error('Check the steps to relabel.');
    // Retain old choices in the library even when the last model switches away.
    u.schemes=list;
    changeFinish(m,part,name);
    for(const s of logs)s.finish=name;
  }
  function updateScheme(u,index,name){
    const list=schemes(u),s=list[index];
    if(!s)throw Error('Reopen the list of schemes.');
    if(name!==null){
      name=name.trim().replace(/\s+/g,' ');
      if(!name)throw Error('Enter a scheme name.');
      if(list.some(x=>x!==s&&x.part===s.part&&schemeKey(x.name)===schemeKey(name)))throw Error('That scheme already exists.');
    }
    for(const m of u.models){
      if(assigned(m,s))changeFinish(m,s.part,name);
      for(const step of m.steps)if(step.part===s.part&&step.exceptSchemes){
        step.exceptSchemes=step.exceptSchemes.map(n=>schemeKey(n)===schemeKey(s.name)?name:n).filter(Boolean);
        if(!step.exceptSchemes.length)delete step.exceptSchemes;
      }
    }
    if(name===null)list.splice(index,1);
    else s.name=name;
    u.schemes=list;
  }
  const genericPart=(part,pass)=>!part||part==='General'||part===pass||part===({Priming:'Primer',Basing:'Base'})[pass];
  function parts(u){
    const past=u.models.flatMap(m=>m.steps.filter(s=>s.done&&!genericPart(s.part,s.pass)&&!u.hiddenParts?.includes(s.part)).map(s=>s.part));
    return unique([...(u.parts||[]),...schemes(u).map(s=>s.part),...past,
      ...u.models.flatMap(m=>m.steps.filter(s=>!s.done&&!genericPart(s.part,s.pass)).map(s=>s.part))]);
  }
  function updatePart(u,part,name){
    if(!parts(u).includes(part))throw Error('Reopen the list of parts.');
    if(name!==null){
      name=name.trim().replace(/\s+/g,' ');
      if(!name||['General','Primer','Varnish','Base','__new__',...passes].includes(name))throw Error('Enter a distinct part name.');
      if(parts(u).some(p=>p!==part&&schemeKey(p)===schemeKey(name)))throw Error('That part already exists.');
      if(name===part)return;
    }
    const list=schemes(u);
    u.schemes=name?list.map(s=>s.part===part?{...s,part:name}:s):list.filter(s=>s.part!==part);
    u.parts=unique([...(u.parts||[]).filter(p=>p!==part),...(name?[name]:[])]);
    u.hiddenParts=unique([...(u.hiddenParts||[]).filter(p=>p!==name),part]);
    for(const m of u.models){
      if(Object.hasOwn(m.choices,part)){
        const choice=m.choices[part];delete m.choices[part];
        if(name)changeFinish(m,name,choice);
      }
      for(const step of m.steps)if(!step.done&&step.part===part){
        step.part=name||'General';
        if(!name){delete step.finish;delete step.exceptSchemes}
      }
    }
  }
  function assignScheme(db,index,ids){
    const u=active(db),list=schemes(u),s=list[index],selected=group(db);
    if(!s||ids.some(id=>!selected.some(m=>m.id===id)))throw Error('Reopen the scheme and check the selection.');
    u.schemes=list;
    for(const m of selected){
      if(ids.includes(m.id))changeFinish(m,s.part,s.name);
      else if(assigned(m,s))changeFinish(m,s.part,'');
    }
  }
  function insert(models,items,atPass,after='') {
    const steps=items.map(s=>({...s,id:id(),extra:true}));
    for(const m of models) {
      const anchor=after?m.steps.findIndex(s=>s.id===after):-1;
      const at=after?(anchor<0?-1:anchor+1):m.steps.findIndex(s=>!s.done&&applies(s)&&(!atPass||pass(s)===atPass));
      const copies=structuredClone(steps);
      for(const step of copies) if(Object.hasOwn(m.choices,step.part))step.finish=m.choices[step.part];
      m.steps.splice(at<0?m.steps.length:at,0,...copies);
      m.steps.sort((a,b)=>passes.indexOf(pass(a))-passes.indexOf(pass(b)));
    }
  }
  function stock(db,name) {
    const pots=db.pots.filter(p=>p.name===name);
    const counts={};
    for(const p of pots){const k=condition(p.status);counts[k]=(counts[k]||0)+1}
    const state=counts.Sealed||counts.Fresh||counts.Half?'Ready':
      counts.Low?'Low':(!pots.length||counts.Check)?'Check':'Missing';
    const replace=!!(counts.Empty||counts.Dry||counts.Expired);
    const restock=state==='Low'||state==='Missing'&&replace&&!counts.Away;
    const warnings=[];
    if(counts.Dry)warnings.push('Check dried paint for recovery');
    if(restock)warnings.push(state==='Low'?'Restock soon':'Replace before use');
    else if(replace)warnings.push(state==='Ready'?'Spare available':counts.Away?'Check pot away from home':'Check other pots before buying');
    else if(counts.Low&&state==='Ready')warnings.push('Spare available');
    return {state,pots,counts,restock,warnings};
  }
  function addPots(db,name,status,count){
    if(!Number.isInteger(count)||count<0||count>100||!modes.includes(status))throw Error('Choose a condition and add up to 100 pots at a time.');
    for(let i=0;i<count;i++)db.pots.push(paint(name,status));
  }
  function barcode(value){
    let s=String(value||'').replace(/[\s-]/g,'');
    if(!/^(?:\d{8}|\d{12,13})$/.test(s)||/^0+$/.test(s))return '';
    const total=[...s].reverse().reduce((t,c,i)=>t+Number(c)*(i%2?3:1),0);
    return total%10?'':s.length===12?'0'+s:s;
  }
  function rememberPaint(db,code,name){
    if(!barcode(code)||!name)throw Error('Check the paint and barcode.');
    (db.paintCodes??={})[barcode(code)]=name;
  }
  // Look up instructions across matching units, but count only the selected models.
  // Keep rows with unknown materials so a supply check can flag incomplete plans.
  function requirements(models,unitModels=models,includeCompleted=false,phase=''){
    const recipes=recipeIndex(unitModels);
    const rows=[];
    for(const m of models)for(const s of m.steps){
      if((phase&&s.pass!==phase)||!applies(s)||s.done?.skipped||(!includeCompleted&&s.done))continue;
      const source=s.done||recipes.get(recipeKey(s));
      rows.push({modelId:m.id,id:s.id,part:s.part,title:s.title,pass:s.pass,finish:s.finish||'',
        completed:!!s.done,paints:[...(source?.applied??source?.paints??s.paints)]});
    }
    return rows;
  }
  function supplies(models,unitModels=models){
    return unique(requirements(models,unitModels).flatMap(s=>s.paints));
  }
  function rackNames(db){
    const names=new Set(db.pots.map(p=>p.name));
    for(const units of recipeGroups(db)){
      for(const name of supplies(units.flatMap(u=>u.models)))names.add(name);
    }
    return [...names];
  }
  function stageSupplies(models,phase,unitModels=models){
    const rows=requirements(models,unitModels,true,phase);
    const used=unique(rows.filter(s=>s.completed).flatMap(s=>s.paints));
    const planned=unique(rows.filter(s=>!s.completed).flatMap(s=>s.paints)).filter(name=>!used.includes(name));
    return {used,planned};
  }
  function releasePhoto(db,id){
    if(id&&![...db.units,...(db.archivedUnits||[])].some(u=>u.models.some(m=>m.steps.some(s=>s.done?.photo===id))))delete db.photos[id];
  }
  const currentFinish=(m,s)=>Object.hasOwn(m.choices,s.part)?m.choices[s.part]:'';
  function logOptions(db,row){
    const source=[],pending=new Map(),sync=[];
    for(const m of group(db)){
      const s=m.steps.find(x=>x.id===row.id&&x.part===row.part);
      if(!s||!applies(s))continue;
      const name=currentFinish(m,s);
      if(row.members.includes(m.id)&&s.done&&s.done.id===row.done?.id&&s.finish===row.finish){
        source.push({m,s});
        if(name&&name!==s.finish)sync.push({m,s,name});
      }else if(!s.done&&name&&name!==row.finish&&name===s.finish){
        if(!pending.has(name))pending.set(name,[]);
        pending.get(name).push({m,s});
      }
    }
    if(!source.length||source.length!==row.members.length)throw Error('Reopen the log to check its models.');
    // Prefer correcting the historical label on the same model.
    for(const {name} of sync)pending.delete(name);
    return {source,sync,pending};
  }
  function correctLog(db,row,mode,to){
    const {source,sync,pending}=logOptions(db,row);
    const event=source[0].s.done;
    if(mode==='sync'){
      if(!sync.length)throw Error('The saved schemes already match.');
      for(const {s,name} of sync)s.finish=name;
      return;
    }
    if(mode==='move'){
      const targets=pending.get(to);
      if(!targets?.length||event.skipped)throw Error('Choose a pending scheme.');
      // Separate this part from any shared session, retaining its own paint list.
      const moved={...event,id:id(),parts:row.part,action:row.title};
      if(event.applied){
        moved.paints=event.applied;
        delete moved.applied;
        if(event.applications)moved.applications=event.applications.filter(a=>moved.paints.includes(a.name));
      }
      if(event.photo){moved.photo=moved.id;db.photos[moved.id]=db.photos[event.photo]}
      for(const {m,s} of targets){
        s.done=moved;
        const stage=s.pass==='Priming'?'Primed':'Painting';
        if(stages.indexOf(m.stage)<stages.indexOf(stage))m.stage=stage;
      }
    }else if(mode!=='clear')throw Error('Choose a log correction.');
    for(const {m,s} of source){
      delete s.done;
      // Direct entries copy used paints to the step. Keep genuine planned paints.
      if(s.id===event.id)s.paints=[];
      s.finish=currentFinish(m,s);
    }
    releasePhoto(db,event.photo);
  }
  function deleteStep(db,key){
    const affected=group(db).filter(m=>m.steps.some(s=>s.id===key));
    if(!affected.length)throw Error('This step has changed. Reopen the recipe.');
    const photos=new Set();
    for(const model of affected){
      const index=model.steps.findIndex(s=>s.id===key);
      const [step]=model.steps.splice(index,1);
      if(step.done?.photo)photos.add(step.done.photo);
    }
    for(const id of photos)releasePhoto(db,id);
    const u=active(db);
    if(peers(db,u).length>1&&!u.models.some(m=>m.steps.some(s=>s.id===key)))u.omittedSteps=unique([...(u.omittedSteps||[]),key]);
  }
  function reorder(models,phase,order){
    const positions=new Map(order.map((id,i)=>[id,i]));
    const expected=planned(models).filter(s=>s.pass===phase);
    if(positions.size!==order.length||order.length!==expected.length||expected.some(s=>!positions.has(s.id)))
      throw Error('The recipe changed. Reopen the stage.');
    for(const model of models){
      const included=s=>s.pass===phase&&positions.has(s.id);
      const sorted=model.steps.filter(included).sort((a,b)=>positions.get(a.id)-positions.get(b.id));
      let i=0;
      model.steps=model.steps.map(s=>included(s)?sorted[i++]:s);
    }
  }
  function logTargets(unit,event){
    return unit.models.flatMap(m=>m.steps.filter(s=>s.done?.id===event&&!s.done.skipped).map(s=>({m,s})));
  }
  // Scope by instruction ID, since two coats may have the same component name.
  // Only the draft needs stepIds. Saved sessions keep their existing applied lists.
  function plannedUses(rows,makeUse){
    return unique(rows.flatMap(r=>r.paints)).map(name=>{
      const matching=rows.filter(r=>r.paints.includes(name));
      const tool=matching.map(r=>r.recipe?.applications?.find(a=>a.name===name)).find(Boolean);
      return {...makeUse(name),...tool,...(rows.length>1?{stepIds:matching.map(r=>r.id)}:{})};
    });
  }
  function checkAssignments(uses,keys){
    for(const u of uses)if(u.stepIds&&(!u.stepIds.length||u.stepIds.some(k=>!keys.includes(k))))
      throw Error('Choose at least one part for '+u.name+' or remove that paint.');
  }
  function editDraft(db,event,row){
    const unit=active(db),all=logTargets(unit,event);
    const scoped=row&&all.every(x=>x.s.id===row.id);
    const targets=scoped?all.filter(({s})=>s.part===row.part&&(s.finish||'')===(row.finish||'')):all;
    if(!targets.length)throw Error('Reopen the saved entry.');
    const {s}=targets[0],d=s.done,keys=unique(targets.map(x=>x.s.id));
    const uses=d.paints.flatMap(name=>{
      const stepIds=unique(targets.filter(({s})=>(s.done.applied??s.done.paints).includes(name)).map(x=>x.s.id));
      if(!stepIds.length)return [];
      return [{name,pot:'',...d.applications?.find(a=>a.name===name),...(keys.length>1?{stepIds}:{})}];
    });
    return {unit:unit.id,event,ids:unique(targets.map(x=>x.m.id)),keys,
      ...(targets.length<all.length?{split:{part:s.part,finish:s.finish||''}}:{}),
      title:all.every(x=>x.s.id===s.id)?s.title:d.action||s.title,part:d.parts||s.part,pass:s.pass,photo:db.photos[event]||'',
      note:d.note,next:d.next,manualNext:true,removed:[],
      uses};
  }
  function applications(d){
    return d.uses.filter(u=>u.method).map(u=>{
      const a={name:u.name,method:u.method};
      if(u.method==='Paintbrush'&&u.brushType)a.brushType=u.brushType;
      if(u.method==='Paintbrush'&&u.brushSize?.trim())a.brushSize=u.brushSize.trim();
      if(adjustable(u.method)){
        if(u.consistency)a.consistency=u.consistency;
        if(u.mix?.trim())a.mix=u.mix.trim();
      }
      if(u.method==='Airbrush'){
        for(const [key,label] of [['psi','pressure in PSI'],['nozzleMm','nozzle size in mm']]){
          const raw=String(u[key]??'').trim().replace(',','.');
          if(!raw)continue;
          if(!/^(?:\d+\.?\d*|\.\d+)$/.test(raw)||!Number.isFinite(Number(raw))||Number(raw)<=0)
            throw Error('Enter a positive number for '+label+' on '+u.name+' or leave it blank.');
          a[key]=Number(raw);
        }
      }
      return a;
    });
  }
  function revise(db,d){
    const unit=db.units.find(u=>u.id===d.unit),all=unit&&logTargets(unit,d.event);
    const targets=d.split?all?.filter(({s})=>s.part===d.split.part&&(s.finish||'')===d.split.finish):all;
    if(!targets?.length||d.split&&(targets.length!==d.ids.length||all.some(x=>x.s.id!==d.keys[0]))||
      targets.some(({m,s})=>!d.ids.includes(m.id)||!d.keys.includes(s.id)))
      throw Error('The log changed. Reopen the entry.');
    const event=targets.length<all.length?id():d.event;
    checkAssignments(d.uses,d.keys);
    const paints=unique(d.uses.map(u=>u.name)),tools=applications(d);
    for(const {m,s} of targets){
      const old=s.done;
      const updated={...old,id:event,note:d.note,next:d.next,action:d.title,parts:d.part,paints,photo:d.photo?event:''};
      if(tools.length)updated.applications=tools;else delete updated.applications;
      if(d.keys.length>1)updated.applied=d.uses.filter(p=>p.stepIds?p.stepIds.includes(s.id):
        !old.applied||old.applied.includes(p.name)||!old.paints.includes(p.name)).map(p=>p.name);
      else if(old.applied)updated.applied=paints;
      if(d.keys.length===1){
        if(s.part!==d.part){
          delete s.finish;
          if(Object.hasOwn(m.choices,d.part))s.finish=m.choices[d.part];
        }
        if(s.title!==d.title&&s.part===d.part){
          for(const u of peers(db,unit))for(const model of u.models){
            const pending=model.steps.find(p=>p.id===s.id&&!p.done&&p.part===s.part&&p.title===s.title&&(p.finish||'')===(s.finish||''));
            if(pending)pending.title=d.title;
          }
        }
        s.title=d.title;s.part=d.part;
        if(s.id===d.event)s.paints=paints;
      }
      s.done=updated;
    }
    if(d.photo)db.photos[event]=d.photo;else delete db.photos[event];
  }
  function finishLog(db,d) {
    const u=active(db);
    const keys=d.keys|| (d.step?[d.step]:[]);
    checkAssignments(d.uses,keys);
    const ids=d.variantIds||d.ids;
    const models=u.models.filter(m=>ids.includes(m.id));
    if(!models.length || models.length!==ids.length||ids.some(id=>!d.ids.includes(id))) throw Error('The selection has changed.');
    const targets=models.map(m=>m.steps.filter(s=>keys.includes(s.id)&&!s.done&&applies(s)&&
      (!d.targets||d.targets.some(t=>t.id===s.id&&t.ids.includes(m.id)))));
    if(keys.length&&(targets.some(t=>!t.length)||keys.some(k=>!targets.some(t=>t.some(s=>s.id===k)))))
      throw Error('The chosen steps have changed. Reopen the pass.');
    const event={id:id(),action:d.title||'',parts:d.part||'',date:now(),note:d.note,photo:'',paints:d.uses.map(p=>p.name),next:d.next};
    const tools=applications(d);
    if(tools.length)event.applications=tools;
    if(d.photo) {
      db.photos[event.id]=d.photo;
      event.photo=event.id;
    }
    const suggested=new Set(targets.flat().flatMap(t=>t.paints));
    if(!keys.length&&d.variantIds){
      // The other finishes share this step number, but have no recorded work yet.
      for(const model of u.models.filter(m=>d.ids.includes(m.id)&&!ids.includes(m.id))){
        const pending={id:event.id,pass:d.pass,part:d.part,title:d.title||d.part+' · '+d.pass,paints:[],detail:''};
        if(Object.hasOwn(model.choices,d.part))pending.finish=model.choices[d.part];
        const at=model.steps.findIndex(s=>!s.done);
        model.steps.splice(at<0?model.steps.length:at,0,pending);
      }
    }
    for(const [i,model] of models.entries()) {
      const step=next(model);
      if(!keys.length) {
        const free={id:event.id,pass:d.pass||'Basecoats',part:d.part,title:d.title||'Painting note',paints:event.paints,detail:''};
        if(Object.hasOwn(model.choices,d.part))free.finish=model.choices[d.part];
        const index=step?model.steps.indexOf(step):model.steps.length;
        model.steps.splice(index,0,free);
        targets[i].push(free);
      }
      for(const target of targets[i]){
        if(keys.length<2){target.done=event;continue}
        const applied=d.uses.filter(p=>p.stepIds?p.stepIds.includes(target.id):
          target.paints.includes(p.name)||!suggested.has(p.name)).map(p=>p.name);
        target.done={...event,applied};
      }
      const priming=(d.pass||pass(targets[i][0]))==='Priming';
      if(stageIndex(model)<stages.indexOf('Painting'))model.stage=priming?'Primed':'Painting';
      else if(model.stage!=='Painting'&&stages.indexOf(d.pass)>stageIndex(model))model.stage=d.pass;
    }
    for(const use of d.uses) {
      if(use.barcode)rememberPaint(db,use.barcode,use.name);
      if(!use.pot) continue;
      let p;
      if(use.pot==='new'){
        p=paint(use.name);
        db.pots.push(p);
      }else{
        p=db.pots.find(v=>v.id===use.pot && v.name===use.name);
        if(!p) throw Error('That pot has changed. Choose the paint again.');
      }
      p.used=event.date; p.checked=event.date;
      p.status=condition(use.status)||afterUse(p.status);
    }
    return event;
  }
  // Existing Citadel records retain their original keys. Other products have a brand and code.
  const lookup=s=>normal(s).replace(/\b(7[0-9]) (\d{3})\b/g,'$1$2')
    .replace(/\b(?:a ?mig|mig) ?(\d{4})\b/g,'amig$1')
    .replace(/\b(ak|rc|ionic) (\d+)\b/g,'$1$2').replace(/\bgray\b/g,'grey')
    .replace(/\bcorn red\b/g,'khorne red').replace(/\bagrax earth shade\b/g,'agrax earthshade');
  function catalogue(rows) {
    const rank=['Base','Layer','Shade','Contrast','Technical','Dry','Spray','Air'];
    const score=s=>rank.includes(s)?rank.indexOf(s):99;
    const used=new Set();
    return rows.slice().sort((a,b)=>score(a[1])-score(b[1])).map(([title,range,hex,brand='Citadel',code='',source='Miniature Painter Pro',productId='',barcodes=[]])=>{
      const name=productId?range+' '+title:code?((brand==='Vallejo'?'Vallejo ':brand==='AMMO by MIG'&&code.startsWith('IONIC')?'MIG ':'')+code+' · '+title):
        used.has(title)?title+' ('+range+')':title;
      if(used.has(name))throw Error('Duplicate product '+name);
      used.add(name);
      const category=/primer/i.test(range)?'Primers':range==='Pigments'?'Pigments':/wash|shade/i.test(range)?'Washes':'Paints';
      const codes=code?[lookup(code)]:[];
      if(productId)codes.push(productId,...barcodes);
      if(brand==='Vallejo'&&range==='Surface Primer'&&/^70\.6(?:0\d|1[0-3])$/.test(code)){
        codes.push('73'+code.slice(-3),'74'+code.slice(-3));
      }
      const product={name,title,range,brand,hex,code,source,category,codes,productId,barcodes};
      product.search=lookup([name,range,brand,category,hex,...codes,brand==='AK'?'Interactive':''].join(' '));
      return product;
    }).sort((a,b)=>a.title.localeCompare(b.title)||a.name.localeCompare(b.name));
  }
  function extendCatalogue(list,palette,products,rows){
    for(const [name,title,brand,range,code,hex,category,source,status,barcodes,type,finish,clear,releases] of rows){
      let p=palette.get(name);
      if(title){
        if(p)throw Error('Duplicate catalogue entry '+name);
        p={name,title,brand,range,code,category,source,expanded:true};
        list.push(p);palette.set(name,p);
      }
      const references=products.paintReferences?.[name]?.codes||[];
      p.clear=!!clear;
      p.hex=clear?'':hex;
      p.status=status;p.barcodes=barcodes;p.type=type;p.finish=finish;
      p.references=references;
      p.releases=releases?.map(([id,title,code,status,ean,introduced])=>({id,title,code,status,ean,introduced}));
      p.codes=unique([...(p.codes||[]),...(code?[lookup(code)]:[]),...references.map(lookup),...barcodes]);
      p.search=lookup([p.search||name,p.brand,p.range,p.category,type,finish,hex,...references,...(p.releases||[]).map(r=>r.title)].join(' '));
      for(const ean of barcodes)products.paints[ean]=name;
    }
  }
  function searchPaints(list,q,brand='',category=''){
    const search=lookup(q),tokens=search.split(' ').filter(Boolean);
    const identifier=/^\d{2} \d{2,3}$|^\d{8}$|^\d{11,13}$/.test(search);
    const model=search.match(/(?:^| )([a-z]{1,4} \d{1,5})$/)?.[1];
    const ranked=[];
    for(const p of list){
      if(brand&&p.brand!==brand||category&&p.category!==category)continue;
      const ref=p.search||lookup(p.name);
      // A short SKU such as 29-24 must match one identifier, never two
      // unrelated fragments from different packaging generations.
      const byReference=p.references&&identifier;
      if(byReference?!p.codes.includes(search):!tokens.every(t=>ref.includes(t)))continue;
      if(model&&p.expanded&&!(' '+ref+' ').includes(' '+model+' '))continue;
      const score=!search?0:p.codes?.includes(search)?-4:lookup(p.name)===search?-3:
        lookup(p.title||p.name)===search?-2:lookup(p.title||p.name).startsWith(search)?-1:
        p.expanded&&lookup(p.brand).includes(search)?-1:0;
      ranked.push({score,p});
    }
    return ranked.sort((a,b)=>a.score-b.score).map(x=>x.p);
  }
  const indexes=new WeakMap();
  function paintIndex(list){
    if(indexes.has(list))return indexes.get(list);
    const terms=new Map();
    function put(term,p){
      const word=lookup(term);
      if(!word)return;
      if(!terms.has(word))terms.set(word,p);
      else if(terms.get(word)!==p)terms.set(word,null);
    }
    for(const p of list){
      put(p.name,p);
      if(!p.code)continue;
      // Short numbers and generic colour words from other lines must not
      // become paint uses when somebody dictates a pressure or model count.
      if(p.expanded){
        put(p.brand+' '+p.title,p);
        put(p.brand+' '+p.code,p);
        continue;
      }
      if(p.productId){put(p.title,p);put(p.range+' '+p.title,p)}
      const brand=p.brand==='AMMO by MIG'?'MIG':p.brand;
      for(const code of p.codes)put(code,p);
      put(brand+' '+p.title,p);
      for(const range of p.range.split(' / '))put(brand+' '+range+' '+p.title,p);
      const type=p.category==='Primers'?'primer':p.category==='Pigments'?'pigment':'';
      if(type){
        put(brand+' '+p.title+' '+type,p);put(brand+' '+type+' '+p.title,p);
        if(type==='primer')put(brand+' '+p.title+' surface primer',p);
      }
    }
    const first=new Map();
    for(const [term,p] of terms){
      if(!p)continue;
      const words=term.split(' ');
      if(!first.has(words[0]))first.set(words[0],[]);
      first.get(words[0]).push([words,p]);
    }
    for(const matches of first.values())matches.sort((a,b)=>b[0].length-a[0].length);
    const index={terms,first};indexes.set(list,index);return index;
  }
  function detect(note,list) {
    const [done,...plan]=note.split(/\b(?:next|tomorrow|plan to|later|will use)\b/i);
    const words=lookup(done).split(' '),{first}=paintIndex(list);
    const names=new Set();
    for(let i=0;i<words.length;i++){
      for(const [match,p] of first.get(words[i])||[]){
        if(!match.every((w,j)=>w===words[i+j]))continue;
        names.add(p.name);i+=match.length-1;break;
      }
    }
    return {names:[...names],next:plan.join(' ').replace(/^[ ,.:]+/,'').trim(),low:/\b(?:nearly empty|running low|almost empty|pot is low)\b/i.test(done)};
  }
  function preview(text,list,db) {
    const counts=new Map();
    for(const raw of text.split(/\r?\n/)) {
      let s=raw.trim().replaceAll('"','');
      if(!s || /^(paint|name)[,;\t]/i.test(s))continue;
      const prefix=s.match(/^((?!7\d{4}\b)\d+)\s*(?:x\s*|[,;\t]\s*|\s+)(.+)$/i);
      const suffix=s.match(/^(.+?)(?:\s*[,;\t]\s*|\s+x\s*)(\d+)$/i);
      const count=Number(prefix?.[1]||suffix?.[2]||1);
      s=(prefix?.[2]||suffix?.[1]||s).trim();
      if(!s || count>100 || count<1 || s.length>100) throw Error('Use a paint name and a count from 1 to 100 per line.');
      const product=paintIndex(list).terms.get(lookup(s))||list.find(p=>p.codes?.some(c=>lookup(s)===lookup(p.brand+' '+c)));
      const name=product?.name||s;
      counts.set(name,(counts.get(name)||0)+count);
    }
    const result=Array.from(counts,([name,count])=>{
      const existing=stock(db,name).pots.length;
      return {name,count,existing,add:Math.max(0,count-existing)};
    });
    if(result.reduce((sum,r)=>sum+r.add,0)>1000) throw Error('Check one shelf at a time (up to 1,000 pots).');
    return result;
  }
  function fresh(){return {units:[],pots:[],photos:{},selection:[],unit:'',rev:0}}
  return {collectionGame,collectionTags,plannedUses,continuingProjects,componentRecipes,characterTypes,setCharacter,modelSchemes,updateModelScheme,specialRoles,setSpecialRole,milestone,applies,setScope,peers,matchingBase,syncUnits,planTargets,orderRecipe,stepRuns,titleTargets,renameStep,logOptions,correctLog,passes,pass,stages,planned,id,now,normal,unique,condition,modes,paint,unit,resizeUnit,resizedWidths,active,group,next,current,eligible,focus,barcode,rememberPaint,
          independent,attached,compatible,validateAttachments,attach,makeIndependent,
          recipeFamily,sharedSteps,instruction,recipeIndex,recipeKey,retainMethods,
          recentLogs,paintGroup,colourFamily,colourFamilies,rackOrders,sortSwatches,potLabels,inUse,onRack,rackPaints,afterUse,addPots,methods,brushTypes,consistencies,adjustable,setMethod,bases,rankWidths,validWidths,layout,complete,ranks,totals,
          changeFinish,schemes,addScheme,assigned,assignScheme,parts,genericPart,updateScheme,updatePart,insert,stock,requirements,rackNames,supplies,stageSupplies,finishLog,editDraft,revise,deleteStep,reorder,catalogue,extendCatalogue,lookup,searchPaints,detect,preview,fresh,tags,groupsOf,matchModel};
})();
if(typeof module!=='undefined')module.exports=Desk;
