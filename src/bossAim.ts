import * as T from 'three';
/** Bone local +Y is the authored barrel axis. Solve world aim before spawning at its mouth. */
export function aimBarrel(bone:T.Object3D,mouth:T.Object3D,target:T.Vector3,flight=0){
 const from=new T.Vector3(),velocity=new T.Vector3(),axis=new T.Vector3(),world=new T.Quaternion(),parent=new T.Quaternion(),swing=new T.Quaternion();
 for(let i=0;i<6;i++){
  bone.updateWorldMatrix(true,true);mouth.getWorldPosition(from);velocity.copy(target).sub(from);
  if(flight){velocity.divideScalar(flight);velocity.y+=9*flight;}else velocity.normalize().multiplyScalar(28);
  bone.getWorldQuaternion(world);axis.set(0,1,0).applyQuaternion(world);swing.setFromUnitVectors(axis,velocity.clone().normalize());world.premultiply(swing);
  if(bone.parent)bone.parent.getWorldQuaternion(parent).invert();else parent.identity();bone.quaternion.copy(parent.multiply(world));
 }
 bone.updateWorldMatrix(true,true);mouth.getWorldPosition(from);velocity.copy(target).sub(from);if(flight){velocity.divideScalar(flight);velocity.y+=9*flight;}else velocity.normalize().multiplyScalar(28);
 return{from:from.clone(),velocity:velocity.clone()};
}
