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
  const passes=['Priming','Basecoats','Washes','Highlights','Varnish','Basing'];
  const pass=s=>passes.includes(s.pass)?s.pass:'Basecoats';
  const stages=['On sprue','Assembled','Unpainted','Primed','Painting','Painted','Based','Game-ready','Showcase-ready'];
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
  function matchModel(u,m,term='',filter={}){
    const g=groupsOf(u,m);
    if(Object.entries(filter).some(([k,t])=>t&&(k==='tag'?!g.tags.some(v=>v.toLowerCase()===t.toLowerCase()):g[k]!==t)))return false;
    const fold=s=>s.toLowerCase().normalize('NFKD').replace(/['’\u0300-\u036f]/g,'');
    const text=fold([u.name,m.name,m.notes,m.stage,g.game,g.faction,g.army,g.tribe,...g.tags].join(' '));
    return fold(term).trim().split(/\s+/).every(t=>t.startsWith('#')
      ?g.tags.some(tag=>fold(tag).includes(t.slice(1))):text.includes(t));
  }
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
  function unit(name,count,group={}) {
    const models=Array.from({length:count},(_,i)=>({id:id(),name:'Model '+(i+1),
      stage:'Unpainted',notes:'',tags:[],choices:{},steps:[]}));
    return {id:id(),name,type:'blank',models,...group};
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
  function changeFinish(m,part,name){
    if(name)Object.defineProperty(m.choices,part,{value:name,enumerable:true,writable:true,configurable:true});
    else delete m.choices[part];
    for (const step of m.steps) if(!step.done && step.part===part)step.finish=name;
  }
  function insert(models,items,atPass) {
    const steps=items.map(s=>({...s,id:id(),extra:true}));
    for(const m of models) {
      const at=m.steps.findIndex(s=>!s.done&&(!atPass||pass(s)===atPass));
      const copies=structuredClone(steps);
      for(const step of copies) if(Object.hasOwn(m.choices,step.part))step.finish=m.choices[step.part];
      m.steps.splice(at<0?m.steps.length:at,0,...copies);
      m.steps.sort((a,b)=>passes.indexOf(pass(a))-passes.indexOf(pass(b)));
    }
  }
  function stock(db,name) {
    const pots=db.pots.filter(p=>p.name===name);
    const state=pots.some(p=>['Open','Sealed'].includes(p.status))?'Ready':
      pots.some(p=>p.status==='Low')?'Low':(!pots.length||pots.some(p=>p.status==='Check'))?'Check':'Missing';
    return {state,pots};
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
        if(Object.hasOwn(model.choices,d.part))free.finish=model.choices[d.part];
        const index=step?model.steps.indexOf(step):model.steps.length;
        model.steps.splice(index,0,free);
        targets[i].push(free);
      }
      for(const target of targets[i]){
        if(keys.length<2){target.done=event;continue}
        const applied=event.paints.filter(n=>target.paints.includes(n)||!suggested.has(n));
        target.done={...event,applied:applied.length?applied:event.paints};
      }
      const priming=(d.pass||pass(targets[i][0]))==='Priming';
      if(stages.indexOf(model.stage)<stages.indexOf('Painting')) model.stage=priming?'Primed':'Painting';
    }
    for(const use of d.uses) {
      if(use.barcode)rememberPaint(db,use.barcode,use.name);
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
  function fresh(){return {units:[],pots:[],photos:{},selection:[],unit:'',rev:0}}
  return {passes,pass,stages,planned,id,now,normal,unique,modes,paint,unit,active,group,next,current,eligible,focus,barcode,rememberPaint,
          changeFinish,insert,stock,supplies,finishLog,catalogue,detect,preview,fresh,tags,groupsOf,matchModel};
})();
if(typeof module!=='undefined')module.exports=Desk;
