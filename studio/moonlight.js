import * as T from 'three';

// A distant, sunlit regolith horizon under an empty sky. The directional
// light supplies the solar highlight, so the reflection map contains no sun.
export function moonlight(renderer){
  const w=512,h=w/2,pixels=new Uint8Array(w*h*4);
  for(let x=0;x<w;x++){
    const a=(x/w-.5)*2*Math.PI;
    const ridge=.035+.019*Math.sin(7*a)+.012*Math.sin(19*a)+.006*Math.sin(37*a);
    for(let y=0;y<h;y++){
      const altitude=(y/h-.5)*Math.PI;
      const ground=.62+.09*Math.cos(3*a+altitude)+.04*Math.sin(15*a-23*altitude);
      const value=altitude>ridge?0:altitude>-.03?ground*.65:ground;
      const i=4*(y*w+x);
      pixels[i]=255*value;
      pixels[i+1]=246*value;
      pixels[i+2]=234*value;
      pixels[i+3]=255;
    }
  }
  const sky=new T.DataTexture(pixels,w,h);
  sky.mapping=T.EquirectangularReflectionMapping;
  sky.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer);
  const environment=pmrem.fromEquirectangular(sky).texture;
  sky.dispose();
  pmrem.dispose();
  return environment;
}

// Static occlusion beneath the frame, with narrower rail marks. The moving
// silhouette and its long directional shadow still come from the shadow map.
export function contactShade(sites,x,z){
  for(const [name,cx,cz,yaw] of sites){
    const dx=x-cx,dz=z-cz;
    if(dx*dx+dz*dz>10)continue;
    const along=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw));
    const across=Math.abs(dx*Math.sin(yaw)+dz*Math.cos(yaw));
    const [rail,half]=footprints[name];
    const d=(across-rail)**2+Math.max(0,along-half)**2;
    return 1-.32*Math.exp(-d*24)-.22*Math.exp(-.48*along**2-.85*across**2);
  }
  return 1;
}
const footprints={Confetti:[.47,1.04],Button:[.726*.78,.25],Valentine:[.609,.32],Chestnut:[.793,.32],Bluebell:[.92,1.78],Pearl:[1.19,1.85]};

// Fix the PCF disk orientation on the ground so a pan doesn't re-randomize
// the penumbra each pixel. Keep the change local to this material.
export function stableGround(shader){
  const chunk=T.ShaderChunk.shadowmap_pars_fragment.replace(
    'interleavedGradientNoise( gl_FragCoord.xy ) * PI2','0.63');
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',chunk);
}
