import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {skeletalTemplate,installSkeletal,animateSkeletal} from '../src/skeletalCharacter.ts';

// Keep the real geometry, skin, clip data and metadata; omit images only for the CPU test.
async function marine(asset='marine'){
 const source=fs.readFileSync(new URL('../public/assets/models/characters/'+(asset==='marine'?'chr-':'enm-')+asset+'.glb',import.meta.url));
 const length=source.readUInt32LE(12),json=JSON.parse(source.subarray(20,20+length).toString()),bin=source.subarray(28+length);
 delete json.images;delete json.textures;delete json.samplers;json.materials=[{}];
 for(const mesh of json.meshes)for(const primitive of mesh.primitives)primitive.material=0;
 let data=Buffer.from(JSON.stringify(json));data=Buffer.concat([data,Buffer.alloc((4-data.length%4)%4,32)]);
 const header=Buffer.alloc(20),chunk=Buffer.alloc(8);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+data.length+bin.length,8);header.writeUInt32LE(data.length,12);header.writeUInt32LE(0x4e4f534a,16);chunk.writeUInt32LE(bin.length);chunk.writeUInt32LE(0x004e4942,4);
 const bytes=Buffer.concat([header,data,chunk,bin]);const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');return skeletalTemplate(gltf);
}

test('actual Marine clips do not produce nine steps per second at normal movement speed',async()=>{
 const template=await marine();
 for(const [x,z]of [[0,-7],[7,0],[0,7]]){
  const root=new T.Group();installSkeletal(root,template,2.05);
  for(let i=0;i<60;i++)animateSkeletal(root,{time:i/60,speed:7,moveX:x,moveZ:z,grounded:true});
  const before=root.userData.footContactIndex??0;
  for(let i=60;i<240;i++)animateSkeletal(root,{time:i/60,speed:7,moveX:x,moveZ:z,grounded:true});
  const steps=(root.userData.footContactIndex??0)-before;
  assert.ok(steps>=8&&steps<=12,`${x},${z}: ${steps} contacts in three seconds`);
 }
});

test('direction changes and jumps preserve the authored Marine joint translations',async()=>{
 const root=new T.Group();installSkeletal(root,await marine(),2.05);const joints:{bone:T.Bone;position:T.Vector3}[]=[];
 root.traverse(o=>{if(o instanceof T.Bone&&/^(leg|foot)/.test(o.name))joints.push({bone:o,position:o.position.clone()});});
 for(let i=0;i<360;i++){
  const [x,z]=[[7,0],[0,-7],[-5,5],[0,7]][Math.floor(i/90)],air=i%90>=30&&i%90<60;
  animateSkeletal(root,{time:i/60,speed:Math.hypot(x,z),moveX:x,moveZ:z,grounded:!air,vertical:i%90<45?4:-4});
  for(const {bone,position}of joints){assert.ok(bone.position.distanceTo(position)<1e-5);assert.ok(bone.quaternion.toArray().every(Number.isFinite));}
  assert.deepEqual(root.position.toArray(),[0,0,0]);
 }
});


test('enemy render envelope contains animated skin while Marine remains uncullable',async()=>{
 for(const asset of ['marine','ravager','phantom','spitter','bombardier','reaper']){
  const template=await marine(asset),root=new T.Group();installSkeletal(root,template,2.05,asset==='marine'?-1:0);
  const skins:T.SkinnedMesh[]=[];root.traverse(o=>{if(o instanceof T.SkinnedMesh)skins.push(o);});
  for(let i=0;i<120;i++){
   animateSkeletal(root,{time:i/60,speed:7,grounded:i<60,vertical:i<90?4:-4});root.updateMatrixWorld(true);
   for(const skin of skins){
    assert.equal(skin.frustumCulled,asset!=='marine');if(asset==='marine')continue;
    const p=skin.geometry.attributes.position;
    for(let j=0;j<p.count;j+=149){const point=new T.Vector3().fromBufferAttribute(p,j);skin.applyBoneTransform(j,point);assert.ok(skin.boundingSphere!.containsPoint(point),asset+' animation exceeded render envelope');}
   }
  }
 }
});

test('Marine forward motion does not snap its hips between consecutive rendered poses',async()=>{
 const root=new T.Group();installSkeletal(root,await marine(),2.05);
 const previous=new Map<string,T.Quaternion>();let maximum=0;
 for(let i=0;i<420;i++){
  animateSkeletal(root,{time:i/60,speed:7,moveX:0,moveZ:7,grounded:true});
  for(const name of ['legL','legR']){const q=root.getObjectByName(name)!.quaternion,old=previous.get(name);if(old&&i>60)maximum=Math.max(maximum,old.angleTo(q)*180/Math.PI);previous.set(name,q.clone());}
 }
 assert.ok(maximum<8.5,'Hip snaps '+maximum+' degrees in a single 60Hz frame');
});

// Match Three's real ordering: project objects, increment frame, optionally render shadows.
// A skipped shadow pass must not leave the GPU skeleton at the previous world position.
test('Marine GPU bone buffer matches the current walking and jumping pose when shadows are throttled',async()=>{
 const {WebGLObjects}=await import('three/src/renderers/webgl/WebGLObjects.js');
 const root=new T.Group();installSkeletal(root,await marine(),2.05);const skins:T.SkinnedMesh[]=[];
 root.traverse(o=>{if(o instanceof T.SkinnedMesh)skins.push(o);});
 const info={render:{frame:0}},objects=WebGLObjects(null,{get:(_o:unknown,g:unknown)=>g,update(){}},{update(){}},info);
 const expected=new T.Matrix4();let maximum=0;
 for(let i=0;i<180;i++){
  root.position.set(i*.12,Math.sin(i*.03)*1.5,0);
  animateSkeletal(root,{time:i/60,speed:7,moveX:7,moveZ:0,grounded:i<60||i>120,vertical:i<90?4:-4});root.updateMatrixWorld(true);
  for(const skin of skins)objects.update(skin);
  info.render.frame++;
  if(i%2===0)for(const skin of skins)objects.update(skin);
  for(const skin of skins){
   skin.onBeforeRender({} as T.WebGLRenderer,{} as T.Scene,{} as T.Camera,skin.geometry,skin.material as T.Material,{} as T.Group);
   const s=skin.skeleton;
   for(let b=0;b<s.bones.length;b++){expected.multiplyMatrices(s.bones[b].matrixWorld,s.boneInverses[b]);for(let c=0;c<16;c++)maximum=Math.max(maximum,Math.abs(expected.elements[c]-s.boneMatrices[b*16+c]));}
  }
 }
 assert.ok(maximum<1e-5,`GPU bone buffer is stale by ${maximum}; rendered pose must match current bone/world matrices`);
});
