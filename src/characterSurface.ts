import * as T from 'three';
type SurfaceSet={color:T.CanvasTexture;rough:T.CanvasTexture;normal:T.CanvasTexture;glow:T.CanvasTexture};
const sets=new Map<number,SurfaceSet>();
function surfaces(type:number){
 const cached=sets.get(type);if(cached)return cached;
 let seed=1729+type*43;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const size=256,canvases=Array.from({length:4},()=>{const c=document.createElement('canvas');c.width=c.height=size;return c;}),contexts=canvases.map(c=>c.getContext('2d')!),images=contexts.map(c=>c.createImageData(size,size));
 const height=new Float32Array(size*size);
 const spots=Array.from({length:55},()=>({x:random()*size,y:random()*size,r:5+random()*25}));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){let cells=0;for(const s of spots){const d=Math.hypot(x-s.x,y-s.y)/s.r;if(d<1)cells+=Math.sin(d*Math.PI)*.17;}height[y*size+x]=cells+random()*.12;}
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,h=height[y*size+x],dx=height[y*size+(x+1)%size]-height[y*size+(x+size-1)%size],dy=height[((y+1)%size)*size+x]-height[((y+size-1)%size)*size+x];
  const v=Math.min(255,175+h*95),rough=Math.min(245,175+h*55);for(let c=0;c<3;c++){images[0].data[i+c]=v;images[1].data[i+c]=rough;images[3].data[i+c]=Math.min(255,35+h*330);}images[2].data[i]=128+dx*90;images[2].data[i+1]=128+dy*90;images[2].data[i+2]=255;for(const image of images)image.data[i+3]=255;
 }
 images.forEach((image,i)=>contexts[i].putImageData(image,0,0));
 // Thin, branching biological fissures; each species gets a deterministic pattern.
 for(let k=0;k<24;k++){let x=random()*size,y=random()*size;contexts[0].strokeStyle='rgba(24,26,22,.35)';contexts[0].lineWidth=.5+random();contexts[3].strokeStyle='rgba(8,12,4,.75)';contexts[3].lineWidth=1.8;for(const index of [0,3]){const c=contexts[index];c.beginPath();c.moveTo(x,y);for(let j=0;j<5;j++){x+=random()*10-5;y+=random()*14;c.lineTo(x,y);}c.stroke();}}
 const textures=canvases.map(c=>{const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;});textures[0].colorSpace=T.SRGBColorSpace;
 const result={color:textures[0],rough:textures[1],normal:textures[2],glow:textures[3]};sets.set(type,result);return result;
}
export function improveAlienSurface(material:T.MeshStandardMaterial,type:number){
 if(type<0)return;const t=surfaces(type);if(material.emissive.getHex()>0){material.emissiveMap=t.glow;material.roughness=.38;material.emissiveIntensity=Math.min(material.emissiveIntensity,1.35);}else{material.map=t.color;material.roughnessMap=t.rough;material.roughness=.82;material.normalMap=t.normal;material.normalScale.set(.32,.32);material.metalness=Math.min(material.metalness,.26);}material.needsUpdate=true;
}
