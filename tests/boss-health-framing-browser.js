import * as T from 'three';
import {terrainHeight} from '/src/terrainHeight.ts';
export async function run(){
 const q=window.marsQA;await q.environmentReady();q.start();q.setProtected(true);q.prepareWave(20);q.step(11.7);q.encounter([]);
 const boss=q.hiveSystem.bosses[0];if(!boss)throw Error('Actual boss fixture unavailable');
 const checks=[];boss.root.position.set(0,terrainHeight(0,0),0);q.hiveSystem.syncColliders(boss);q.hiveSystem.state(boss,'Moving');boss.cooldown=999;boss.summonCooldown=999;
 for(const distance of [7,13,20]){
  q.marine.position.copy(boss.root.position).add(new T.Vector3(.55,0,.83).normalize().multiplyScalar(distance));q.marine.position.y=terrainHeight(q.marine.position.x,q.marine.position.z);q.step(1.5,true);
  const camera=q.graphics.camera;camera.updateMatrixWorld(true);const root=q.project(boss.root.position.clone().add(new T.Vector3(0,2,0))),head=q.project(boss.head.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,4.8,0)));
  const bodyVisible=Math.abs(root.x)<.95&&Math.abs(root.y)<.95&&root.z>-1&&root.z<1;q.hiveSystem.renderHealth(camera,()=>true,true);
  const rect=boss.bar.getBoundingClientRect();checks.push({name:'visible boss retains readable head health at '+distance+'m',pass:bodyVisible&&!boss.bar.hidden&&rect.top>=8&&rect.bottom<innerHeight-8,data:{bodyVisible,root:root.toArray(),head:head.toArray(),hidden:boss.bar.hidden,rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height}}});
 }
 q.pause();return{checks};
}
