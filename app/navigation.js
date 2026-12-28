'use strict';
// The address describes the visible section. Other sections retain their own
// last view in this history entry, without writing to the shared journal.
const Navigation=(()=>{
  const paths={home:'/',bench:'/workbench',units:'/collection',rack:'/paint-rack'};
  const rackKeys=['colour','maker','type'];
  const positions={};
  function link(key){
    const q=new URLSearchParams();
    const set=(key,value)=>{if(value)q.set(key,value)};
    if(key==='home')JournalSearch.write(q);
    else if(key==='bench'&&unit()){
      set('unit',db.unit);
      if(db.selection.length!==unit().models.length)set('models',db.selection.join(','));
      set('stage',phase.toLowerCase());
    }else if(key==='units'){
      if(!Formation.active())set('view','list');
      Formation.write(q);
      set('q',collectionQuery);
      for(const k of groupFields)set(k,facets[k]);
    }else if(key==='rack'){
      set('q',search);
      for(const k of rackKeys)set(k,rackFilters[k]);
      if(filter!=='All stock')set('stock',filter);
      if(rackSort!=='colour')set('sort',rackSort);
      for(const type of closedGroups)q.append('closed',type);
    }
    return paths[key]+(q.toString()?'?'+q:'');
  }
  function read(key,q){
    const text=k=>q.get(k)||'';
    if(key==='home')JournalSearch.read(q);
    else if(key==='units'){
      Formation.switchTo(text('view'));
      Formation.restore(q);
      collectionQuery=text('q');
      facets={};
      for(const k of groupFields)if(text(k)){
        const match=groupOptions(k).find(name=>k==='tag'?name.toLowerCase()===text(k).toLowerCase():name===text(k));
        if(match)facets[k]=match;
      }
    }else if(key==='rack'){
      search=text('q');
      rackSort=Object.hasOwn(C.rackOrders,text('sort'))?text('sort'):'colour';
      closedGroups=new Set(q.getAll('closed'));
      rackFilters={};
      for(const k of rackKeys)if(text(k))rackFilters[k]=text(k);
      const stock=C.condition(text('stock'));
      filter=['Restock','Ready','Missing',...C.modes].includes(stock)?stock:'';
    }else if(key==='bench'){
      const u=db.units.find(item=>item.id===text('unit'));
      if(u&&!draft){
        const ids=text('models').split(',').filter(id=>u.models.some(m=>m.id===id));
        C.focus(db,u,ids.length?ids:undefined);
      }
      const stage=C.passes.find(s=>s.toLowerCase()===text('stage'));
      phase=draft&&draft.unit!==text('unit')?draft.pass:stage||draft?.pass||'Priming';
    }
  }
  function restore(initial=false){
    tab=Object.keys(paths).find(k=>paths[k]===location.pathname.replace(/\/$/,''))||'home';
    if(initial){
      for(const key of Object.keys(paths)){
        const saved=history.state?.pages?.[key];
        if(key!==tab&&saved)read(key,new URL(saved,location.origin).searchParams);
      }
    }
    read(tab,new URLSearchParams(location.search));
    const y=history.state?.y||0;
    render();
    window.scrollTo(0,y);
  }
  function rememberPosition(){
    if(!db)return;
    positions[tab]=scrollY;
    if(history.state?.pages?.[tab]===location.pathname+location.search&&history.state.y!==scrollY)
      history.replaceState({...history.state,y:scrollY},'');
  }
  function visit(key){
    if(key===tab)return;
    positions[tab]=scrollY;
    tab=key;
    render(true,true);
    if(positions[key])window.scrollTo(0,positions[key]);
  }
  function sync(push=false,top=false){
    const pages=Object.fromEntries(Object.keys(paths).map(k=>[k,link(k)]));
    const url=pages[tab],changed=url!==location.pathname+location.search;
    if(push&&changed){
      history.replaceState({...history.state,y:scrollY},'');
      history.pushState({pages,y:top?0:scrollY},'',url);
    }else if(changed||!history.state?.pages||Object.keys(paths).some(k=>pages[k]!==history.state.pages[k])){
      history.replaceState({pages,y:top?0:scrollY},'',url);
    }
    for(const a of header.querySelectorAll('a[data-act=tab]')){
      const selected=a.dataset.v===tab;
      a.setAttribute('href',pages[a.dataset.v]);
      if(a.closest('nav')){
        a.classList.toggle('selected',selected);
        if(selected)a.setAttribute('aria-current','page');
        else a.removeAttribute('aria-current');
      }
    }
    document.title=[navs.find(n=>n[0]===tab)[1],tab==='bench'&&unit()?phase:'','Patient Hunter'].filter(Boolean).join(' · ');
  }
  history.scrollRestoration='manual';
  window.addEventListener('scrollend',rememberPosition);
  window.addEventListener('pagehide',rememberPosition);
  window.addEventListener('popstate',()=>{
    if(!db)return;
    // Prevent changing models underneath an open form or an outstanding save.
    if(progress||photoReading||$('dialog[open]')){
      sync(true);
      if(!progress&&!photoReading){
        const dialog=$('#scanner[open]')||$('#chooser[open]')||$('dialog[open]');
        dialog.dispatchEvent(new Event('cancel',{cancelable:true}));
      }
      return;
    }
    restore();
  });
  return {sync,restore,visit};
})();
