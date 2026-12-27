import { DurableObject } from 'cloudflare:workers';
import Desk from '../../app/core.js';
import Library from '../../app/storage.js';

const defaults = {'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff'};
const reply=(obj,status=200,extra={})=> Response.json(obj,{status,headers:{...defaults,...extra}});
const fail=(msg,status=400)=>reply({error:msg},status);
const bytes = str => new TextEncoder().encode(str);
const hex = buffer => Array.from(new Uint8Array(buffer),b=>b.toString(16).padStart(2,'0')).join('');
const digest=async raw=>hex(await crypto.subtle.digest('SHA-256',raw));
const cookie='__Host-ph-owner';
const month=30*86400;
const maxState=4_000_000;
const maxPhoto=1_200_000;
const same=(a,b)=>a.length===b.length && crypto.subtle.timingSafeEqual(a,b);
async function signature(key,expiry) {
  const k=await crypto.subtle.importKey('raw',bytes(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',k,bytes('patient-hunter/'+expiry)));
}
async function authorised(request,key){
  const value=(request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookie+'='));
  if(!key||!value)return false;
  const [expiry,sig]=value.slice(cookie.length+1).split('.');
  if(!/^\d{10}$/.test(expiry)||Number(expiry)<=Date.now()/1000||!sig)return false;
  return same(bytes(sig),bytes(await signature(key,expiry)));
}
async function handle(request,env) {
  const url=new URL(request.url),path=url.pathname;
  if(/^\/(workbench|collection|paint-rack)\/?$/.test(path)&&['GET','HEAD'].includes(request.method)){
    return env.ASSETS.fetch(new Request(url.origin+'/',request));
  }
  if(!path.startsWith('/api/'))return env.ASSETS.fetch(request);
  const method=request.method;
  if(method!=='GET' && (request.headers.get('Origin')!==url.origin || request.headers.get('X-Journal')!=='1'))
    return fail('Open the journal in its own window.',403);
  const key=env.OWNER_CODE;
  if(path==='/api/session' && ['POST','DELETE'].includes(method)){
    const login=method==='POST';
    let value='';
    if(login){
      if(!key || key.length<20)return fail('Owner access is not set up.',503);
      if(Number(request.headers.get('content-length'))>250)return fail('Check the owner code.',401);
      if(!same(bytes((await request.text()).trim()),bytes(key)))return fail('Check the owner code.',401);
      const expiry=Math.floor(Date.now()/1000)+month*6;
      value=expiry+'.'+await signature(key,expiry);
    }
    return reply({editor:login},200,{'Set-Cookie':cookie+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(login?month*6:0)});
  }
  const editor=await authorised(request,key);
  if(!editor && (method!=='GET'||(path!=='/api/journal'&&!path.startsWith('/api/photo/'))))return fail('Unlock editing first.',403);
  const stub=env.JOURNAL.getByName('patient-hunter-v1');
  const routed=new Request(request);
  routed.headers.set('X-Journal-Access',editor?'edit':'read');
  return stub.fetch(routed);
}
export default {
  async fetch(req,env){
    try{return await handle(req,env)}
    catch{return fail('The journal service is unavailable. Try again shortly.',503)}
  }
};

export class Journal extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.sql=ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS current (id INTEGER PRIMARY KEY, rev INTEGER, data TEXT, draft TEXT);
      CREATE TABLE IF NOT EXISTS snapshots (rev INTEGER PRIMARY KEY, at TEXT, data TEXT);
      CREATE TABLE IF NOT EXISTS photos (hash TEXT PRIMARY KEY, body BLOB, published INTEGER DEFAULT 0, created INTEGER);
    `);
    this.sql.exec('INSERT OR IGNORE INTO current VALUES(1,0,?,NULL)',JSON.stringify(Desk.fresh()));
  }
  first(query,...params){return this.sql.exec(query,...params).toArray()[0]}
  async fetch(req){
    const url=new URL(req.url),p=url.pathname,method=req.method,edit=req.headers.get('X-Journal-Access')==='edit';
    if(method==='GET' && p==='/api/journal'){
      const {rev}=this.first('SELECT rev FROM current WHERE id=1');
      if(url.searchParams.get('since')===String(rev) && url.searchParams.get('editor')===String(edit))
        return new Response(null,{status:204,headers:defaults});
      const row=this.first('SELECT data,draft FROM current WHERE id=1');
      const db=JSON.parse(row.data);
      db.rev=rev;
      return reply({db,editor:edit,draft:edit&&row.draft?JSON.parse(row.draft):null});
    }
    if(method==='GET' && /^\/api\/photo\/[a-f0-9]{64}$/.test(p)){
      const row=this.first('SELECT body FROM photos WHERE hash=? AND (?=1 OR (published=1 AND instr((SELECT data FROM current WHERE id=1),hash)>0))',p.slice(11),Number(edit));
      if(!row)return fail('Photo unavailable.',404);
      return new Response(row.body,{headers:{...defaults,'Content-Type':'image/jpeg'}});
    }
    if(!edit)return fail('Unlock editing first.',403);
    if(method==='POST' && p==='/api/photo'){
      if(Number(req.headers.get('content-length'))>maxPhoto)return fail('Photo is too large.',413);
      const raw=await req.arrayBuffer();
      const b=new Uint8Array(raw);
      if(b.length>maxPhoto||b.length<4||b[0]!==255||b[1]!==216||b[2]!==255)return fail('Use a JPEG photo.');
      const hash=await digest(raw);
      this.sql.exec('INSERT OR IGNORE INTO photos(hash,body,created) VALUES(?,?,?)',hash,raw,Date.now());
      this.sql.exec('DELETE FROM photos WHERE published=0 AND created<? AND hash!=? AND instr(COALESCE((SELECT draft FROM current),\'\'),hash)=0',Date.now()-86400000,hash);
      return reply({url:'/api/photo/'+hash});
    }
    if(method==='GET' && p==='/api/backups'){
      return reply(this.sql.exec('SELECT rev,at FROM snapshots ORDER BY rev DESC').toArray());
    }
    if(method==='GET' && /^\/api\/backups\/\d+$/.test(p)){
      const row=this.first('SELECT data FROM snapshots WHERE rev=?',Number(p.split('/').pop()));
      return row?reply(JSON.parse(row.data)):fail('That restore point expired.',404);
    }
    if(method!=='PUT'||!['/api/journal','/api/draft'].includes(p))return fail('Unknown journal operation.',404);
    if(Number(req.headers.get('content-length'))>maxState)return fail('Journal is too large. Export a backup.',413);
    const raw=await req.text();
    if(bytes(raw).length>maxState)return fail('Journal is too large. Export a backup.',413);
    let payload;
    try {payload=JSON.parse(raw)} catch {return fail('Invalid entry.')}
    if(!payload || !Number.isSafeInteger(payload.rev))return fail('Missing revision.');
    // No awaits in the read, compare and commit sequence.
    const row=this.first('SELECT rev,data,draft FROM current WHERE id=1');
    if(payload.rev!==row.rev)return fail('Another device saved a change. Reload to see it before editing again.',409);
    const rev=row.rev+1;
    if(p==='/api/draft'){
      if(payload.draft!==null && !Library.validDraft(payload.draft,JSON.parse(row.data),Desk))return fail('Invalid draft.');
      if(payload.draft?.photo&&!this.first('SELECT hash FROM photos WHERE hash=?',payload.draft.photo.slice(11)))return fail('Attach the draft photo again.');
      this.sql.exec('UPDATE current SET rev=?, draft=? WHERE id=1',rev,payload.draft?JSON.stringify(payload.draft):null);
      return reply({rev});
    }
    const db=payload.db;
    try{Library.validate(db,Desk)}catch{return fail('Invalid journal. Nothing was changed.')}
    const prev=JSON.parse(row.data),publish=[];
    for(const [id,url] of Object.entries(db.photos)){
      if(!Library.media(url))return fail('An image needs to be uploaded.');
      if(prev.photos[id]===url)continue;
      const hash=url.slice(11);
      if(!this.first('SELECT hash FROM photos WHERE hash=?',hash))return fail('A photo is missing. Please attach it again.');
      publish.push(hash);
    }
    db.rev=rev;
    const draft=payload.clear?null:row.draft;
    if(draft&&!Library.validDraft(JSON.parse(draft),db,Desk))return fail('Finish or discard the draft first.',409);
    this.ctx.storage.transactionSync(()=>{
      this.sql.exec('INSERT INTO snapshots VALUES (?,?,?)',row.rev,new Date().toISOString(),row.data);
      this.sql.exec('DELETE FROM snapshots WHERE rev IN (SELECT rev FROM snapshots ORDER BY rev DESC LIMIT -1 OFFSET 20)');
      for(const hash of publish)this.sql.exec('UPDATE photos SET published=1 WHERE hash=?',hash);
      this.sql.exec('UPDATE current SET rev=?, data=?, draft=? WHERE id=1',rev,JSON.stringify(db),draft);
    });
    return reply({rev});
  }
}
