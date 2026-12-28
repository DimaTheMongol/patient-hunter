'use strict';
const Choices=(()=>{
  const R=Ranges;
  const modal=document.createElement('dialog');
  modal.id='chooser';document.body.append(modal);
  let fields,parent,items,options,kind,recent;
  // Track only defaults we supplied in this form. A removed and re-added tag is intentional.
  const automatic=new Set(),removed=new Set();
  let manualTribe,linkedKit,suggested=[],selectedKit='';
  const kitKey=(name,group)=>[name,group.game,group.army].map(R.key).join('|');
  const changedKit=()=>fields.barcode&&linkedKit&&kitKey($('#name').value,fields)!==linkedKit;
  const labels={game:'Game',army:'Army',faction:'Faction',tribe:'Tribe',tags:'Tags'};
  const tagLabel=t=>'#'+esc(t.trim().replace(/^#+/,''));
  const inheritedTag=t=>parent.tags?.some(n=>R.key(n)===R.key(t));
  const value=k=>fields[k]||parent[k]||'';
  const label=k=>k==='tribe'?R.tribes.get(value('army'))?.[0]||'Tribe':labels[k];
  const scope=()=>({game:value('game'),army:value('army'),faction:value('faction')});
  const saved=k=>R.savedFor(db,k,scope());
  const noun=()=>kind==='tags'?'tag':label(kind).toLowerCase();
  const records=()=>db.units.slice().reverse().flatMap(u=>[u,...u.models.map(m=>C.groupsOf(u,m))]);
  const matchesGame=a=>!value('game')||a.game===value('game');
  const matchesArmy=a=>!value('army')||a.army===value('army');
  function form(data={},base={}){
    parent=base;
    const seen=new Set();
    recent=data.id?[]:records().filter(a=>{
      const key=[a.game,a.faction,a.army,a.tribe].map(R.key).join('/');
      if(!a.army||seen.has(key))return false;
      seen.add(key);return true;
    }).slice(0,3);
    fields={game:data.game||'',army:data.army||'',faction:data.faction||'',tribe:data.tribe||'',tags:[...(data.tags||[])],barcode:data.barcode||''};
    automatic.clear();removed.clear();manualTribe=!!fields.tribe;suggested=[];selectedKit='';
    linkedKit=fields.barcode?kitKey(data.name,fields):'';
    // Saved units predate form tracking. Only infer defaults for an exact catalogue match.
    if(data.name&&!parent.id){
      const original=R.suggest({units:[]},data.name,Products).find(x=>kitKey(x.name,x)===kitKey(data.name,fields));
      for(const t of original?.tags||[])if(fields.tags.some(n=>R.key(n)===R.key(t)))automatic.add(R.key(t));
    }
    return '<div id="organisation">'+contents()+'</div>';
  }
  function contents(){
    const inherited=(parent.tags||[]).map(t=>'<span class="chip inherited">'+tagLabel(t)+'</span>').join('');
    const tags=fields.tags.map((t,i)=>btn('dropTag',tagLabel(t)+icon('close',14),'','chip selected',i,'Remove '+t)).join('');
    const available=R.unique(saved('tags').map(t=>t.name).concat(records().filter(matchesArmy).flatMap(a=>a.tags||[]),R.tags)).filter(t=>
      ![...fields.tags,...(parent.tags||[])].some(n=>R.key(n)===R.key(t))).slice(0,5);
    const chiplist=available.map(t=>btn('quickTag',tagLabel(t),'plus','chip',t)).join('');
    const props=['army','game','faction','tribe'].map(k=>{
      const title=label(k);
      const text=fields[k]||parent[k]||(k==='army'?'Choose army':'Optional');
      const source=!fields[k]&&parent[k]?'<small>From unit</small>':'';
      return '<div class="pickField"><span>'+esc(title)+source+'</span>'+
        btn('chooseGroup','<span>'+esc(text)+'</span>'+icon('down',16),'','pickValue'+(fields[k]?' chosen':''),k,title+' · '+text)+'</div>';
    }).join('');
    const reuse=fields.army?[]:recent.filter(a=>matchesGame(a)&&(!fields.faction||a.faction===fields.faction));
    const shortcuts=reuse.map(a=>btn('reuseGroup',esc([a.army,a.tribe].filter(Boolean).join(' · ')),'','chip',recent.indexOf(a))).join('');
    const names=R.unique(saved('tribe').map(a=>a.name).concat(records().filter(a=>
      matchesGame(a)&&R.key(a.army)===R.key(value('army'))).map(a=>a.tribe)));
    const quick=names.filter(t=>R.key(t)!==R.key(value('tribe'))).slice(0,4)
      .map(t=>btn('quickTribe',esc(t),'','chip',t)).join('');
    return (fields.barcode?'<div class="scanMark">'+icon('barcode')+esc(fields.barcode)+btn('clearKit','Unlink')+'</div>':'')+
      (shortcuts?'<div class="chips recentGroups"><small>Recent</small>'+shortcuts+'</div>':'')+
      '<div class="orgFields">'+props+'</div>'+
      (quick?'<div class="chips savedGroups"><small>Saved '+esc(label('tribe').toLowerCase())+'s</small>'+quick+'</div>':'')+
      '<div class="sectionhead tagsTitle"><b>Tags</b>'+btn('chooseGroup','All tags','plus','plain','tags')+'</div>'+
      (inherited?'<div class="tagGroup inheritedTags"><small>From unit</small><div class="chips">'+inherited+'</div></div>':'')+
      (tags?'<div class="tagGroup ownTags"><small>'+(parent.id?'This model':'This unit')+'</small><div class="chips">'+tags+'</div></div>':'')+
      (chiplist?'<div class="tagGroup"><small>Suggested</small><div class="chips">'+chiplist+'</div></div>':'');
  }
  function draw(){
    if(changedKit())fields.barcode='';
    baseHint();
    $('#organisation').innerHTML=contents();
    refreshCharacterTypes(value('game'));
  }
  function read(){
    const copy=structuredClone(fields);
    if(!copy.barcode||changedKit())delete copy.barcode;
    return copy;
  }
  function reuse(i){
    manualTribe=true;
    for(const k of ['game','faction','army','tribe'])fields[k]=recent[i][k]||'';
    draw();
  }
  function tag(t){
    automatic.delete(R.key(t));removed.delete(R.key(t));
    fields.tags=R.unique([...fields.tags,t]);draw();
  }
  function drop(i){
    const [t]=fields.tags.splice(i,1);
    removed.add(R.key(t));automatic.delete(R.key(t));draw();
  }
  function apply(k,name,info){
    if(k==='tags'){
      const at=fields.tags.findIndex(t=>R.key(t)===R.key(name));
      if(at===-1)tag(name);else drop(at);
      return;
    }
    const before=value(k);
    if(k==='tribe')manualTribe=true;
    if(['game','army','faction'].includes(k)&&before!==name)manualTribe=false;
    fields[k]=name;
    if(k==='army'){
      if(value(k)!==before)fields.tribe='';
      if(info){fields.faction=info.faction||'';fields.game=info.game||''}
      else if(!name&&parent.army){fields.game=fields.faction=''}
    }
    if(k==='game'&&value(k)!==before){fields.army=fields.faction=fields.tribe=''}
    if(k==='faction'){
      if(info?.game)fields.game=info.game;
      if(value('army')&&name&&value(k)!==before){fields.army=fields.tribe=''}
    }
    draw();
  }
  function build(k){
    const old=records(),seen=new Set(),all=[];
    function push(name,info,note){
      if(!name)return;
      const id=R.key(name)+((k==='army'||k==='faction')?'|'+(info?.game||''):'');
      if(seen.has(id))return;
      seen.add(id);
      all.push({name,info,note});
    }
    if(k==='tags'){
      for(const t of fields.tags)push(t,null,'Selected');
    }
    for(const a of saved(k)){
      push(a.name,a,['Saved',k==='tribe'&&a.army,k==='army'&&a.faction,a.game].filter(Boolean).join(' · '));
    }
    for(const a of old){
      if(k==='tribe'&&(!matchesGame(a)||R.key(a.army)!==R.key(value('army'))))continue;
      if(['army','faction'].includes(k)&&!matchesGame(a))continue;
      for(const t of k==='tags'?a.tags||[]:[a[k]])push(t,a,['Saved',k==='army'&&a.faction,['army','faction'].includes(k)&&a.game].filter(Boolean).join(' · '));
    }
    if(k==='army'||k==='faction'){
      for(const a of R.armies.filter(matchesGame).sort((a,b)=>Number(b.faction===value('faction'))-Number(a.faction===value('faction')))){
        push(a[k],a,k==='army'?a.faction+' · '+a.game:a.game);
      }
    }else{
      const list=k==='tribe'?R.tribes.get(value('army'))?.slice(1)||[]:k==='game'?R.games:R.tags;
      for(const t of list)push(t,null,k==='tribe'?value('army'):'');
    }
    return all;
  }
  let adding=false,saving=false;
  function filter(){
    const q=$('#pickSearch').value.trim().replace(/^#+/,'').replace(/\s+/g,' '),k=kind;
    const official=k==='army'&&R.armyInfo(q,value('game'))?.army;
    const exact=options.find(o=>R.key(o.name)===R.key(q)||official===o.name);
    const close=options.filter(o=>R.near(q,o.name)&&!R.match(o.name,q));
    items=options.filter(o=>R.match(o.name,q)||R.key(o.note).includes(R.key(q))).concat(close);
    items=[...new Set(items)];
    if(exact)items=[exact,...items.filter(o=>o!==exact)];
    const canAdd=q&&!exact&&R.key(q)&&!(k==='tags'&&/[,;]/.test(q));
    $('#pickFeedback').textContent='';
    const addButton=$('#addChoice');
    addButton.hidden=!!q||adding;
    const action=$('#saveChoice');
    action.hidden=!adding&&!canAdd;
    action.disabled=!canAdd&&!exact;
    action.innerHTML=icon(exact||adding?'check':'plus')+esc(exact?'Use '+exact.name:adding?'Save '+noun():'Add “'+q+'”');
    action.classList.toggle('custom',!!canAdd);
    $('#pickHint').hidden=!adding&&!canAdd;
    if(adding)items=items.filter(o=>q&&(o===exact||R.near(o.name,q)||R.match(o.name,q))).slice(0,4);
    let html=items.map(({name,note},i)=>{
      const selected=k==='tags'?fields.tags.some(t=>R.key(t)===R.key(name)):fields[k]===name;
      if(k==='tags'&&inheritedTag(name)&&!selected)return '<button type="button" class="pickOption" disabled><span class="grow"><strong>'+tagLabel(name)+'</strong><small>From unit</small></span>'+icon('check')+'</button>';
      return '<button type="button" class="pickOption" data-index="'+i+'" aria-pressed="'+selected+'"><span class="grow"><strong>'+(k==='tags'?tagLabel(name):esc(name))+'</strong>'+
        (note?'<small>'+esc(note)+'</small>':'')+'</span>'+(selected?icon('check'):icon(k==='tags'?'plus':'next'))+'</button>';
    }).join('');
    $('#pickList').innerHTML=html||(adding||canAdd?'':sub(k==='tags'?'Enter one tag at a time.':'Enter a name to add your own.'));
    $('#pickList').scrollTop=0;
    action.onclick=()=>select(exact||{name:q,custom:true});
  }
  function choose(k){
    kind=k;options=build(k);adding=false;
    const where=k==='tribe'&&value('army')?' for '+value('army'):'';
    modal.innerHTML='<div class="dialoghead"><h2 tabindex="-1" autofocus>'+esc(label(k))+'</h2><button class="round" data-dismiss aria-label="Close choices">'+icon('close')+'</button></div>'+
      '<div class="pickBody"><input id="pickSearch" type="search" maxlength="80" autocomplete="off" aria-label="Search or add" placeholder="Search '+esc(label(k).toLowerCase())+'…">'+
      '<button class="secondary" id="addChoice">'+icon('plus')+'Add new '+esc(noun())+'</button>'+
      '<p id="pickHint" class="tip">Saved immediately'+esc(where)+', even if you close this form. Visible in the public journal.</p>'+
      '<button class="primary" id="saveChoice"></button><div id="pickFeedback" role="alert"></div><div id="pickList"></div></div>'+
      '<div class="foot">'+(k==='tags'?'<button class="primary" data-dismiss>Done</button>':'<button class="plain" data-clear>'+esc(parent[k]?'Use '+parent[k]:'Clear selection')+'</button>')+'</div>';
    const input=$('#pickSearch');
    input.oninput=filter;
    input.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing){
        e.preventDefault();
        const save=$('#saveChoice');
        if(!save.hidden&&!save.disabled)save.click();
        else if(!adding&&input.value.trim())$('#pickList [data-index]')?.click();
      }
    };
    $('#addChoice').onclick=()=>{
      adding=true;input.placeholder='New '+noun()+' name';input.setAttribute('aria-label',input.placeholder);
      modal.querySelector('h2').textContent='Add new '+noun();
      modal.querySelector('.foot').innerHTML='<button class="plain" data-back>'+icon('back')+'Back to choices</button>';
      filter();input.focus();
    };
    filter();if(!modal.open)modal.showModal();
  }
  async function select(o){
    if(!o||saving||progress||!editor)return;
    if(kind==='tags'&&inheritedTag(o.name)&&!fields.tags.some(t=>R.key(t)===R.key(o.name)))return;
    const wasAdding=adding;
    if(o.custom){
      const save=$('#saveChoice'),input=$('#pickSearch');
      saving=true;save.disabled=true;input.readOnly=true;save.textContent='Saving…';
      try{
        await change(d=>{o.info=R.rememberChoice(d,kind,o.name,scope())},'',{keepForm:true});
        o.name=o.info.name;
      }catch(e){
        $('#pickFeedback').textContent=e.message;
        save.disabled=false;save.textContent='Try again';
        return;
      }finally{saving=false;input.readOnly=false}
    }
    apply(kind,o.name,o.info);
    if(kind!=='tags')return modal.close();
    if(wasAdding)return choose(kind);
    $('#pickSearch').value='';options=build(kind);filter();
  }
  modal.oncancel=e=>{if(saving)e.preventDefault()};
  modal.onclick=e=>{
    const b=e.target.closest('button');
    if(!b||saving)return;
    if(b.hasAttribute('data-dismiss'))return modal.close();
    if(b.hasAttribute('data-back'))return choose(kind);
    if(b.hasAttribute('data-clear')){apply(kind,'');modal.close();return}
    if(b.hasAttribute('data-index'))select(items[Number(b.dataset.index)]);
  };
  function baseHint(){
    const select=$('#unitBase');
    if(!select||!$('#name'))return;
    const item={...fields,name:$('#name').value};
    const hint=C.matchingBase(db,item)||R.suggestedBase(item);
    select.options[0].textContent='Auto · '+(hint||'match product or game');
  }
  function suggest(){
    baseHint();
    if(changedKit())draw();
    suggested=Ranges.suggest(db,$('#name').value,Products);
    $('#unitSuggestions').innerHTML=suggested.map((item,i)=>btn('unitPick',
      '<span><strong>'+esc(item.name)+'</strong><small>'+esc([item.army,item.game,item.tribe,R.suggestedBase(item)].filter(Boolean).join(' · '))+'</small></span>'+icon('next'),'','pickOption',i)).join('');
  }
  function useUnit(item,code=''){
    if(code&&!item&&selectedKit){
      // A second box with an unknown code must not silently acquire the previous kit's details.
      if(R.key($('#name').value)===R.key(selectedKit))$('#name').value='';
      fields.tags=fields.tags.filter(t=>!automatic.has(R.key(t)));
      automatic.clear();
      fields.army=fields.game=fields.faction=fields.tribe='';
      selectedKit='';manualTribe=false;
    }
    if(code){
      fields.barcode=code;
      linkedKit=item?kitKey(item.name,item):'';
    }
    if(item){
      selectedKit=$('#name').value=item.name;
      const sameArmy=['game','army'].every(k=>R.key(item[k])===R.key(fields[k]));
      if(!sameArmy)manualTribe=false;
      if(!manualTribe)fields.tribe=item.tribe||'';
      for(const k of ['army','game','faction'])fields[k]=item[k]||'';
      const manual=fields.tags.filter(t=>!automatic.has(R.key(t)));
      const additions=R.unique(item.tags||[]).filter(t=>!removed.has(R.key(t))&&!manual.some(n=>R.key(n)===R.key(t)));
      automatic.clear();
      for(const t of additions)automatic.add(R.key(t));
      fields.tags=[...manual,...additions];
      // A previously unknown barcode can be matched once to the chosen kit.
      if(fields.barcode&&!linkedKit)linkedKit=kitKey(item.name,item);
    }
    $('#unitSuggestions').innerHTML='';draw();
  }
  function kit(code){
    const info=R.unitCode(db,code,Products);
    useUnit(info,code);
    if(!info){
      $('#unitSuggestions').innerHTML=sub('New kit. Enter its name and army once to remember this code.');
      $('#name').focus();
    }
  }
  return {form,read,choose,tag,tagLabel,drop,suggest,kit,reuse,quickTribe:name=>apply('tribe',name),unlink:()=>{fields.barcode='';draw()},select:i=>useUnit(suggested[i])};
})();
