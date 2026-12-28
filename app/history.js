'use strict';
// A read-only view of saved work. Keep matching at component level so a paint
// used on boots does not also match a shirt logged in the same session.
const JournalSearch=(()=>{
  const normal=s=>s.toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu,'').replace(/[^\p{Letter}\p{Number}]+/gu,' ').trim();
  const batch=20;
  let query=null,paint='',limit=batch,results=[],sessions=[];
  function index(journal){
    const sessions=[];
    for(const [units,archived] of [[journal.units,false],[journal.archivedUnits||[],true]]){
      for(const u of units){
        // A moved model can share a session ID with its former unit. Each
        // result must still point to a selection inside a single Workbench.
        const events=new Map();
        for(const m of u.models)for(const s of m.steps){
          const d=s.done;
          if(!d||d.skipped)continue;
          if(!events.has(d.id))events.set(d.id,{unit:u,archived,done:d,parts:new Map()});
          const parts=events.get(d.id).parts;
          const paints=d.applied??d.paints;
          const key=JSON.stringify([s.id,s.finish,s.title,paints]);
          if(!parts.has(key)){
            const tools=(d.applications||[]).filter(a=>paints.includes(a.name));
            const text=normal([u.name,u.loreName,s.pass,s.part,s.finish,s.title,d.note,d.next,
              ...paints,...tools.flatMap(a=>[a.method,a.brushType,a.mix,a.consistency])].join(' '));
            parts.set(key,{step:s,paints,text,members:[]});
          }
          parts.get(key).members.push(m);
        }
        for(const event of events.values())sessions.push({...event,parts:[...event.parts.values()]});
      }
    }
    return sessions.sort((a,b)=>b.done.date.localeCompare(a.done.date));
  }
  function match(sessions,search,exactPaint=''){
    const terms=normal(search).split(' ').filter(Boolean);
    const found=[];
    for(const item of sessions){
      const parts=item.parts.filter(p=>(!exactPaint||p.paints.includes(exactPaint))&&terms.every(t=>p.text.includes(t)));
      if(!parts.length)continue;
      const models=new Set(parts.flatMap(p=>p.members.map(m=>m.id)));
      found.push({...item,parts,models,steps:new Set(parts.map(p=>p.step.id)),step:parts[0].step});
    }
    return found;
  }
  function write(q){
    if(query===null)return;
    q.set('history',query);
    if(paint)q.set('paint',paint);
    if(limit>batch)q.set('shown',limit);
  }
  function read(q){
    query=q.get('history')?.slice(0,180)??null;
    paint=q.get('paint')||'';
    limit=Math.max(batch,Math.min(10000,parseInt(q.get('shown'),10)||batch));
  }
  function open(name=''){
    if(sheet.open&&sheet.querySelector('#potQuantity')){
      const dirty=[...sheet.querySelectorAll('input,select')].some(el=>el.tagName==='INPUT'?
        el.value!==el.defaultValue:el.selectedIndex!==Math.max(0,[...el.options].findIndex(o=>o.defaultSelected)));
      if(dirty&&!confirm('Leave without saving these pot changes?'))return;
    }
    close();paint=name;query='';limit=batch;tab='home';render(true,true);
    if(!name)$('#journalQuery').focus();
  }
  function exit(){query=null;paint='';limit=batch;results=[];sessions=[];render(true,true)}
  function card(item,i){
    const {unit:u,done:d,archived}=item;
    const photo=d.photo&&db.photos[d.photo];
    const parts=item.parts.map(({step:s,paints,members})=>
      '<div class="foundPart"><strong>'+esc(partLabel(s))+'</strong>'+
      '<div class="paints">'+paints.map(n=>usedSwatch(n,d)).join('')+'</div>'+
      '<details><summary>'+modelCount(members.length)+'</summary>'+esc(members.map(m=>modelLabel(m,u)).join(' · '))+'</details></div>').join('');
    return '<article class="foundSession"><div class="journalMeta"><b>'+esc(item.step.pass)+'</b><time datetime="'+esc(d.date)+'">'+day(d.date)+'</time></div>'+
      '<h2>'+esc(unitLabel(u))+'</h2>'+
      (photo?'<img loading="lazy" src="'+esc(photo)+'" alt="Saved step for '+esc(u.name)+'">':'')+
      parts+(d.note?'<p>'+esc(d.note)+'</p>':'')+(d.next?sub('Next time · '+d.next):'')+
      (archived?btn('archivedDetails','View archived unit','book','secondary',u.id):btn('foundRecipe','Open recipe','dial','secondary',i))+'</article>';
  }
  function list(){
    results=match(sessions,query,paint);
    return '<p class="tip" role="status">'+(results.length?results.length+(results.length===1?' session':' sessions')+' · Newest first':'No matching painting sessions.')+'</p>'+
      '<div class="foundSessions">'+results.slice(0,limit).map(card).join('')+'</div>'+
      (limit<results.length?btn('moreHistory','Show more','down','wide secondary'):'');
  }
  function page(){
    sessions=index(db);
    return '<section class="journalSearch"><div class="pageTitle"><h1>Painting history</h1>'+
      btn('exitHistory','Back to journal','back')+'</div>'+
      (paint?'<div class="links">'+swatch(paint)+btn('allHistory','All paints','close')+'</div>':'')+
      '<label class="field"><span>Search completed steps</span><input type="search" id="journalQuery" maxlength="180" placeholder="Paint, component, scheme, note or unit" value="'+esc(query)+'"></label>'+
      '<div id="historyResults">'+list()+'</div></section>';
  }
  function update(value){
    query=value;limit=batch;
    $('#historyResults').innerHTML=list();Navigation.sync();
  }
  function more(){
    limit+=batch;$('#historyResults').innerHTML=list();Navigation.sync();
  }
  function allPaints(){paint='';limit=batch;render()}
  function view(i){
    const item=results[i];
    if(item&&!item.archived)openRecipe(item.done.id,item);
  }
  return {index,match,read,write,open,exit,page,update,more,allPaints,view,active:()=>query!==null};
})();
if(typeof module!=='undefined')module.exports=JournalSearch;
