import {installSkeletonUploads} from './skeletonUploads.ts';
import {blackoutMaterial} from './blackout.ts';
import {frameProfile} from './frameProfile.ts';
import {directionalLocomotion,locomotionCycleRate} from './locomotion.ts';
import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js';
import type {Motion} from './characters';
type NativeRig={gaits:Record<string,number>;type:number;glow:{value:number};dead?:boolean;deathPose?:T.AnimationClip;model:T.Group;mixer:T.AnimationMixer;actions:Map<string,T.AnimationAction>;active?:T.AnimationAction;lastTime?:number;jumpElapsed?:number;lastHeading?:number;lastAttackSerial?:number;reaction?:T.AnimationAction;lastDamage?:number;hitActive?:boolean;turnUntil?:number;upper?:T.AnimationAction;full?:T.AnimationAction;upperActions:Map<string,T.AnimationAction>;lowerActions:Map<string,T.AnimationAction>;arms:{upper:T.Bone;lower:T.Bone;hand?:T.Bone;length:number}[]};
export const skeletalRuntime={mixers:0};
const native=new WeakMap<T.Group,NativeRig>();
const templateClips=new WeakMap<T.Group,T.AnimationClip[]>();
export function skeletalTemplate(gltf:GLTF){
 const scene=gltf.scene;const box=new T.Box3().setFromObject(scene);scene.userData.bindBounds={height:box.getSize(new T.Vector3()).y,floor:box.min.y};scene.userData.skeletal=true;templateClips.set(scene,gltf.animations);return scene;
}
const filteredClips=new WeakMap<T.AnimationClip,Map<string,T.AnimationClip>>();
const additiveHitClips=new WeakMap<T.AnimationClip,T.AnimationClip>();
function filtered(clip:T.AnimationClip,kind:string,include:(name:string)=>boolean){let variants=filteredClips.get(clip);if(!variants){variants=new Map();filteredClips.set(clip,variants);}let result=variants.get(kind);if(!result){result=new T.AnimationClip(clip.name+'_'+kind,clip.duration,clip.tracks.filter(t=>include(t.name)));variants.set(kind,result);}return result;}
function additiveHit(hitClip:T.AnimationClip,idleClip?:T.AnimationClip){let additive=additiveHitClips.get(hitClip);if(!additive){additive=new T.AnimationClip('hit_reaction_additive',hitClip.duration,hitClip.tracks.filter(t=>/^(chest|head|neck)/.test(t.name)).map(t=>t.clone()));T.AnimationUtils.makeClipAdditive(additive,0,idleClip??hitClip);additiveHitClips.set(hitClip,additive);}return additive;}
export function installSkeletal(root:T.Group,template:T.Group,height:number,type=-1,assetId='CHR-MARINE'){
 const clips=templateClips.get(template)??[];const model=clone(template) as T.Group;model.updateMatrixWorld(true);const bounds=template.userData.bindBounds as {height:number;floor:number};const scale=height/bounds.height;model.scale.multiplyScalar(scale);model.position.y-=bounds.floor*scale;
 const skeletons=new Map<string,T.Skeleton>();model.traverse(o=>{if(o instanceof T.SkinnedMesh){const key=o.skeleton.bones.map(b=>b.uuid).join('|')+o.skeleton.boneInverses.map(m=>m.elements.join(',')).join('|');const shared=skeletons.get(key);if(shared)o.skeleton=shared;else skeletons.set(key,o.skeleton);}});
 const glow={value:0};const instanceMaterials=new Map<T.Material,T.Material>();model.traverse(o=>{if(o instanceof T.Mesh){const copy=(m:T.Material)=>{let result=instanceMaterials.get(m);if(!result){result=m.clone();if(result instanceof T.MeshStandardMaterial&&type>=0){result.roughness=T.MathUtils.clamp(result.roughness*.9,.6,.95);result.envMapIntensity=.8;if(type<=3)result.metalness*=.25;}if(type>=1&&result instanceof T.MeshStandardMaterial){const mask=type===2?'step(diffuseColor.r*1.25,diffuseColor.g)*step(diffuseColor.b*1.3,diffuseColor.g)':type===3?'step(diffuseColor.g*1.25,diffuseColor.r)*step(diffuseColor.b*1.1,diffuseColor.g)':type===4?'step(diffuseColor.r*1.4,diffuseColor.b)*step(diffuseColor.g*.95,diffuseColor.b)':'step(diffuseColor.g*1.3,diffuseColor.b)*step(diffuseColor.g*1.1,diffuseColor.r)';const baseCompile=result.onBeforeCompile;result.onBeforeCompile=function(shader,renderer){baseCompile.call(this,shader,renderer);shader.uniforms.actorGlow=glow;shader.fragmentShader='uniform float actorGlow;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*('+mask+')*actorGlow*1.8;');};result.customProgramCacheKey=()=> 'actor-organ-glow-'+type;}blackoutMaterial(result,glow,type);instanceMaterials.set(m,result);}return result;};o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);o.castShadow=o.receiveShadow=true;
 // Three caches skeleton updates while collecting the render list, before advancing
 // its frame counter. A shadow pass updates that cache at the new counter; skipping
 // the next shadow pass can therefore reuse last frame's pose. Refresh after world
 // matrices are final and immediately before uploading the skin for the main draw.
 if(o instanceof T.SkinnedMesh){const skin=o,before=skin.onBeforeRender;installSkeletonUploads(skin.skeleton);skin.onBeforeRender=function(...args){before.apply(this,args);skin.skeleton.update();};}
 // The player must always render. Enemies outside the camera can be culled using
 // a generous fixed envelope, rather than recomputing every skinned vertex.
 if(type>=0&&o instanceof T.SkinnedMesh){o.geometry.computeBoundingSphere();o.boundingSphere=o.geometry.boundingSphere!.clone();o.boundingSphere.radius*=4;o.frustumCulled=true;}else o.frustumCulled=false;}});root.add(model);root.updateMatrixWorld(true);
 const mixer=new T.AnimationMixer(model),actions=new Map<string,T.AnimationAction>();for(const clip of clips)actions.set(clip.name,mixer.clipAction(clip));
 const arms:NativeRig['arms']=[];
 for(const side of ['L','R']){const upper=model.getObjectByName('arm'+side) as T.Bone,lower=model.getObjectByName('arm'+side+'_tip') as T.Bone;if(upper&&lower)arms.push({upper,lower,hand:model.getObjectByName('hand'+side) as T.Bone|undefined,length:.22});}
 const upperActions=new Map<string,T.AnimationAction>();for(const name of ['Shoot','Reload','Throw','Hit','ArmorHit','WeaponSwitch',...(type>=2?['Idle','Run','Walk','Aim','AttackWindup','PlasmaCharge','Spit','Attack','Lob','Burst','Recover']:[])]){const clip=(clips).find(c=>c.name===name);if(clip){const upperClip=filtered(clip,'upper',name=>/^(arm|chest|head|neck|mouth|launcher|weapon|abdomen|clavicle|hand)/.test(name));upperActions.set(name,mixer.clipAction(upperClip));}}
 const lowerActions=new Map<string,T.AnimationAction>();if(type>=2)for(const name of ['Idle','Run','Walk','Backpedal','StrafeLeft','StrafeRight']){const clip=(clips).find(c=>c.name===name);if(clip)lowerActions.set(name,mixer.clipAction(filtered(clip,'lower',name=>!/^(arm|chest|head|neck|mouth|launcher|weapon|abdomen|clavicle|hand)/.test(name))));}
 const hitClip=(clips).find(c=>c.name==='Hit'),idleClip=(clips).find(c=>c.name==='Idle');let reaction:T.AnimationAction|undefined;if(type>=0&&hitClip)reaction=mixer.clipAction(additiveHit(hitClip,idleClip));
 skeletalRuntime.mixers++;native.set(root,{gaits:template.userData.locomotion??{},type,glow,model,mixer,actions,arms,upperActions,lowerActions,reaction});root.userData.assetId=assetId;root.userData.placeholder=false;root.userData.suppliedCharacter=!!template.userData.suppliedCharacter;
}
export function skeletalInfo(root:T.Group){const r=native.get(root);if(!r)return null;let meshes=0,bones=0,legs=0; r.model.traverse(o=>{if(o instanceof T.SkinnedMesh)meshes++;if(o instanceof T.Bone){bones++;if(/^leg[LR][0-9]?$/.test(o.name))legs++;}});return {assetId:root.userData.assetId,ready:true,placeholder:false,meshes,bones,clips:[...r.actions.keys()],animation:root.userData.animationState,locomotion:root.userData.locomotion,rig:'skeletal: armature skinning and animation mixer',supplied:!!root.userData.suppliedCharacter,legs};}
function alignBone(bone:T.Bone,from:T.Vector3,to:T.Vector3){
 const parentRotation=bone.parent!.getWorldQuaternion(new T.Quaternion()),world=bone.getWorldQuaternion(new T.Quaternion());const delta=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());bone.quaternion.copy(parentRotation.invert().multiply(delta.multiply(world)));bone.updateWorldMatrix(false,true);
}
function aimArms(root:T.Group,r:NativeRig,grips:T.Vector3[]){
 root.updateWorldMatrix(true,true);
 r.arms.forEach(({upper,lower,hand,length},i)=>{
  if(!grips[i])return;const target=root.localToWorld(grips[i].clone()),start=upper.getWorldPosition(new T.Vector3()),elbow=lower.getWorldPosition(new T.Vector3()),wrist=hand?hand.getWorldPosition(new T.Vector3()):lower.localToWorld(new T.Vector3(0,length,0));
  const lenA=start.distanceTo(elbow),lenB=elbow.distanceTo(wrist),delta=target.clone().sub(start),distance=Math.min(delta.length(),lenA+lenB-.002),dir=delta.clone().normalize();if(distance<.02)return;
  const along=(lenA*lenA-lenB*lenB+distance*distance)/(2*distance),bend=new T.Vector3(i===0?-1:1,-.25,-.4).transformDirection(root.matrixWorld);bend.addScaledVector(dir,-bend.dot(dir)).normalize();const desired=start.clone().addScaledVector(dir,along).addScaledVector(bend,Math.sqrt(Math.max(0,lenA*lenA-along*along)));
  alignBone(upper,elbow.clone().sub(start),desired.clone().sub(start));const e=lower.getWorldPosition(new T.Vector3()),w=hand?hand.getWorldPosition(new T.Vector3()):lower.localToWorld(new T.Vector3(0,length,0));alignBone(lower,w.sub(e),target.sub(e));
 });
}
export function animateSkeletal(root:T.Group,m:Motion){return frameProfile.measure('skeleton',()=>animateSkeletalMeasured(root,m));}
function animateSkeletalMeasured(root:T.Group,m:Motion){
 const r=native.get(root);if(!r)return false;
 if(r.dead){r.dead=false;r.mixer.stopAllAction();if(r.deathPose){r.mixer.uncacheAction(r.deathPose);r.deathPose=undefined;}r.active=undefined;r.upper=undefined;r.full=undefined;r.lastTime=m.time;}
 if(r.lastTime!==undefined&&m.time<r.lastTime){r.turnUntil=0;r.lastHeading=undefined;r.jumpElapsed=0;r.lastTime=m.time;}
 const dt=r.lastTime===undefined?0:Math.max(0,Math.min(.1,m.time-r.lastTime));r.lastTime=m.time;r.glow.value=T.MathUtils.lerp(r.glow.value,(m.attack??0)>0?1:(m.windup??0)>0?.65:m.phase==='phased'?.35:0,1-Math.exp(-15*dt));
 if(r.type>=0){
  const hit=(m.damage??0)>0;if(r.reaction&&hit&&(!r.hitActive||(m.damage??0)>(r.lastDamage??0)+.025)){r.reaction.reset().setLoop(T.LoopOnce,1);r.reaction.clampWhenFinished=true;r.reaction.play().fadeIn(.025);}else if(r.reaction&&!hit&&r.hitActive)r.reaction.fadeOut(.05);r.hitActive=hit;r.lastDamage=m.damage??0;
  const name=(m.damage??0)>0&&!r.reaction?'Hit':m.phase==='entering'?'PhaseIn':m.phase==='phased'?'PhaseMove':m.phase==='exiting'?'PhaseOut':(m.attack??0)>0?(r.type===0&&(m.leap??0)>0?'Leap':r.type===3?'Lob':r.type===4?'Burst':r.type===2?'Spit':m.attackVariant??'Attack'):(m.windup??0)>0?(r.type===2?'PlasmaCharge':r.type===4?'Aim':'AttackWindup'):!m.grounded?'Airborne':m.speed>1?'Run':'Idle';
  const action=(r.type>=2?r.upperActions.get(name):undefined)??r.actions.get(name)??r.actions.get('Idle');
  const attackChanged=(m.attackSerial??0)!==(r.lastAttackSerial??0)&&['Attack','Spin','Leap','Spit','Lob','Burst'].includes(name);if(attackChanged)r.lastAttackSerial=m.attackSerial??0;
  if(action!==r.active||attackChanged){r.active?.fadeOut(.12);if(action){action.reset().setEffectiveWeight(1).fadeIn(.12);action.setLoop(['Idle','Run','Walk','Airborne','PhaseMove'].includes(name)?T.LoopRepeat:T.LoopOnce,Infinity);action.clampWhenFinished=true;action.play();}r.active=action;}
  if(r.type>=2){const weights=directionalLocomotion(m.moveX??0,m.moveZ??m.speed),pace=Math.abs(m.moveX??0)+Math.abs(m.moveZ??m.speed);for(const [baseName,base]of r.lowerActions){const weight=weights[baseName as keyof typeof weights]??0;if(!base.isRunning())base.reset().setLoop(T.LoopRepeat,Infinity).play();base.setEffectiveWeight(T.MathUtils.lerp(base.getEffectiveWeight(),weight,1-Math.exp(-18*dt)));base.setEffectiveTimeScale(baseName==='Idle'?1:T.MathUtils.clamp(pace/(r.gaits[baseName]??5),.35,4));}}
  action?.setEffectiveTimeScale(name==='Run'?T.MathUtils.clamp(m.speed/(r.gaits[name]??5),.35,4):r.type===4&&['Burst','Aim'].includes(name)?m.attackRate??1:1);r.mixer.update(dt);root.userData.animationState=name;return true;
 }
 const x=m.moveX??0,z=m.moveZ??m.speed,weights=directionalLocomotion(x,z),blend=1-Math.exp(-18*dt);
 const heading=root.rotation.y,turn=r.lastHeading===undefined?0:Math.abs(Math.atan2(Math.sin(heading-r.lastHeading),Math.cos(heading-r.lastHeading)));r.lastHeading=heading;if(m.grounded&&m.speed<.2&&turn>.04&&(m.shoot??0)<=0&&(m.reload??0)<=0&&(m.grenade??0)<=0)r.turnUntil=m.time+.2;
 const fullName=m.dodge?'Dodge':(m.landing??0)>0?'Land':m.speed<.2&&m.time<(r.turnUntil??0)&&r.actions.has('Turn')?'Turn':null;const full=fullName?r.actions.get(fullName):undefined;if(full!==r.full){r.full?.fadeOut(.08);if(full){full.reset().setLoop(T.LoopOnce,1);full.clampWhenFinished=true;full.setEffectiveTimeScale(fullName==='Land'?full.getClip().duration/.15:fullName==='Turn'?full.getClip().duration/.2:1);full.setEffectiveWeight(1).fadeIn(.06).play();}r.full=full;}
 r.jumpElapsed=m.grounded?0:(r.jumpElapsed??0)+dt;const airName=(r.jumpElapsed??0)<.22&&r.actions.has('JumpTakeoff')?'JumpTakeoff':(m.vertical??0)<0&&r.actions.has('Fall')?'Fall':'Airborne';const base={...weights,Sprint:0,Walk:0,JumpTakeoff:0,Fall:0,Airborne:0};if(!m.grounded)base[airName]=1;if(m.grounded&&m.speed>8&&r.actions.has('Sprint')){base.Sprint=base.Run;base.Run=0;}else if(m.grounded&&m.speed<3&&r.actions.has('Walk')){base.Walk=base.Run;base.Run=0;}if(full)for(const key of Object.keys(base))base[key as keyof typeof base]=0;if(!m.grounded)for(const key of Object.keys(weights))base[key as keyof typeof weights]=0;
 // All directional clips share normalized phase, even during crossfades and zero-weight playback.
 const cycleRate=locomotionCycleRate(Math.hypot(x,z),Object.entries(base).flatMap(([name,weight])=>{const a=r.actions.get(name);return a&&['Run','Walk','Sprint','Backpedal','StrafeLeft','StrafeRight'].includes(name)?[{name,weight,duration:a.getClip().duration,nominalSpeed:r.gaits[name]??5}]:[]}));
 // Use the original authored clips; no procedural leg targets or bone translations.
 for(const [name,target] of Object.entries(base)){const a=r.actions.get(name);if(!a)continue;if(target>0&&a.getEffectiveWeight()<.01&&name==='JumpTakeoff')a.reset().setLoop(T.LoopOnce,1);if(!a.isScheduled()||!a.enabled){a.reset().play();a.setEffectiveWeight(0);}a.setEffectiveWeight(T.MathUtils.lerp(a.getEffectiveWeight(),target,blend));a.setEffectiveTimeScale(['Idle','Airborne','Fall','JumpTakeoff'].includes(name)?1:cycleRate*a.getClip().duration);}
 const upperName=full?null:(m.damage??0)>0?(m.armorHit&&r.upperActions.has('ArmorHit')?'ArmorHit':'Hit'):m.weaponSwitch?'WeaponSwitch':(m.reload??0)>0?'Reload':(m.grenade??0)>0?'Throw':(m.shoot??0)>0?'Shoot':null;
 const next=upperName?r.upperActions.get(upperName):undefined;if(next!==r.upper){r.upper?.fadeOut(.08);if(next){next.reset().setLoop(T.LoopOnce,1);next.clampWhenFinished=true;next.setEffectiveTimeScale(upperName==='Reload'?next.getClip().duration/Math.max(.1,m.reload??1):1);next.setEffectiveWeight(1).fadeIn(.08).play();}r.upper=next;}
 r.mixer.update(dt);
 const state=weights.Idle?'idle':Math.abs(x)>Math.abs(z)?x<0?'strafe-left':'strafe-right':z<0?'backpedal':m.speed>8?'sprint':'run';root.userData.locomotion={x,z,weights};

 if(!m.weaponSwitch&&m.grips&&(m.reload??0)<=0&&(m.grenade??0)<=0)aimArms(root,r,m.grips);
 const gait=[...r.actions.entries()].filter(([name])=>['Run','Sprint','Walk','Backpedal','StrafeLeft','StrafeRight'].includes(name)).sort((a,b)=>b[1].getEffectiveWeight()-a[1].getEffectiveWeight())[0];if(m.grounded&&m.speed>1&&!full&&gait&&gait[1].getEffectiveWeight()>.2){const phase=Math.floor(gait[1].time/Math.max(.001,gait[1].getClip().duration)*2)%2,previous=root.userData.lastFootContact;if(previous&&previous.name===gait[0]&&previous.phase!==phase){root.userData.footContactIndex=Number(root.userData.footContactIndex??0)+1;root.userData.footContactSide=phase===0?'left':'right';}root.userData.lastFootContact={name:gait[0],phase};}else root.userData.lastFootContact=null;
 root.userData.animationState=fullName??(!m.grounded?'jump':state);return true;
}

// Dead actors retain their native skin; the VFX owner advances only the authored death clip.
export function beginSkeletalDeath(root:T.Group){const r=native.get(root);if(!r)return false;const tracks:T.KeyframeTrack[]=[];r.model.traverse(o=>{if(o instanceof T.Bone){tracks.push(new T.QuaternionKeyframeTrack(o.name+'.quaternion',[0,.05],[...o.quaternion.toArray(),...o.quaternion.toArray()]));tracks.push(new T.VectorKeyframeTrack(o.name+'.position',[0,.05],[...o.position.toArray(),...o.position.toArray()]));}});r.dead=true;r.mixer.stopAllAction();if(r.deathPose)r.mixer.uncacheAction(r.deathPose);r.deathPose=new T.AnimationClip('fatal_pose',.05,tracks);const pose=r.mixer.clipAction(r.deathPose);pose.setLoop(T.LoopOnce,1);pose.clampWhenFinished=true;pose.play().fadeOut(.05);const death=r.actions.get('Death');if(death){death.reset().setLoop(T.LoopOnce,1);death.clampWhenFinished=true;death.play().fadeIn(.05);}root.userData.animationState='Death';return true;}
export function stepSkeletalDeath(root:T.Group,dt:number){const r=native.get(root);if(!r?.dead)return false;r.glow.value*=Math.exp(-3*dt);r.mixer.update(dt);return true;}

export function releaseSkeletal(root:T.Group){const r=native.get(root);if(!r)return;const skeletons=new Set<T.Skeleton>();r.model.traverse(o=>{if(o instanceof T.SkinnedMesh)skeletons.add(o.skeleton);});for(const skeleton of skeletons)skeleton.dispose();r.mixer.stopAllAction();r.mixer.uncacheRoot(r.model);native.delete(root);skeletalRuntime.mixers=Math.max(0,skeletalRuntime.mixers-1);}

export function skeletalDeathDuration(root:T.Group){return native.get(root)?.actions.get('Death')?.getClip().duration??.9;}

const attackSockets=new WeakMap<T.Group,Map<string,T.Object3D>>();
export function characterAttackOrigin(root:T.Group,socket:string,height:number){root.updateWorldMatrix(true,true);let cache=attackSockets.get(root);if(!cache){cache=new Map();attackSockets.set(root,cache);}let point=cache.get(socket);if(!point){point=root.getObjectByName(socket)??(socket==='THROW_SOCKET'?root.getObjectByName('handR'):undefined);if(point)cache.set(socket,point);}return point?point.getWorldPosition(new T.Vector3()):root.position.clone().add(new T.Vector3(0,height,0));}
export function characterActionDuration(root:T.Group,name:string,fallback:number){return native.get(root)?.actions.get(name)?.getClip().duration??fallback;}
