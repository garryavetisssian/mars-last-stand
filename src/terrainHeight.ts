/** One authoritative, triangulated 1m heightfield for rendering and all ground contacts. */
export const terrainSpec={extent:105,step:1,size:211,maxSlope:1.05} as const;
export const terrainLandmarks={crater:{x:11,z:-4,radius:6.8},hill:{x:-13,z:-6},valley:{x:-2,z:-16},ridge:{x:22,z:23}};
const pads:{x:number;z:number;w:number;d:number}[]=[{x:0,z:3,w:10.6,d:10.6},...([[-58,-52],[0,-67],[59,-49],[-61,42],[1,65],[62,43]]).map(([x,z])=>({x,z,w:28,d:26}))];
let data=new Float32Array(211*211),revision=0;
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const mound=(x:number,z:number,cx:number,cz:number,rx:number,rz:number,h:number)=>h*Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));
function geology(x:number,z:number){
 let h=mound(x,z,-14,-6,12,14,3.8)+mound(x,z,25,23,15,8,4.5)+mound(x,z,-32,27,12,21,4.2)+mound(x,z,38,-33,18,12,5.5)-mound(x,z,-2,-18,9,18,1.5);
 h+=.32*Math.sin(x*.085+z*.035)*Math.sin(z*.095)+.12*Math.sin(x*.37+Math.sin(z*.19))*Math.sin(z*.29);
 for(const [cx,cz,r,depth,rim]of [[11,-4,6.8,2.1,1.35],[-30,-20,8,2,1.2],[36,40,11,2.4,1.7],[-38,66,8,1.8,1.2]]){const d=Math.hypot(x-cx,z-cz)/r;h-=depth*Math.exp(-d*d*1.9);h+=rim*Math.exp(-(((d-1)/.18)**2));}
 const edge=Math.max(Math.abs(x),Math.abs(z));const along=Math.abs(x)>Math.abs(z)?z:x,onset=88+1.3*Math.sin(along*.19)+.7*Math.sin(along*.43+1);const wall=smooth(onset,onset+7,edge)*(15+5*Math.sin(x*.19+z*.13)**2+3*Math.sin(z*.37-x*.16)**2);
 let weight=1;for(const p of pads){const dx=Math.max(0,Math.abs(x-p.x)-p.w/2),dz=Math.max(0,Math.abs(z-p.z)-p.d/2);weight=Math.min(weight,smooth(0,5,Math.hypot(dx,dz)));}return h*weight+wall;
}
export function configureTerrainPads(solids:{x:number;z:number;w:number;d:number;structural?:boolean}[]){for(const c of solids)if(!c.structural&&c.w<60&&c.d<60)pads.push({x:c.x,z:c.z,w:c.w+1.4,d:c.d+1.4});rebuild();}
function rebuild(){for(let j=0;j<211;j++)for(let i=0;i<211;i++)data[j*211+i]=geology(i-105,j-105);revision++;}rebuild();
export function terrainVertex(i:number,j:number){return data[Math.max(0,Math.min(210,j))*211+Math.max(0,Math.min(210,i))];}
export function terrainHeight(x:number,z:number){const xx=Math.max(0,Math.min(209.9999,x+105)),zz=Math.max(0,Math.min(209.9999,z+105)),i=Math.floor(xx),j=Math.floor(zz),u=xx-i,v=zz-j,a=data[j*211+i],b=data[j*211+i+1],c=data[(j+1)*211+i],d=data[(j+1)*211+i+1];return u+v<=1?a+u*(b-a)+v*(c-a):d+(1-u)*(c-d)+(1-v)*(b-d);}
export function terrainSlope(x:number,z:number){return Math.hypot(terrainHeight(x+.4,z)-terrainHeight(x-.4,z),terrainHeight(x,z+.4)-terrainHeight(x,z-.4))/.8;}
export function terrainSegment(a:{x:number;y:number;z:number},b:{x:number;y:number;z:number},clearance=0){const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.4));let last=0;for(let i=0;i<=count;i++){const t=i/count,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;if(a.y+(b.y-a.y)*t<=terrainHeight(x,z)+clearance){let lo=last,hi=t;for(let n=0;n<10;n++){const m=(lo+hi)/2;if(a.y+(b.y-a.y)*m<=terrainHeight(a.x+(b.x-a.x)*m,a.z+(b.z-a.z)*m)+clearance)hi=m;else lo=m;}return hi;}last=t;}return 1;}
export function terrainRevision(){return revision;}

/** Shared finite-footprint grade test: small rim irregularities are steps, long cliffs remain barriers. */
export function terrainTraversable(x:number,z:number,nx:number,nz:number){const d=Math.hypot(nx-x,nz-z);if(d<1e-6)return true;const ux=(nx-x)/d,uz=(nz-z)/d,span=Math.max(.6,d);return terrainHeight(x+ux*span,z+uz*span)-terrainHeight(x,z)<=terrainSpec.maxSlope*span+.12;}
