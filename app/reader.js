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
  // Compare each pixel with its immediate surroundings so reflections on a
  // curved pot don't set the threshold for the whole photograph.
  function enhance(canvas){
    const {width:w,height:h}=canvas,ctx=canvas.getContext('2d');
    const image=ctx.getImageData(0,0,w,h),data=image.data;
    const stride=w+1,sum=new Uint32Array(stride*(h+1));
    const radius=Math.max(6,Math.round(Math.min(w,h)/22));
    for(let y=0;y<h;y++){
      let row=0;
      for(let x=0;x<w;x++){
        const i=4*(y*w+x);
        data[i]=(data[i]+2*data[i+1]+data[i+2])>>2;
        row+=data[i];
        sum[(y+1)*stride+x+1]=row+sum[y*stride+x+1];
      }
    }
    return polarity=>{
      const out=ctx.createImageData(w,h);
      for(let y=0;y<h;y++){
        const top=Math.max(0,y-radius)*stride,bottom=Math.min(h,y+radius+1)*stride;
        for(let x=0;x<w;x++){
          const l=Math.max(0,x-radius),r=Math.min(w,x+radius+1),i=4*(y*w+x);
          const mean=(sum[bottom+r]-sum[bottom+l]-sum[top+r]+sum[top+l])*stride/((r-l)*(bottom-top));
          const v=255-6*((data[i]-mean)*polarity-10);
          out.data[i]=out.data[i+1]=out.data[i+2]=v;
          out.data[i+3]=255;
        }
      }
      ctx.putImageData(out,0,0);
    };
  }
  async function read(canvas,signal,progress,matched){
    let worker,timer,cancelled=false,abort,pass=0;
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
        logger:m=>{if(!cancelled&&m.status==='recognizing text')progress(Math.round(m.progress*100),pass)}
      });
      if(cancelled){await local.terminate();return}
      worker=local;
      await worker.setParameters({tessedit_pageseg_mode:engine.PSM.SINGLE_BLOCK});
      const recognize=async()=> (await worker.recognize(canvas)).data.text.trim().slice(0,240);
      const raw=await recognize();
      if(!matched||matched(raw)||cancelled)return raw;
      const adjust=enhance(canvas);
      await worker.setParameters({tessedit_pageseg_mode:engine.PSM.SPARSE_TEXT});
      for(const polarity of [1,-1]){
        if(cancelled)return raw;
        pass++;
        adjust(polarity);
        const retry=await recognize();
        if(matched(retry))return retry;
      }
      return raw;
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
