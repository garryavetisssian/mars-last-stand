import * as T from 'three';
type Block={start:number;end:number;influences:Map<number,T.Box3>};
type Cache={blocks:Block[];valid:boolean;versions:string};
const caches=new WeakMap<T.BufferGeometry,Cache>();
const bindPoint=new T.Vector3(),boxPoint=new T.Vector3();
function layout(mesh:T.SkinnedMesh):Cache{
 const g=mesh.geometry,p=g.attributes.position,indices=g.attributes.skinIndex,weights=g.attributes.skinWeight;
 const version=(a:T.BufferAttribute|T.InterleavedBufferAttribute|undefined)=>a instanceof T.InterleavedBufferAttribute?a.data.version:a?.version;
 const versions=[version(p),version(indices),version(weights),g.index?.version,...mesh.bindMatrix.elements].join(',');
 let cache=caches.get(g);if(cache?.versions===versions)return cache;
 cache={blocks:[],valid:!!indices&&!!weights,versions};caches.set(g,cache);if(!cache.valid)return cache;
 const total=g.index?.count??p.count;
 for(let start=0;start<total;start+=384){const block:Block={start,end:Math.min(total,start+384),influences:new Map()};
  for(let i=start;i<block.end;i++){const vertex=g.index?g.index.getX(i):i;bindPoint.fromBufferAttribute(p,vertex).applyMatrix4(mesh.bindMatrix);let sum=0;
   for(let k=0;k<4;k++){const w=weights.getComponent(vertex,k);sum+=w;if(w<0||!Number.isFinite(w))cache.valid=false;if(w<=0)continue;const bone=indices.getComponent(vertex,k);let box=block.influences.get(bone);if(!box){box=new T.Box3();block.influences.set(bone,box);}box.expandByPoint(bindPoint);}
   if(Math.abs(sum-1)>1e-4)cache.valid=false;
  }cache.blocks.push(block);
 }return cache;
}
/** Conservative bone-influence bounds, then exact posed triangles. No visual or gameplay LOD. */
export function skinnedImpact(mesh:T.SkinnedMesh,caster:T.Raycaster,nearestTo?:T.Vector3):T.Vector3|null|undefined{
 if(mesh.morphTargetInfluences?.some(v=>v!==0))return undefined;
 const cache=layout(mesh);if(!cache.valid)return undefined;
 const inverse=new T.Matrix4().copy(mesh.matrixWorld).invert(),ray=caster.ray.clone().applyMatrix4(inverse),world=new T.Vector3();
 const bounds=new T.Box3(),transformed=new T.Box3(),matrix=new T.Matrix4(),triangle=new T.Triangle(),contact=new T.Vector3();
 const localContact=nearestTo?.clone().applyMatrix4(inverse);
 const vertices=new Map<number,T.Vector3>(),g=mesh.geometry;let best=Infinity,result:T.Vector3|null=null;
 const vertex=(index:number)=>{let p=vertices.get(index);if(!p){p=mesh.getVertexPosition(index,new T.Vector3());vertices.set(index,p);}return p;};
 for(const block of cache.blocks){bounds.makeEmpty();for(const [bone,box]of block.influences){if(!mesh.skeleton.bones[bone])return undefined;matrix.multiplyMatrices(mesh.skeleton.bones[bone].matrixWorld,mesh.skeleton.boneInverses[bone]);matrix.premultiply(mesh.bindMatrixInverse);transformed.copy(box).applyMatrix4(matrix);bounds.union(transformed);}
  // Floating-point padding keeps exact grazing hits from being discarded.
  bounds.expandByScalar(1e-5);if(localContact?bounds.distanceToPoint(localContact)**2>best:!ray.intersectBox(bounds,boxPoint))continue;
  for(let i=block.start;i<block.end;i+=3){const a=g.index?g.index.getX(i):i,b=g.index?g.index.getX(i+1):i+1,c=g.index?g.index.getX(i+2):i+2;triangle.set(vertex(a),vertex(b),vertex(c));if(localContact){triangle.closestPointToPoint(localContact,contact);const distance=contact.distanceToSquared(localContact);if(distance>=best)continue;best=distance;result=contact.clone().applyMatrix4(mesh.matrixWorld);}else{if(!ray.intersectTriangle(triangle.a,triangle.b,triangle.c,false,contact))continue;world.copy(contact).applyMatrix4(mesh.matrixWorld);const distance=world.distanceTo(caster.ray.origin);if(distance<caster.near||distance>caster.far||distance>=best)continue;best=distance;result=world.clone();}}
 }return result;
}
