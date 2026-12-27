// A small, separately loaded subset of ZXing for retail barcodes.
import Reader from '@zxing/library/es2015/core/oned/MultiFormatUPCEANReader';
import Format from '@zxing/library/es2015/core/BarcodeFormat';
import Hint from '@zxing/library/es2015/core/DecodeHintType';
import Source from '@zxing/library/es2015/core/RGBLuminanceSource';
import Binarizer from '@zxing/library/es2015/core/common/GlobalHistogramBinarizer';
import Bitmap from '@zxing/library/es2015/core/BinaryBitmap';
const hints=new Map([[Hint.POSSIBLE_FORMATS,[Format.EAN_13,Format.EAN_8]]]);
const reader=new Reader(hints);
const canvas=document.createElement('canvas');
const ctx=canvas.getContext('2d',{willReadFrequently:true});

function decode(source,angle,limit,video){
  const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;
  if(!w||!h)return '';
  const r=angle*Math.PI/180, scale=Math.min(1,limit/Math.max(w,h));
  const width=canvas.width=Math.ceil((w*Math.abs(Math.cos(r))+h*Math.abs(Math.sin(r)))*scale);
  const height=canvas.height=video?Math.ceil(Math.min(h*scale,width*0.48)):Math.ceil((h*Math.abs(Math.cos(r))+w*Math.abs(Math.sin(r)))*scale);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
  ctx.translate(width/2,height/2);ctx.rotate(r);ctx.scale(scale,scale);ctx.drawImage(source,-w/2,-h/2,w,h);
  const pixels=ctx.getImageData(0,0,width,height).data;
  const frame=new Source(new Int32Array(pixels.buffer),width,height);
  try{return reader.decode(new Bitmap(new Binarizer(frame)),hints).getText()}
  catch{return ''}
}

export const live=video=>decode(video,0,1440,true);
export async function photo(file,active){
  if(file.size>25*1024*1024)throw Error('Choose a photo under 25 MB.');
  const url=URL.createObjectURL(file),img=new Image();
  try{
    img.src=url;
    await img.decode().catch(()=>{throw Error('Try a JPEG or PNG photo.')});
    for(const angle of [0,90,-12,12,78,102,-25,25,65,115,45,-45]){
      if(!active())return '';
      const code=decode(img,angle,angle%90?1280:2048,false);
      if(code)return code;
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    return '';
  }finally{URL.revokeObjectURL(url);canvas.width=canvas.height=1}
}
