import {frameProfile} from './frameProfile.ts';
import {blocksCharacters,supportsCharacters,type CollisionCategory} from './collisionPolicy.ts';
import {terrainHeight,terrainTraversable} from './terrainHeight.ts';
export const WORLD_LIMIT=94.5;
export type Position={x:number;y:number;z:number};
export type Solid={category?:CollisionCategory;assetId?:string;x:number;z:number;w:number;d:number;h:number;hp:number;barrel?:boolean;base?:number;step?:boolean;structural?:boolean;characterBlocking?:boolean;navigationObstacle?:boolean;supportOnly?:boolean;round?:boolean;dynamic?:boolean};
/** A stable upright capsule footprint: circle against rectangular cover, ellipse for bosses. */
export const characterShape={height:1.8,step:.27,skin:.005,correctionSpeed:4} as const;
export const solidOverlap=(p:Position,c:Solid,r:number)=>c.round?Math.hypot((p.x-c.x)/(c.w/2+r),(p.z-c.z)/(c.d/2+r))<1:r===0?Math.abs(p.x-c.x)<c.w/2&&Math.abs(p.z-c.z)<c.d/2:Math.hypot(Math.max(0,Math.abs(p.x-c.x)-c.w/2),Math.max(0,Math.abs(p.z-c.z)-c.d/2))<r;
/** Continuous bounded depenetration toward verified free space, only for genuine overlap. */
export function resolvePenetration(p:Position,covers:Solid[],radius:number,dt:number){
 const active=covers.filter(c=>!c.supportOnly&&!c.step&&c.hp>0&&blocksCharacters(c)&&p.y<c.h-.02&&p.y+characterShape.height>(c.base??0)+.02);
 const embedded=active.filter(c=>solidOverlap(p,c,Math.max(0,radius-.012)));if(!embedded.length||dt<=0)return false;
 const xs=[p.x],zs=[p.z];for(const c of embedded){xs.push(c.x-c.w/2-radius-.015,c.x+c.w/2+radius+.015);zs.push(c.z-c.d/2-radius-.015,c.z+c.d/2+radius+.015);}
 const candidates:{x:number;z:number;distance:number}[]=[];for(const x of xs)for(const z of zs){const distance=Math.hypot(x-p.x,z-p.z);if(distance<.001||distance>12||Math.abs(x)>WORLD_LIMIT||Math.abs(z)>WORLD_LIMIT||terrainHeight(x,z)>p.y+.27)continue;const t={x,y:p.y,z};if(active.some(c=>solidOverlap(t,c,radius+.005)))continue;candidates.push({x,z,distance});}candidates.sort((a,b)=>a.distance-b.distance);
 for(const goal of candidates){const length=Math.min(goal.distance,characterShape.correctionSpeed*dt),nx=p.x+(goal.x-p.x)/goal.distance*length,nz=p.z+(goal.z-p.z)/goal.distance*length,next={x:nx,y:p.y,z:nz};if(active.some(c=>!embedded.includes(c)&&solidOverlap(next,c,radius)))continue;p.x=nx;p.z=nz;return true;}return false;
}
const overlaps=solidOverlap;
export function surfaceHeight(p:Position,c:Solid){if(!c.supportOnly)return c.h;const r=Math.max(Math.abs(p.x-c.x)/(c.w*.5),Math.abs(p.z-c.z)/(c.d*.5));return (c.base??0)+(c.h-(c.base??0))*Math.max(0,1-r*r);}
export function support(p:Position,covers:Solid[],radius=.5){let h=terrainHeight(p.x,p.z);for(const c of covers)if(c.hp>0&&supportsCharacters(c)&&overlaps(p,c,radius)&&(c.supportOnly||c.h<=p.y+.015))h=Math.max(h,surfaceHeight(p,c));return h;}
export class Body {
 diagnostics={supportLost:0,invalidGround:0,penetrations:0};private lastSupport?:Solid;vy=0;grounded=true;coyote=.1;buffer=0;
 requestJump(){this.buffer=.14;}
 reset(){this.lastSupport=undefined;this.vy=0;this.grounded=true;this.coyote=.1;this.buffer=0;}
 step(p:Position,dx:number,dz:number,dt:number,covers:Solid[],radius=.55,impulse=9,phase=false){return frameProfile.measure('characterCollision',()=>this.advance(p,dx,dz,dt,covers,radius,impulse,phase));}
 private advance(p:Position,dx:number,dz:number,dt:number,covers:Solid[],radius=.55,impulse=9,phase=false){
 if(this.lastSupport&&(this.lastSupport.hp<=0||!supportsCharacters(this.lastSupport))){this.diagnostics.supportLost++;this.grounded=false;this.coyote=0;this.lastSupport=undefined;}
 covers=covers.filter(c=>Math.abs(c.x-p.x)<c.w/2+Math.abs(dx)+radius+1&&Math.abs(c.z-p.z)<c.d/2+Math.abs(dz)+radius+1&&c.hp>0&&supportsCharacters(c));
 if(!phase&&resolvePenetration(p,covers,radius,Math.min(dt,.05)))this.diagnostics.penetrations++;
 const count=Math.max(1,Math.max(Math.ceil(dt/.008),Math.ceil(Math.hypot(dx,dz)/.12)));const h=dt/count;
 for(let i=0;i<count;i++){
 // Resolve terrain penetration before testing horizontal solids; steep faces must allow escape.
 const groundBefore=terrainHeight(p.x,p.z);if(p.y<groundBefore){if(groundBefore-p.y>.1)this.diagnostics.invalidGround++;p.y=groundBefore;if(this.vy<0)this.vy=0;}
 const floor=support(p,covers,radius*.85);this.grounded=this.vy<=0&&Math.abs(p.y-floor)<.02;
 if(this.grounded)this.coyote=.1;else this.coyote=Math.max(0,this.coyote-h);
 if(this.buffer>0&&(this.grounded||this.coyote>0)){this.vy=impulse;this.buffer=0;this.coyote=0;this.grounded=false;}
 this.buffer=Math.max(0,this.buffer-h);
 // Feet may cross a wall horizontally only after clearing its physical top.
 const blocked=(x:number,z:number)=>(terrainHeight(x,z)>p.y+.001&&p.y<groundBefore+.2&&!terrainTraversable(p.x,p.z,x,z))||Math.abs(x)>WORLD_LIMIT||Math.abs(z)>WORLD_LIMIT||covers.some(c=>!c.supportOnly&&!phase&&c.hp>0&&p.y<c.h-.005&&p.y+1.8>(c.base??0)+.01&&!(c.step&&this.grounded&&c.h-p.y<=.27)&&overlaps({x,y:p.y,z},c,c.step?0:radius)&&!(overlaps(p,c,radius)&&Math.hypot((x-c.x)/(c.w/2+radius),(z-c.z)/(c.d/2+radius))>Math.hypot((p.x-c.x)/(c.w/2+radius),(p.z-c.z)/(c.d/2+radius))+1e-7));
 if(!blocked(p.x+dx/count,p.z))p.x+=dx/count;
 if(!blocked(p.x,p.z+dz/count))p.z+=dz/count;
 if(this.grounded)for(const c of covers)if(c.step&&c.h>p.y&&c.h-p.y<=.27&&overlaps(p,c,0))p.y=c.h;
 if(this.grounded&&this.vy<=0){const ground=support(p,covers,radius*.85);if(Math.abs(p.y-ground)<=Math.hypot(dx/count,dz/count)*2+.18)p.y=ground;}
 const old=p.y;this.vy-=22*h;const next=old+this.vy*h;let landing=terrainHeight(p.x,p.z);
 if(this.vy>0)for(const c of covers)if(!c.supportOnly&&(c.base??0)>old+1.79&&next+1.8>=(c.base??0)&&overlaps(p,c,radius*.85)){this.vy=0;p.y=(c.base??0)-1.8;break;}
 if(this.vy<=0)for(const c of covers){const top=surfaceHeight(p,c);if(c.hp>0&&overlaps(p,c,radius*.85)&&old>=top-.015&&next<=top)landing=Math.max(landing,top);}
 if(this.vy<=0&&next<=landing){p.y=landing;this.vy=0;this.grounded=true;this.coyote=.1;}else {p.y=this.vy===0?Math.min(p.y,next):next;this.grounded=false;}
 }
 this.lastSupport=this.grounded?covers.find(c=>c.hp>0&&supportsCharacters(c)&&Math.abs(surfaceHeight(p,c)-p.y)<.025&&overlaps(p,c,radius*.85)):undefined;
 }
}
/** Choose an actual edge takeoff and inset landing point on a reachable top. */
export const alienJumpProfiles=[{impulse:14,speed:6,cooldown:3},{impulse:13.5,speed:6,cooldown:3.8},{impulse:10.8,speed:4.5,cooldown:5},{impulse:9,speed:3.6,cooldown:6},{impulse:13,speed:6,cooldown:3.5}] as const;
export function jumpLink(from:Position,target:Position,covers:Solid[],radius=.65,impulse=10,maxSpeed=4.2){
 const c=covers.find(c=>c.hp>0&&blocksCharacters(c)&&!c.supportOnly&&!c.barrel&&Math.abs(target.y-c.h)<.1&&overlaps(target,c,0));
 if(!c||c.h<=from.y+.12||c.w<radius*2+.12||c.d<radius*2+.12)return null;
 const inset=radius+.14,x=Math.max(c.x-c.w/2+inset,Math.min(c.x+c.w/2-inset,from.x)),z=Math.max(c.z-c.d/2+inset,Math.min(c.z+c.d/2-inset,from.z));
 const sides=[{x:c.x-c.w/2-radius-1,z},{x:c.x+c.w/2+radius+1,z},{x,z:c.z-c.d/2-radius-1},{x,z:c.z+c.d/2+radius+1}];
 if(from.y>terrainHeight(from.x,from.z)+.3)sides.push({x:from.x,z:from.z});sides.sort((a,b)=>Math.hypot(a.x-from.x,a.z-from.z)-Math.hypot(b.x-from.x,b.z-from.z));
 for(const side of sides){const ground=terrainHeight(side.x,side.z),onGround=Math.abs(from.y-terrainHeight(from.x,from.z))<.3,takeoff={...side,y:onGround?ground:from.y},actualSupport=support({...takeoff,y:takeoff.y+characterShape.step},covers,radius*.8);if(!onGround&&Math.abs(actualSupport-takeoff.y)>characterShape.step)continue;takeoff.y=actualSupport;const rise=c.h-takeoff.y,disc=impulse*impulse-44*rise;if(rise<.1||disc<4||Math.abs(side.x)>WORLD_LIMIT||Math.abs(side.z)>WORLD_LIMIT||Math.abs(support(takeoff,covers,radius*.8)-takeoff.y)>.12)continue;
 let landing={x:Math.max(c.x-c.w/2+inset,Math.min(c.x+c.w/2-inset,side.x)),y:c.h,z:Math.max(c.z-c.d/2+inset,Math.min(c.z+c.d/2-inset,side.z))};if(Math.hypot(landing.x-target.x,landing.z-target.z)<1.3){const alternatives=[];for(const x of [c.x-c.w/2+inset,c.x+c.w/2-inset])for(const z of [c.z-c.d/2+inset,c.z+c.d/2-inset])if(Math.hypot(x-target.x,z-target.z)>=1.3)alternatives.push({x,y:c.h,z});alternatives.sort((a,b)=>Math.hypot(a.x-side.x,a.z-side.z)-Math.hypot(b.x-side.x,b.z-side.z));if(!alternatives.length)continue;landing=alternatives[0];}const flight=(impulse+Math.sqrt(disc))/22,distance=Math.hypot(landing.x-side.x,landing.z-side.z),speed=distance/flight;
 if(speed>maxSpeed)continue;const nearby=covers.filter(o=>o.hp>0&&blocksCharacters(o)&&!o.supportOnly&&Math.abs(o.x-c.x)<o.w/2+c.w/2+3&&Math.abs(o.z-c.z)<o.d/2+c.d/2+3);
 let valid=true;for(let i=0;i<=24;i++){const t=flight*i/24,p={x:side.x+(landing.x-side.x)*i/24,y:takeoff.y+impulse*t-11*t*t,z:side.z+(landing.z-side.z)*i/24};if(terrainHeight(p.x,p.z)>p.y+.06||nearby.some(o=>p.y<o.h-.04&&p.y+characterShape.height>(o.base??0)+.02&&overlaps(p,o,radius-.03))){valid=false;break;}}
 if(valid)return {takeoff,landing,impulse,flight,speed};}return null;
}

/** Search out of moving bodies without crossing static structures or steep terrain. */
export function nearestDynamicExit(p:Position,covers:Solid[],radius=.55,maxDistance=12){
 const relevant=covers.filter(c=>c.hp>0&&blocksCharacters(c)&&!c.supportOnly&&c.h>p.y+.05&&p.y+1.8>(c.base??0)&&Math.abs(c.x-p.x)<c.w/2+maxDistance&&Math.abs(c.z-p.z)<c.d/2+maxDistance);
 if(!relevant.some(c=>c.dynamic&&solidOverlap(p,c,radius)))return {...p};
 const queue=[{...p,ix:0,iz:0}],seen=new Set(['0,0']),step=.35;
 for(let index=0;index<queue.length&&index<4000;index++){
  const at=queue[index];if(!relevant.some(c=>solidOverlap(at,c,radius+.04)))return{x:at.x,y:Math.max(at.y,terrainHeight(at.x,at.z)),z:at.z};
  for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
   const ix=at.ix+dx,iz=at.iz+dz,key=ix+','+iz;if(seen.has(key)||Math.hypot(ix,iz)*step>maxDistance)continue;seen.add(key);
   const next={x:p.x+ix*step,y:0,z:p.z+iz*step,ix,iz};next.y=terrainHeight(next.x,next.z);
   if(Math.abs(next.x)>WORLD_LIMIT||Math.abs(next.z)>WORLD_LIMIT||!terrainTraversable(at.x,at.z,next.x,next.z))continue;
   if(relevant.some(c=>!c.dynamic&&solidOverlap(next,c,radius)))continue;
   queue.push(next);
  }
 }
 return null;
}
