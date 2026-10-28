import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {Cover} from './world';

export type DestructionKind='crate'|'container'|'metal'|'concrete'|'pipe'|'machine'|'fuel'|'rock'|'fabric'|'organic';
export function destructionKind(c:Pick<Cover,'barrel'|'assetId'|'visual'>):DestructionKind{
 const id=c.visual?.assetId??c.assetId??'';
 if(/ALIEN/.test(id))return 'organic';
 if(c.barrel||/TANK|BARREL/.test(id))return 'fuel';
 if(/CONCRETE|STRUCTURAL/.test(id))return 'concrete';
 if(/PIPE/.test(id))return 'pipe';
 if(/GENERATOR|MACHINERY/.test(id))return 'machine';
 if(/CONTAINER/.test(id))return 'container';
 if(/ROCK/.test(id))return 'rock';
 if(/SANDBAG/.test(id))return 'fabric';
 if(/METAL/.test(id))return 'metal';
 return 'crate';
}
export const chunkCount=(kind:DestructionKind,width:number)=>kind==='fuel'||kind==='organic'?4:width>=6?8:6;

// These are closed, intentionally sized parts. Source GLB triangles are never cut or deformed.
export class DestructionPrefabs{
 private vertexMaterials=new Map<string,T.MeshStandardMaterial>();private prefabs=new Map<string,T.Group>();private free=new Map<string,T.Group[]>();private created=0;private reused=0;
 private materials={
  organic:new T.MeshStandardMaterial({color:0x52653b,metalness:0,roughness:.65}),
  white:new T.MeshStandardMaterial({color:0xbcb8ab,metalness:.62,roughness:.79}),
  metal:new T.MeshStandardMaterial({color:0x424b4e,metalness:.82,roughness:.71}),
  orange:new T.MeshStandardMaterial({color:0xb96532,metalness:.6,roughness:.82}),
  concrete:new T.MeshStandardMaterial({color:0x948579,metalness:0,roughness:.98}),
  rock:new T.MeshStandardMaterial({color:0x87503b,metalness:0,roughness:1}),
  fabric:new T.MeshStandardMaterial({color:0x9c8765,metalness:0,roughness:1}),
  scorch:new T.MeshStandardMaterial({color:0x393632,metalness:.55,roughness:.94})
 };
 private box=new RoundedBoxGeometry(1,1,1,1,.075);
 private rubble=new T.DodecahedronGeometry(.5,0);
 private motor=new T.CylinderGeometry(.27,.27,.7,12,1,false).rotateZ(Math.PI/2);
 private pipe=new T.LatheGeometry([new T.Vector2(.14,-.43),new T.Vector2(.22,-.43),new T.Vector2(.22,.43),new T.Vector2(.14,.43),new T.Vector2(.14,-.43)],12).rotateZ(Math.PI/2);
 private clamp=new T.TorusGeometry(.235,.035,4,12).rotateY(Math.PI/2);
 private shell:T.ExtrudeGeometry;
 constructor(){
  const shape=new T.Shape(),outer=.4,inner=.31,a=.9;
  shape.moveTo(Math.cos(-a)*outer,Math.sin(-a)*outer);shape.absarc(0,0,outer,-a,a,false);shape.lineTo(Math.cos(a)*inner,Math.sin(a)*inner);shape.absarc(0,0,inner,a,-a,true);shape.closePath();
  this.shell=new T.ExtrudeGeometry(shape,{depth:.65,bevelEnabled:true,bevelSize:.015,bevelThickness:.015,bevelSegments:1,steps:1,curveSegments:8});this.shell.center();
  for(const [name,material]of Object.entries(this.materials))material.name='DEBRIS_'+name;
 }
 private part(root:T.Group,geometry:T.BufferGeometry,mat:keyof DestructionPrefabs['materials'],x=0,y=0,z=0,sx=1,sy=1,sz=1){const mesh=new T.Mesh(geometry,this.materials[mat]);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.receiveShadow=true;mesh.castShadow=false;root.add(mesh);return mesh;}
 private template(kind:DestructionKind,index:number){const variant=index%4,key=kind+':'+variant;let root=this.prefabs.get(key);if(root)return root;root=new T.Group();root.name='DEBRIS_'+key;const box=(mat:keyof DestructionPrefabs['materials'],x:number,y:number,z:number,sx:number,sy:number,sz:number)=>this.part(root!,this.box,mat,x,y,z,sx,sy,sz);
  if(kind==='organic'){if(variant%2===0){this.part(root,this.rubble,'organic',0,0,0,.9,.65,.8);box('organic',.25,-.15,0,.35,.2,.3);}else{box('organic',0,0,0,.65,.24,.28);this.part(root,this.rubble,'organic',.28,0,0,.38,.38,.38);}}
  else if(kind==='concrete'||kind==='rock'){const m=this.part(root,this.rubble,kind,0,0,0,1,.65+variant*.08,.75);m.rotation.set(.2*variant,.5*variant,.18);}
  else if(kind==='fabric'){box('fabric',0,0,0,.8,.36,.5);box('fabric',.1,.16,.02,.6,.22,.4);}
  else if(kind==='pipe'||(kind==='machine'&&variant===2)){this.part(root,this.pipe,kind==='machine'?'metal':'white');this.part(root,this.clamp,'metal',-.28);this.part(root,this.clamp,'orange',.28);}
  else if(kind==='fuel'){this.part(root,this.shell,variant%2?'scorch':'orange');box('metal',0,-.2,0,.16,.12,.64);}
  else if(kind==='machine'&&variant===3){this.part(root,this.motor,'metal');this.part(root,this.clamp,'orange',-.25);this.part(root,this.clamp,'metal',.25);}
  else if(variant===2){box('metal',0,0,0,.72,.2,.2);box('orange',-.27,0,0,.16,.25,.25);}
  else if(variant===3){box('metal',0,0,0,.55,.16,.2);box('metal',-.2,.17,0,.16,.4,.2);box('orange',-.2,.27,.12,.18,.15,.05);}
  else {box(kind==='metal'?'metal':'white',0,0,0,kind==='container'?1.05:.85,.62,.14);box('metal',0,-.22,.09,.79,.09,.1);box('orange',-.3,.13,.09,.17,.25,.06);}
  // Center every part set on a true local pivot; caches store conservative local bounds.
  root.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(root),center=bounds.getCenter(new T.Vector3());for(const child of root.children)child.position.sub(center);root.updateMatrixWorld(true);
  // Bake the few closed components into one vertex-colored draw per chunk.
  const geometries:T.BufferGeometry[]=[];
  for(const child of root.children as T.Mesh[]){child.updateMatrix();let g=child.geometry.clone();if(g.index){const expanded=g.toNonIndexed();g.dispose();g=expanded;}g.applyMatrix4(child.matrix);const color=(child.material as T.MeshStandardMaterial).color,colors=new Float32Array(g.attributes.position.count*3);for(let j=0;j<colors.length;j+=3){colors[j]=color.r;colors[j+1]=color.g;colors[j+2]=color.b;}g.setAttribute('color',new T.BufferAttribute(colors,3));geometries.push(g);}
  const geometry=mergeGeometries(geometries,false)!;geometries.forEach(g=>g.dispose());const keyMaterial=['concrete','rock','fabric','organic'].includes(kind)?kind:'metal';let material=this.vertexMaterials.get(keyMaterial);if(!material){material=this.materials[keyMaterial as keyof DestructionPrefabs['materials']].clone();material.color.setHex(0xffffff);material.vertexColors=true;material.name='DEBRIS_CLOSED_'+keyMaterial;this.vertexMaterials.set(keyMaterial,material);}root.clear();const merged=new T.Mesh(geometry,material);merged.receiveShadow=true;root.add(merged);root.updateMatrixWorld(true);root.userData.bounds=new T.Box3().setFromObject(root);root.userData.prefabKey=key;root.userData.kind=kind;root.userData.rest=(!['concrete','rock','pipe','fabric','fuel'].includes(kind)&&!(kind==='machine'&&variant>=2)&&variant!==2)?[Math.PI/2,0]:['pipe','machine','fabric'].includes(kind)?[0,0]:null;this.prefabs.set(key,root);return root;
 }
 acquire(kind:DestructionKind,index:number){const template=this.template(kind,index),key=template.userData.prefabKey as string,stock=this.free.get(key);let root=stock?.pop();if(root)this.reused++;else{root=template.clone(true);const copies=new Map<T.Material,T.Material>();root.traverse(o=>{if(o instanceof T.Mesh){const original=o.material as T.Material;let m=copies.get(original);if(!m){m=original.clone();copies.set(original,m);}o.material=m;}});this.created++;}
  root.position.set(0,0,0);root.rotation.set(0,0,0);root.scale.setScalar(1);root.visible=true;root.traverse(o=>{if(o instanceof T.Mesh){const m=o.material as T.MeshStandardMaterial;m.opacity=1;m.transparent=false;m.depthWrite=true;}});return root;
 }
 release(root:T.Group){root.removeFromParent();root.visible=false;const key=root.userData.prefabKey as string,stock=this.free.get(key)??[];stock.push(root);this.free.set(key,stock);}
 bounds(root:T.Group){return (this.prefabs.get(root.userData.prefabKey)!.userData.bounds as T.Box3).clone().applyMatrix4(new T.Matrix4().makeScale(root.scale.x,root.scale.y,root.scale.z));}
 prepare(){const kinds:DestructionKind[]=['crate','container','metal','concrete','pipe','machine','fuel','rock','fabric','organic'];for(const kind of kinds)for(let i=0;i<4;i++){const root=this.acquire(kind,i);this.release(root);}}
 info(){return {prefabs:this.prefabs.size,created:this.created,reused:this.reused,pooled:[...this.free.values()].reduce((n,a)=>n+a.length,0)};}
}
