import {blocksProjectiles,type CollisionCategory} from './collisionPolicy.ts';
type Point={x:number;y:number;z:number};
type Target={x:number;z:number;w:number;d:number;base?:number;h:number;hp:number;category?:CollisionCategory;assetId?:string;projectileBlocking?:boolean;mesh:{userData:Record<string,unknown>}};
/** Soft remains receive damage without stealing a projectile from the live target behind them. */
export function damageContacts<T extends Target>(a:Point,b:Point,targets:readonly T[],limit=1,seen?:ReadonlySet<T>){
 const hits:{target:T;t:number}[]=[],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x),minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y),minZ=Math.min(a.z,b.z),maxZ=Math.max(a.z,b.z);
 for(const target of targets){
  if(target.hp<=0||blocksProjectiles(target)||seen?.has(target)||typeof target.mesh.userData.onDamage!=='function')continue;
  const x0=target.x-target.w/2,x1=target.x+target.w/2,z0=target.z-target.d/2,z1=target.z+target.d/2,y0=target.base??0;if(maxX<x0||minX>x1||maxZ<z0||minZ>z1||maxY<y0||minY>target.h)continue;
  let lo=0,hi=limit,t1:number,t2:number;
  if(Math.abs(dx)<.00001){if(a.x<x0||a.x>x1)continue;}else{t1=(x0-a.x)/dx;t2=(x1-a.x)/dx;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));}if(lo>hi)continue;
  if(Math.abs(dy)<.00001){if(a.y<y0||a.y>target.h)continue;}else{t1=(y0-a.y)/dy;t2=(target.h-a.y)/dy;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));}if(lo>hi)continue;
  if(Math.abs(dz)<.00001){if(a.z<z0||a.z>z1)continue;}else{t1=(z0-a.z)/dz;t2=(z1-a.z)/dz;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));}
  if(lo<=hi&&hi>=0&&lo<=limit)hits.push({target,t:lo});
 }
 return hits;
}
