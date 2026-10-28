/** Centralized special-wave progression; ordinary waves keep planWave. */
export function waveEvent(wave:number){const n=Math.floor(wave),special=n>=10&&n%10===0;return{bosses:special&&n>=20?Math.floor(n/20):0,blackout:special&&n%20===10};}
export const bossBalance={health:3600,corpseDurability:6500,height:9.1,speed:3.7,emerge:4,roar:2.2,summonCap:6,regularCap:16,barrageDamage:36,cannonDamage:10,swipeDamage:38,stompDamage:44};
export function bossHealth(wave:number){return Math.round(bossBalance.health*Math.min(2.5,1+Math.max(0,Math.floor(wave/20)-1)*.12));}
export function corpseDamage(raw:number,explosive=false){return Math.max(0,raw)*(explosive?1.6:1);}
