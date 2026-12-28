'use strict';
// Local suggestions only. Return catalogue references for the owner to review.
const LabelMatch=(()=>{
  const clean=text=>String(text||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()
    .replace(/gray/g,'grey').replace(/colour/g,'color').replace(/griff/g,'gryph');
  const compact=text=>clean(text).replaceAll(' ','');
  const generic=new Set(('base layer shade contrast dry paint paints color colors primer surface surfaceprimer air modelair gameair '+
    'pigment pigments acrylic acrylics wash washes varnish medium technical modelcolor gamecolor tonepro techpro cleaner metallic '+
    'interactive standard generation thinner europe acrylicos airbrush').split(' '));
  const common=new Set('black white red blue green grey yellow brown purple orange pink violet gold silver sand dust earth flesh skin rust steel copper bronze'.split(' '));
  function maker(label){
    if(/\b(val[l1i]e[ji][o0]|v[mg][ca])\b/.test(label))return 'vallejo';
    if(/\b(amm[o0]|a ?m[i1]g|m[i1]g|ionic)\d*\b/.test(label))return 'mig';
    if(/\b(a ?k|akinteractive|rc)\d*\b/.test(label))return 'ak';
    if(/\b(c[i1]tadel|warhammer|games ?workshop|gw|tone ?pro|tech ?pro)\b/.test(label))return 'gw';
    return '';
  }
  // Only replace letter-shaped digits inside a plausible SKU. Never treat
  // an adjacent SKU number as a fuzzy match, even one digit away.
  function sku(s){
    const m=s.match(/^(a?m[i1]g|ak|rc|ionic)?([0-9oilzsbg]+)$/);
    if(!m||!/[0-9].*[0-9]/.test(m[2]))return '';
    const digits=m[2].replace(/[oilzsbg]/g,c=>({o:0,i:1,l:1,z:2,s:5,b:8,g:6})[c]);
    let prefix=m[1]||'';
    if(prefix.endsWith('g'))prefix='mig';
    return prefix+digits;
  }
  // Small edit budget for OCR omissions, substitutions and transpositions.
  function close(a,b,left){
    let i=0;
    while(i<a.length&&a[i]===b[i])i++;
    if(i===a.length||i===b.length)return Math.abs(a.length-b.length)<=left;
    if(!left)return false;
    const x=a.slice(i+1),y=b.slice(i+1);
    return close(x,y,left-1)||(a.length>b.length&&close(x,b.slice(i),left-1))||
      (b.length>a.length&&close(a.slice(i),y,left-1))||
      (a[i]===b[i+1]&&b[i]===a[i+1]&&close(x.slice(1),y.slice(1),left-1));
  }
  function rank(paints,text){
    const label=clean(String(text||'').slice(0,1600));
    if(!label)return [];
    const brand=maker(label),words=label.split(' '),phrases=new Set(),ids=new Set(),lengths=new Map();
    const shortRanges={vmc:'modelcolor',vma:'modelair',vgc:'gamecolor',vga:'gameair'};
    for(const word of words)if(Object.hasOwn(shortRanges,word))phrases.add(shortRanges[word]);
    // Join broken lines and punctuation, preserving word boundaries at each end.
    for(let i=0;i<words.length;i++){
      let term='';
      for(let j=i;j<Math.min(words.length,i+8);j++){
        term+=words[j];
        if(term.length>80)break;
        if(phrases.has(term))continue;
        phrases.add(term);
        const id=sku(term);
        if(id)ids.add(id);
        if(!lengths.has(term.length))lengths.set(term.length,[]);
        lengths.get(term.length).push(term.replace(/0/g,'o').replace(/1/g,'i'));
      }
    }
    // Don't infer AK008 from the numeric portion of an explicit RC 008.
    if(![...ids].some(id=>/^[a-z]/.test(id))){
      for(const id of ids){
        if(/^(19|20)\d{2}$/.test(id))continue; // Copyright year without an explicit prefix
        if(brand==='ak'&&/^\d{3,5}$/.test(id))ids.add('ak'+id);
        if(brand==='mig'&&/^\d{4}$/.test(id))ids.add('mig'+id);
      }
    }
    function nameScore(title){
      if(phrases.has(title))return 70;
      if(title.length<7||/\d/.test(title))return 0;
      for(let edits=1;edits<=(title.length>=12?2:1);edits++){
        for(let n=title.length-edits;n<=title.length+edits;n++){
          if(lengths.get(n)?.some(term=>close(title,term,edits)))return 70-edits*12;
        }
      }
      return 0;
    }
    const hits=[],fragments=[];
    for(const p of paints){
      const makerId=maker(clean(p.brand)),range=compact(p.range),name=clean(p.title||p.name),title=name.replaceAll(' ','');
      if(brand&&brand!==makerId)continue;
      const namedBrand=phrases.has(compact(p.brand));
      const byCode=ids.size&&[p.code,p.productId,...(p.codes||[])]
        .some(value=>value&&(compact(value).length>=5||namedBrand||brand)&&ids.has(sku(compact(value))));
      const byRange=range&&(phrases.has(range)||(range==='surfaceprimer'&&brand==='vallejo'&&phrases.has('primer')));
      const byName=title&&!generic.has(title)&&(!common.has(title)||byRange)?nameScore(title):0;
      if(!byCode&&!byName){
        if(name.split(' ').some(w=>(w.length>=6||w.length>=4&&brand==='gw'&&/^[a-z]+$/.test(w))&&phrases.has(w)&&!generic.has(w)&&!common.has(w)))fragments.push(p);
        continue;
      }
      const score=byName+(byName?Math.min(25,title.length):0)+
        (byRange?12:0)+(namedBrand?25:brand&&brand===makerId?5:0)-(/discontinued/i.test(p.range)?3:0);
      hits.push({p,score,byCode,title,exact:byName===70});
    }
    if(!hits.length)return fragments.length<=3?fragments:[];
    // Avoid suggesting a plain Red alongside German Red Brown, for example.
    const matches=hits.some(hit=>hit.byCode)?hits.filter(hit=>hit.byCode):
      hits.filter(hit=>!hits.some(other=>other.exact&&other.title!==hit.title&&other.title.includes(hit.title)));
    return matches.sort((a,b)=>b.score-a.score).slice(0,3).map(hit=>hit.p);
  }
  return {rank};
})();
if(typeof module!=='undefined')module.exports=LabelMatch;
