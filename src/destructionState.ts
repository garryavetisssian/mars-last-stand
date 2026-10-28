export const destructionStates=['INTACT','LIGHT_DAMAGE','MODERATE_DAMAGE','HEAVY_DAMAGE','CRITICAL_BURNING','DESTROYING','DESTROYED'] as const;
export class DamageProgression{
 rank=0;epoch=0;events=0;elapsed=0;
 get state(){return destructionStates[this.rank];}
 advance(hp:number,max:number){const ratio=hp/max;const next=hp<=0?5:!Number.isFinite(max)?0:ratio<=.15?4:ratio<=.35?3:ratio<=.60?2:ratio<=.85?1:0;if(next>this.rank){this.rank=next;this.events++;}return this.rank;}
 finish(){if(this.rank===5){this.rank=6;this.events++;}}
 reset(){this.rank=0;this.epoch++;this.events=0;this.elapsed=0;}
}
