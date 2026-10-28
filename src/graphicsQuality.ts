import * as T from 'three';
export const graphicsPresets={LOW:{shadowSize:1024,shadowHz:15,shadowExtent:32,shadowDistance:32,particles:.5},MEDIUM:{shadowSize:1536,shadowHz:20,shadowExtent:38,shadowDistance:42,particles:.75},HIGH:{shadowSize:2048,shadowHz:30,shadowExtent:40,shadowDistance:52,particles:1}} as const;
export type GraphicsPreset=keyof typeof graphicsPresets;
/** No resolution reduction, gameplay LOD, extra passes, or changes to contact geometry. */
export class GraphicsQuality{
 preset:GraphicsPreset='HIGH';private clock=0;private casters=new Map<T.Mesh,boolean>();private lastScan=-1;
 constructor(private renderer:T.WebGLRenderer,private scene:T.Scene,private sun:T.DirectionalLight,private density:(n:number)=>void){}
 apply(name:GraphicsPreset){if(!(name in graphicsPresets))return;this.preset=name;const p=graphicsPresets[name];if(this.sun.shadow.mapSize.x!==p.shadowSize){this.sun.shadow.map?.dispose();this.sun.shadow.map=null;this.sun.shadow.mapSize.set(p.shadowSize,p.shadowSize);}Object.assign(this.sun.shadow.camera,{left:-p.shadowExtent,right:p.shadowExtent,top:p.shadowExtent,bottom:-p.shadowExtent});this.sun.shadow.camera.updateProjectionMatrix();this.renderer.shadowMap.needsUpdate=true;this.clock=0;this.density(p.particles);}
 shadows(dt:number,player:T.Vector3){this.clock+=dt;const p=graphicsPresets[this.preset];const needs=dt===0||this.clock>=1/p.shadowHz;if(!needs)return false;this.clock=0;if(this.lastScan<0||performance.now()-this.lastScan>500){this.lastScan=performance.now();this.scene.traverse(o=>{if(o instanceof T.Mesh&&!this.casters.has(o)&&o.castShadow)this.casters.set(o,true);});const bound=new T.Sphere();for(const [mesh,authored]of this.casters){let ancestor:T.Object3D|null=mesh;while(ancestor&&ancestor!==this.scene)ancestor=ancestor.parent;if(!ancestor){this.casters.delete(mesh);continue;}mesh.updateWorldMatrix(true,false);if(mesh instanceof T.InstancedMesh){if(!mesh.boundingSphere)mesh.computeBoundingSphere();bound.copy(mesh.boundingSphere!);}else{if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();bound.copy(mesh.geometry.boundingSphere!);}bound.applyMatrix4(mesh.matrixWorld);mesh.castShadow=authored&&bound.center.distanceToSquared(player)<(p.shadowDistance+bound.radius)**2;}}return true;}
}
export const effectCategories=['Blood droplets','Ground decals','Organic fragments','Smoke','Fire','Explosion flashes','Energy effects','Phantom effects','Projectile trails'] as const;
const expressions=[/ALIEN_DIRECTIONAL_FLUID/,/Persistent_Ground_History|PERSISTENT_SURFACE_FLUID/,/OrganicCache|Organic_/,/^VFX_dust$/,/INDUSTRIAL_FIRE|Industrial_Fire|Industrial_Flames/i,/Pooled_.*Explosion/,/^VFX_energy$|^VFX_spark$/,/PHANTOM_SPECTRAL_ORB/,/^VFX_trail$/];
/** Camera layer masks isolate visuals without changing damage, effect lifetime, or collision. */
export class EffectIsolation{
 enabled=effectCategories.map(()=>true);private seen=new WeakSet<T.Object3D>();private clock=0;
 constructor(private scene:T.Scene,private camera:T.Camera){for(let i=0;i<effectCategories.length;i++)camera.layers.enable(i+1);}
 set(index:number,enabled:boolean){this.enabled[index]=enabled;if(enabled)this.camera.layers.enable(index+1);else this.camera.layers.disable(index+1);this.update(1);}
 update(dt:number){this.clock+=dt;if(this.clock<.25)return;this.clock=0;this.scene.traverse(o=>{if(this.seen.has(o))return;let index=expressions.findIndex(r=>r.test(o.name));if(index<0){let a=o.parent;while(a&&index<0){index=expressions.findIndex(r=>r.test(a!.name));a=a.parent;}}if(index>=0){o.layers.set(index+1);this.seen.add(o);}});}
 reset(){for(let i=0;i<this.enabled.length;i++)this.set(i,true);}
}
