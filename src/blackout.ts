import * as T from 'three';
import {suitVisibility,type SpecialWaveDirector} from './specialWaves.ts';
// Shared by all materials: no extra scene pass, per-enemy lights or per-frame clones.
const uniforms={marsBlackout:{value:0},marsSuitCenter:{value:new T.Vector3()},marsSuitRadii:{value:new T.Vector2(6.5,12)},marsReveals:{value:Array.from({length:4},()=>new T.Vector4())}};
const patched=new WeakSet<T.Material>(),hooks=new WeakSet<Function>();
export function blackoutMaterial(material:T.Material,signal?:{value:number},type=-1){
 if(!(material instanceof T.MeshStandardMaterial)||patched.has(material))return;
 patched.add(material);const before=material.onBeforeCompile,key=material.customProgramCacheKey();
 if(hooks.has(before))return; // Damage fragments may deliberately inherit a compiled material hook.
 material.onBeforeCompile=function(shader,renderer){before.call(this,shader,renderer);if(shader.vertexShader.includes('varying vec3 marsWorld;'))return;Object.assign(shader.uniforms,uniforms);
  shader.uniforms.marsSignal=signal??{value:0};
  shader.vertexShader='varying vec3 marsWorld;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
 vec4 marsPosition=vec4(transformed,1.);
 #ifdef USE_BATCHING
 marsPosition=batchingMatrix*marsPosition;
 #endif
 #ifdef USE_INSTANCING
 marsPosition=instanceMatrix*marsPosition;
 #endif
 marsWorld=(modelMatrix*marsPosition).xyz;`);
  const mask=type===5?'step(.25,diffuseColor.r)*step(.12,diffuseColor.g)*step(diffuseColor.g*1.2,diffuseColor.r)*step(diffuseColor.b*1.5,diffuseColor.g)':type===2?'step(diffuseColor.r*1.25,diffuseColor.g)*step(diffuseColor.b*1.3,diffuseColor.g)':type===3?'step(diffuseColor.g*1.25,diffuseColor.r)*step(diffuseColor.b*1.1,diffuseColor.g)':type===4?'step(diffuseColor.r*1.4,diffuseColor.b)*step(diffuseColor.g*.95,diffuseColor.b)':'0.';
  shader.fragmentShader='varying vec3 marsWorld;uniform float marsBlackout;uniform vec3 marsSuitCenter;uniform vec2 marsSuitRadii;uniform vec4 marsReveals[4];uniform float marsSignal;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
 float marsVisibility=1.-smoothstep(marsSuitRadii.x,marsSuitRadii.y,length(marsWorld.xz-marsSuitCenter.xz));
 for(int i=0;i<4;i++){vec4 reveal=marsReveals[i];marsVisibility=max(marsVisibility,(1.-smoothstep(reveal.w*.25,max(.001,reveal.w),distance(marsWorld,reveal.xyz)))*step(.001,reveal.w));}
 float marsDim=mix(${type>=0?'.002':'.045'},1.,marsVisibility);
 gl_FragColor.rgb*=mix(1.,marsDim,marsBlackout);
 // Only the colored organs, not the concealed body, transmit charge light.
 gl_FragColor.rgb+=marsBlackout*(1.-marsVisibility)*min(vec3(1.2),diffuseColor.rgb*float(${mask})*marsSignal*1.8);`);
 };
 hooks.add(material.onBeforeCompile);material.customProgramCacheKey=()=>key+'|mars-blackout-'+type;material.needsUpdate=true;
}
type Threat={mesh:T.Group;type:number;hp:number;attackWindup:number;burst:number;cd:number;age:number};
type Charge={preparing:boolean;duration:number;serial:number;flash:number;slot:number};
export class BlackoutView{
 private dark=new T.Color(0x02050a);private background:T.Color;private scan=0;private clock=0;private patchedCount=0;
 private reveals=Array.from({length:4},()=>({life:0,max:0,radius:0}));
 private charges=new WeakMap<T.Group,Charge>();private cooldown=new WeakMap<T.Group,number>();
 private signals:{sprite:T.Sprite;owner?:T.Group}[]=[];private warningNodes:{node:HTMLDivElement;arrow:HTMLElement;label:HTMLElement;life:number;origin:T.Vector3;type:number}[]=[];
 private status:HTMLDivElement;private layer:HTMLDivElement;private warnings=0;private events:{type:number;kind:string;time:number}[]=[];private strength=0;
 private scene:T.Scene;private player:T.Group;private camera:T.Camera;
 constructor(scene:T.Scene,player:T.Group,camera:T.Camera){this.scene=scene;this.player=player;this.camera=camera;
  this.background=(scene.background as T.Color).clone();
  this.status=document.createElement('div');this.status.id='blackout-status';this.status.setAttribute('role','status');document.body.append(this.status);
  this.layer=document.createElement('div');this.layer.id='blackout-warnings';document.body.append(this.layer);
  for(let i=0;i<3;i++){const node=document.createElement('div');node.className='blackout-threat';const arrow=document.createElement('b'),label=document.createElement('span');arrow.textContent='▲';node.append(arrow,label);this.layer.append(node);this.warningNodes.push({node,arrow,label,life:0,origin:new T.Vector3(),type:2});}
  const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d')!,g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.15,'rgba(255,255,255,.9)');g.addColorStop(.45,'rgba(255,255,255,.25)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const texture=new T.CanvasTexture(c);
  for(let i=0;i<12;i++){const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));sprite.name='BLACKOUT_ATTACK_SIGNAL';sprite.visible=false;this.scene.add(sprite);this.signals.push({sprite});}this.reset();
 }
 install(root:T.Object3D){root.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!patched.has(m)&&m instanceof T.MeshStandardMaterial){blackoutMaterial(m);this.patchedCount++;}}});}
 reveal(point:T.Vector3,radius:number,duration=.2){if(this.strength<=0)return;const i=this.reveals.findIndex(r=>r.life<=0),index=i<0?this.reveals.reduce((a,r,j)=>r.life<this.reveals[a].life?j:a,0):i;Object.assign(this.reveals[index],{life:duration,max:duration,radius});uniforms.marsReveals.value[index].set(point.x,point.y,point.z,radius);}
 private warning(actor:Threat){
  const p=actor.mesh.position,screen=p.clone().add(new T.Vector3(0,1,0)).project(this.camera),distance=p.distanceTo(this.player.position);
  if(distance<10&&screen.z<1&&Math.abs(screen.x)<.95&&Math.abs(screen.y)<.9)return;
  if(this.clock<(this.cooldown.get(actor.mesh)??0))return;
  const slot=this.warningNodes.find(s=>s.life<=0);if(!slot)return;
  slot.life=1.1;slot.origin.copy(p);slot.type=actor.type;slot.label.textContent=['','','SPIT','LOB','BURST'][actor.type];this.cooldown.set(actor.mesh,this.clock+1.5);this.warnings++;
  this.events.push({type:actor.type,kind:'preparation-warning',time:this.clock});if(this.events.length>32)this.events.shift();
 }
 update(dt:number,director:SpecialWaveDirector,actors:Threat[]){
  this.clock+=dt;this.strength=director.strength;
  // Two bounded dips during power failure; the final illumination envelope is smooth.
  const t=director.elapsed,flicker=director.phase==='PREPARING'&&director.started&&(t>.45&&t<.60||t>.9&&t<1.04)?.65:1;
  uniforms.marsBlackout.value=this.strength*flicker;uniforms.marsSuitCenter.value.copy(this.player.position);
  const definition=director.definition;if(definition)uniforms.marsSuitRadii.value.set(definition.innerRadius,definition.radius);
  (this.scene.background as T.Color).copy(this.background).lerp(this.dark,this.strength);
  const label=director.phase==='PREPARING'&&director.started?'POWER FAILURE DETECTED':director.phase==='BLACKOUT_ACTIVE'?`WAVE ${director.wave} — BLACKOUT PROTOCOL`:director.phase==='RESTORING'?'POWER RESTORATION IN PROGRESS':'';
  if(this.status.textContent!==label)this.status.textContent=label;this.status.hidden=!label;
  this.scan-=dt;if(this.scan<=0&&this.strength>0){this.install(this.scene);this.scan=.25;}
  for(let i=0;i<4;i++){const r=this.reveals[i];r.life=Math.max(0,r.life-dt);uniforms.marsReveals.value[i].w=r.life>0?r.radius*Math.sqrt(r.life/r.max):0;}
  for(const s of this.signals)s.sprite.visible=false;
  if(this.strength>.01)for(const actor of actors){if(actor.hp<=0||actor.type<2||actor.mesh.userData.emerging)continue;
   const preparing=actor.attackWindup>0||actor.type===4&&actor.burst===8&&actor.cd>0;
   const serial=Number(actor.mesh.userData.attackSerial??0);let c=this.charges.get(actor.mesh);
   if(!c){c={preparing:false,duration:0,serial,flash:0,slot:-1};this.charges.set(actor.mesh,c);}
   if(preparing&&!c.preparing){c.duration=actor.type===4?actor.cd:actor.attackWindup;this.warning(actor);}
   if(serial!==c.serial){c.serial=serial;c.flash=.15;this.events.push({type:actor.type,kind:'discharge',time:this.clock});if(this.events.length>32)this.events.shift();}
   c.preparing=preparing;c.flash=Math.max(0,c.flash-dt);if(!preparing&&c.flash<=0)continue;
   let slot=this.signals.find(s=>s.owner===actor.mesh);if(!slot)slot=this.signals.find(s=>!s.sprite.visible);if(!slot)continue;slot.owner=actor.mesh;
   actor.mesh.updateWorldMatrix(true,true);const socket=actor.mesh.getObjectByName(actor.type===2?'MOUTH_SOCKET':'MUZZLE_SOCKET');if(socket)slot.sprite.position.copy(socket.getWorldPosition(new T.Vector3()));else slot.sprite.position.copy(actor.mesh.position).add(new T.Vector3(0,actor.type===3?2:1.4,0));
   const remaining=actor.type===4?actor.cd:actor.attackWindup,progress=1-Math.min(1,remaining/Math.max(.01,c.duration)),color=[0,0,0x8dff31,0xff692a,0xff304a][actor.type];slot.sprite.material.color.setHex(color);slot.sprite.material.opacity=(c.flash>0?1:.35+progress*.65)*this.strength;slot.sprite.scale.setScalar(c.flash>0?1:.4+progress*.5);slot.sprite.visible=true;
  }
  for(const w of this.warningNodes){w.life=Math.max(0,w.life-dt);w.node.hidden=w.life<=0||this.strength<=.01;if(w.node.hidden)continue;const p=w.origin.clone().add(new T.Vector3(0,1,0)).project(this.camera),a=Math.atan2(-p.y,p.x);w.node.style.left=(50+Math.cos(a)*40)+'%';w.node.style.top=(50+Math.sin(a)*32)+'%';w.node.style.color=['','','#98f45b','#ff9448','#ff5a63'][w.type];w.arrow.style.transform='rotate('+(a*180/Math.PI+90)+'deg)';w.node.style.opacity=String(Math.min(1,w.life*3));}
 }
 reset(){this.strength=uniforms.marsBlackout.value=0;this.scan=0;this.charges=new WeakMap();this.cooldown=new WeakMap();this.events=[];this.warnings=0;for(let i=0;i<4;i++){this.reveals[i].life=0;uniforms.marsReveals.value[i].w=0;}for(const s of this.signals){s.sprite.visible=false;s.owner=undefined;}for(const w of this.warningNodes){w.life=0;w.node.hidden=true;}this.status.hidden=true;this.status.textContent='';(this.scene.background as T.Color).copy(this.background);}
 visible(point:T.Vector3){if(this.strength<.5||suitVisibility(point.distanceTo(this.player.position))>.2)return true;return this.reveals.some(r=>r.life>0&&point.distanceTo(new T.Vector3().fromArray(uniforms.marsReveals.value[this.reveals.indexOf(r)].toArray()))<r.radius*Math.sqrt(r.life/r.max));}
 info(){return{strength:uniforms.marsBlackout.value,center:uniforms.marsSuitCenter.value.toArray(),radius:uniforms.marsSuitRadii.value.y,innerRadius:uniforms.marsSuitRadii.value.x,patchedMaterials:this.patchedCount,signals:this.signals.filter(s=>s.sprite.visible).length,warnings:this.warnings,activeWarnings:this.warningNodes.filter(w=>w.life>0).length,reveals:this.reveals.filter(r=>r.life>0).length,events:this.events.slice(),visibilityAt:(d:number)=>suitVisibility(d)};}
}
