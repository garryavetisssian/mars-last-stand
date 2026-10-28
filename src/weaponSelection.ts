export type WeaponStock={ammo:number;reserve:number};
export function usableWeapon(index:number,stock:WeaponStock|undefined){return !!stock&&(index===0||stock.ammo>0||stock.reserve>0);}
export function nearestUsable(current:number,slots:Map<number,WeaponStock>){return [...slots.keys()].filter(i=>i!==current&&usableWeapon(i,slots.get(i))).sort((a,b)=>Math.abs(a-current)-Math.abs(b-current)||b-a)[0]??0;}
export function cycleUsable(current:number,direction:number,slots:Map<number,WeaponStock>,count=8){for(let step=1;step<=count;step++){const i=(current+(direction<0?-step:step)+count*2)%count;if(usableWeapon(i,slots.get(i)))return i;}return current;}
