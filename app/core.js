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
  const modes = ['Open','Sealed','Low','Check','Away','Empty','Dry','Expired'];
  const paint = (name, status='Check') => ({id:id(),name,status,checked:now(),used:''});
  const finishes = {
    Skin: {
      'Ork green':[
        ['Basecoat the skin','Waaagh! Flesh','Use thin coats for even coverage.'],
        ['Shade the recesses','Biel-Tan Green','Let the shade dry fully around the eyes and fingers.'],
        ['Restore the midtones','Warboss Green','Leave the darker green in the folds.'],
        ['Highlight the skin','Skarsnik Green','Catch the raised cheekbones, knuckles and shoulders. Leave the recesses dark.']
      ]
    },
    Teeth:{'Old ivory':[['Paint the teeth','Ushabti Bone','Keep a narrow dark line at the gum.']]},
    Armour:{
      'Red panels':[['Basecoat the armour','Khorne Red'],['Shade the rivets','Agrax Earthshade'],['Pick out the edges','Mephiston Red']],
      'Blue panels':[['Basecoat the armour','Macragge Blue'],['Shade the rivets','Nuln Oil'],['Pick out the edges','Calgar Blue']],
      'Bare steel':[['Basecoat the armour','Leadbelcher'],['Weather the plates','Nuln Oil']]
    },
    Boots:{'Brown leather':[['Basecoat the boots','Rhinox Hide'],['Scuff the toes','Gorthor Brown']],
           'Black leather':[['Basecoat the boots','Abaddon Black'],['Scuff the toes','Eshin Grey']]},
    Weapon:{'Worn steel':[['Paint the blade','Leadbelcher'],['Shade the metal','Nuln Oil']],
            'Red spear':[['Basecoat the spear','Khorne Red'],['Shade the spear','Agrax Earthshade'],['Restore the raised edges','Khorne Red']]},
    'Wolf fur':Object.fromEntries([
      ['Ash grey','Eshin Grey','Dawnstone','Administratum Grey'],
      ['Russet','Rhinox Hide','Mournfang Brown','Skrag Brown'],
      ['Snow','Celestra Grey','Ulthuan Grey','White Scar'],
      ['Charcoal','Abaddon Black','Eshin Grey','Dawnstone'],
      ['Sand','Gorthor Brown','Baneblade Brown','Ushabti Bone'],
      ['Umber','Rhinox Hide','Gorthor Brown','Baneblade Brown']
    ].map(([key,a,b,c])=>[key,[['Basecoat the fur',a],['Drybrush the fur',b],['Highlight the tips',c]]])),
  };
  const passes=['Basecoats','Washes','Highlights','Varnish','Basing'];
  // The pass is a view, never a prerequisite for completing a step.
  function pass(s) {
    if(passes.includes(s.pass))return s.pass;
    if(s.part==='Base')return 'Basing';
    if(s.part==='Varnish')return 'Varnish';
    if(/^(shade|wash|weather)/i.test(s.title))return 'Washes';
    if(/^(highlight|scuff|pick out|drybrush|restore)/i.test(s.title))return 'Highlights';
    return 'Basecoats';
  }
  const cloth=(part,base,shade,edge)=>[
    ['Basecoat the '+part,base,'Build an even colour over the raised folds.'],
    ['Wash the '+part,shade,'Settle the wash into the creases. Wick away any pooling.'],
    ['Highlight the '+part,edge,'Use the edge of the brush on the highest folds.']
  ];
  finishes.Shirt={
    Canvas:cloth('shirt','Rakarth Flesh','Agrax Earthshade','Pallid Wych Flesh'),
    Ochre:cloth('shirt','Averland Sunset','Seraphim Sepia','Yriel Yellow')
  };
  finishes.Trousers={
    Charcoal:cloth('trousers','Eshin Grey','Nuln Oil','Dawnstone'),
    Sand:cloth('trousers','Zandri Dust','Agrax Earthshade','Ushabti Bone')
  };
  for(const [finish,items] of Object.entries(finishes.Boots))
    items.splice(1,0,['Wash the boots',finish==='Brown leather'?'Agrax Earthshade':'Nuln Oil']);
  for(const [finish,items] of Object.entries(finishes['Wolf fur'])){
    const shade=({Snow:'Drakenhof Nightshade',Russet:'Agrax Earthshade',Sand:'Seraphim Sepia',Umber:'Agrax Earthshade'})[finish]||'Nuln Oil';
    items.splice(1,0,['Wash the fur',shade,'Let the wash collect between the strands of fur.']);
  }
  finishes.Weapon['Worn steel'].push(['Highlight the blade','Stormhost Silver']);
  finishes.Armour['Bare steel'].push(['Highlight the plates','Stormhost Silver']);
  finishes.Teeth['Old ivory'].push(['Wash the teeth','Seraphim Sepia'],['Highlight the tips','Screaming Skull']);
  finishes.Varnish={
    'Matt finish':[['Seal the miniature','Stormshield','Record the finish, where you applied it and how it dried.']],
    'Gloss finish':[['Seal the miniature',"'Ardcoat",'Note the surfaces you want to keep glossy.']]
  };
  finishes.Base={
    'Woodland':[['Texture the ground','Stirland Mud'],['Add flock','Woodland flock'],['Apply grass','Meadow static grass'],['Place tufts','Spring tufts'],['Paint the rim','Rhinox Hide']],
    'Dry scrub':[['Texture the ground','Armageddon Dust'],['Add flock','Earth flock'],['Apply grass','Dry static grass'],['Place tufts','Dry tufts'],['Paint the rim','Steel Legion Drab']]
  };
  const templates={
    ork:['Skin','Teeth','Armour','Boots','Weapon','Varnish','Base'],
    wolf:['Wolf fur','Shirt','Trousers','Boots','Weapon','Varnish','Base'],
    blank:[]
  };
  function stepsFor(part,finish) {
    return finishes[part][finish].map(([title,colour,detail=''],i)=>{
      const passName=pass({title,part});
      return {id:['v2',part,finish,i].join('/'),part,finish,title,paints:[colour],detail,pass:passName};
    });
  }
  const byPass=(a,b)=>passes.indexOf(pass(a))-passes.indexOf(pass(b));
  function planned(group) {
    const map=new Map();
    for(const m of group)for(const step of m.steps){
      let row=map.get(step.id);
      if(!row){
        row={...step,members:[],waiting:[],events:[]};
        map.set(step.id,row);
      }
      row.members.push(m.id);
      if(!step.done)row.waiting.push(m.id);
      else if(!row.events.some(e=>e.id===step.done.id))row.events.push(step.done);
    }
    return [...map.values()].map(r=>({...r,done:r.waiting.length?null:r.events[0]}));
  }
  function unit(name,type,count) {
    const models=Array.from({length:count},(_,i)=>{
      const choices=Object.fromEntries(templates[type].map(k=>[k,Object.keys(finishes[k])[0]]));
      if(type==='wolf') choices.Weapon='Red spear';
      return {id:id(), name:(type==='ork'?'Nob':type==='wolf'?'Rider':'Model')+' '+(i+1),
        stage:'Unpainted',notes:'',choices,steps:Object.entries(choices).flatMap(([p,f])=>stepsFor(p,f)).sort(byPass)};
    });
    return {id:id(),name,type,models};
  }
  const active=db=>db.units.find(u=>u.id===db.unit);
  const group=db=>db.selection.map(i=>active(db)?.models.find(m=>m.id===i)).filter(Boolean);
  const next=m=>m.steps.find(s=>!s.done);
  const current=db=>group(db).find(m=>next(m)) || group(db)[0];
  const eligible=(db,key)=>group(db).filter(m=>next(m)?.id===key);
  function focus(db,u,ids=u.models.map(m=>m.id)) {
    if(!ids.length || !ids.every(i=>u.models.some(m=>m.id===i))) throw Error('Choose at least one model.');
    db.unit=u.id; db.selection=unique(ids);
  }
  function changeFinish(model,part,value) {
    if(model.choices[part]===value) return;
    const steps=model.steps, start=steps.findIndex(s=>s.part===part&&!s.done);
    const insertion=start===-1?steps.length:start;
    const keep=s=>s.part!==part || s.done || s.extra;
    const fresh=stepsFor(part,value);
    // A repaint is a new sequence even if the same colour was used earlier.
    if(steps.some(s=>s.part===part && s.done)) fresh.forEach(s=>s.id=id());
    model.steps=[...steps.slice(0,insertion).filter(keep),...fresh,...steps.slice(insertion).filter(keep)].sort(byPass);
    model.choices[part]=value;
  }
  function insert(models,items,atPass) {
    const steps=items.map(s=>({...s,id:id(),extra:true}));
    for(const m of models) {
      const at=m.steps.findIndex(s=>!s.done&&(!atPass||pass(s)===atPass));
      m.steps.splice(at<0?m.steps.length:at,0,...structuredClone(steps));
    }
  }
  function stock(db,name) {
    const pots=db.pots.filter(p=>p.name===name);
    const state=pots.some(p=>['Open','Sealed'].includes(p.status))?'Ready':
      pots.some(p=>p.status==='Low')?'Low':(!pots.length||pots.some(p=>p.status==='Check'))?'Check':'Missing';
    return {state,pots};
  }
  function supplies(models) {
    return unique(models.flatMap(m=>m.steps.filter(s=>!s.done).flatMap(s=>s.paints)));
  }
  function finishLog(db,d) {
    const u=active(db);
    const models=u.models.filter(m=>d.ids.includes(m.id));
    if(!models.length || models.length!==d.ids.length) throw Error('The selection has changed.');
    const keys=d.keys|| (d.step?[d.step]:[]);
    const targets=models.map(m=>m.steps.filter(s=>keys.includes(s.id)&&!s.done));
    if(keys.length&&(targets.some(t=>!t.length)||keys.some(k=>!targets.some(t=>t.some(s=>s.id===k)))))
      throw Error('The chosen steps have changed. Reopen the pass.');
    const event={id:id(),action:d.title||'',parts:d.part||'',date:now(),note:d.note,photo:'',paints:d.uses.map(p=>p.name),next:d.next};
    if(d.photo) {
      db.photos[event.id]=d.photo;
      event.photo=event.id;
    }
    const suggested=new Set(targets.flat().flatMap(t=>t.paints));
    for(const [i,model] of models.entries()) {
      const step=next(model);
      if(!keys.length) {
        const free={id:event.id,pass:d.pass||'Basecoats',part:d.part,title:d.title||'Painting note',paints:event.paints,detail:''};
        const index=step?model.steps.indexOf(step):model.steps.length;
        model.steps.splice(index,0,free);
        targets[i].push(free);
      }
      for(const target of targets[i]){
        if(keys.length<2){target.done=event;continue}
        const applied=event.paints.filter(n=>target.paints.includes(n)||!suggested.has(n));
        target.done={...event,applied:applied.length?applied:event.paints};
      }
      if(['Unpainted','Primed'].includes(model.stage)) model.stage='Painting';
    }
    for(const use of d.uses) {
      if(!use.pot) continue;
      let p;
      if(use.pot==='new'){
        p=paint(use.name,'Open');
        db.pots.push(p);
      }else{
        p=db.pots.find(v=>v.id===use.pot && v.name===use.name);
        if(!p) throw Error('That pot has changed. Choose the paint again.');
      }
      p.used=event.date; p.checked=event.date;
      p.status=use.status||(['Low','Open'].includes(p.status)?p.status:'Open');
    }
    return event;
  }
  // Match distinct products, prefer the familiar range when a name is shared.
  function catalogue(rows) {
    const rank=['Base','Layer','Shade','Contrast','Technical','Dry','Spray','Air'];
    const score=s=>rank.includes(s)?rank.indexOf(s):99;
    const used=new Set();
    return rows.slice().sort((a,b)=>score(a[1])-score(b[1])).map(([n,range,hex])=>{
      const name=used.has(n)?n+' ('+range+')':n; used.add(n);
      return {name,range,hex};
    }).sort((a,b)=>a.name.localeCompare(b.name));
  }
  const alias=s=>normal(s).replace(/\bcorn red\b/g,'khorne red').replace(/\bagrax earth shade\b/g,'agrax earthshade');
  function detect(note,list) {
    const [done,...plan]=note.split(/\b(?:next|tomorrow|plan to|later|will use)\b/i);
    let words=' '+alias(done)+' ';
    const names=[];
    for (const v of [...list].sort((a,b)=>b.name.length-a.name.length)) {
      const token=' '+normal(v.name)+' ';
      if(token.trim() && words.includes(token)) {
        names.push(v.name);
        words=words.replaceAll(token,' ');
      }
    }
    return {names,next:plan.join(' ').replace(/^[ ,.:]+/,'').trim(),low:/\b(?:nearly empty|running low|almost empty|pot is low)\b/i.test(done)};
  }
  function preview(text,list,db) {
    const counts=new Map();
    for(const raw of text.split(/\r?\n/)) {
      let s=raw.trim().replaceAll('"','');
      if(!s || /^(paint|name)[,;\t]/i.test(s))continue;
      const prefix=s.match(/^(\d+)\s*(?:x\s*|[,;\t]\s*|\s+)(.+)$/i);
      const suffix=s.match(/^(.+?)(?:\s*[,;\t]\s*|\s+x\s*)(\d+)$/i);
      const count=Number(prefix?.[1]||suffix?.[2]||1);
      s=(prefix?.[2]||suffix?.[1]||s).trim();
      if(!s || count>100 || count<1 || s.length>100) throw Error('Use a paint name and a count from 1 to 100 per line.');
      const product=list.find(p=>normal(p.name)===alias(s));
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
  function fresh(demo,first='ork') {
    const db={units:[],pots:[],photos:{},selection:[],unit:'',rev:0};
    if(!demo) return db;
    const orks=unit('Da Bridge Boyz','ork',5), wolves=unit('Goblin Wolf Riders','wolf',6);
    db.units=first==='wolf'?[wolves,orks]:[orks,wolves];
    orks.models[0].name='Mog Rivetjaw';
    orks.models[0].notes='Mog still collects a toll on the bridge his mob blew up.';
    const fur=Object.keys(finishes['Wolf fur']);
    wolves.models.forEach((m,i)=>changeFinish(m,'Wolf fur',fur[i]));
    const stocked=unique(db.units.flatMap(u=>supplies(u.models)));
    db.pots=stocked.filter(n=>n!=='Nuln Oil').map(n=>paint(n,n==='Agrax Earthshade'?'Low':'Open'));
    db.pots.push(paint('Khorne Red','Sealed'));
    focus(db,orks);
    for(let i=0;i<3;i++) {
      const s=orks.models[0].steps.filter(x=>x.part==='Skin')[i];
      finishLog(db,{ids:db.selection,step:s.id,note:['Two thin coats.','Let the wash settle around the eyes.','Kept the dark green between the fingers.'][i],photo:'',next:'',uses:s.paints.map(name=>({name,pot:stock(db,name).pots[0].id}))});
    }
    if(first==='wolf')focus(db,wolves,[wolves.models[0].id]);
    else focus(db,orks);
    return db;
  }
  return {passes,pass,planned,id,now,normal,unique,modes,paint,finishes,unit,active,group,next,current,eligible,focus,
          changeFinish,insert,stock,supplies,finishLog,catalogue,detect,preview,fresh};
})();
if(typeof module!=='undefined')module.exports=Desk;

