import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {skin,detail} from '../src/detail.js';

test('changing detail leaves the active suspension and attachments intact',()=>{
  const pivot=new Group(),spring=new Group(),low=new Group(),high=new Group();
  pivot.add(spring);
  const show=skin(pivot,low);
  pivot.rotation.z=.13;
  pivot.position.y=.4;
  for(const model of [high,high,low]){
    show(model);
    assert.deepEqual(pivot.children,[spring,model]);
    assert.equal(pivot.rotation.z,.13);
    assert.equal(pivot.position.y,.4);
  }
});

test('concurrent visits share a load and a failed load can be retried',async()=>{
  let attempts=0;
  const request=detail(async()=>{
    if(++attempts===1)throw Error('offline');
    return new Group();
  });
  await assert.rejects(request(),/offline/);
  const [a,b]=await Promise.all([request(),request()]);
  assert.equal(a,b);
  assert.equal(await request(),a);
  assert.equal(attempts,2);
});
