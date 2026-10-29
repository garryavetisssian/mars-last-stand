import * as T from 'three';
import {terrainHeight} from '/src/terrainHeight.ts';
export async function run(){
 const q=window.marsQA;await q.environmentReady();const checks=[];const check=async(name,fn)=>{try{await fn();checks.push({name,pass:true});}catch(e){checks.push({name,pass:false,error:String(e)});}};
 const boot=()=>{q.start();q.setProtected(true);q.prepareWave(17);q.encounter([0,0],75);};
 await check('real rifle projectiles damage a corpse once each and its fifth hit fragments it',async()=>{
  boot();q.equip(1);await q.weaponReady();const e=q.enemyState()[0];e.mesh.position.set(0,terrainHeight(0,8),8);q.hitEnemy(0,10000,{weaponId:'AR01'});q.step(2);
  const c=q.arena.covers.find(c=>c.assetId==='ORGANIC-CORPSE');if(!c)throw Error('No actual corpse');const from=new T.Vector3(c.x-c.w/2-2,(c.base+c.h)/2,c.z),direction=new T.Vector3(1,0,0);q.marine.position.copy(from);q.marine.position.y=terrainHeight(from.x,from.z);
  for(let i=1;i<=5;i++){q.shoot(from,direction,false,18);q.step(.25);if(i<5&&(!q.arena.covers.includes(c)||c.hp!==90-i*18))throw Error('Corpse hit '+i+' hp '+c.hp);}
  if(q.arena.covers.includes(c)||q.vfx().organic.fragments<4)throw Error('Fifth actual projectile did not fragment corpse');
 });
 await check('settled small rubble remains damageable after draw batching and can be pushed again',()=>{
  boot();const source=q.arena.covers.find(c=>c.visual?.assetId==='OBS-GENERATOR');if(!source)throw Error('Generator unavailable');q.damageCover(source,100000,4,4);q.step(10);
  let target=q.arena.covers.find(c=>c.assetId==='SMALL-DEBRIS');if(!target)throw Error('Small rubble lost its interactive proxy');const before=q.vfx().persistentFragments;
  q.damageCover(target,18,1,1,new T.Vector3(target.x,target.h,target.z),new T.Vector3(1,0,0));if(q.vfx().persistentFragments<before)throw Error('Shot erased rubble');
  target=q.arena.covers.filter(c=>c.assetId==='SMALL-DEBRIS').sort((a,b)=>Math.max(a.w,a.d,a.h-a.base)-Math.max(b.w,b.d,b.h-b.base))[0];if(!target)throw Error('No retained fragment');
  const x=target.x;q.damageCover(target,18,1,1,new T.Vector3(target.x,target.h,target.z),new T.Vector3(1,0,0));q.step(.25);if(q.arena.covers.includes(target)&&Math.abs(target.x-x)<.02)throw Error('Sleeping fragment did not wake');
 });
 q.pause();return{checks};
}
