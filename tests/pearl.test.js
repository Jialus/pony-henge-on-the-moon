import test from 'node:test';
import assert from 'node:assert/strict';
import { initial,step,push,height } from '../jade/suspension.js';

test('Pearl balances under gravity and responds to the point of contact',()=>{
  const a=initial(),b=initial(),c=initial();
  for(let i=0;i<120;i++)step(a,1/120);
  assert.ok(Math.abs(a.y-height)<1e-8);
  push(a,1.3);
  push(b,-1.3);
  push(c,0);
  for(let i=0;i<25;i++)for(const r of [a,b,c])step(r,1/120);
  assert.ok(a.a<-.05 && Math.abs(a.a+b.a)<1e-8);
  assert.ok(c.a===0 && c.y<height);
});

test('Pearl keeps hoof clearance on repeated pushes and returns to rest',()=>{
  const r=initial();
  for(let i=0;i<7200;i++){
    if(i<900 && i%17===0)push(r,1.62*Math.sin(i));
    step(r,1/120);
    assert.ok(r.y>=height-.344 && r.y<2);
  }
  assert.ok(Math.abs(r.y-height)+Math.abs(r.a)+Math.abs(r.x)<.001);
});
