'use strict';
const Library=(()=>{
  const string=s=>typeof s==='string';
  const id=s=>string(s)&&/^[0-9a-f]{24}$/.test(s);
  const strings=a=>Array.isArray(a)&&a.every(string);
  const media=s=>string(s)&&/^\/api\/photo\/[a-f0-9]{64}$/.test(s);
  const check=ok=>{if(!ok)throw Error('Invalid journal backup. No changes made.')};
  const validMethod=(a,core,draft=false)=>a&&string(a.name)&&(!a.method||core.methods.includes(a.method))&&
    [a.psi,a.nozzleMm].every(v=>v===undefined||a.method==='Airbrush'&&
      (Number.isFinite(v)&&v>0||draft&&string(v)&&v.length<=12))&&
    (a.consistency===undefined||core.adjustable(a.method)&&core.consistencies.includes(a.consistency))&&
    (a.mix===undefined||core.adjustable(a.method)&&string(a.mix)&&a.mix.length<=100)&&
    (a.brushType===undefined||a.method==='Paintbrush'&&core.brushTypes.includes(a.brushType))&&
    (a.brushSize===undefined||string(a.brushSize)&&a.brushSize.length<=24&&a.method==='Paintbrush');
  function validDraft(d,db,core=Desk){
    if(!d||!Array.isArray(d.ids)||!d.ids.length||!d.ids.every(id)||!strings(d.keys)||!strings(d.removed))return false;
    const unit=db.units.find(u=>u.id===d.unit);
    if(d.selection!==undefined&&(!Array.isArray(d.selection)||!d.selection.length||!d.selection.every(i=>unit?.models.some(m=>m.id===i))))return false;
    if(d.variantIds!==undefined&&(!Array.isArray(d.variantIds)||!d.variantIds.length||!d.variantIds.every(i=>d.ids.includes(i))))return false;
    if(d.targets!==undefined&&(!Array.isArray(d.targets)||!d.targets.every(t=>t&&d.keys.includes(t.id)&&Array.isArray(t.ids)&&t.ids.every(i=>d.ids.includes(i)))))return false;
    return !!unit && d.ids.every(i=>unit.models.some(m=>m.id===i)) &&
      [d.title,d.pass,d.part,d.note,d.next].every(string) && (!d.photo||media(d.photo)) &&
      Array.isArray(d.uses)&&d.uses.every(p=>validMethod(p,core,true)&&string(p.pot)&&
        (p.stepIds===undefined||d.keys.length>1&&strings(p.stepIds)&&p.stepIds.every(key=>d.keys.includes(key))));
  }
  function validate(db,core=Desk,archive=false){
    const group=g=>(g.character===undefined||typeof g.character==='boolean')&&
      (g.characterType===undefined||g.character&&string(g.characterType)&&g.characterType.trim()&&g.characterType.length<=36)&&
      ['game','faction','army','tribe'].every(k=>g[k]==null||string(g[k]))&&strings(g.tags||[]);
    check(db&&Array.isArray(db.units)&&Array.isArray(db.pots)&&strings(db.selection));
    if(db.savedChoices!==undefined)check(Array.isArray(db.savedChoices)&&db.savedChoices.every(v=>
      v&&['game','faction','army','tribe','tags'].includes(v.kind)&&string(v.name)&&v.name.trim()&&v.name.length<=80&&
      [v.game,v.army,v.faction].every(s=>string(s)&&s.length<=80)));
    if(db.paintCodes!==undefined)check(db.paintCodes&&typeof db.paintCodes==='object'&&!Array.isArray(db.paintCodes)&&
      Object.entries(db.paintCodes).every(([k,v])=>k&&core.barcode(k)===k&&string(v)&&v.trim()&&v.length<=150));
    check(db.photos&&!Array.isArray(db.photos)&&typeof db.photos==='object'&&Object.entries(db.photos).every(([key,value])=>
      id(key)&&(media(value)||(archive&&string(value)&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(value)))));
    const ids=new Set();
    const register=k=>{check(id(k)&&!ids.has(k));ids.add(k)};
    for(const u of db.units){
      register(u.id);
      if(u.loreName!==undefined)check(string(u.loreName));
      if(u.omittedSteps!==undefined)check(Array.isArray(u.omittedSteps)&&u.omittedSteps.every(id));
      for(const names of [u.parts,u.hiddenParts])if(names!==undefined)check(strings(names)&&names.every(s=>s.trim()));
      if(u.schemes!==undefined)check(Array.isArray(u.schemes)&&u.schemes.every(s=>s&&
        [s.part,s.name].every(value=>string(value)&&value.trim())));
      if(u.barcode)check(core.barcode(u.barcode)===u.barcode);
      check(string(u.name)&&u.type==='blank'&&group(u)&&Array.isArray(u.models)&&u.models.length);
      if(u.formation!==undefined){
        const f=u.formation;
        check(f&&(f.base===undefined||core.bases.includes(f.base)));
        if(f.widths!==undefined)check(core.validWidths(f.widths,u.models.length));
        else check(core.bases.includes(f.base)&&core.stages.slice(core.stages.indexOf('Painted')).includes(f.goal)&&
          Number.isInteger(f.wide)&&f.wide>=1&&f.wide<=50);
      }
      for(const m of u.models){
        register(m.id);
        if(m.specialRole!==undefined)check(string(m.specialRole)&&m.specialRole.trim()&&m.specialRole.length<=36);
        check(group(m)&&[m.name,m.notes,m.stage].every(string)&&m.choices&&typeof m.choices==='object'&&
          !Array.isArray(m.choices)&&Object.values(m.choices).every(string)&&Array.isArray(m.steps));
        for(const s of m.steps){
          if(s.exceptSchemes!==undefined)check(strings(s.exceptSchemes)&&s.exceptSchemes.every(n=>n.trim()));
          check([s.title,s.part,s.detail].every(string)&&id(s.id)&&strings(s.paints)&&core.passes.includes(s.pass));
          if(s.done)check(id(s.done.id)&&[s.done.note,s.done.date,s.done.next].every(string)&&strings(s.done.paints)&&
            (s.done.applications===undefined||Array.isArray(s.done.applications)&&s.done.applications.every(a=>validMethod(a,core)&&a.method&&s.done.paints.includes(a.name)))&&
            (!s.done.applied||strings(s.done.applied))&&(s.done.photo===''||
             (s.done.photo===s.done.id&&Object.hasOwn(db.photos,s.done.id))));
        }
      }
    }
    for(const p of db.pots){
      register(p.id);
      check(string(p.name)&&core.modes.includes(p.status)&&string(p.used)&&string(p.checked));
      if(p.label!==undefined)check(string(p.label)&&p.label.length<=50);
    }
    if(db.units.length)check(core.active(db)&&db.selection.length&&core.group(db).length===db.selection.length&&new Set(db.selection).size===db.selection.length);
    else check(!db.selection.length&&!db.unit);
    return db;
  }

  // The server also enforces this on the reconstructed journal. Photo bodies
  // live separately. Leave headroom for validation within a Worker request.
  const journalLimit=8_000_000;
  const sizeOf=text=>new TextEncoder().encode(text).length;
  const limitMessage='Journal capacity reached. This change was not saved. Keep the form open, copy your new work and export a backup before reducing stored history or increasing capacity.';
  let baseline;
  function journalIndex(db){
    const index={bytes:0};
    for(const field of ['units','pots']){
      index[field]=new Map();
      for(const row of db[field]){
        const text=JSON.stringify(row);
        index[field].set(row.id,text);
        index.bytes+=sizeOf(text);
      }
      index.bytes+=Math.max(0,db[field].length-1);
    }
    index.bytes+=sizeOf(JSON.stringify({...db,units:[],pots:[]}));
    return index;
  }
  function trackJournal(db){baseline=journalIndex(db)}
  function capacityWarning(db){
    const used=baseline?.bytes??sizeOf(JSON.stringify(db));
    return used<journalLimit*.8?'':'Journal '+Math.floor(100*used/journalLimit)+'% full. Export a backup and plan more capacity before large imports. Photos are stored separately.';
  }
  // A delta contains the complete ordering, replacing unchanged records with
  // their IDs. Omissions represent deletions. Never diff a mutated view of db.
  function journalWrite(db,rev,clear){
    const index=journalIndex(db);
    if(index.bytes>journalLimit)throw Object.assign(Error(limitMessage),{status:413});
    if(!baseline||index.bytes<256_000)return {index,body:{db,rev,clear}};
    const delta={...db};
    for(const field of ['units','pots']){
      delta[field]=db[field].map(row=>baseline[field].get(row.id)===index[field].get(row.id)?row.id:row);
    }
    return {index,body:{delta,rev,clear}};
  }
  async function saveJournal(db,rev,clear){
    const {index,body}=journalWrite(db,rev,clear);
    const result=await api('journal','PUT',body);
    baseline=index;
    return result;
  }
  function applyDelta(before,delta){
    const result={...delta};
    for(const field of ['units','pots']){
      const refs=new Map(before[field].map(row=>[row.id,row]));
      result[field]=delta[field].map(row=>string(row)?refs.get(row):row);
    }
    return result;
  }
  async function api(path,method='GET',body){
    const headers={'X-Journal':'1'};
    if(body&&typeof body!=='string'&&!(body instanceof Blob)){
      body=JSON.stringify(body);
      headers['Content-Type']='application/json';
    }
    let res;
    try {
      res=await fetch('/api/'+path,{method,body,headers,credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(30000)});
    } catch {throw Error('Unable to reach the journal. Check your connection and try again.')}
    if(res.status===204)return null;
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data) {
      const e=Error(data?.error||'Journal unavailable. Try again shortly.');
      e.status=res.status;
      throw e;
    }
    return data;
  }
  async function upload(blob){return (await api('photo','POST',blob)).url}
  async function photo(file){
    if(!file.type.startsWith('image/')||file.size>18*1024*1024)throw Error('Choose a photo up to 18 MB.');
    const src=URL.createObjectURL(file);
    const image=new Image();
    try{
      image.src=src;
      await image.decode().catch(()=>{throw Error('This browser cannot open that photo. Try a JPEG or PNG.')});
      const canvas=document.createElement('canvas');
      for(const size of [1600,1200,900]){
        const factor=Math.min(1,size/Math.max(image.naturalWidth,image.naturalHeight));
        canvas.width=Math.max(1,Math.round(factor*image.naturalWidth));
        canvas.height=Math.max(1,Math.round(factor*image.naturalHeight));
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.83));
        if(blob&&blob.size<=1200000)return await upload(blob);
      }
      throw Error('Choose a smaller photo.');
    }finally{URL.revokeObjectURL(src)}
  }
  async function archive(db){
    const copy=structuredClone(db);
    for(const [k,url] of Object.entries(copy.photos)){
      if(!media(url))throw Error('Invalid photo address.');
      const res=await fetch(url,{credentials:'same-origin'});
      if(!res.ok)throw Error('Photo unavailable. Backup stopped.');
      const blob=await res.blob();
      copy.photos[k]=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(Error('Photo could not be saved.'));
        reader.readAsDataURL(blob);
      });
    }
    return copy;
  }
  async function restoreMedia(copy){
    for(const [k,url] of Object.entries(copy.photos)){
      if(media(url))continue;
      if(!url.startsWith('data:image/jpeg;base64,'))throw Error('Invalid image in the backup.');
      copy.photos[k]=await upload(await (await fetch(url)).blob());
    }
    return copy;
  }
  return {api,validate,media,validDraft,archive,restoreMedia,photo,
    trackJournal,saveJournal,capacityWarning,applyDelta,journalLimit,limitMessage};
})();
if(typeof module!=='undefined')module.exports=Library;
