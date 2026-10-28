export type DeathMode='normal'|'explosive';
export type DamageCause={explosive?:boolean;weaponId?:string;distance?:number;shotId?:number;pellets?:number;shotDamage?:number};
export const deathRules={pointBlankDistance:2.5,minimumShotgunPellets:4,minimumShotgunDamageFraction:.4};
export function chooseDeathMode(cause:DamageCause,_maxHealth:number):DeathMode{if(cause.explosive||['GL6','HX40','OMEGA6','GRENADE','ENVIRONMENT_EXPLOSION'].includes(cause.weaponId??''))return'explosive';if(cause.weaponId==='BRK12'&&(cause.distance??Infinity)<=deathRules.pointBlankDistance)return'explosive';return'normal';}
