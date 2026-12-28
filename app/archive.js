'use strict';
// A unit has exactly one home. Archived records remain in the public journal
// and its backups, outside all active collection and recipe calculations.
const UnitArchive=(()=>{
  const verbs={archive:'Archive',restore:'Restore',remove:'Remove'};
  const phrase=(op,u)=>verbs[op].toUpperCase()+' '+u.name.trim();
  function find(data,id,op){
    if(!Object.hasOwn(verbs,op))throw Error('Choose a unit action.');
    const rows=op==='archive'?data.units:data.archivedUnits||[];
    const u=rows.find(x=>x.id===id);
    if(!u)throw Error('This unit has changed. Reopen the collection.');
    return u;
  }
  function summary(u){
    const logs=new Set(),photos=new Set(),planned=new Set();
    let removable=true;
    for(const m of u.models){
      if(m.notes.trim()||!['In box','On sprue','Assembled','Unpainted'].includes(m.stage))removable=false;
      for(const s of m.steps){
        if(!s.done){planned.add(s.id);continue}
        removable=false;
        if(!s.done.skipped)logs.add(s.done.id);
        if(s.done.photo)photos.add(s.done.photo);
      }
    }
    return {logs:logs.size,photos:photos.size,planned:planned.size,removable};
  }
  function move(data,id,op,typed,pending,core=Desk){
    if(pending)throw Error('Finish or discard the current draft first.');
    const u=find(data,id,op);
    if(op!=='restore'&&typed!==phrase(op,u))throw Error('Enter the confirmation exactly as shown.');
    if(op==='remove'&&!summary(u).removable)throw Error('Units with history must stay in the archive.');
    if(op==='archive'){
      if(u.attachment||core.attached(data,u).length)throw Error('Detach the character or characters before archiving this unit.');
      data.units.splice(data.units.indexOf(u),1);
      (data.archivedUnits??=[]).unshift(u);
      if(data.unit===id){
        if(data.units.length)core.focus(data,data.units[0]);
        else {data.unit='';data.selection=[]}
      }
    }else{
      data.archivedUnits.splice(data.archivedUnits.indexOf(u),1);
      if(op==='restore'){
        data.units.push(u);
        core.focus(data,u);
      }
    }
  }
  const count=(n,label)=>n+' '+label+(n===1?'':'s');
  function describe(u){
    const {logs,photos,planned}=summary(u);
    return '<strong>'+esc(unitLabel(u))+'</strong>'+sub([u.game,u.army,modelCount(u.models.length),
      count(logs,'session'),count(photos,'photo'),count(planned,'planned step')].filter(Boolean).join(' · '));
  }
  function list(){
    show('Archived units',sub('Archived units stay public. They do not count towards the active collection, supply needs or shared recipes.')+
      (db.archivedUnits||[]).map(u=>btn('archivedDetails','<span class="grow">'+describe(u)+'</span>'+icon('next'),'','wide secondary',u.id)).join(''));
  }
  function details(id){
    const u=find(db,id,'restore');
    show('Archived unit',describe(u)+u.models.map(m=>'<details><summary>'+esc(modelLabel(m,u))+' · '+esc(C.milestone(m))+'</summary>'+
      (m.notes?sub(m.notes):'')+m.steps.map(s=>'<section class="history"><strong>'+esc(s.pass+' · '+s.title)+'</strong>'+
        (s.done?'':sub('Planned'))+entryHTML(s)+'</section>').join('')+'</details>').join('')+
      (editor&&summary(u).removable?'<details><summary>Remove mistaken entry</summary>'+
        sub('Only available for unpainted units without logs or notes.')+btn('reviewArchive','Remove from archive','trash','plain deleteLink','remove|'+id)+'</details>':''),
      btn('archives','Archived units','back')+btn('reviewArchive','Restore unit','undo','primary','restore|'+id));
  }
  function review(value){
    if(draft||draftFailure)return draftBlock();
    const [op,id]=value.split('|'),u=find(db,id,op),restoring=op==='restore';
    const links=C.peers(db,u).filter(x=>x.id!==id);
    const reason=restoring?'Return this unit to your active roster. Matching units will share common recipe steps again, including plans saved while apart.':
      op==='remove'?'Remove these models and their plans from the archive. Recover with Undo immediately or restore an earlier journal version.':
      'Remove this unit from active totals, projects and supply checks. Its models, logs and photos stay public in Collection → Archived units. Recipe sharing pauses until you restore it.';
    const linked=links.length?sub(count(links.length,'matching active unit')+' · '+links.map(unitLabel).join(', ')):'';
    const confirmation=restoring?'':field('Type <strong>'+esc(phrase(op,u))+'</strong> to confirm',
      '<input id="unitConfirmation" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">');
    show(verbs[op]+' entire unit?',describe(u)+linked+sub(reason)+confirmation,
      btn('close','Cancel')+btn('confirmArchive',verbs[op]+' unit',restoring?'undo':op==='remove'?'trash':'archive',
        restoring?'primary':'primary destructive',value));
    if(!restoring){
      const button=$('[data-act=confirmArchive]'),box=$('#unitConfirmation');
      button.disabled=true;
      box.oninput=()=>{button.disabled=box.value!==phrase(op,u)};
    }
  }
  function confirm(value){
    if(draft||draftFailure)return draftBlock();
    const [op,id]=value.split('|'),typed=$('#unitConfirmation')?.value;
    const message={archive:'Unit archived',restore:'Unit restored',remove:'Archived unit removed'}[op];
    return change(d=>move(d,id,op,typed,draft),message,{tab:op==='restore'?'bench':'units',top:true});
  }
  return {move,summary,phrase,list,details,review,confirm};
})();
if(typeof module!=='undefined')module.exports=UnitArchive;
