import {waveEvent} from './bossConfig.ts';
/** Wave-scoped modifiers. Gameplay difficulty/progression still belongs to planWave. */
export type SpecialPhase='INACTIVE'|'PREPARING'|'BLACKOUT_ACTIVE'|'RESTORING';
export const specialWaveDefinitions=new Map([[10,{id:'blackout',transition:2,radius:12,innerRadius:6.5,minSpawnDistance:23,maxActive:8,spawnInterval:1.25}]] as const);
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export class SpecialWaveDirector{
 phase:SpecialPhase='INACTIVE';wave=0;elapsed=0;started=false;strength=0;private restoreFrom=0;
 get definition(){return waveEvent(this.wave).blackout?specialWaveDefinitions.get(10):undefined;}
 get active(){return this.phase==='BLACKOUT_ACTIVE';}
 prepare(wave:number){this.reset();this.wave=wave;if(this.definition)this.phase='PREPARING';}
 begin(){if(this.phase==='PREPARING'&&!this.started){this.started=true;this.elapsed=0;return true;}return false;}
 restore(){if(this.phase==='INACTIVE'||this.phase==='RESTORING')return false;this.restoreFrom=this.strength;this.phase='RESTORING';this.elapsed=0;return true;}
 tick(dt:number,paused=false){if(paused||dt<=0||!this.definition)return;const duration=this.definition.transition;
  if(this.phase==='PREPARING'&&this.started){this.elapsed+=dt;this.strength=smooth(this.elapsed/duration);if(this.elapsed>=duration){this.phase='BLACKOUT_ACTIVE';this.strength=1;}}
  else if(this.phase==='RESTORING'){this.elapsed+=dt;this.strength=this.restoreFrom*(1-smooth(this.elapsed/duration));if(this.elapsed>=duration)this.reset();}
 }
 reset(){this.phase='INACTIVE';this.wave=0;this.elapsed=0;this.strength=0;this.started=false;this.restoreFrom=0;}
 snapshot(){return{wave:this.wave,id:this.definition?.id??null,phase:this.phase,strength:this.strength,started:this.started,elapsed:this.elapsed,radius:this.definition?.radius??0};}
}
export function suitVisibility(distance:number,inner=6.5,outer=12){return 1-smooth((distance-inner)/(outer-inner));}
