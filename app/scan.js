'use strict';
const Scanner=(()=>{
  const panel=document.createElement('dialog');
  panel.id='scanner';document.body.append(panel);
  let context,stream,token=0,timer,code,paintName,choices=[],busy=false,liveMatch=false;
  const $s=s=>panel.querySelector(s);
  const button=(id,text,cls='secondary')=>'<button type="button" class="'+cls+'" data-scan="'+id+'">'+text+'</button>';
  const title=()=>context==='kit'?'Scan a kit':'Scan a paint';
  function stop(){
    token++;clearTimeout(timer);
    stream?.getTracks().forEach(t=>t.stop());stream=null;
    const video=$s('video');
    if(video)video.srcObject=null;
  }
  function hide(){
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
  function open(type){
    if(!editor)return;
    stop();context=type;code='';paintName='';liveMatch=false;
    layout('<div class="viewfinder">'+icon('barcode',65)+'<video muted playsinline autoplay></video><i></i></div>'+
      '<p id="scanStatus" role="status">Centre the barcode with the bars upright. The image stays on this device.</p>'+
      '<div class="scanButtons">'+button('camera',icon('camera')+' Live camera','primary')+
      '<label class="secondary fileLabel">'+icon('file')+' Take or choose photo<input id="barcodeFile" type="file" accept="image/*"></label></div>'+
      '<div class="manualCode"><input id="barcodeNumber" inputmode="numeric" autocomplete="off" maxlength="22" aria-label="Barcode digits" placeholder="Or enter the digits">'+button('check','Look up')+'</div>'+
      '<small class="privacy">EAN-13, EAN-8 and UPC-A · Decoded locally by ZXing</small>');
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
      tell('Fit the full barcode inside the frame. Keep the bars upright.');
      let prior='',attempt=0;
      function tick(){
        if(id!==token)return;
        try{
          const s=video.readyState>=2?C.barcode(z.live(video)):'';
          if(s&&s===prior){found(s);return}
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
    if(!file)return;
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
  const mark=()=>'<div class="scanMark">'+icon('barcode')+code+button('retry','Scan again','plain')+'</div>';
  function identify(){
    layout(mark()+sub('Choose a paint once. The journal remembers it when you save.')+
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
    const which=option+pots.map((p,i)=>'<option value="'+p.id+'">Update pot '+(i+1)+' · '+esc(p.status)+'</option>').join('')+
      '<option value="new">Add '+(pots.length?'another':'one')+' pot</option>';
    const log=context==='log';
    layout(mark()+'<div class="scanMatch"><strong>'+swatch(name)+'</strong>'+button('change','Change','plain')+'</div>'+
      (palette.get(name)?.productId?sub(productInfo(palette.get(name),true)):'')+
      sub(pots.length?pots.length+(pots.length===1?' pot already recorded.':' pots already recorded.'):'No pots recorded yet.')+
      (log?sub('Review stock and condition in the painting step before saving.'):
        field('Inventory action','<select id="whichPot">'+which+'</select>')+
        field('Condition','<select id="scanCondition">'+opts(C.modes,'Open')+'</select>')),
      button('confirm',log?'Use in step':'Save pot','primary')+(log?'':button('again','Save & scan next')));
    if(!log)$s('#whichPot').onchange=e=>{
      $s('#scanCondition').value=pots.find(p=>p.id===e.target.value)?.status||'Open';
    };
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
    await change(d=>{
      C.rememberPaint(d,code,name);
      if(target==='new')d.pots.push(C.paint(name,status));
      else{
        const p=d.pots.find(x=>x.id===target&&x.name===name);
        if(!p)throw Error('This pot has changed. Refresh and try again.');
        p.status=status;p.checked=C.now();
      }
    },'Paint rack saved',{tab:'rack',top:true});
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
      if(action==='close')hide();
      if(action==='camera'){if(stream)pause('Camera stopped.');else await camera()}
      if(action==='check')found($s('#barcodeNumber').value);
      if(action==='retry')open(context);
      if(action==='change')identify();
      if(action.startsWith('paint'))review(choices[Number(action.slice(5))]);
      if(action==='confirm'||action==='again'){busy=true;await confirm(action==='again')}
    }catch(e){fail(e)}finally{busy=false}
  };
  panel.oncancel=e=>{e.preventDefault();if(!busy)hide()};
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(panel.open&&document.hidden&&$s('video'))pause('Camera paused. Tap Live camera to resume.')});
  return {open};
})();
