import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';import {OrganicRemains} from '../src/organicRemains.ts';
test('settled anatomy across a map seam shares draws without moving or deleting pieces',()=>{
 const scene=new T.Scene(),history=new OrganicRemains(scene),geometry=new T.BoxGeometry(),material=new T.MeshStandardMaterial();
 const source=(history as any).bucket(geometry,material,'anatomy');const points=[[-1,-1],[-1,1],[1,-1],[1,1]];
 for(const [x,z]of points){const p=new T.Vector3(x,0,z);(history as any).deposit(source,new T.Matrix4().makeTranslation(x,0,z),p);}
 history.update(0,new T.Vector3());assert.equal(history.info().staticHistoryBatches,1);const batch=scene.children.find(o=>o.name.includes('_static_cluster_')) as T.InstancedMesh;assert.equal(batch.geometry,geometry);assert.equal(batch.material,material);assert.equal(batch.count,4);
 for(let i=0;i<points.length;i++){const m=new T.Matrix4();batch.getMatrixAt(i,m);assert.deepEqual(new T.Vector3().setFromMatrixPosition(m).toArray(),[points[i][0],0,points[i][1]]);}
 (history as any).deposit(source,new T.Matrix4().makeTranslation(50,0,0),new T.Vector3(50,0,0));history.update(0,new T.Vector3());assert.equal(history.info().staticHistoryBatches,2);assert.equal(batch.count,4);history.clear();history.update(0,new T.Vector3());assert.equal(batch.count,0);
});
