/** Velocity in character/aim space, independent of keyboard/world axes. */
export function directionalLocomotion(x:number,z:number){
 const length=Math.hypot(x,z);if(length<.2)return {Idle:1,Run:0,Backpedal:0,StrafeLeft:0,StrafeRight:0};
 const total=Math.abs(x)+Math.abs(z);
 return {Idle:0,Run:Math.max(0,z)/total,Backpedal:Math.max(0,-z)/total,StrafeLeft:Math.max(0,-x)/total,StrafeRight:Math.max(0,x)/total};
}

/** Use one cycle clock for blended clips; source gait speeds must not produce frantic stepping. */
export function locomotionCycleRate(speed:number,clips:{name:string;weight:number;duration:number;nominalSpeed:number}[]){
 if(speed<.2)return 0;
 let total=0,rate=0;
 for(const c of clips){if(c.weight<=0||c.duration<=0||c.nominalSpeed<=0)continue;
  const limit=c.name==='Walk'?1.25:c.name==='Sprint'?2.2:1.8;
  rate+=Math.min(speed/(c.nominalSpeed*c.duration),limit)*c.weight;total+=c.weight;
 }
 return total>0?rate/total:0;
}
