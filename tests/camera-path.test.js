import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,MathUtils} from 'three';
import {focusHeading,orbitPath} from '../src/camera-path.js';

test('both directions around the gallery avoid large turns',()=>{
  const sites=[['Chestnut',.16],['Valentine',Math.PI+.48],['Pearl',Math.PI+.25],['Bluebell',-.94]];
  for(const dir of [-1,1]){
    let heading=.015;
    for(let i=0;i<12;i++){
      const next=focusHeading(...sites[(12+i*dir)%4],heading);
      assert.ok(Math.abs(next-heading)<MathUtils.degToRad(33),JSON.stringify({dir,i,heading,next,site:sites[(12+i*dir)%4]}));
      heading=next;
    }
  }
});

test('the orbit crosses the angle seam without reversing or pitching down',()=>{
  const start=new Vector3(.1,2,-7),end=new Vector3(-.1,2,-7);
  const path=orbitPath(start,end,20);
  const mid=path(new Vector3(),.5);
  assert.ok(mid.z<-7 && Math.abs(mid.x)<1e-8);
  assert.ok(Math.abs(mid.normalize().y-start.clone().normalize().y)<1e-8);
  assert.ok(path(new Vector3(),1).distanceTo(end)<1e-8);
});
