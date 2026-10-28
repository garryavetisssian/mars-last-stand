import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {DestructionPrefabs,destructionKind,chunkCount} from '../src/destructionPrefabs.ts';

test('prepared debris uses finite, closed bounded geometry instead of source mesh slices',()=>{
 const kit=new DestructionPrefabs();const seen=new Set<T.BufferGeometry>();
 for(const kind of ['crate','container','metal','concrete','pipe','machine','fuel','rock','fabric'] as const)for(let i=0;i<4;i++){
  const root=kit.acquire(kind,i),size=kit.bounds(root).getSize(new T.Vector3());
  assert.ok(size.x<1.5&&size.y<1.5&&size.z<1.5,kind+' oversized prefab');
  root.traverse(o=>{if(!(o instanceof T.Mesh)||seen.has(o.geometry))return;seen.add(o.geometry);const g=o.geometry,p=g.attributes.position,index=g.index,edges=new Map<string,number>();
   const key=(at:number)=>[p.getX(at),p.getY(at),p.getZ(at)].map(n=>{assert.ok(Number.isFinite(n));return Math.round(n*1e4);}).join(',');
   for(let j=0;j<(index?.count??p.count);j+=3){const ids=[0,1,2].map(k=>key(index?index.getX(j+k):j+k));if(new Set(ids).size<3)continue;for(let k=0;k<3;k++){const e=[ids[k],ids[(k+1)%3]].sort().join('|');edges.set(e,(edges.get(e)??0)+1);}}
   assert.ok([...edges.values()].every(n=>n===2),'open or nonmanifold debris geometry '+g.type);
  });kit.release(root);
 }
 assert.ok(seen.size<=36,'Excess geometry duplication');
});
test('debris prefab pooling resets fade and transforms without cloning geometry each explosion',()=>{
 const kit=new DestructionPrefabs(),first=kit.acquire('crate',0);let original:T.BufferGeometry|undefined;first.traverse(o=>{if(o instanceof T.Mesh)original??=o.geometry;});first.scale.setScalar(9);first.rotation.x=1;first.traverse(o=>{if(o instanceof T.Mesh){o.material.transparent=true;o.material.opacity=.1;}});kit.release(first);
 const second=kit.acquire('crate',0);assert.equal(second,first);assert.equal(second.scale.x,1);assert.equal(second.rotation.x,0);second.traverse(o=>{if(o instanceof T.Mesh){assert.equal(o.material.opacity,1);assert.equal(o.material.transparent,false);}});assert.equal((second.children[0] as T.Mesh).geometry,original);assert.equal(kit.info().reused,1);
 assert.equal(destructionKind({barrel:true} as any),'fuel');assert.equal(destructionKind({barrel:false,assetId:'OBS-PIPES'} as any),'pipe');assert.equal(chunkCount('crate',2),6);assert.equal(chunkCount('container',8),8);assert.equal(chunkCount('fuel',3),4);
});
