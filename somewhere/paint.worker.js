import {night} from './night.js';

self.onmessage=({data:compact})=>{
  const canvas=new OffscreenCanvas(1,1);
  const seed=night(canvas,compact);
  // Finish painting before releasing the worker. Transfer CPU-owned pixels
  // so WebGL can upload or restore the texture after the worker exits.
  const {width,height}=canvas;
  const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data.buffer;
  self.postMessage({pixels,width,height,seed},[pixels]);
};
