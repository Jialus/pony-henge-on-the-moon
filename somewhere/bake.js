async (i,detail)=>{
 const {GLTFExporter}=await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
 const {name,root,pivot}=rides[i];
 root.updateWorldMatrix(true,true);
 const inv=root.matrixWorld.clone().invert();
 const positions=[],normals=[],colors=[],indices=[];
 root.traverse(o=>{
   if(!o.isMesh||!o.visible||o.isInstancedMesh)return;
   const geo=o.geometry,m=o.material,p=geo.attributes.position;
   if(o.name.startsWith("Tulle panel")&&o.name!=="Tulle panel 0"||!p||m.opacity<.25||geo.drawRange.count<p.count)return;
   const hair=name==="Button"&&p.count===48600;
   const mat=inv.clone().multiply(o.matrixWorld);
   const normalMatrix=new T.Matrix3().getNormalMatrix(mat);
   const normal=new T.Vector3();
   const start=positions.length/3;
   let moving=false;
   for(let n=o;n;n=n.parent)if(n===pivot)moving=true;
   const c=m.color.clone();
   if(o.name==="Tulle panel 0")c.setHex(0x292333);
   if(hair)c.setHex(0x161318);
   if(name==='Chestnut'&&m.map)c.setHex(0xc57a38);
   if(m.name==='Hand painted enamel')c.setHex(o.name.startsWith('Painted_heart')?0xef1930:0x198747);
   if(m.name==='Amber resin')return;
   // Pearl uses white material tint over procedural sRGB wood and cloth.
   const pixels=name==='Pearl'&&m.map?.isDataTexture&&geo.attributes.uv?m.map.image:null;
   const uv=new T.Vector2(),sample=new T.Color();
   const v=new T.Vector3(),color=new T.Color();
   for(let j=0;j<p.count;j++){
     v.fromBufferAttribute(p,j);
     color.copy(c);
     if(name==='Button'&&o.name==='Pelt'){
       const {x,y,z}=v;
       const white=y<.73-.084*x+.045*z||Math.abs(x+.16-.31*(y-1.3))<.414&&y>.73||x>.03&&x<.79+.36*(y-2)&&y>1.6||x>1.23&&y<1.869+.32*(x-1.49)||Math.abs(z+.033)<.137+.045*(y-2)&&x>1.25;
       color.setHex(white?0xfff7ee:0x211f26);
     }else if(m.vertexColors&&geo.attributes.color)color.multiply(new T.Color().fromBufferAttribute(geo.attributes.color,j));
     if(pixels){
       uv.fromBufferAttribute(geo.attributes.uv,j);
       m.map.transformUv(uv);
       const {width,height,data}=pixels;
       const offset=4*(Math.floor(uv.y*height)%height*width+Math.floor(uv.x*width)%width);
       color.multiply(sample.setRGB(data[offset]/255,data[offset+1]/255,data[offset+2]/255,m.map.colorSpace));
     }
     v.applyMatrix4(mat);
     if(detail){
       if(geo.attributes.normal)normal.fromBufferAttribute(geo.attributes.normal,j).applyNormalMatrix(normalMatrix);
       else normal.set(0,1,0);
       normals.push(normal.x,normal.y,normal.z);
     }
     positions.push(v.x,v.y,v.z);
     colors.push(color.r,color.g,color.b);
     const spring=!moving&&v.y>1.15&&m.metalness>.45;
     colors.push(moving?1:spring?1-T.MathUtils.smoothstep(Math.abs(v.x),.8,name==='Bluebell'?1.78:1.64):0);
   }
   for(let j=0;j<(geo.index?.count??p.count);j+=hair&&!detail?12:1)if(hair&&!detail)indices.push(start+j,start+j+1,start+j+2);else indices.push(start+(geo.index?geo.index.getX(j):j));
 });
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));

 geo.setIndex(indices);if(detail)geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 else geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,transparent:true}));
 mesh.name=name;
 const data=await new GLTFExporter().parseAsync(mesh,{binary:true});
 const reader=new FileReader();
 return new Promise(resolve=>{
   reader.onload=()=>resolve([name,reader.result.split(',')[1]]);
   reader.readAsDataURL(new Blob([data]));
 });
}
