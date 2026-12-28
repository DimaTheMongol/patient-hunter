'use strict';
const Scanner=(()=>{
  const panel=document.createElement('dialog');
  panel.id='scanner';document.body.append(panel);
  let context,stream,token=0,timer,code,paintName,choices=[],busy=false,liveMatch=false;
  const $s=s=>panel.querySelector(s);
  const button=(id,text,cls='secondary')=>'<button type="button" class="'+cls+'" data-scan="'+id+'">'+text+'</button>';
  const title=()=>context==='bulk'?'Bulk scan':context==='kit'?'Scan a kit':'Scan a paint';
  let last='',added=[],unknown=new Map(),batchCondition,queueRequest=0;
  const known=digits=>db.paintCodes?.[digits]||Products.paints[digits];
  async function inbox(method='GET',digits){
    const id=++queueRequest;
    const payload=digits?{code:digits,condition:$s('#batchCondition')?.value,rev:db.rev}:undefined;
    const rows=await Library.api('unmatched',method,payload);
    if(id!==queueRequest)return;
    unknown=new Map(rows.map(row=>[row.code,row.condition]));
    renderQueue();
  }
  function renderQueue(){
    const box=$s('#unmatchedList');
    if(!box)return;
    const expanded=box.querySelector('details')?.open;
    box.innerHTML=unknown.size?'<details class="unmatched" '+(expanded?'open':'')+'><summary>Match unknown barcodes ('+unknown.size+')</summary>'+
      sub('Private · newest first. Scan a pot again to bring up its match button, or choose a code below.')+
      [...unknown.keys()].map(s=>button('match'+s,s.slice(0,-4)+' <strong>'+s.slice(-4)+'</strong>')).join('')+'</details>':'';
  }
  function bulkResult(name,message){
    $s('#batchResult').innerHTML='<strong>'+added.length+' saved</strong> · '+esc(message)+
      (name?'<div class="scanMatch">'+swatch(name)+button('extra',icon('plus')+'Add 1 pot')+'</div>':'')+
      (added.length?button('undoPot',icon('undo')+'Undo last · '+esc(added.at(-1).name),'plain'):'')+
      (unknown.has(last)?button('matchLast',icon('search')+'Match this pot','wide secondary'):'');
  }
  async function bulkSave(digits,extra=false){
    if(busy||progress||!digits||!extra&&digits===last)return;
    last=digits;
    const name=known(digits);
    if(!name){
      busy=true;
      try{
        $s('.scanError').textContent='';
        bulkResult('','Unknown · saving barcode…');
        await inbox('PUT',digits);
        bulkResult('','Unknown · '+digits+'. Saved for later.');
        tell('Ready for the next barcode.');
      }catch(e){
        last='';bulkResult('','Barcode not confirmed.');pause('Scan again to retry.');fail(e);
      }finally{busy=false}
      return;
    }
    const count=C.stock(db,name).pots.length;
    if(count&&!extra){bulkResult(name,count+' already on rack. Tap Add 1 pot for a spare.');tell('Ready for the next barcode.');return}
    const pot=C.paint(name,$s('#batchCondition').value);
    busy=true;
    try{
      $s('.scanError').textContent='';
      tell('Saving '+name+'…');
      await change(d=>d.pots.push(pot),'',{keepForm:true});
      added.push(pot);
      bulkResult(name,'Saved · '+C.potLabels[pot.status]);
      tell('Ready for the next barcode.');
    }catch(e){last='';pause('Save failed. Check the rack before scanning again.');fail(e)}
    finally{busy=false}
  }
  async function undoPot(){
    if(progress||!added.length)return;
    busy=true;
    const pot=added.at(-1);
    await change(d=>{d.pots=d.pots.filter(p=>p.id!==pot.id)},'',{keepForm:true});
    added.pop();bulkResult(known(last),'Last addition removed.');tell('Show a different barcode to continue.');
  }
  function stop(){
    token++;clearTimeout(timer);
    stream?.getTracks().forEach(t=>t.stop());stream=null;
    const video=$s('video');
    if(video)video.srcObject=null;
  }
  function hide(){
    queueRequest++;unknown.clear();
    stop();panel.close();panel.innerHTML='';
  }
  function layout(body,footer=''){
    panel.innerHTML='<div class="dialoghead"><h2 autofocus tabindex="-1">'+title()+'</h2><button class="round" data-scan="close" aria-label="Close scanner">'+icon('close')+'</button></div>'+
      '<div class="inside">'+body+'<div class="scanError" role="alert"></div></div>'+(footer?'<div class="foot">'+footer+'</div>':'');
    panel.scrollTop=0;
  }
  function tell(msg){
    if($s('#scanStatus'))$s('#scanStatus').textContent=msg;
  }
  function fail(e){
    if($s('.scanError'))$s('.scanError').textContent=e.message;
  }
  function open(type,resume=false){
    if(!editor)return;
    stop();context=type;code='';paintName='';liveMatch=false;
    const bulk=type==='bulk';
    if(!resume){last='';added=[];unknown.clear();batchCondition='Check'}
    layout((bulk?sub('New colours save automatically. Add 1 pot for spares. Unknown codes wait here across devices.')+
      field('Condition for this batch','<select id="batchCondition">'+conditionOptions(batchCondition)+'</select>'):'')+
      '<div class="viewfinder">'+icon('barcode',65)+'<video muted playsinline autoplay></video><i></i></div>'+
      '<p id="scanStatus" role="status">'+(bulk?'Show one upright barcode at a time.':'Centre the barcode with the bars upright. The image stays on this device.')+'</p>'+
      (bulk?'<div id="batchResult" aria-live="polite">0 saved</div>':'')+
      '<div class="scanButtons">'+button('camera',icon('camera')+' Live camera','primary')+
      '<label class="secondary fileLabel">'+icon('file')+' Take or choose photo<input id="barcodeFile" type="file" accept="image/*"></label></div>'+
      '<div class="manualCode"><input id="barcodeNumber" inputmode="numeric" autocomplete="off" maxlength="22" aria-label="Barcode digits" placeholder="Or enter the digits">'+button('check','Look up')+'</div>'+
      '<small class="privacy">EAN-13, EAN-8 and UPC-A · Decoded locally by ZXing</small>'+
      (bulk?'<div id="unmatchedList"></div>':''));
    if(bulk){
      $s('.dialoghead button').outerHTML=button('close','Done','primary');
      if(resume)bulkResult(known(last),'Tap Live camera to resume scanning.');
      renderQueue();
      const current=queueRequest+1;
      inbox().catch(e=>{if(current===queueRequest)fail(e)});
    }
    if(!panel.open)panel.showModal();
    $s('#barcodeFile').onchange=e=>decodePhoto(e.target.files[0]);
    $s('#barcodeNumber').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$s('[data-scan=check]').click()}};
  }
  async function camera(){
    stop();const id=token;
    $s('.scanError').textContent='';
    tell('Opening the camera…');
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera unavailable');
      const proposed=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
      if(id!==token){proposed.getTracks().forEach(t=>t.stop());return}
      stream=proposed;
      const video=$s('video');video.srcObject=stream;video.muted=true;
      await video.play();
      const z=await import('./zxing.js');
      if(id!==token)return;
      $s('[data-scan=camera]').textContent='Stop camera';
      panel.scrollTop=0;
      tell(context==='bulk'?'Hold still until the result appears.':'Fit the full barcode inside the frame. Keep the bars upright.');
      let prior='',attempt=0;
      async function tick(){
        if(id!==token)return;
        try{
          const s=video.readyState>=2?C.barcode(z.live(video)):'';
          if(s&&s===prior){
            if(context!=='bulk'){found(s);return}
            await bulkSave(s);
            if(id!==token)return;
            attempt=0;
          }
          prior=s;
          if(++attempt===36)tell('Try brighter light or turn the pot slightly. You can also take a photo.');
          timer=setTimeout(tick,185);
        }catch{pause('Cannot read the video. Try a photo or enter the digits.')}
      }
      tick();
    }catch{
      if(id===token)pause('Camera unavailable. Allow camera access or take or choose a photo below.');
    }
  }
  function pause(message){
    stop();
    if($s('[data-scan=camera]'))$s('[data-scan=camera]').innerHTML=icon('camera')+' Live camera';
    tell(message);
  }
  async function decodePhoto(file){
    if(!file||busy)return;
    pause('Reading the barcode on this device…');
    $s('#barcodeFile').value='';$s('.scanError').textContent='';
    const id=token;
    try{
      const decoder=await import('./zxing.js');
      if(id!==token)return;
      const result=await decoder.photo(file,()=>id===token);
      if(id!==token)return;
      if(!C.barcode(result))return tell('No barcode found. Try a close, sharp photo with both ends visible, or enter the digits.');
      found(result);
    }catch(e){if(id===token)tell('Could not read this photo. Try a smaller JPEG or enter the digits.')}
  }
  function found(text){
    code=C.barcode(text);
    if(!code)throw Error('Check the digits. A valid barcode has 8, 12 or 13 digits and a matching check digit.');
    if(context==='bulk'){
      $s('#barcodeNumber').value='';
      if(code===last){tell(known(code)?'Already read. Use Add 1 pot for a spare.':'Already in the unmatched list.');return}
      return bulkSave(code);
    }
    liveMatch=!!stream;
    pause('Barcode read.');
    const paint=db.paintCodes?.[code]||Products.paints[code];
    const kit=Ranges.unitCode(db,code,Products);
    if(context==='kit'){
      if(paint&&!kit)throw Error('This is '+paint+'. Scan it in the paint rack.');
      hide();Choices.kit(code);return;
    }
    if(kit&&!paint)throw Error('This is '+kit.name+'. Scan it under New unit.');
    if(paint)review(paint);else identify();
  }
  const mark=()=>'<div class="scanMark">'+icon('barcode')+code+button('retry',context==='bulk'?icon('back')+'Back to batch':icon('barcode')+'Scan again','plain')+'</div>';
  function identify(){
    layout(mark()+sub('Choose a paint once. The journal remembers it when you save.')+
      (context==='bulk'?button('dismiss',icon('close')+'Dismiss this barcode','plain'):'')+
      field('Paint or material',input('identify','','Search for a paint…'))+'<div id="identifyList"></div>');
    const query=$s('#identify');
    query.oninput=()=>{
      const q=query.value.trim();
      const extras=Object.values(Products.paints).filter(name=>!palette.has(name)).map(name=>({name}));
      choices=Ranges.unique(C.searchPaints(listPaints().concat(extras),q).map(p=>p.name)).slice(0,12);
      if(q&&!choices.some(n=>Ranges.key(n)===Ranges.key(q)))choices.push(q);
      $s('#identifyList').innerHTML=choices.map((n,i)=>button('paint'+i,swatch(n)+icon('next'),'pickOption')).join('');
    };
    query.oninput();query.focus();
  }
  function review(name){
    paintName=name;
    const pots=C.stock(db,name).pots;
    const option=pots.length?'<option value="">Choose what to do…</option>':'';
    const which=option+pots.map((p,i)=>'<option value="'+p.id+'">Update '+esc(potLabel(p,i))+' · '+esc(C.potLabels[p.status])+'</option>').join('')+
      '<option value="new">Add '+(pots.length?'another':'one')+' pot</option>';
    const log=context==='log';
    layout(mark()+'<div class="scanMatch"><strong>'+swatch(name)+'</strong>'+button('change',icon('edit')+'Change','plain')+'</div>'+
      (palette.get(name)?.productId?sub(productInfo(palette.get(name),true)):'')+
      sub(pots.length?pots.length+(pots.length===1?' pot already recorded.':' pots already recorded.'):'No pots recorded yet.')+
      (log?sub('Review stock and condition in the painting step before saving.'):
        field('Inventory action','<select id="whichPot">'+which+'</select>')+
        field('Condition','<select id="scanCondition">'+conditionOptions(context==='bulk'?unknown.get(code)||batchCondition:'Open')+'</select>')+
        '<div id="scanAdvice" aria-live="polite"></div>'),
      button('confirm',icon('check')+(log?'Use in step':'Save pot'),'primary')+(log||context==='bulk'?'':button('again',icon('check')+'Save & scan next')));
    if(!log){
      const advice=()=>{
        const target=$s('#whichPot').value,status=$s('#scanCondition').value;
        const items=pots.map(p=>p.id===target?{name,status}:p);
        if(target==='new')items.push({name,status});
        $s('#scanAdvice').innerHTML=potWarning(C.stock({pots:items},name));
      };
      $s('#whichPot').onchange=e=>{
        $s('#scanCondition').value=pots.find(p=>p.id===e.target.value)?.status||(context==='bulk'?unknown.get(code)||batchCondition:pots.length?'Sealed':'Open');
        advice();
      };
      $s('#scanCondition').onchange=advice;advice();
    }
  }
  async function confirm(more){
    const name=paintName;
    if(context==='log'){
      let selected=editing.uses.find(p=>p.name===name);
      if(!selected){selected=use(name);editing.uses.push(selected)}
      selected.auto=false;selected.barcode=code;
      editing.removed=editing.removed.filter(n=>n!==name);
      hide();keep();logForm();return;
    }
    const target=$s('#whichPot').value,status=$s('#scanCondition').value;
    if(!target)throw Error('Choose an existing pot or add another.');
    const newPot=target==='new'?C.paint(name,status):null;
    await change(d=>{
      C.rememberPaint(d,code,name);
      if(newPot)d.pots.push(newPot);
      else{
        const p=d.pots.find(x=>x.id===target&&x.name===name);
        if(!p)throw Error('This pot has changed. Refresh and try again.');
        p.status=status;p.checked=C.now();
      }
    },'Paint rack saved',{tab:'rack',top:true});
    if(context==='bulk'){
      unknown.delete(code);last=code;
      if(newPot)added.push(newPot);
      return open('bulk',true);
    }
    hide();
    if(more){
      const resume=liveMatch;
      open('rack');tell(name+' saved. Ready for the next pot.');
      if(resume)camera();
    }
  }
  panel.onclick=async e=>{
    const action=e.target.closest('[data-scan]')?.dataset.scan;
    if(!action||busy)return;
    try{
      if(action==='close'){
        if(context==='bulk'&&!$s('#batchCondition'))return open('bulk',true);
        hide();
      }
      if(action==='camera'){if(stream)pause('Camera stopped.');else await camera()}
      if(action==='check')await found($s('#barcodeNumber').value);
      if(action==='extra')await bulkSave(last,true);
      if(action==='undoPot')await undoPot();
      if(action.startsWith('match')){
        const selected=action==='matchLast'?last:action.slice(5);
        if(!unknown.has(selected))return;
        stop();batchCondition=$s('#batchCondition').value;code=selected;identify();
      }
      if(action==='dismiss'){
        busy=true;
        await inbox('DELETE',code);
        if(code===last)last='';
        return open('bulk',true);
      }
      if(action==='retry')open(context,context==='bulk');
      if(action==='change')identify();
      if(action.startsWith('paint'))review(choices[Number(action.slice(5))]);
      if(action==='confirm'||action==='again'){busy=true;await confirm(action==='again')}
    }catch(e){fail(e)}finally{busy=false}
  };
  panel.oncancel=e=>{e.preventDefault();if(!busy)$s('[data-scan=close]').click()};
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(panel.open&&document.hidden&&$s('video'))pause('Camera paused. Tap Live camera to resume.')});
  return {open};
})();
