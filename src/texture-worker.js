import {maps} from '../jade/textures.js';
import {reliefMap} from '../jade/relief.js';
import {upholstery} from '../valentine/textures.js';

self.onmessage=({data:pony})=>{
  const textures=pony==='pearl'?{...maps(false),relief:reliefMap()}:pony==='weave'?maps(true):upholstery();
  const result={},buffers=[];
  for(const [name,texture] of Object.entries(textures)){
    const {image,wrapS,wrapT,flipY,colorSpace,repeat,anisotropy}=texture;
    result[name]={image,wrapS,wrapT,flipY,colorSpace,repeat:repeat.toArray(),anisotropy};
    buffers.push(image.data.buffer);
  }
  self.postMessage(result,buffers);
};
