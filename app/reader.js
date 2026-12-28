'use strict';
// All paths are fixed first-party assets. Only canvas bytes reach the local worker.
const LabelReader=(()=>{
  let library;
  function load(){
    if(!library)library=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='/ocr-engine.js';
      script.onload=()=>resolve(window.Tesseract);
      script.onerror=()=>{library=null;reject(Error('Reader unavailable'))};
      document.head.append(script);
    });
    return library;
  }
  function capture(source,guide){
    const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;
    if(!w||!h)throw Error('Wait for a clear frame.');
    let x=0,y=0,width=w,height=h;
    if(guide){
      // The video fills its viewport using object-fit:cover.
      const box=source.getBoundingClientRect(),frame=guide.getBoundingClientRect();
      const scale=Math.max(box.width/w,box.height/h);
      width=frame.width/scale;height=frame.height/scale;
      x=(w-width)/2;y=(h-height)/2;
    }
    const factor=Math.min(2,1600/Math.max(width,height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(width*factor));
    canvas.height=Math.max(1,Math.round(height*factor));
    const ctx=canvas.getContext('2d',{alpha:false});
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(source,x,y,width,height,0,0,canvas.width,canvas.height);
    return canvas;
  }
  async function photo(file){
    if(file.size>18*1024*1024||!/^image\/(jpeg|png|webp|heic|heif|avif|bmp)$/i.test(file.type))throw Error('Use a photo up to 18 MB.');
    const img=new Image(),url=URL.createObjectURL(file);
    try{
      img.src=url;
      await img.decode();
      return capture(img);
    }finally{URL.revokeObjectURL(url);img.removeAttribute('src')}
  }
  async function read(canvas,signal,progress){
    let worker,timer,cancelled=false,abort;
    const deadline=new Promise((_,reject)=>{
      abort=()=>reject(Error('Reading stopped'));
      signal.addEventListener('abort',abort,{once:true});
      timer=setTimeout(abort,45000);
    });
    async function run(){
      const engine=await load();
      if(cancelled||signal.aborted)return;
      const local=await engine.createWorker('eng',1,{
        workerPath:'/ocr-worker.js',workerBlobURL:false,corePath:'/ocr-core.js',
        langPath:location.origin+'/',cacheMethod:'none',
        errorHandler:abort,
        logger:m=>{if(!cancelled&&m.status==='recognizing text')progress(Math.round(m.progress*100))}
      });
      if(cancelled){await local.terminate();return}
      worker=local;
      await worker.setParameters({tessedit_pageseg_mode:engine.PSM.SINGLE_BLOCK});
      const result=await worker.recognize(canvas);
      return result.data.text.trim().slice(0,240);
    }
    try{return await Promise.race([run(),deadline])}
    finally{
      cancelled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);
      canvas.width=canvas.height=0;
      if(worker)await worker.terminate();
    }
  }
  return {capture,photo,read};
})();
