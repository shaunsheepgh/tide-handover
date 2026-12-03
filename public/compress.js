export const MAX_PHOTO_BYTES=1_000_000;
export async function compressPhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP photo. For HEIC, export it as JPEG first.');
 if(file.size>25_000_000)throw Error('Choose a photo smaller than 25 MB before compression.');
 let source;
 try{source=await createImageBitmap(file,{imageOrientation:'from-image'});}catch{throw Error('This photo could not be opened. Please choose another image.');}
 try{
  if(!source.width||!source.height||source.width*source.height>80_000_000)throw Error('This image is too large to process. Choose a smaller image.');
  let scale=Math.min(1,1600/Math.max(source.width,source.height));
  const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Photo compression is unavailable in this browser.');
  for(let pass=0;pass<8;pass++){
   canvas.width=Math.max(1,Math.round(source.width*scale));canvas.height=Math.max(1,Math.round(source.height*scale));
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0,canvas.width,canvas.height);
   for(const quality of [.86,.74,.62,.5]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(blob&&blob.size<=MAX_PHOTO_BYTES)return {blob,originalBytes:file.size,bytes:blob.size,width:canvas.width,height:canvas.height};
   }
   scale*=.72;
  }
  throw Error('Unable to compress this photo below 1 MB. Choose a simpler or smaller image.');
 }finally{source.close();}
}
