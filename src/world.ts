import {blocksProjectiles,blocksCharacters,type CollisionCategory} from './collisionPolicy.ts';
import {terrainHeight,terrainSlope,terrainSpec,terrainSegment} from './terrainHeight';
import {NavigationGrid} from './navigation.ts';
import {WORLD_LIMIT} from './platform';
import * as T from 'three';
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function mat(c:number,glow=0){return new T.MeshStandardMaterial({color:c,roughness:.72,metalness:.35,emissive:glow,emissiveIntensity:1.5});}
const geo=new T.BoxGeometry(1,1,1), sphere=new T.IcosahedronGeometry(1,1);
export function part(g:T.Object3D,c:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,round=false,glow=0){const m=new T.Mesh(round?sphere:geo,mat(c,glow));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
export function actor(type=-1){const g=new T.Group();const c=type<0?0x344653:[0x973f31,0x714bbc,0x557b48,0x955630,0x292f43][type];const light=type<0?0x62edf3:[0xff482f,0xa78aff,0x8cff94,0xffa335,0x53baff][type];const bulk=type===3?1.45:1;
 part(g,c,0,1.15,0,.75*bulk,.8,.45,true);part(g,0x1a2530,0,1.78,0,.48,.45,.46,true);part(g,light,0,1.8,.25,.36,.1,.05,false,light);
 for(const s of [-1,1]){part(g,c,s*.5*bulk,1.4,0,.3,.36,.44,true);part(g,c,s*.25,.5,0,.22,.7,.24);part(g,0x18202a,s*.25,.12,.13,.3,.22,.46);part(g,c,s*.53,1,.1,.18,.5,.23);}
 if(type<0){part(g,0x192834,0,1.25,-.35,.5,.65,.3);part(g,0xff8d45,-.15,1.2,-.53,.08,.35,.05,false,0xff6722);part(g,0x16212a,.43,1.05,.6,.2,.25,1);part(g,0x73e9ff,.43,1.05,1.13,.12,.12,.12,false,0x73e9ff);for(let i=0;i<3;i++)part(g,0xc16d3f,-.28+i*.24,1.2,.25,.13,.22,.08);}
 if(type===0){g.scale.set(1,.7,1.3);for(const s of [-1,1]){const claw=part(g,0x322328,s*.7,.55,.65,.12,.7,.13);claw.rotation.x=.7;part(g,c,s*.6,.65,-.5,.16,.8,.16);}}
 if(type===1){g.scale.y=1.5;part(g,light,0,1.1,.28,.2,.4,.15,true,light);}
 if(type===2){part(g,c,0,.95,-.65,.85,.65,.9,true);part(g,light,0,1.3,.6,.3,.3,.65,true,light);for(const s of [-1,1])for(const z of [-.5,.5]){const l=part(g,c,s*.65,.4,z,.12,.9,.13);l.rotation.z=s*.6;}}
 if(type===3){part(g,c,0,1.7,-.3,1.2,.8,.75,true);part(g,light,0,2,-.1,.55,.45,.55,true,light);}
 if(type===4){g.scale.set(1.1,1.35,1.1);part(g,0x243a52,.55,1.15,.7,.3,.35,1);part(g,light,.55,1.15,1.25,.2,.2,.1,false,light);}
 return g;}
export type CoverVisual={assetId:string;impact?:(point:T.Vector3)=>void;update?:(dt:number)=>void;damageState?:()=>{rank:number;name:string;epoch:number;events:number;severity:number};dispose?:()=>void;fragmentSource?:()=>T.Object3D;state:()=>string;sync:()=>void;reset:()=>void;setOpacity:(target:number,dt:number)=>void};
export type Cover={category?:CollisionCategory;projectileBlocking?:boolean;damageParent?:Cover;supportOnly?:boolean;mesh:T.Group,x:number,z:number,w:number,d:number,h:number,hp:number,max:number,barrel:boolean;base?:number;step?:boolean;assetId?:string;structural?:boolean;characterBlocking?:boolean;navigationObstacle?:boolean;round?:boolean;dynamic?:boolean;visual?:CoverVisual};
export const navigationStats={calls:0,totalMs:0,maxMs:0,expanded:0,cacheHits:0};
export class Arena {queries={hit:0,blocked:0};covers:Cover[]=[];group=new T.Group();revision=0;private navigation=new NavigationGrid();
 constructor(public scene:T.Scene){scene.add(this.group);const ground=part(this.group,0x925c42,0,-.3,0,220,.5,220);ground.receiveShadow=true;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#925c42';ctx.fillRect(0,0,512,512);let seed=17;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};for(let i=0;i<26000;i++){const shade=rand()>.5?'rgba(35,20,15,.10)':'rgba(255,213,164,.09)';ctx.fillStyle=shade;ctx.fillRect(rand()*512,rand()*512,rand()*3+1,rand()*2+1);}const texture=new T.CanvasTexture(canvas);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(36,36);(ground.material as T.MeshStandardMaterial).map=texture;
 // Inset landing pad and service strips remain traversable.
 const pad=new T.Mesh(new T.CylinderGeometry(4.8,4.8,.05,48),mat(0x626969));pad.position.set(0,.015,3);pad.receiveShadow=true;this.group.add(pad);const ring=new T.Mesh(new T.RingGeometry(4.25,4.35,64),new T.MeshBasicMaterial({color:0xb9a576,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(0,.05,3);this.group.add(ring);for(let i=0;i<12;i++){part(this.group,0x66635b,i*2.2-13,.015,-28,1.9,.05,2.8);}

 for(let i=0;i<450;i++){const x=Math.sin(i*42.1)*52,z=Math.cos(i*19.7)*52;const r=part(this.group,i%3?0x88553e:0x523c34,x,0,z,.15+(i%5)*.13,.1+(i%4)*.09,.2+(i%3)*.14,true);r.userData.environmentRock=true;r.rotation.y=i;}
 for(const s of [-1,1]){this.cover(s*106,0,2,214,4,Infinity);this.covers.at(-1)!.mesh.userData.boundaryProxy=true;this.covers.at(-1)!.mesh.visible=false;this.cover(0,s*106,214,2,4,Infinity);this.covers.at(-1)!.mesh.userData.boundaryProxy=true;this.covers.at(-1)!.mesh.visible=false;}
 const layouts=[[-17,-14,8,4,3],[-7,-20,4,7,3],[16,-18,9,5,3],[21,0,5,10,4],[-21,9,6,9,3],[-9,19,10,4,2],[12,16,7,4,3],[0,-9,5,2,1],[-10,2,4,2,1],[7,6,5,2,1]];
 layouts.forEach((a,i)=>this.cover(a[0],a[1],a[2],a[3],a[4],i===0?420:i===1?260:150+i*20));
 const ids=['OBS-CONTAINER','CRATES','OBS-TANK','OBS-GENERATOR','OBS-PIPES','OBS-MACHINERY','OBS-PIPE-SECTION','OBS-METAL','OBS-CONCRETE','OBS-SANDBAG'];this.covers.slice(4).forEach((c,i)=>c.assetId=ids[i]);
 for(let i=0;i<13;i++)this.cover(Math.sin(i*7.2)*26,Math.cos(i*8.5)*26,1.1,1.1,1.5,40,true);
 const zones=[[-58,-52],[0,-67],[59,-49],[-61,42],[1,65],[62,43]];
 for(const [x,z] of zones){
  part(this.group,0x655d52,x,.005,z,25,.04,23);
  for(const [dx,dz,id,w,d,h] of [[-13,8,'OBS-CONTAINER',6,2.6,2.4],[12,7,'OBS-CONCRETE',4,1,1],[9,-10,'OBS-SANDBAG',4,1.2,.9],[-12,-10,'OBS-ROCK',3,2.4,1.6]] as [number,number,string,number,number,number][]){this.cover(x+dx,z+dz,w,d,h,180);this.covers.at(-1)!.assetId=id;}
 }
 for(const x of [-38,38])for(const z of [-42,0,42]){this.cover(x,z,3.5,2,1.5,140);this.covers.at(-1)!.assetId='OBS-ROCK';}
 for(let i=0;i<6;i++){const x=i%2?29:-29,z=Math.floor(i/2)*22-22,assembly=new T.Group();assembly.name='Industrial_Pole_'+i;assembly.userData.terrainAssembly=true;assembly.position.set(x,0,z);this.group.add(assembly);part(assembly,0x39464c,0,5,0,1,10,1);part(assembly,0x7c8b8e,0,10,0,5,.25,.3);part(assembly,0xff8f42,0,10.3,0,.3,.3,.3,true,0xff6833);}
 for(let i=0;i<25;i++){const a=i/25*Math.PI*2;const m=part(this.group,0x543b35,Math.cos(a)*132,2,Math.sin(a)*132,9+(i%5),7+(i%8),8,true);m.rotation.y=i;}
 }
 cover(x:number,z:number,w:number,d:number,h:number,hp:number,barrel=false){const g=new T.Group();g.position.set(x,0,z);this.group.add(g);part(g,barrel?0xa34c27:hp===Infinity?0x4d5556:0x53666b,0,h/2,0,w,h,d,barrel);if(!barrel){for(let i=0;i<Math.max(2,w);i++)part(g,0x29383e,-w/2+(i+.5)*w/Math.max(2,w),h/2,d/2+.025,.07,h*.85,.05);part(g,0xde9a50,0,h*.8,d/2+.05,w*.8,.13,.06);}else part(g,0xff9b45,0,h*.65,.5,.7,.18,.1,false,0xff5c15);this.covers.push({mesh:g,x,z,w,d,h,hp,max:hp,barrel});}
 blocked(x:number,z:number,r=.55,y=terrainHeight(x,z)){this.queries.blocked++;return terrainSlope(x,z)>terrainSpec.maxSlope||Math.abs(x)>WORLD_LIMIT||Math.abs(z)>WORLD_LIMIT||this.covers.some(c=>Math.abs(x-c.x)<c.w/2+r&&Math.abs(z-c.z)<c.d/2+r&&!c.supportOnly&&c.hp>0&&y<c.h&&y+1.8>(c.base??0)&&!c.step&&blocksCharacters(c));}
 move(pos:T.Vector3,dx:number,dz:number,r=.55,y=0){if(!this.blocked(pos.x+dx,pos.z,r,y))pos.x+=dx;if(!this.blocked(pos.x,pos.z+dz,r,y))pos.z+=dz;}
 // Segment slabs provide swept collision, including height, for fast rifle rounds.
 hit(a:T.Vector3,b:T.Vector3,navigation=false,ignore:Cover[]=[]){this.queries.hit++;let best=1;let obj:Cover|undefined;const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x),minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y),minZ=Math.min(a.z,b.z),maxZ=Math.max(a.z,b.z),dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 for(const c of this.covers){const x0=c.x-c.w/2,x1=c.x+c.w/2,z0=c.z-c.d/2,z1=c.z+c.d/2,y0=c.base??0;if(c.hp<=0||maxX<x0||minX>x1||maxZ<z0||minZ>z1||maxY<y0||minY>c.h)continue;if(ignore.length&&ignore.includes(c))continue;if(navigation?(c.supportOnly||c.navigationObstacle===false||c.characterBlocking===false):!blocksProjectiles(c))continue;
 let lo=0,hi=1,t1:number,t2:number;
 if(Math.abs(dx)<.00001){if(a.x<x0||a.x>x1)continue;}else{t1=(x0-a.x)/dx;t2=(x1-a.x)/dx;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));}
 if(lo>hi)continue;if(Math.abs(dy)<.00001){if(a.y<y0||a.y>c.h)continue;}else{t1=(y0-a.y)/dy;t2=(c.h-a.y)/dy;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));}
 if(lo>hi)continue;if(Math.abs(dz)<.00001){if(a.z<z0||a.z>z1)continue;}else{t1=(z0-a.z)/dz;t2=(z1-a.z)/dz;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));}
 if(lo<=hi&&hi>=0&&lo<best){best=lo;obj=c;}}return {t:best,obj};}
 occluded(a:T.Vector3,b:T.Vector3){return !!this.hit(a,b,true).obj||terrainSegment(a,b)<.999;}
 // A* uses inflated obstacle cells and disallows corner cutting. It reads live cover state.
 path(from:T.Vector3,to:T.Vector3){
 for(const root of this.group.children)for(const r of root.userData.interiorRoutes??[]){
  const middle=r.front.clone().add(r.back).multiplyScalar(.5);
  if(Math.abs(to.x-middle.x)>1.2||to.z>r.front.z-1||to.z<r.back.z+1)continue;
  const portal=from.distanceTo(r.front)<from.distanceTo(r.back)?r.front:r.back;
  const inside=portal.clone();inside.z+=portal===r.front?-2:2;
  if(!this.hit(inside.clone().add(v(0,.8,0)),to.clone().add(v(0,.8,0))).obj){
   const route=this.navigation.path(from,portal,this.covers,this.revision).map(p=>v(p.x,p.y,p.z));Object.assign(navigationStats,this.navigation.stats);
   return [...route,portal.clone(),inside,to.clone()];
  }
 }
 const route=this.navigation.path(from,to,this.covers,this.revision);Object.assign(navigationStats,this.navigation.stats);return route.map(p=>v(p.x,p.y,p.z));}

 reset(){for(const c of this.covers){c.hp=c.max;c.mesh.visible=!c.mesh.userData.boundaryProxy;c.mesh.scale.setScalar(1);c.visual?.reset();}this.revision++;}
}
