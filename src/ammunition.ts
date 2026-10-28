import {chooseAmmo} from './ammoChoice.ts';
import {survivalBalance} from './survival.ts';
import {weapons,economyConfig} from './combatConfig.ts';
export type AmmoSlot={ammo:number;reserve:number};
export class Arsenal{
 history:number[]=[];slots=new Map<number,AmmoSlot>();
 reset(){this.history=[];this.slots.clear();this.unlock(1);}
 unlock(wave:number,bonus=0){const fresh:number[]=[];weapons.forEach((w,i)=>{if(w.wave<=wave&&!this.slots.has(i)){this.slots.set(i,{ammo:w.mag+bonus,reserve:w.initialReserve});fresh.push(i);}});return fresh;}
 save(index:number,ammo:number,reserve:number,bonus=0){const w=weapons[index];this.slots.set(index,{ammo:Math.max(0,Math.min(w.mag+bonus,ammo)),reserve:index===0?Infinity:Math.max(0,Math.min(w.reserveCap,reserve))});}
 totalFinite(){let total=0;for(const [i,s]of this.slots)if(i!==0)total+=s.ammo+s.reserve;return total;}
 low(){return this.totalFinite()<economyConfig.criticalRounds;}
 pickup(preferred:number,size=1,strict=false){const order=(strict?[preferred]:[preferred,...this.slots.keys()]).filter((i,n,a)=>i!==0&&a.indexOf(i)===n);for(const i of order){const slot=this.slots.get(i);if(!slot)continue;const w=weapons[i],room=w.reserveCap-slot.reserve;if(room<=0)continue;const amount=Math.min(room,Math.max(1,Math.floor(survivalBalance.ammoRecovery[i]*size)));slot.reserve+=amount;return amount;}return 0;}

 chooseAmmoTarget(equipped:number,random=Math.random){return chooseAmmo([...this.slots].map(([index,s])=>({index,...s,mag:weapons[index].mag,cap:weapons[index].reserveCap})),equipped,this.history,random);}
 recordDrop(index:number){this.history.push(index);if(this.history.length>12)this.history.shift();}

 resupply(_equipped:number){const rifle=this.slots.get(1);if(rifle)rifle.reserve=Math.min(weapons[1].reserveCap,rifle.reserve+survivalBalance.betweenWaveRifleAmmo);const pistol=this.slots.get(0);if(pistol)pistol.reserve=Infinity;}

}
export function reloadTransfer(ammo:number,reserve:number,capacity:number,shell=false){const rounds=Math.max(0,Math.min(capacity-ammo,shell?1:capacity,Number.isFinite(reserve)?reserve:capacity));return {ammo:ammo+rounds,reserve:Number.isFinite(reserve)?Math.max(0,reserve-rounds):Infinity};}
