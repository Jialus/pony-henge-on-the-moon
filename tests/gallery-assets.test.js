import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('gallery meshes retain rig nodes and UVs for procedural fabrics',async()=>{
  const nodes={
    valentine:['Upholstered seat','Recessed woven gusset'],
    pearl:['Cast','Embossed skirts'],bluebell:['Stand'],chestnut:[]
  };
  for(const [name,parts] of Object.entries(nodes)){
    const bytes=await readFile(new URL('../src/previews/'+name+'.glb',import.meta.url));
    const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    for(const part of parts){
      const node=gltf.nodes.find(n=>n.name===part);
      assert.ok(node,part);
      if(name==='valentine'){
        assert.ok(gltf.meshes[node.mesh].primitives.every(p=>'TEXCOORD_0' in p.attributes),part);
      }
    }
  }
});
