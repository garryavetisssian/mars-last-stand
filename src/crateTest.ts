import {sharedTextures} from './textureSources.ts';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {Arena,Cover} from './world';
// One opt-in candidate. Normal game loads neither this module nor the GLB.
export const crateTest:{ready:boolean;error:string|null;cover:Cover|null;metrics:Record<string,unknown>}={ready:false,error:null,cover:null,metrics:{}};
export async function installCrateTest(arena:Arena,renderer:T.WebGLRenderer){
 const start=performance.now();
 try {
  const gltf=await sharedTextures(new GLTFLoader()).loadAsync('/assets/models/large-reinforced-crate.glb');
  const bounds=new T.Box3().setFromObject(gltf.scene),size=bounds.getSize(new T.Vector3());
  if(Math.abs(size.x-3.2)>.02||Math.abs(size.y-1.3)>.02||Math.abs(size.z-1.7)>.02)throw new Error('Crate export dimensions do not match collision envelope');
  let triangles=0,meshes=0;const materials=new Set<T.Material>();
  gltf.scene.traverse(o=>{if(o instanceof T.Mesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;o.castShadow=true;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});
  // Existing cover damage, ray collision, A*, and support all use this same record.
  arena.cover(0,-2,3.2,1.7,1.3,350);
  const cover=arena.covers[arena.covers.length-1];
  for(const child of [...cover.mesh.children]){cover.mesh.remove(child);if(child instanceof T.Mesh)(child.material as T.Material).dispose();}
  cover.mesh.add(gltf.scene);cover.mesh.name='TEST_LARGE_REINFORCED_CRATE';
  const colors=new Map<T.MeshStandardMaterial,T.Color>();for(const m of materials)if(m instanceof T.MeshStandardMaterial)colors.set(m,m.color.clone());
  // The test candidate restores its damage tint on redeploy; other covers untouched.
  const reset=arena.reset.bind(arena);arena.reset=()=>{reset();for(const [m,color] of colors)m.color.copy(color);};
  crateTest.cover=cover;crateTest.ready=true;crateTest.metrics={triangles,meshes,materials:materials.size,dimensions:size.toArray(),loadMilliseconds:performance.now()-start,renderer:renderer.info.render};
  document.documentElement.dataset.crateAsset='ready';
 }catch(error){crateTest.error=String(error);document.documentElement.dataset.crateAsset='error';console.error('Crate test asset failed; original arena preserved.',error);}
}
