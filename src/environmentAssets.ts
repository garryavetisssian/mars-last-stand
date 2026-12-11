import {sharedTextures} from './textureSources.ts';
import {installDamageAppearance} from './damageAppearance';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Arena,Cover,CoverVisual} from './world';

export const sharedEnvironmentMaterials=new Map<string,T.MeshStandardMaterial>();
type Stage='intact'|'damaged'|'heavy'|'destroyed';
type Entry={url:string;materialKeys:string[]};
type Piece={geometry:T.BufferGeometry;material:T.MeshStandardMaterial};
type Raw={pieces:Piece[];bounds:T.Box3};
type Tile={id:string;x:number;z:number;w:number;d:number;y:number;h:number};
export const environmentAssets={ready:false,errors:[] as string[],assets:[] as string[],covers:0,decorations:0,loadMilliseconds:0,statesLoaded:0};
const stages:Stage[]=['intact','damaged','heavy','destroyed'];
export function damageStage(hp:number,max:number):Stage{return hp<=0?'destroyed':hp/max<=1/3?'heavy':hp/max<=2/3?'damaged':'intact';}
const suffix:Record<Stage,string>={intact:'',damaged:'-DAMAGED',heavy:'-HEAVY',destroyed:'-DESTROYED'};
const decks=new Set(['OBS-TANK','OBS-GENERATOR','OBS-PIPES','OBS-MACHINERY','OBS-PIPE-SECTION']);
const snapshots=new WeakMap<Arena,()=>void>();
export function rollbackEnvironment(arena:Arena){snapshots.get(arena)?.();}

export async function installEnvironment(arena:Arena,renderer:T.WebGLRenderer){
 const start=performance.now();const baseline=arena.covers.slice();
 const index:{files:Record<string,Entry>}=await fetch('/assets/environment-index.json').then(r=>{if(!r.ok)throw Error('Asset index unavailable');return r.json();});
 const loader=sharedTextures(new GLTFLoader()),rawCache=new Map<string,Promise<Raw>>(),templateCache=new Map<string,Piece[]>();
 const canonical=sharedEnvironmentMaterials;const retainedTextures=new Set<T.Texture>();
 const textureSlots=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'] as const;
 async function raw(id:string):Promise<Raw>{
  let promise=rawCache.get(id);if(promise)return promise;
  promise=(async()=>{
   const entry=index.files[id];if(!entry)throw Error('Missing asset '+id);
   const gltf=await loader.loadAsync(entry.url);gltf.scene.updateMatrixWorld(true);
   const buckets=new Map<T.MeshStandardMaterial,T.BufferGeometry[]>();const originals=new Set<T.Material>();
   gltf.scene.traverse(o=>{
    if(!(o instanceof T.Mesh)||o.name.startsWith('COLLIDER'))return;
    const source=Array.isArray(o.material)?o.material[0]:o.material;
    if(!(source instanceof T.MeshStandardMaterial))throw Error('Unsupported material '+id);
    const association=gltf.parser.associations.get(source) as {materials?:number}|undefined;
    const key=entry.materialKeys[association?.materials??0]??id+':'+source.uuid;
    let material=canonical.get(key);
    if(!material){material=source;canonical.set(key,material);for(const slot of textureSlots){const tex=material[slot];if(tex){tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());retainedTextures.add(tex);}}}
    else if(material!==source)originals.add(source);
    let g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(g.index){const nonIndexed=g.toNonIndexed();g.dispose();g=nonIndexed;}
    for(const attr of Object.keys(g.attributes))if(!['position','normal','uv','uv1'].includes(attr))g.deleteAttribute(attr);
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    if(!g.attributes.uv1)g.setAttribute('uv1',g.attributes.uv.clone());
    g.clearGroups();const list=buckets.get(material)??[];list.push(g);buckets.set(material,list);
   });
   const pieces:Piece[]=[];const bounds=new T.Box3();
   for(const [material,geometries] of buckets){const geometry=mergeGeometries(geometries,false);if(!geometry)throw Error('Merge failed '+id);for(const g of geometries)g.dispose();geometry.computeBoundingBox();bounds.union(geometry.boundingBox!);pieces.push({geometry,material});}
   for(const source of originals){if(source instanceof T.MeshStandardMaterial)for(const slot of textureSlots){const texture=source[slot];if(texture&&!retainedTextures.has(texture))texture.dispose();}source.dispose();}
   if(!pieces.length||bounds.isEmpty())throw Error('Empty asset '+id);environmentAssets.assets.push(id);return {pieces,bounds};
  })();rawCache.set(id,promise);return promise;
 }
 async function template(id:string,stage:Stage,rotate:boolean):Promise<Piece[]>{
  const key=id+stage+rotate;if(templateCache.has(key))return templateCache.get(key)!;
  const [reference,source]=await Promise.all([raw(id),raw(id+suffix[stage])]);
  const rotation=new T.Matrix4().makeRotationY(rotate?Math.PI/2:0);const refBounds=reference.bounds.clone().applyMatrix4(rotation);const size=refBounds.getSize(new T.Vector3()),center=refBounds.getCenter(new T.Vector3());
  const transform=new T.Matrix4().makeScale(1/size.x,1/size.y,1/size.z).multiply(new T.Matrix4().makeTranslation(-center.x,-refBounds.min.y,-center.z)).multiply(rotation);
  const pieces=source.pieces.map(p=>{const geometry=p.geometry.clone().applyMatrix4(transform);geometry.computeBoundingBox();geometry.computeBoundingSphere();return {geometry,material:p.material};});
  templateCache.set(key,pieces);return pieces;
 }
 function chooseRotation(box:T.Box3,w:number,d:number){const s=box.getSize(new T.Vector3());return Math.abs(Math.log((s.z/s.x)/(w/d)))<Math.abs(Math.log((s.x/s.z)/(w/d)));}
 function tiles(c:Cover,id:string):Tile[]{
  if(id!=='CRATES')return [{id,x:0,z:0,w:c.w,d:c.d,y:0,h:c.h}];
  const result:Tile[]=[];for(let level=0;level<2;level++)for(let col=0;col<2;col++)for(let row=0;row<2;row++){
   const small=level===1&&row===0;const depth=c.d/2;
   if(small)for(let sub=0;sub<2;sub++)result.push({id:'OBS-SMALL',x:(col-.5)*c.w/2,z:(row-.5)*depth+(sub-.5)*depth/2,w:c.w/2,d:depth/2,y:level*c.h/2,h:c.h/2});
   else result.push({id:'OBS-LARGE',x:(col-.5)*c.w/2,z:(row-.5)*depth,w:c.w/2,d:depth,y:level*c.h/2,h:c.h/2});
  }return result;
 }
 const removers:(()=>void)[]=[];
 async function cover(c:Cover,id:string){
  const cells=tiles(c,id),available:Stage[]=['intact'];
  const groups=new Map<Stage,T.Group>(),materials=new Map<T.MeshStandardMaterial,T.MeshStandardMaterial>();
  function local(m:T.MeshStandardMaterial){let n=materials.get(m);if(!n){n=m.clone();materials.set(m,n);}return n;}
  for(const stage of available){const g=new T.Group();g.name='STATE_'+stage;const batches=new Map<string,{piece:Piece;matrices:T.Matrix4[]}>();
   for(const cell of cells){const reference=await raw(cell.id),rotate=chooseRotation(reference.bounds,cell.w,cell.d);let pieces:Piece[];
    try{pieces=await template(cell.id,stage,rotate);}catch(error){environmentAssets.errors.push(String(error));if(stage==='intact')throw error;pieces=stage==='destroyed'?[]:await template(cell.id,'intact',rotate);}
    for(const piece of pieces){const key=piece.geometry.uuid;let batch=batches.get(key);if(!batch){batch={piece,matrices:[]};batches.set(key,batch);}batch.matrices.push(new T.Matrix4().makeTranslation(cell.x,stage==='destroyed'?.008:cell.y,cell.z).multiply(new T.Matrix4().makeScale(cell.w,cell.h,cell.d)));}
   }
   for(const {piece,matrices} of batches.values()){const mesh=new T.InstancedMesh(piece.geometry,local(piece.material),matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=stage!=='destroyed';mesh.receiveShadow=true;g.add(mesh);}
   // A visible structural deck retains the exact existing flat support plane on machinery bays.
   if(stage!=='destroyed'&&decks.has(id)){
    const mat=new T.MeshStandardMaterial({color:0x424747,metalness:.65,roughness:.8});materials.set(mat,mat);
    const count=Math.ceil(c.d/.18);const deck=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,count+8);for(let i=0;i<count;i++)deck.setMatrixAt(i,new T.Matrix4().makeTranslation(0,c.h-.015,-c.d/2+(i+.5)*c.d/count).multiply(new T.Matrix4().makeScale(c.w,.03,.035)));let n=count;const put=(x:number,y:number,z:number,w:number,h:number,d:number)=>deck.setMatrixAt(n++,new T.Matrix4().makeTranslation(x,y,z).multiply(new T.Matrix4().makeScale(w,h,d)));for(const x of [-1,1])for(const z of [-1,1])put(x*(c.w/2-.03),(c.h-.03)/2,z*(c.d/2-.03),.06,c.h-.03,.06);for(const x of [-1,1])put(x*(c.w/2-.03),c.h-.04,0,.06,.08,c.d);for(const z of [-1,1])put(0,c.h-.04,z*(c.d/2-.03),c.w,.08,.06);deck.instanceMatrix.needsUpdate=true;deck.name='ORIGINAL_COLLIDER_SUPPORT_GRATING';deck.castShadow=true;deck.receiveShadow=true;g.add(deck);
   }
   g.visible=false;groups.set(stage,g);
  }
  const original=[...c.mesh.children];const root=new T.Group();root.name='ENV_'+id;for(const g of groups.values())root.add(g);
  original.forEach(o=>c.mesh.remove(o));c.mesh.add(root);
  groups.get('intact')!.visible=true;const visual=installDamageAppearance(c,root,id);environmentAssets.covers++;
  removers.push(()=>{visual.dispose?.();delete c.visual;c.mesh.remove(root);original.forEach(o=>c.mesh.add(o));c.mesh.visible=c.hp>0;for(const m of materials.values())m.dispose();});
 }
 // Pre-warm unique GLB downloads concurrently while preserving deterministic cover assembly order.
 const prefetchIds=new Set<string>(['OBS-CONCRETE-DEBRIS','OBS-ROCK']);
 for(const c of baseline)if(c.assetId)for(const cell of tiles(c,c.assetId))prefetchIds.add(cell.id);
 if(baseline.some(c=>c.barrel))prefetchIds.add('OBS-BARREL');
 await Promise.allSettled([...prefetchIds].map(id=>raw(id)));
 for(const c of baseline.filter(c=>c.assetId)){try{await cover(c,c.assetId!);}catch(error){environmentAssets.errors.push(String(error));}}
 for(const c of baseline.filter(c=>c.barrel)){try{await cover(c,'OBS-BARREL');}catch(error){environmentAssets.errors.push(String(error));}}
 // Replace only existing small, non-solid ground dressing; retain position and dimensions.
 const rocks=arena.group.children.filter(o=>o.userData.environmentRock).filter((_,i)=>i%18===0).slice(0,24);
 for(let i=0;i<rocks.length;i++){
  const original=rocks[i] as T.Mesh,id=i%3===0?'OBS-CONCRETE-DEBRIS':'OBS-ROCK';
  try{const parts=await template(id,'intact',false),g=new T.Group();g.name='DRESS_'+id;g.position.copy(original.position);g.scale.copy(original.scale);g.rotation.copy(original.rotation);
   for(const p of parts){const mesh=new T.Mesh(p.geometry,p.material);mesh.receiveShadow=true;g.add(mesh);}arena.group.add(g);original.visible=false;environmentAssets.decorations++;removers.push(()=>{arena.group.remove(g);original.visible=true;});
  }catch(error){environmentAssets.errors.push(String(error));}
 }
 // Batch untouched static dressing by its existing material color; keep native replacement rocks separate.
 const rockBatches=new Map<number,T.Mesh[]>();for(const o of arena.group.children)if(o instanceof T.Mesh&&o.visible&&o.userData.environmentRock){const color=(o.material as T.MeshStandardMaterial).color.getHex();const list=rockBatches.get(color)??[];list.push(o);rockBatches.set(color,list);}
 for(const list of rockBatches.values()){const first=list[0],batch=new T.InstancedMesh(first.geometry,first.material,list.length);batch.name='STATIC_TERRAIN_ROCKS';batch.castShadow=true;batch.receiveShadow=true;list.forEach((o,i)=>{o.updateMatrix();batch.setMatrixAt(i,o.matrix);o.visible=false;});batch.instanceMatrix.needsUpdate=true;arena.group.add(batch);removers.push(()=>{arena.group.remove(batch);list.forEach(o=>o.visible=true);batch.dispose();});}
 snapshots.set(arena,()=>{for(const remove of removers)remove();snapshots.delete(arena);environmentAssets.ready=false;document.documentElement.dataset.environmentAssets='rollback';});
 environmentAssets.statesLoaded=environmentAssets.assets.filter(id=>/-DAMAGED$|-HEAVY$|-DESTROYED$/.test(id)).length;
 environmentAssets.loadMilliseconds=performance.now()-start;environmentAssets.ready=true;document.documentElement.dataset.environmentAssets='ready';
}
