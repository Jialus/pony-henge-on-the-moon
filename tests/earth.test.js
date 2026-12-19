import test from 'node:test';
import assert from 'node:assert/strict';
import {earthRide} from '../src/earth-ride.js';

const advance=(r,n)=>{for(let i=0;i<n;i++)r.tick(1/120)};
for(const name of ['Button','Chestnut','Valentine','Bluebell','Pearl','Confetti']){
  test(name+' responds at the contact point and comes to rest',()=>{
    const r=earthRide(name),rest={...r.state};
    assert.equal(rest.gravity,9.81);
    r.kick(.8,1);
    advance(r,8);
    assert.ok(r.state.a<0);
    if(rest.y)assert.ok(r.state.y<rest.y);
    else assert.ok(r.state.y>0);
    advance(r,1200);
    assert.equal(r.active,false);
    assert.deepEqual(r.state,rest);
    r.pull(-1,-.4,0);
    advance(r,180);
    assert.ok(r.active&&r.state.a>.02);
    const held=r.state.a;
    r.release();
    advance(r,40);
    assert.ok(r.state.a<held);
    for(let i=0;i<300;i++){
      r.kick(i%20<10?1:-1,1.2);
      advance(r,4);
      assert.ok(Math.abs(r.state.a)<=.28&&r.state.y>=rest.y-.28);
      if(!rest.y)assert.equal(r.state.y,(name==='Valentine'?3.83:6)*(1-Math.cos(r.state.a)));
    }
    advance(r,1200);
    assert.deepEqual(r.state,rest);
  });
}
