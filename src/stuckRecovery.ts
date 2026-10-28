import {solidOverlap,WORLD_LIMIT,type Position,type Solid} from './platform.ts';
import {blocksCharacters} from './collisionPolicy.ts';
import {terrainHeight,terrainSlope,terrainSpec} from './terrainHeight.ts';
/** Last resort only: sustained failed input while genuinely embedded, to a recent nearby verified point. */
export class StuckRecovery{
 events=0;lastReason='';private clock=0;private stalled=0;private verified:{p:Position;at:number}[]=[];
 reset(){this.clock=this.stalled=this.events=0;this.verified=[];this.lastReason='';}
 update(p:Position,before:Position,intent:boolean,grounded:boolean,dt:number,covers:Solid[]){this.clock+=dt;if(dt<=0)return false;
 const solid=covers.filter(c=>c.hp>0&&blocksCharacters(c)&&!c.supportOnly&&p.y<c.h-.05&&p.y+1.75>(c.base??0)+.05);
 const embedded=solid.some(c=>solidOverlap(p,c,.15));const clear=(t:Position)=>Math.abs(t.x)<WORLD_LIMIT&&Math.abs(t.z)<WORLD_LIMIT&&terrainSlope(t.x,t.z)<=terrainSpec.maxSlope&&!covers.some(c=>c.hp>0&&blocksCharacters(c)&&!c.supportOnly&&t.y<c.h-.03&&t.y+1.75>(c.base??0)+.03&&solidOverlap(t,c,.58));
 this.verified=this.verified.filter(x=>this.clock-x.at<4);
 if(grounded&&!embedded&&clear(p)&&(this.verified.length===0||Math.hypot(p.x-this.verified.at(-1)!.p.x,p.z-this.verified.at(-1)!.p.z)>.2))this.verified.push({p:{...p},at:this.clock});
 this.stalled=intent&&embedded&&Math.hypot(p.x-before.x,p.z-before.z)<.008?this.stalled+dt:0;
 if(this.stalled<.9)return false;
 const point=this.verified.filter(x=>Math.hypot(x.p.x-p.x,x.p.z-p.z)<2&&clear(x.p)).sort((a,b)=>Math.hypot(a.p.x-p.x,a.p.z-p.z)-Math.hypot(b.p.x-p.x,b.p.z-p.z))[0];
 if(!point)return false;p.x=point.p.x;p.z=point.p.z;p.y=Math.max(point.p.y,terrainHeight(p.x,p.z));this.events++;this.lastReason='sustained embedded collision';this.stalled=0;return true;
 }
 info(){return{events:this.events,lastReason:this.lastReason,verified:this.verified.length,stalled:this.stalled};}
}
