import {sharedTextures} from './textureSources.ts';
import {registerLight} from './lightProps';
import {installDamageAppearance} from './damageAppearance';
import {terrainHeight} from './terrainHeight';
import {sharedEnvironmentMaterials} from './environmentAssets';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {v,type Arena,type Cover} from './world';
export const expansion={ready:false,loaded:[] as string[],errors:[] as string[],structures:[] as {id:string;x:number;z:number;solids:number}[]};
const placements:[string,number,number,number][]=[['BLD-BASE',-58,-52,1],['BLD-GARAGE',0,-67,1],['BLD-OUTPOST',59,-49,1],['BLD-GUARD',-61,42,1],['BLD-REACTOR',1,65,1],['BLD-COMMS',62,43,1],['VEH-MILROVER',-10,-57,1],['VEH-TRUCK',13,-73,1],['VEH-ROVER',-45,-44,1],['VEH-POD',46,56,1],['OBS-WATCHTOWER',-85,-8,1],['PROP-TOOLS',-8,-65,1],['PROP-LOCKER',8,-65,1],['PROP-TERMINAL',-60,-46,1],['PROP-SPOOL',15,60,1],['DRESS-ANTENNA',70,54,1],['DRESS-CABLE',6,55,1],['DRESS-SIGN',-49,-38,1],['ENV-CRATER',-37,64,1],['ENV-ARCH',80,-12,1],['ENV-SPIRE',-79,-76,1],['ENV-RIDGE',33,-85,1],['DRESS-SCRAP',-30,-59,1]];
for(const [x,z] of [[-58,-52],[0,-67],[59,-49],[-61,42],[1,65],[62,43]]){placements.push(['DRESS-LIGHT',x-10,z+12,1],['DRESS-BEACON',x+10,z+12,1]);}
export async function installExpansion(arena:Arena){
 const index=await fetch('/assets/environment-index.json').then(r=>r.json());
 const loader=sharedTextures(new GLTFLoader()),cache=new Map<string,Promise<T.Group>>();
 for(const [id] of placements){if(id==='ENV-CRATER'||cache.has(id))continue;const promise=loader.loadAsync('/assets/models/'+id.toLowerCase()+'.glb').then(g=>{g.scene.traverse(o=>{if(!(o instanceof T.Mesh))return;const material=Array.isArray(o.material)?o.material[0]:o.material;const association=g.parser.associations.get(material) as {materials?:number}|undefined;const key=index.files[id]?.materialKeys[association?.materials??0];if(key){const shared=sharedEnvironmentMaterials.get(key);if(shared)o.material=shared;else if(material instanceof T.MeshStandardMaterial)sharedEnvironmentMaterials.set(key,material);}});return g.scene;});promise.catch(()=>{});cache.set(id,promise);expansion.loaded.push(id);}
 for(const [id,x,z,scale] of placements){if(id==='ENV-CRATER')continue;try{
 const source=(await cache.get(id)!).clone(true);source.updateMatrixWorld(true);
 const structure=id.startsWith('BLD-');const root=new T.Group();root.name=id;root.position.set(x,id.startsWith('BLD-')?0:terrainHeight(x,z),z);root.scale.setScalar(scale);arena.group.add(root);
 const stairs:T.Box3[]=[];source.traverse(o=>{if(o instanceof T.Mesh&&/Stair.tread/i.test(o.name)){const b=new T.Box3().setFromObject(o);stairs.push(b);}});
 const stairArea=stairs.length?stairs.reduce((b,c)=>b.union(c),new T.Box3()):null;
 // Reuse each authored room floor to align an opposite service exit with its front door.
 const rooms:{name:string;box:T.Box3}[]=[];source.traverse(o=>{if(o instanceof T.Mesh&&/_floor(?:\.?\d+)?$/i.test(o.name))rooms.push({name:o.name.replace(/_floor(?:\.?\d+)?$/i,''),box:new T.Box3().setFromObject(o)});});
 root.userData.interiorRoutes=rooms.filter(r=>r.box.max.y<.5&&!/Command_tower|Entrance_gateway|Satellite_command_pedestal/.test(r.name)).map(r=>({name:r.name,front:v(x+(r.box.min.x+r.box.max.x)/2,.2,z+r.box.max.z+1.5),back:v(x+(r.box.min.x+r.box.max.x)/2,.2,z+r.box.min.z-1.5)}));
 if(id==='BLD-GARAGE'){rooms.push({name:'Hangar',box:new T.Box3(v(-4.5,0,-3),v(4.5,.24,2.6))});root.userData.interiorRoutes=[{name:'Open hangar bay',front:v(x,.24,z+5),back:v(x,.24,z-4.5)}];}
 const buckets=new Map<T.Material,T.BufferGeometry[]>();const owners:{cover:Cover;group:T.Group;box:T.Box3}[]=[];const decoration:{material:T.Material;geometry:T.BufferGeometry;box:T.Box3}[]=[];let solids=0;
 source.traverse(o=>{if(!(o instanceof T.Mesh)||/COLLIDER/.test(o.name))return;
 const g=o.geometry.clone().applyMatrix4(o.matrixWorld);g.computeBoundingBox();const box=g.boundingBox!,s=box.getSize(v()),c=box.getCenter(v());
 // Authoring meshes provide separate wall, ceiling and stair proxies; no building-sized solid boxes.
 const collision=structure&&/destructible_panel|support_column|floor|roof|Foundation|Stair_tread|Stair tread|walkway|gate_pillar|gate_beam|door_lintel|Energy_core|Reactor_foundation|Observation_crown/i.test(o.name);
 const addProxy=(box:T.Box3,step=false,breakable=false,visual?:T.Object3D)=>{const s=box.getSize(v()),c=box.getCenter(v());const mesh=new T.Group();const proxy:Cover={mesh,x:x+c.x*scale,z:z+c.z*scale,w:s.x*scale,d:s.z*scale,h:box.max.y*scale,base:Math.max(0,box.min.y*scale),hp:breakable?600:Infinity,max:breakable?600:Infinity,barrel:false,step,structural:true,assetId:o.name};if(visual){const assembly=new T.Group();assembly.name=o.name+'_damage_assembly';root.add(assembly);assembly.add(visual);assembly.userData.damageCover=proxy;proxy.mesh.userData.hitVisual=assembly;owners.push({cover:proxy,group:assembly,box:box.clone()});installDamageAppearance(proxy,assembly,'STRUCTURAL-PANEL');}proxy.mesh.userData.structure=id;if(step&&/tread/i.test(o.name)){const routes=root.userData.stairProxies??=[];routes.push(proxy);}arena.covers.push(proxy);solids++;};
 // The base wing doors need matching pedestrian gaps in its outer perimeter.
 if(id==='BLD-BASE'&&/^Perimeter/i.test(o.name)&&Math.abs(c.z)>6.5){const cx=c.x<0?-5:5;if(box.max.x>cx-1.1&&box.min.x<cx+1.1){if(/destructible_panel/i.test(o.name)){for(const [lo,hi] of [[box.min.x,Math.min(box.max.x,cx-1.1)],[Math.max(box.min.x,cx+1.1),box.max.x]])if(hi-lo>.02){const b=new T.Box3(v(lo,box.min.y,box.min.z),v(hi,box.max.y,box.max.z)),sz=b.getSize(v()),center=b.getCenter(v()),m=new T.Mesh(new T.BoxGeometry(sz.x,sz.y,sz.z),o.material);m.position.copy(center);m.castShadow=true;m.receiveShadow=true;root.add(m);addProxy(b,false,true,m);}g.dispose();return;}if(s.x<.4||/trim/i.test(o.name)){g.dispose();return;}}}
 // Open a real opposite doorway through the existing modular rear panel and its central trim.
 const room=rooms.find(r=>(o.name.startsWith(r.name+'_rear_')||o.name.startsWith(r.name+'_front_'))&&Math.min(Math.abs(c.z-r.box.min.z),Math.abs(c.z-r.box.max.z))<.5&&c.x>=r.box.min.x-.1&&c.x<=r.box.max.x+.1);
 if(room&&box.max.y>.3&&box.min.y<2.35&&!(stairArea&&box.intersectsBox(stairArea))){const cx=(room.box.min.x+room.box.max.x)/2,stairPass=!!stairArea&&box.intersectsBox(stairArea),half=stairPass?Math.max(.95,stairArea!.getSize(v()).x/2+.7):.95;
  if(box.max.x>cx-half&&box.min.x<cx+half){
   if(/destructible_panel/i.test(o.name)){for(const [lo,hi,ylo,yhi] of [[box.min.x,Math.min(box.max.x,cx-half),box.min.y,box.max.y],[Math.max(box.min.x,cx+half),box.max.x,box.min.y,box.max.y],[Math.max(box.min.x,cx-half),Math.min(box.max.x,cx+half),stairPass?box.max.y:2.35,box.max.y]])if(hi-lo>.02&&yhi-ylo>.02){const b=new T.Box3(v(lo,ylo,box.min.z),v(hi,yhi,box.max.z)),sz=b.getSize(v()),c=b.getCenter(v());const mesh=new T.Mesh(new T.BoxGeometry(sz.x,sz.y,sz.z),o.material);mesh.position.copy(c);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);addProxy(b,false,true,mesh);}g.dispose();return;}
   if(/support_column|trim/i.test(o.name)&&s.x<.4){g.dispose();return;}
  }
 }
 const opening=collision&&!/tread|floor|Foundation/i.test(o.name)&&stairArea&&stairArea.max.y+1.8>box.min.y&&stairArea.min.y<box.max.y&&box.max.x>stairArea.min.x-.4&&box.min.x<stairArea.max.x+.4&&box.max.z>stairArea.min.z-.4&&box.min.z<stairArea.max.z+.4;
 if(opening&&stairArea){
  const a=stairArea.clone();a.min.x-=.4;a.max.x+=.4;a.min.z-=1.1;a.max.z+=1.1;
  const rectangles=[[box.min.x,Math.min(box.max.x,a.min.x),box.min.z,box.max.z],[Math.max(box.min.x,a.max.x),box.max.x,box.min.z,box.max.z],[Math.max(box.min.x,a.min.x),Math.min(box.max.x,a.max.x),box.min.z,Math.min(box.max.z,a.min.z)],[Math.max(box.min.x,a.min.x),Math.min(box.max.x,a.max.x),Math.max(box.min.z,a.max.z),box.max.z]];
  for(const [xmin,xmax,zmin,zmax] of rectangles)if(xmax-xmin>.02&&zmax-zmin>.02){const b=new T.Box3(v(xmin,box.min.y,zmin),v(xmax,box.max.y,zmax)),sz=b.getSize(v()),center=b.getCenter(v());const roof=new T.Mesh(new T.BoxGeometry(sz.x,sz.y,sz.z),o.material);roof.position.copy(center);roof.castShadow=true;roof.receiveShadow=true;roof.userData.cutaway={x:x+center.x,z:z+center.z,w:sz.x,d:sz.z,base:b.min.y};root.add(roof);addProxy(b,false,true,roof);}g.dispose();return;
 }
 const breakable=structure&&/Perimeter.*destructible_panel/i.test(o.name);
 if(breakable){const panel=new T.Mesh(g,o.material);panel.castShadow=true;panel.receiveShadow=true;root.add(panel);addProxy(box,false,true,panel);return;}
 if(collision&&s.x>.01&&s.z>.01){const component=new T.Mesh(g,o.material);component.name=o.name;component.castShadow=component.receiveShadow=true;root.add(component);if(/roof|front_destructible_panel/i.test(o.name))component.userData.cutaway={x:x+c.x,z:z+c.z,w:s.x,d:s.z,base:box.min.y,wall:/front_destructible_panel/i.test(o.name)};addProxy(box,/tread|floor|Foundation/i.test(o.name),!/Foundation/i.test(o.name),component);return;}
 if(structure&&/roof|front_destructible_panel/i.test(o.name)){const mesh=new T.Mesh(g,o.material);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);mesh.userData.cutaway={x:x+c.x,z:z+c.z,w:s.x,d:s.z,base:box.min.y,wall:/front_destructible_panel/i.test(o.name)};}
 else {const material=Array.isArray(o.material)?o.material[0]:o.material;if(structure){decoration.push({material,geometry:g,box:box.clone()});return;}const list=buckets.get(material)??[];let n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(!['position','normal','uv'].includes(k))n.deleteAttribute(k);if(!n.attributes.normal)n.computeVertexNormals();if(!n.attributes.uv)n.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(n.attributes.position.count*2),2));list.push(n);buckets.set(material,list);}
 });
 // Bind manufactured trim, rails and fixtures to their nearest breakable section.
 // Merge per owner/material to avoid one draw call for every bolt.
 const attached=new Map<T.Group,Map<T.Material,T.BufferGeometry[]>>();
 for(const d of decoration){const center=d.box.getCenter(v());const owner=owners.filter(o=>Number.isFinite(o.cover.max)).reduce<typeof owners[number]|undefined>((best,o)=>!best||o.box.distanceToPoint(center)<best.box.distanceToPoint(center)?o:best,undefined);const parent=owner?.group??root;let materials=attached.get(parent);if(!materials){materials=new Map();attached.set(parent,materials);}const gs=materials.get(d.material)??[];let g=d.geometry.index?d.geometry.toNonIndexed():d.geometry;for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);if(!g.attributes.normal)g.computeVertexNormals();if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));gs.push(g);materials.set(d.material,gs);}
 for(const [parent,materials]of attached)for(const [material,gs]of materials){const geometry=mergeGeometries(gs,false);if(!geometry)throw Error('Cannot attach structure trim '+id);const mesh=new T.Mesh(geometry,material);mesh.name='Attached_trim_and_railings';mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);gs.forEach(g=>g.dispose());}
 for(const [material,gs] of buckets){const geometry=mergeGeometries(gs,false);if(!geometry)throw Error('Cannot merge '+id);const mesh=new T.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);gs.forEach(g=>g.dispose());}
 if(id==='DRESS-LIGHT'||id==='DRESS-BEACON')registerLight(arena,root,id);
 if(!structure&&!id.startsWith('ENV-')&&(!id.startsWith('DRESS-')||['DRESS-ANTENNA','DRESS-SIGN'].includes(id))){const b=new T.Box3().setFromObject(root),s=b.getSize(v()),c=b.getCenter(v());const hp=id==='OBS-WATCHTOWER'?360:180;const cover:Cover={mesh:root,x:c.x,z:c.z,w:s.x,d:s.z,h:b.max.y,base:b.min.y,hp,max:hp,barrel:false,assetId:id};root.userData.damageCover=cover;arena.covers.push(cover);installDamageAppearance(cover,root,id);}
 if(id==='ENV-SPIRE'||id==='ENV-RIDGE'||id==='ENV-ARCH'){const b=new T.Box3().setFromObject(root),size=b.getSize(v()),center=b.getCenter(v());const proxy=(x:number,z:number,w:number,d:number,h:number,base=0)=>arena.covers.push({mesh:new T.Group(),x,z,w,d,h,base,hp:Infinity,max:Infinity,barrel:false});if(id==='ENV-ARCH'){for(const side of [-1,1])proxy(center.x+side*size.x*.39,center.z,size.x*.22,size.z,b.max.y);proxy(center.x,center.z,size.x,size.z,b.max.y,b.min.y+size.y*.72);}else proxy(center.x,center.z,size.x,size.z,b.max.y);}
 if(structure&&stairArea){const center=stairArea.getCenter(v());root.userData.stairRoute={bottom:v(x+center.x,.24,z+stairArea.min.z+.1),top:v(x+center.x,stairArea.max.y,z+stairArea.max.z+.4)};}
 if(structure)expansion.structures.push({id,x,z,solids});
 }catch(e){expansion.errors.push(id+': '+e);}}
 arena.revision++;expansion.ready=true;
}
export function updateExpansion(arena:Arena,player:T.Vector3){
 for(const root of arena.group.children){if(!/^(BLD-|VEH-|PROP-|DRESS-|ENV-)/.test(root.name))continue;if(root.userData.damageCover?.hp<=0){root.visible=false;continue;}root.visible=Math.hypot(root.position.x-player.x,root.position.z-player.z)<65;
 for(const assembly of root.children){const cover=assembly.userData.damageCover as Cover|undefined;if(cover&&cover.hp<=0){assembly.visible=false;continue;}for(const mesh of assembly.userData.damageCover?assembly.children:[assembly]){const b=mesh.userData.cutaway;if(b)mesh.visible=!(Math.abs(player.x-b.x)<b.w/2+1&&(b.wall?player.z<b.z&&player.z>b.z-9:Math.abs(player.z-b.z)<b.d/2+1&&player.y+1.8<b.base));}}}
}

export function stairTarget(arena:Arena,from:T.Vector3,target:T.Vector3){
 if(target.y<from.y+.35)return null;
 for(const root of arena.group.children){const r=root.userData.stairRoute;if((root.userData.stairProxies??[]).some((c:Cover)=>c.hp<=0))continue;if(!r||Math.hypot(target.x-root.position.x,target.z-root.position.z)>12||target.y>r.top.y+.7)continue;
 if(from.y>=r.top.y-.15&&Math.hypot(from.x-r.top.x,from.z-r.top.z)<.7)return null;if(Math.abs(from.x-r.bottom.x)<1.1&&from.z>=r.bottom.z-.6&&from.z<r.top.z+.1)return r.top.clone();return r.bottom.clone();}return null;
}
