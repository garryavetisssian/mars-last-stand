import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
type Slot={mesh:T.Mesh;offset:number;count:number};
export type WreckageHandle={slots:Slot[];sleeping:boolean};
/** Sleeping pieces share draw calls, but retain reusable vertex slots for waking. */
export class WreckageBatch{
 private batches=new Map<string,T.Mesh>();
 private scene:T.Scene;
 constructor(scene:T.Scene){this.scene=scene;}
 get size(){return this.batches.size;}
 sleep(root:T.Group,key:string,handle?:WreckageHandle){
  root.updateWorldMatrix(true,true);const pieces:{geometry:T.BufferGeometry;material:T.Material;key:string}[]=[];
  root.traverse(o=>{if(!(o instanceof T.Mesh))return;const material=Array.isArray(o.material)?o.material[0]:o.material;let geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);if(geometry.index){const old=geometry;geometry=old.toNonIndexed();old.dispose();}for(const name of Object.keys(geometry.attributes))if(!['position','normal','uv','damageCoordinate'].includes(name))geometry.deleteAttribute(name);if(!geometry.attributes.normal)geometry.computeVertexNormals();if(!geometry.attributes.uv)geometry.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*2),2));const m=material as T.MeshStandardMaterial;pieces.push({geometry,material,key:key+':'+material.name+':'+(m.map?.uuid??'')+':'+(m.color?.getHexString()??'')+':'+m.roughness+':'+m.metalness+':'+Object.keys(geometry.attributes).sort().join(',')});});
  const result=handle??{slots:[],sleeping:false};
  pieces.forEach((piece,i)=>{const {geometry,material}=piece;let slot=result.slots[i];if(slot){if(slot.count!==geometry.attributes.position.count)throw new Error('Wreckage slot topology changed');for(const name of Object.keys(geometry.attributes)){const target=slot.mesh.geometry.getAttribute(name) as T.BufferAttribute,source=geometry.getAttribute(name) as T.BufferAttribute;(target.array as Float32Array).set(source.array,slot.offset*source.itemSize);target.addUpdateRange(slot.offset*source.itemSize,source.array.length);target.needsUpdate=true;}slot.mesh.geometry.computeBoundingSphere();}
   else{let mesh=this.batches.get(piece.key);const offset=mesh?.geometry.attributes.position.count??0;const merged=mergeGeometries(mesh?[mesh.geometry,geometry]:[geometry],false);if(!merged)throw new Error('Incompatible wreckage attributes');merged.computeBoundingSphere();if(mesh){mesh.geometry.dispose();mesh.geometry=merged;}else{const mat=material.clone();mat.onBeforeCompile=material.onBeforeCompile;mat.customProgramCacheKey=material.customProgramCacheKey;mesh=new T.Mesh(merged,mat);mesh.name='Persistent_Source_Wreckage';mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;this.scene.add(mesh);this.batches.set(piece.key,mesh);}slot={mesh,offset,count:geometry.attributes.position.count};result.slots.push(slot);}geometry.dispose();});
  result.sleeping=true;return result;
 }
 wake(handle:WreckageHandle){if(!handle.sleeping)return;for(const slot of handle.slots){const position=slot.mesh.geometry.getAttribute('position') as T.BufferAttribute;(position.array as Float32Array).fill(0,slot.offset*3,(slot.offset+slot.count)*3);position.addUpdateRange(slot.offset*3,slot.count*3);position.needsUpdate=true;}handle.sleeping=false;}
 clear(){for(const mesh of this.batches.values()){mesh.removeFromParent();mesh.geometry.dispose();(mesh.material as T.Material).dispose();}this.batches.clear();}
}
