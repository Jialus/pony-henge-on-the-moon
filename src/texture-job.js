import {DataTexture,LinearFilter,LinearMipmapLinearFilter} from 'three';

// Transfer generated pixels once, keeping WebGL texture ownership on the main thread.
export async function textureJob(name,fallback){
  if(typeof Worker==='undefined'||(name==='pearl'&&typeof OffscreenCanvas==='undefined'))return fallback();
  let worker;
  try{
    worker=new Worker(new URL('./texture-worker.js',import.meta.url),{type:'module'});
    const result=await new Promise((resolve,reject)=>{
      worker.onmessage=e=>resolve(e.data);
      worker.onerror=reject;
      worker.postMessage(name);
    });
    for(const [key,{image,repeat,...settings}] of Object.entries(result)){
      const texture=new DataTexture(image.data,image.width,image.height);
      Object.assign(texture,settings,{generateMipmaps:true,magFilter:LinearFilter,minFilter:LinearMipmapLinearFilter});
      texture.repeat.fromArray(repeat);
      texture.needsUpdate=true;
      result[key]=texture;
    }
    return result;
  }catch(error){
    console.warn('Using local texture generation',error);
    return fallback();
  }finally{
    worker?.terminate();
  }
}
