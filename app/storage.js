'use strict';
// Each library and its photographs stay in the current browser profile.
// Optimistic checks protect against a second open copy of the app.
const Library=(()=>{
  let conn;
  const open=()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('patient-hunter-trial',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('journal');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{conn=request.result; resolve()};
  });
  const read=key=>new Promise((resolve,reject)=>{
    const r=conn.transaction('journal').objectStore('journal').get(key);
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
  // A draft edit must not re-save every earlier photograph.
  function saveDraft(key, draft) {
    return new Promise((resolve,reject)=>{
      const t=conn.transaction('journal','readwrite');
      t.oncomplete=()=>resolve();
      t.onabort=()=>reject(t.error||Error('Could not save this draft.'));
      t.objectStore('journal').put(draft,key+'-draft');
    });
  }
  function write(key, data, expected, extras={}) {
    return new Promise((resolve,reject)=>{
      const t=conn.transaction('journal','readwrite'), s=t.objectStore('journal');
      t.oncomplete=()=>resolve();
      t.onabort=()=>reject(t.error||Error('This journal changed in another tab. Reopen it before saving.'));
      const r=s.get(key);
      r.onsuccess=()=>{
        if((r.result?.rev||0)!==expected) { t.abort();return }
        s.put(data,key);
        for(const [k,v] of Object.entries(extras)) {
          if(v==null) s.delete(k);
          else s.put(v,k);
        }
      };
    });
  }
  function validate(db){
    const str=s=>typeof s==='string';
    const id=s=>str(s)&&/^[0-9a-f]{24}$/.test(s);
    const strings=a=>Array.isArray(a)&&a.every(str);
    const validData=s=>str(s)&&/^data:image\/(png|jpeg|jpg|webp|gif|heic|heif);base64,[a-z0-9+/=]+$/i.test(s);
    const check=condition=>{if(!condition)throw Error('Invalid journal backup. No changes made.')};
    check(db&&Array.isArray(db.units)&&Array.isArray(db.pots)&&strings(db.selection));
    check(db.photos && Object.entries(db.photos).every(([key,data])=>id(key)&&validData(data)));
    const ids=new Set();
    const register=k=>{check(id(k)&&!ids.has(k));ids.add(k)};
    for (const u of db.units) {
      register(u.id);
      check(str(u.name)&&['ork','wolf','blank'].includes(u.type)&&Array.isArray(u.models)&&u.models.length);
      for(const m of u.models) {
        register(m.id);
        check([m.name,m.notes,m.stage].every(str)&&m.choices&&Array.isArray(m.steps));
        for(const [k,v] of Object.entries(m.choices)) check(Object.hasOwn(Desk.finishes,k)&&Object.hasOwn(Desk.finishes[k],v));
        for(const s of m.steps){
          check([s.title,s.part,s.id,s.detail].every(str)&&strings(s.paints));
          if(s.done) check(id(s.done.id)&&str(s.done.note)&&str(s.done.date)&&str(s.done.next)&&strings(s.done.paints)&&(!s.done.applied||strings(s.done.applied))&&
            (s.done.photo===''||(s.done.photo===s.done.id&&Object.hasOwn(db.photos,s.done.id))));
        }
      }
    }
    for (const p of db.pots) {
      register(p.id);
      check(str(p.name)&&Desk.modes.includes(p.status)&&str(p.used)&&str(p.checked));
    }
    if(db.units.length)check(Desk.active(db)&&db.selection.length&&Desk.group(db).length===db.selection.length&&new Set(db.selection).size===db.selection.length);
    return db;
  }
  return {open,read,write,saveDraft,validate};
})();
if(typeof module!=='undefined')module.exports=Library;
