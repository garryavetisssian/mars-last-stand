import * as T from 'three';
const installed=new WeakSet<T.Skeleton>();
/** Keep draw-time pose synchronization; upload a bone texture only when its data changes. */
export function installSkeletonUploads(skeleton:T.Skeleton){
 if(installed.has(skeleton))return;installed.add(skeleton);
 const update=skeleton.update;let previous:Float32Array|undefined,lastTexture:T.DataTexture|null=null;
 skeleton.update=function(){
  const texture=this.boneTexture;
  // Three's matrix calculation is authoritative. Suppress only its unconditional
  // texture invalidation; never skip calculating the current animated pose.
  this.boneTexture=null;try{update.call(this);}finally{this.boneTexture=texture;}
  const matrices=this.boneMatrices;let changed=!previous||previous.length!==matrices.length;
  if(!changed)for(let i=0;i<matrices.length;i++)if(previous![i]!==matrices[i]){changed=true;break;}
  if(changed){if(!previous||previous.length!==matrices.length)previous=new Float32Array(matrices.length);previous.set(matrices);}
  if(texture&&(changed||texture!==lastTexture))texture.needsUpdate=true;
  lastTexture=texture;
 };
}
