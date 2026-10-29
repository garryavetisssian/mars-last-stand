import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
test('batched rubble wakes independently and reuses its slot after repeated pushes',async()=>{
 const api=await import('../src/wreckageBatch.ts').catch(()=>null);assert.ok(api?.WreckageBatch,'Wakeable wreckage batching is missing');
 const scene=new T.Scene(),batch=new api.WreckageBatch(scene),material=new T.MeshStandardMaterial(),root=(x:number)=>{const r=new T.Group();r.position.x=x;r.add(new T.Mesh(new T.BoxGeometry(1,1,1),material));return r;};
 const a=root(2),b=root(6),handle=batch.sleep(a,'same'),other=batch.sleep(b,'same');const hit=(x:number)=>{scene.updateMatrixWorld(true);return new T.Raycaster(new T.Vector3(x,5,0),new T.Vector3(0,-1,0)).intersectObjects(scene.children,true).length>0;};
 assert.ok(hit(2)&&hit(6));const vertices=(scene.children[0] as T.Mesh).geometry.attributes.position.count;
 batch.wake(handle);assert.equal(hit(2),false);assert.equal(hit(6),true,'Waking one piece erased its neighbour');
 for(let i=0;i<12;i++){a.position.x=3+i*.1;batch.sleep(a,'same',handle);assert.ok(hit(a.position.x));batch.wake(handle);}
 a.position.x=4;batch.sleep(a,'same',handle);assert.ok(hit(4)&&hit(6));assert.equal((scene.children[0] as T.Mesh).geometry.attributes.position.count,vertices,'Repeated pushes grow a new geometry copy forever');
 batch.wake(other);assert.equal(hit(6),false);assert.ok(hit(4));batch.clear();assert.equal(scene.children.length,0);
});
