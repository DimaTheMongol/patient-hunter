'use strict';
const Scanner=(()=>{
  const panel=document.createElement('dialog');
  panel.id='scanner';document.body.append(panel);
  let context,stream,token=0,timer,code,paintName,choices=[],busy=false,liveMatch=false;
  const $s=s=>panel.querySelector(s);
  const button=(id,text,cls='secondary')=>'<button type="button" class="'+cls+'" data-scan="'+id+'">'+text+'</button>';
  let reading,resumeBatch=false;
  const title=()=>context==='bulk'?'Bulk scan':context==='kit'?'Scan a kit':'Scan a paint';
  const readButton=(id='label',style='wide secondary')=>button(id,icon('camera')+'Read label',style);
  function labelTarget(digits=''){
    const action=$s('.scanRead');
    if(!action)return;
    action.dataset.scan=digits?'readLast':'label';
    action.dataset.code=digits;
    action.classList.toggle('primary',!!digits);
    action.classList.toggle('secondary',!digits);
  }
  let last='',added=[],unknown=new Map(),batchCondition,queueRequest=0;
  const known=digits=>db.paintCodes?.[digits]||Products.paints[digits];
  async function inbox(method='GET',digits){
    const id=++queueRequest;
    const payload=digits?{code:digits,condition:$s('#batchCondition')?.value,rev:db.rev}:undefined;
    const rows=await Library.api('unmatched',method,payload);
    if(id!==queueRequest)return;
    unknown=new Map(rows.map(row=>[row.code,C.condition(row.condition)]));
    renderQueue();
  }
  function renderQueue(){
    const box=$s('#unmatchedList');
    if(!box)return;
    const expanded=box.querySelector('details')?.open;
    box.innerHTML=unknown.size?'<details class="unmatched" '+(expanded?'open':'')+'><summary>Match unknown barcodes ('+unknown.size+')</summary>'+
      sub('Private · newest first. Scan a pot again to bring up its match button, or choose a code below.')+
      [...unknown.keys()].map(s=>'<div class="queuePair">'+button('match'+s,s.slice(0,-4)+' <strong>'+s.slice(-4)+'</strong>'+(known(s)?' · Review '+esc(known(s)):''))+
        readButton('queueLabel'+s,'secondary')+'</div>').join('')+'</details>':'';
  }
  function bulkResult(name,message){
    labelTarget(unknown.has(last)?last:'');
    $s('#batchResult').innerHTML='<strong>'+added.length+' saved</strong> · '+esc(message)+
      (name?'<div class="scanMatch">'+swatch(name)+button('extra',icon('plus')+'Add 1 pot')+'</div>':'')+
      (added.length?button('undoPot',icon('undo')+'Undo last · '+esc(added.at(-1).name),'plain'):'')+
      (unknown.has(last)?button('matchLast',icon('search')+'Match this pot manually','wide plain'):'');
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
        if(stream)panel.scrollTop=0;
        tell(stream?'Tap Read label, then turn the pot. Or scan the next barcode.':'Tap Read label above to identify this pot.');
      }catch(e){
        last='';bulkResult('','Barcode not confirmed.');pause('Scan again to retry.');fail(e);
      }finally{busy=false}
      return;
    }
    const count=C.stock(db,name).pots.length;
    if(count&&!extra){bulkResult(name,count+' already on rack. Tap Add 1 pot for a spare.');tell('Ready for the next barcode.');return}
    const queued=unknown.has(digits);
    const pot=C.paint(name,unknown.get(digits)||$s('#batchCondition').value);
    busy=true;
    try{
      $s('.scanError').textContent='';
      tell('Saving '+name+'…');
      await change(d=>{
        d.pots.push(pot);
        if(queued)C.rememberPaint(d,digits,name);
      },'',{keepForm:true});
      if(queued){unknown.delete(digits);renderQueue()}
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
    reading?.abort();reading=null;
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
    stop();
    panel.classList.remove('typingPaint');
    panel.innerHTML='<div class="dialoghead"><h2 autofocus tabindex="-1">'+title()+'</h2><button class="round" data-scan="close" aria-label="Close scanner">'+icon('close')+'</button></div>'+
      '<div class="inside">'+body+'<div class="scanError" role="alert"></div></div>'+(footer?'<div class="foot">'+footer+'</div>':'');
    panel.scrollTop=0;
  }
  // Safari can pan the visual viewport independently of the layout viewport.
  function fitSearch(){
    if(!panel.open||!panel.classList.contains('typingPaint'))return;
    const viewport=window.visualViewport;
    panel.style.setProperty('--search-height',(viewport?.height||innerHeight)+'px');
    panel.style.setProperty('--search-top',(viewport?.offsetTop||0)+'px');
  }
  window.visualViewport?.addEventListener('resize',fitSearch);
  window.visualViewport?.addEventListener('scroll',fitSearch);
  function positionSearch(){
    panel.classList.add('typingPaint');
    fitSearch();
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
    stop();context=type;code='';paintName='';liveMatch=false;resumeBatch=false;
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
    if(type!=='kit')$s('.dialoghead h2').insertAdjacentHTML('afterend',readButton('label','scanRead secondary'));
    if(bulk){
      $s('[data-scan=close]').outerHTML=button('close','Done','primary');
      if(resume)bulkResult(known(last),'Tap Live camera to resume scanning.');
      renderQueue();
      const current=queueRequest+1;
      inbox().catch(e=>{if(current===queueRequest)fail(e)});
    }
    if(!panel.open)panel.showModal();
    $s('#barcodeFile').onchange=e=>decodePhoto(e.target.files[0]);
    $s('#barcodeNumber').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$s('[data-scan=check]').click()}};
  }
  async function camera(label=false,current=null){
    stop();const id=token;
    $s('.scanError').textContent='';
    tell('Opening the camera…');
    try{
      const proposed=current||await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
      if(id!==token){proposed.getTracks().forEach(t=>t.stop());return}
      stream=proposed;
      const video=$s('video');video.srcObject=stream;video.muted=true;
      await video.play();
      if(id!==token)return;
      if(label){
        $s('[data-scan=labelCamera]').hidden=true;
        $s('[data-scan=capture]').hidden=false;
        if(context==='bulk'){
          resumeBatch=true;
          tell('Turn the pot now. Hold the name and range in the frame. Scanning automatically…');
          timer=setTimeout(()=>watchLabel(id),1200);
        }else tell('Fit the name and range, such as Layer or Air, inside the frame.');
        return;
      }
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
    if($s('.labelFrame'))resetReader();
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
    const paint=db.paintCodes?.[code]||Products.paints[code];
    const kit=Ranges.unitCode(db,code,Products);
    if(stream&&context!=='kit'&&!kit&&!paint){
      // The barcode loop has returned. Keep the same stream until the label is framed.
      tell('Tap Read label to switch to the paint name and range.');
      $s('.viewfinder').classList.add('turnPot');
      labelTarget(code);
      $s('.scanButtons').innerHTML=button('manual','Match manually')+button('retry','Scan again');
      $s('.manualCode').remove();
      $s('.privacy').textContent='Unknown barcode · '+code+' · Local label reading, about 7 MB on first use';
      return;
    }
    pause('Barcode read.');
    if(context==='kit'){
      if(paint&&!kit)throw Error('This is '+paint+'. Scan it in the paint rack.');
      hide();Choices.kit(code);return;
    }
    if(kit&&!paint)throw Error('This is '+kit.name+'. Scan it under New unit.');
    if(paint)review(paint);else identify();
  }
  const mark=()=>'<div class="scanMark">'+(code?icon('barcode')+code:'Label only')+button('retry',context==='bulk'?icon('back')+'Back to batch':icon('barcode')+'Scan again','plain')+'</div>';
  function labelMode(){
    if($s('#batchCondition'))batchCondition=$s('#batchCondition').value;
    layout(mark()+
      '<div class="viewfinder labelFrame">'+icon('camera',48)+'<video muted playsinline autoplay></video><i></i></div>'+
      '<p id="scanStatus" role="status">Include the name and range together, such as Layer or Air. Keep the label upright.</p>'+
      '<div id="labelResults" aria-live="polite"></div>'+
      '<div class="scanButtons">'+button('labelCamera',icon('camera')+'Live camera','primary')+
      '<button type="button" class="primary" data-scan="capture" hidden>'+icon('camera')+(context==='bulk'?'Scan now':'Read frame')+'</button>'+
      '<label class="secondary fileLabel">'+icon('file')+'Choose photo<input id="labelFile" type="file" accept="image/*"></label></div>'+
      '<small class="privacy">On this device only · First photo read downloads about 7 MB. No image upload or AI credits. <a href="/ocr-licenses.txt" target="_blank" rel="noopener">Credits</a></small>'+
      field('Label text · type or paste from Live Text','<textarea id="labelText" rows="2" maxlength="240" autocomplete="off" spellcheck="false" placeholder="Paint name or SKU"></textarea>')+
      button('manual',icon('search')+'Search all paints','wide plain'));
    $s('#labelFile').onchange=e=>{
      const file=e.target.files[0];e.target.value='';
      if(file)readLabel(()=>LabelReader.photo(file));
    };
    $s('#labelText').onfocus=positionSearch;
    $s('#labelText').oninput=()=>{
      if(reading||stream)resetReader();
      positionSearch();
      matchedText();
    };
  }
  function turnPot(digits){
    if(context==='bulk'){
      if(digits&&!unknown.has(digits))return;
      code=digits;
      resumeBatch=!!stream;
    }
    // Hand the stream to the label view without taking a still of the barcode.
    const current=stream;
    stream=null;
    labelMode();
    return camera(true,current);
  }
  async function watchLabel(id){
    if(id!==token||!stream)return;
    reading=new AbortController();
    const {signal}=reading;
    const frame=()=>LabelReader.capture($s('video'),$s('.labelFrame i'));
    // Ignore packaging numbers and require the same leading paint on two frames.
    const candidate=text=>/[a-z]{3}/i.test(text)&&LabelMatch.rank(catalogue,text)[0]?.name;
    let previous='';
    try{
      const raw=await LabelReader.read(frame(),signal,()=>{},candidate,async text=>{
        if(signal.aborted)return null;
        const name=candidate(text);
        if(name&&name===previous)return null;
        previous=name;
        tell(name?'Checking the match… Hold steady.':'Scanning… Keep the paint name centred and hold steady.');
        await new Promise(resolve=>setTimeout(resolve,350));
        return signal.aborted?null:frame();
      });
      if(id!==token)return;
      resetReader();
      $s('#labelText').value=raw;
      matchedText();
      panel.scrollTop=0;
    }catch{
      if(id===token)pause('Label scan interrupted. Restart the camera or choose a photo.');
    }
  }
  function resetReader(){
    stop();
    $s('[data-scan=capture]').hidden=true;
    $s('[data-scan=labelCamera]').hidden=false;
  }
  function matchedText(){
    const raw=$s('#labelText').value;
    const hits=LabelMatch.rank(catalogue,raw);
    $s('.labelFrame').hidden=true;
    choices=hits.map(p=>p.name);
    const bulk=context==='bulk';
    $s('#labelResults').innerHTML=hits.map((p,i)=>{
      const owned=C.stock(db,p.name).pots.length;
      const action=owned&&code?'Link only':owned?'Add spare':'Add pot';
      const detail=owned?owned+' on rack · '+action:action+' · '+C.potLabels[unknown.get(code)||batchCondition];
      return button((bulk?'quick':'paint')+i,'<span class="grow">'+swatch(p.name)+'<small>'+esc(productInfo(p,true))+'</small>'+
        (bulk?'<small>'+esc(detail)+'</small>':'')+'</span>'+(bulk?'<span class="scanConfirm">'+icon('check')+'Confirm</span>':icon('next')),'pickOption');
    }).join('');
    $s('#labelResults').scrollTop=0;
    tell(hits.length?(bulk?'Confirm a paint to resume scanning.':'Choose a match to review before saving.'):'No clear match. Tilt the pot away from glare and frame just the name. You can also paste text from iPhone Live Text.');
  }
  async function readLabel(getFrame){
    panel.classList.remove('typingPaint');
    const frame=getFrame();
    resetReader();
    const id=token;
    reading=new AbortController();
    $s('.scanError').textContent='';
    $s('#labelResults').innerHTML='';$s('#labelText').value='';
    tell('Preparing the on-device reader…');
    try{
      const canvas=await frame;
      if(id!==token){canvas.width=canvas.height=0;return}
      const raw=await LabelReader.read(canvas,reading.signal,(n,pass)=>{
        if(id===token)tell((pass<0?'Reading individual lines':pass?'Adjusting contrast · '+pass+'/2':'Reading label')+' · '+n+'%');
      },text=>LabelMatch.rank(catalogue,text).length>0);
      if(id!==token)return;
      $s('#labelText').value=LabelMatch.rank(catalogue,raw).length?raw:'';
      matchedText();
      panel.scrollTop=0;
    }catch{
      if(id===token)tell('Could not read this label. Try a close JPEG or PNG under 18 MB, or paste the text.');
    }finally{if(id===token)reading=null}
  }
  function identify(){
    layout(mark()+sub(code?'Choose a paint once. The journal remembers it when you save.':'Choose a paint to review. No barcode will be linked.')+
      (context==='bulk'&&code?button('dismiss',icon('close')+'Dismiss this barcode','plain'):'')+readButton()+
      field('Paint or material',input('identify','','Search for a paint…'))+'<div id="identifyList"></div>');
    const query=$s('#identify');
    query.oninput=()=>{
      positionSearch();
      const q=query.value.trim();
      const extras=Object.values(Products.paints).filter(name=>!palette.has(name)).map(name=>({name}));
      choices=Ranges.unique(C.searchPaints(listPaints().concat(extras),q).map(p=>p.name)).slice(0,12);
      if(q&&!choices.some(n=>Ranges.key(n)===Ranges.key(q)))choices.push(q);
      $s('#identifyList').innerHTML=choices.map((n,i)=>button('paint'+i,swatch(n)+icon('next'),'pickOption')).join('');
      $s('#identifyList').scrollTop=0;
    };
    query.oninput();
    if(!window.matchMedia('(pointer: coarse)').matches)query.focus();
  }
  function review(name){
    paintName=name;
    const pots=C.stock(db,name).pots;
    const option=pots.length?'<option value="">Choose what to do…</option>':'';
    const which=option+pots.map((p,i)=>'<option value="'+p.id+'">Update '+esc(potLabel(p,i))+' · '+esc(C.potLabels[p.status])+'</option>').join('')+
      '<option value="new">Add '+(pots.length?'another':'one')+' pot</option>';
    const log=context==='log';
    layout(mark()+'<div class="scanMatch"><strong>'+swatch(name)+'</strong>'+button('change',icon('edit')+'Change','plain')+'</div>'+
      (palette.has(name)?sub(productInfo(palette.get(name),true)):'')+
      sub(pots.length?pots.length+(pots.length===1?' pot already recorded.':' pots already recorded.'):'No pots recorded yet.')+
      (log?sub('Review stock and condition in the painting step before saving.'):
        field('Inventory action','<select id="whichPot">'+which+'</select>')+
        field('Condition','<select id="scanCondition">'+conditionOptions(context==='bulk'?unknown.get(code)||batchCondition:'Check')+'</select>')+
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
        $s('#scanCondition').value=pots.find(p=>p.id===e.target.value)?.status||(context==='bulk'?unknown.get(code)||batchCondition:'Check');
        advice();
      };
      $s('#scanCondition').onchange=advice;advice();
    }
  }
  async function confirm(more,quickName){
    const name=quickName||paintName;
    if(context==='log'){
      let selected=editing.uses.find(p=>p.name===name);
      if(!selected){selected=use(name);editing.uses.push(selected)}
      selected.auto=false;if(code)selected.barcode=code;
      editing.removed=editing.removed.filter(n=>n!==name);
      hide();keep();logForm();return;
    }
    const linkOnly=quickName&&code&&C.stock(db,name).pots.length>0;
    const target=quickName?(linkOnly?'link':'new'):$s('#whichPot').value;
    const status=quickName?(unknown.get(code)||batchCondition):$s('#scanCondition').value;
    if(!target)throw Error('Choose an existing pot or add another.');
    const newPot=target==='new'?C.paint(name,status):null;
    await change(d=>{
      if(code)C.rememberPaint(d,code,name);
      if(newPot)d.pots.push(newPot);
      else if(!linkOnly){
        const p=d.pots.find(x=>x.id===target&&x.name===name);
        if(!p)throw Error('This pot has changed. Refresh and try again.');
        p.status=status;p.checked=C.now();
      }
    },linkOnly?'Barcode linked · stock unchanged':'Paint rack saved',{tab:'rack',top:true});
    if(context==='bulk'){
      unknown.delete(code);last=code;
      if(newPot)added.push(newPot);
      const resume=resumeBatch;
      open('bulk',true);
      if(quickName)bulkResult(name,linkOnly?'Linked · stock unchanged':'Saved');
      if(resume)await camera();
      return;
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
      if(action==='label'){
        if($s('#barcodeNumber'))code='';
        if(context==='bulk'&&stream)return await turnPot(code);
        labelMode();
      }
      if(action==='manual')identify();
      if(action==='readLast')await turnPot($s('.scanRead').dataset.code);
      if(action.startsWith('queueLabel')){
        const digits=action.slice('queueLabel'.length);
        if(!unknown.has(digits))return;
        await turnPot(digits);
      }
      if(action==='labelCamera'){
        panel.classList.remove('typingPaint');
        resetReader();$s('.labelFrame').hidden=false;
        $s('#labelText').value='';
        $s('#labelResults').innerHTML='';panel.scrollTop=0;
        await camera(true);
      }
      if(action==='capture'&&stream)await readLabel(()=>LabelReader.capture($s('video'),$s('.labelFrame i')));
      if(action==='check')await found($s('#barcodeNumber').value);
      if(action==='extra')await bulkSave(last,true);
      if(action==='undoPot')await undoPot();
      if(action.startsWith('match')){
        const selected=action==='matchLast'?last:action.slice(5);
        if(!unknown.has(selected))return;
        stop();batchCondition=$s('#batchCondition').value;code=selected;
        if(known(code))review(known(code));else identify();
      }
      if(action==='dismiss'){
        busy=true;
        await inbox('DELETE',code);
        if(code===last)last='';
        return open('bulk',true);
      }
      if(action==='retry')open(context,context==='bulk');
      if(action==='change')identify();
      if(action.startsWith('quick')&&context==='bulk'){
        const name=choices[Number(action.slice(5))];
        if(!name)return;
        busy=true;
        await confirm(false,name);
      }
      if(action.startsWith('paint'))review(choices[Number(action.slice(5))]);
      if(action==='confirm'||action==='again'){busy=true;await confirm(action==='again')}
    }catch(e){fail(e)}finally{busy=false}
  };
  panel.oncancel=e=>{e.preventDefault();if(!busy)$s('[data-scan=close]').click()};
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(panel.open&&document.hidden&&$s('video'))pause('Camera paused. Tap Live camera to resume.')});
  return {open};
})();
