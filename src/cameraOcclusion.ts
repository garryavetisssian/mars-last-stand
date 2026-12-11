import * as T from 'three';
import type {Arena} from './world';
/** Fade each intersecting environmental section, without changing any collision proxies. */
export class CameraOcclusion{
 private bounds=new WeakMap<T.Mesh,T.Box3>();private revision=-1;private entries:{mesh:T.Mesh;box:T.Box3;original:T.Material|T.Material[]|null;materials:T.Material[]|null;opacity:number;hold:number}[]=[];
 private probes=Array.from({length:5},()=>({ray:new T.Ray(),distance:0}));private target=new T.Vector3();private hit=new T.Vector3();private elapsed=0;
 private restore(e:{mesh:T.Mesh;original:T.Material|T.Material[]|null;materials:T.Material[]|null}){if(!e.materials)return;if(e.original)e.mesh.material=e.original;for(const m of e.materials)m.dispose();e.materials=null;e.original=null;}
 update(arena:Arena,camera:T.Camera,player:T.Vector3,dt:number){
 this.elapsed+=dt;if(this.elapsed>=.08||this.revision<0){const visualRevision=arena.covers?.reduce((n,c)=>c.mesh.userData.debris?n:n+(c.hp>0?1:0)+(c.visual?.damageState?.().rank??0)*13,0)??arena.revision;if(this.revision!==visualRevision){this.revision=visualRevision;const previous=new Map(this.entries.map(e=>[e.mesh,e]));const retained=new Set<T.Mesh>();this.entries=[];arena.group.updateMatrixWorld(true);arena.group.traverse(o=>{if(!(o instanceof T.Mesh)||o.name.startsWith('Continuous_Martian_Heightfield')||o.name==='Distant_Continuous_Escarpments'||o.name.startsWith('FRACTURED_BASALT_BELTS'))return;let box=this.bounds.get(o);if(!box){box=new T.Box3().setFromObject(o);this.bounds.set(o,box);}if(box.max.y-box.min.y<.4)return;retained.add(o);this.entries.push(previous.get(o)??{mesh:o,box,original:null,materials:null,opacity:1,hold:0});});for(const [mesh,entry]of previous)if(!retained.has(mesh))this.restore(entry);}}
 if(this.elapsed>=.08){this.elapsed=0;
 // These five player rays are identical for every occluder: compute them once per scan.
 const offsets=[[0,1,0],[-.3,1,0],[.3,1,0],[0,.35,0],[0,1.65,0]];
 for(let i=0;i<this.probes.length;i++){const p=this.probes[i],o=offsets[i];this.target.set(player.x+o[0],player.y+o[1],player.z+o[2]);p.distance=camera.position.distanceTo(this.target)-.4;p.ray.set(camera.position,this.target.sub(camera.position).normalize());}
 for(const e of this.entries){if(!e.mesh.visible)continue;for(const p of this.probes){const hit=p.ray.intersectBox(e.box,this.hit);if(hit&&p.distance>0&&camera.position.distanceToSquared(hit)<p.distance*p.distance){e.hold=.2;break;}}}}

 for(const e of this.entries){e.hold=Math.max(0,e.hold-dt);const target=e.hold>0?.2:1;if(target<1&&!e.materials){e.original=e.mesh.material;e.materials=(Array.isArray(e.mesh.material)?e.mesh.material:[e.mesh.material]).map(m=>m.clone());e.mesh.material=Array.isArray(e.mesh.material)?e.materials:e.materials[0];}if(!e.materials)continue;e.opacity=T.MathUtils.lerp(e.opacity,target,1-Math.exp(-12*dt));if(e.opacity>.995&&target===1){e.opacity=1;this.restore(e);continue;}for(const m of e.materials){m.transparent=e.opacity<1;m.opacity=e.opacity;m.depthWrite=e.opacity===1;}}
 }
}
