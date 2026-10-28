import {sharedTextures} from './textureSources.ts';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {weapons} from './combatConfig';
export {weapons} from './combatConfig';
export const weaponModels={errors:[] as string[],loaded:[] as string[]};
const cache=new Map<number,Promise<T.Group>>();
const scale=1.25;
export async function attachWeapon(index:number,holder:T.Group){for(const child of holder.children)if(child.name==='equipped-model')child.visible=false;let promise=cache.get(index);if(!promise){promise=sharedTextures(new GLTFLoader()).loadAsync('/assets/models/wpn-'+weapons[index].id.toLowerCase()+'.glb').then(g=>{
 let meta:Record<string,any>={};g.scene.traverse(o=>{if(o.userData.primary_grip_blender_xyz_m)meta=o.userData;});
 if(!meta.primary_grip_blender_xyz_m||!meta.muzzle_attachment_blender_xyz_m)throw Error('Weapon missing grip/muzzle metadata '+weapons[index].id);
 const convert=(a:number[])=>new T.Vector3(a[0],a[2],-a[1]);const grip=convert(meta.primary_grip_blender_xyz_m),rotation=new T.Matrix4().makeRotationY(-Math.PI/2),transform=new T.Matrix4().makeScale(scale,scale,scale).multiply(rotation).multiply(new T.Matrix4().makeTranslation(-grip.x,-grip.y,-grip.z));
 const root=new T.Group();root.name='equipped-model';root.userData.assetId='WPN-'+weapons[index].id;
 g.scene.updateMatrixWorld(true);const batches=new Map<T.Material,T.BufferGeometry[]>();g.scene.traverse(o=>{if(!(o instanceof T.Mesh))return;let geometry=o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(transform);if(geometry.index){const n=geometry.toNonIndexed();geometry.dispose();geometry=n;}for(const key of Object.keys(geometry.attributes))if(!['position','normal','uv'].includes(key))geometry.deleteAttribute(key);if(!geometry.attributes.normal)geometry.computeVertexNormals();if(!geometry.attributes.uv)geometry.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*2),2));const material=Array.isArray(o.material)?o.material[0]:o.material;const list=batches.get(material)??[];list.push(geometry);batches.set(material,list);});
 for(const [material,geometries]of batches){const geometry=mergeGeometries(geometries,false);if(!geometry)throw Error('Weapon merge failed');const mesh=new T.Mesh(geometry,material);mesh.name='generated-weapon';mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);geometries.forEach(g=>g.dispose());}
 const socket=(name:string,point:T.Vector3)=>{const node=new T.Group();node.name=name;node.position.copy(point.applyMatrix4(transform));root.add(node);};socket('MUZZLE',convert(meta.muzzle_attachment_blender_xyz_m));socket('GRIP_PRIMARY',grip);socket('GRIP_SUPPORT',convert(meta.support_grip_blender_xyz_m));return root;
 });cache.set(index,promise);}try{const source=await promise;if(holder.userData.weaponIndex!==index)return false;for(const child of [...holder.children])if(child.name==='equipped-model')holder.remove(child);holder.add(source.clone(true));holder.updateWorldMatrix(true,true);if(!weaponModels.loaded.includes(weapons[index].id))weaponModels.loaded.push(weapons[index].id);return true;}catch(e){weaponModels.errors.push(String(e));console.error('Weapon visible integration failed',e);return false;}}
export function weaponSocket(holder:T.Group,name='MUZZLE'){holder.updateWorldMatrix(true,true);return holder.getObjectByName(name)?.getWorldPosition(new T.Vector3());}
export function weaponGrips(holder:T.Group,actor:T.Group){actor.updateWorldMatrix(true,true);return ['GRIP_SUPPORT','GRIP_PRIMARY'].map(name=>{const position=weaponSocket(holder,name);return position?actor.worldToLocal(position):new T.Vector3(name==='GRIP_SUPPORT'?-.1:.1,1.35,.35);});}
