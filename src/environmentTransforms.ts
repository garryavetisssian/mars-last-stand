import * as T from 'three';
/** Preserve authored transforms; skip recomposing unchanged environment matrices. */
export function cacheEnvironmentTransforms(root:T.Object3D){
 root.traverse(o=>{if(o instanceof T.Bone||o instanceof T.SkinnedMesh||o.userData.cachedEnvironmentTransform)return;o.userData.cachedEnvironmentTransform=true;const world=o.updateMatrixWorld;o.updateMatrixWorld=function(force){if(!this.visible){this.matrixWorldNeedsUpdate=true;return;}world.call(this,force);};const update=o.updateMatrix;const values=new Float64Array(10).fill(NaN);o.updateMatrix=function(){const p=this.position,q=this.quaternion,s=this.scale;if(values[0]===p.x&&values[1]===p.y&&values[2]===p.z&&values[3]===q.x&&values[4]===q.y&&values[5]===q.z&&values[6]===q.w&&values[7]===s.x&&values[8]===s.y&&values[9]===s.z)return;values[0]=p.x;values[1]=p.y;values[2]=p.z;values[3]=q.x;values[4]=q.y;values[5]=q.z;values[6]=q.w;values[7]=s.x;values[8]=s.y;values[9]=s.z;update.call(this);};});
}
