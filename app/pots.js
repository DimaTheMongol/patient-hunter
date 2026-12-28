'use strict';

// The select is the source of truth for saving and unsaved-edit checks.
// A new colour needs at least one pot. Editing a colour must never add one by default.
const PotQuantity=(()=>{
  function picker(existing){
    const min=existing?0:1;
    const values=Array.from({length:101-min},(_,i)=>String(i+min));
    return '<div class="field" role="group" aria-labelledby="potCountLabel">'+
      '<span class="sectionhead"><label id="potCountLabel" for="potQuantity">Pots to add</label>'+
      '<output id="potTotal" for="potQuantity" aria-live="polite"></output></span>'+
      '<div class="potCounter">'+
      '<button type="button" class="secondary" data-preset="1" aria-label="Set quantity to 1 pot">1</button>'+
      '<button type="button" class="secondary" data-preset="2" aria-label="Set quantity to 2 pots">2</button>'+
      '<button type="button" class="secondary" data-step="-1" aria-label="Decrease quantity">−</button>'+
      '<select id="potQuantity">'+opts(values,String(min))+'</select>'+
      '<button type="button" class="secondary" data-step="1" aria-label="Increase quantity">'+icon('plus')+'</button></div></div>';
  }
  function bind(existing){
    const select=$('#potQuantity'),controls=select.parentElement;
    const buttons=controls.querySelectorAll('button');
    function sync(){
      for(const button of buttons){
        const {preset,step}=button.dataset;
        if(preset)button.setAttribute('aria-pressed',String(select.value===preset));
        else button.disabled=!select.options[select.selectedIndex+Number(step)];
      }
      $('#potTotal').textContent=existing+' on rack · '+(existing+Number(select.value))+' after saving';
    }
    for(const button of buttons)button.onclick=()=>{
      if(button.dataset.preset)select.value=button.dataset.preset;
      else select.selectedIndex+=Number(button.dataset.step);
      select.dispatchEvent(new Event('change',{bubbles:true}));
    };
    select.addEventListener('change',sync);
    sync();
  }
  return {picker,bind};
})();

// Learned codes apply to the paint, not a specific physical pot. Always ask
// which ones to change, even if only one pot and one code exist.
const PotCorrections=(()=>{
  function find(journal,id){
    const pot=journal.pots.find(p=>p.id===id);
    if(!pot)throw Error('This pot has changed. Reopen the rack.');
    return pot;
  }
  const codesFor=(journal,name)=>Object.entries(journal.paintCodes||{}).filter(([,n])=>n===name).map(([code])=>code);
  function project(journal,id,target,codes=[]){
    const pot=find(journal,id);
    if(target!==null&&(typeof target!=='string'||!target.trim()||target===pot.name))
      throw Error('Choose a different paint.');
    const pots=target===null?journal.pots.filter(p=>p!==pot):journal.pots.map(p=>p===pot?{...p,name:target}:p);
    if(!codes.length)return {pots};
    const paintCodes={...journal.paintCodes};
    for(const code of codes){
      if(paintCodes[code]!==pot.name)throw Error('That barcode link has changed. Review this pot again.');
      if(target===null)delete paintCodes[code];
      else paintCodes[code]=target;
    }
    return {pots,paintCodes};
  }
  function description(pot){
    const index=C.stock(db,pot.name).pots.indexOf(pot);
    return '<div class="context"><strong>'+swatch(pot.name)+'</strong>'+
      sub(potLabel(pot,index)+' · '+C.potLabels[pot.status]+(pot.used?' · Used '+day(pot.used):''))+'</div>';
  }
  function start(id){
    if(draft)return draftBlock();
    const pot=find(db,id);
    if($('#potQuantity')){
      const items=C.stock(db,pot.name).pots;
      if(Number(val('potQuantity'))!==0||items.some(p=>
        sheet.querySelector('[data-potid="'+p.id+'"]').value!==p.status||
        sheet.querySelector('[data-potlabel="'+p.id+'"]').value!==(p.label||'')))
        throw Error('Save your pot edits before correcting a paint.');
    }
    paintSearch(false,pot);
  }
  function review(target){
    const id=$('#matches').dataset.correction;
    const pot=find(db,id),preview=project(db,id,target);
    const stockLine=name=>{
      const before=C.stock(db,name),after=C.stock(preview,name);
      const summary=s=>s.pots.length?s.pots.length+' · '+s.state:'No pot recorded';
      return '<div class="context"><strong>'+swatch(name)+'</strong>'+sub(summary(before)+' → '+summary(after))+potWarning(after)+'</div>';
    };
    const codes=codesFor(db,pot.name),existing=target?codesFor(db,target):[];
    const choices=codes.map(code=>{
      const fallback=Products.paints[code];
      const label=target?'Link to '+target:'Forget link · '+(fallback?'Reverts to '+fallback:'Ask next time');
      return '<label class="checkrow"><input type="checkbox" data-correct-code value="'+esc(code)+'">'+
        '<span class="grow"><strong>'+esc(code)+'</strong><small>'+esc(label)+'</small></span></label>';
    }).join('');
    show(target?'Review paint change':'Review pot removal',
      description(pot)+sub(target?'This pot keeps its label, condition and usage dates.':'Only this pot will leave the rack.')+
      sub('Existing recipes, plans and past logs stay unchanged.')+
      '<h3>Stock after correction</h3>'+stockLine(pot.name)+(target?stockLine(target):'')+
      '<h3>Future barcode scans</h3>'+
      (choices?sub('These codes currently identify '+pot.name+'. Only tick the links you want to change.')+choices:
        sub('No learned codes for '+pot.name+'.'))+
      (existing.length?sub('Already linked to '+target+' · '+existing.join(', ')):''),
      btn('correctPot','Back','back','plain',id)+
      btn('confirmPotCorrection',target?'Save change':'Remove pot',target?'check':'trash',target?'primary':'primary destructive',id));
    sheet.querySelector('[data-act=confirmPotCorrection]').dataset.target=target||'';
  }
  function confirm(id){
    if(draft)return draftBlock();
    const target=sheet.querySelector('[data-act=confirmPotCorrection]').dataset.target||null;
    const codes=[...sheet.querySelectorAll('[data-correct-code]:checked')].map(el=>el.value);
    return change(d=>Object.assign(d,project(d,id,target,codes)),target?'Pot corrected':'Pot removed');
  }
  return {project,codesFor,description,start,review,confirm};
})();
if(typeof module!=='undefined')module.exports=PotCorrections;
