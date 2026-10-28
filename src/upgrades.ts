import {formatNumber} from './numberFormat.ts';
import {survivalBalance} from './survival.ts';
/** Definitions drive both stat previews and actual application. */
export type Stats = {
  damage:number; rate:number; speed:number; mag:number; crit:number; pierce:number;
  explosive:number; grenadeMax:number; maxHealth:number; health:number; jump:number;
  damageBoost:number; rateBoost:number; speedBoost:number; dodgeDistance?:number;dodgeDamage?:number;dodgeCost?:number;ammoScavenger?:number;splashRadius?:number; armor?:number; armorCapacity?:number; reloadSpeed?:number;
};
export type StatChange = {label:string; before:string; after:string};
export type Upgrade = {
  id:string; name:string; category:string; description:string; maxTier:number;
  effect:'mobility'|'cycling'|'damage'|'magazine'|'critical'|'piercing'|'explosive'|'grenade'|'armor'|'jump'|'reload'|'scavenger'|'dodge';
  apply:(stats:Stats)=>void; changes:(before:Stats,after:Stats)=>StatChange[];
  temporary?:boolean;
};
const value=formatNumber;
const change=(label:string,before:number,after:number,unit='',digits=1):StatChange=>({label,before:value(before,digits)+unit,after:value(after,digits)+unit});
export const upgradeDefinitions:readonly Upgrade[] = [
  {id:'SERVO ARRAY',name:'Enhanced servos',category:'MOBILITY',description:'Movement speed +12%. Boosted boot thrusters leave a visible cyan wake.',maxTier:4,effect:'mobility',apply:s=>{s.speed*=1.12;},changes:(a,b)=>[change('Movement speed',a.speed,b.speed,' m/s',2)]},
  {id:'CYCLING SYSTEM',name:'Rapid cycling',category:'WEAPON',description:'Fire rate +18%. An energized cycling coil drives a faster muzzle-flash rhythm.',maxTier:4,effect:'cycling',apply:s=>{s.rate*=1.18;},changes:(a,b)=>[change('Fire rate',a.rate,b.rate,' /s',2)]},
  {id:'BALLISTICS',name:'Armor piercing',category:'WEAPON',description:'All weapon damage +20%. Brighter, heavier rounds and stronger impact bursts.',maxTier:4,effect:'damage',apply:s=>{s.damage*=1.2;},changes:(a,b)=>[change('Weapon damage (AR baseline)',a.damage,b.damage,'',2)]},
  {id:'FEED SYSTEM',name:'Expanded magazine',category:'WEAPON',description:'Magazine capacity +10. A larger external feed cell extends sustained fire.',maxTier:4,effect:'magazine',apply:s=>{s.mag+=10;},changes:(a,b)=>[change('Magazine capacity',a.mag,b.mag,' rounds',0)]},
  {id:'NEURAL LINK',name:'Precision targeting',category:'TARGETING',description:'Critical chance +8 percentage points. A targeting optic marks critical rounds in gold.',maxTier:4,effect:'critical',apply:s=>{s.crit+=.08;},changes:(a,b)=>[change('Critical chance',a.crit*100,b.crit*100,'%',0)]},
  {id:'PENETRATION',name:'Piercing rounds',category:'WEAPON',description:'Penetrate one additional hostile. Extended cyan tracers carry through enemies.',maxTier:4,effect:'piercing',apply:s=>{s.pierce++;},changes:(a,b)=>[change('Additional enemies pierced',a.pierce,b.pierce,'',0)]},
  {id:'VOLATILE CORE',name:'Explosive ammunition',category:'DEMOLITION',description:'Every fifth round detonates on impact. Each tier adds 50% rifle damage to its blast.',maxTier:4,effect:'explosive',apply:s=>{s.explosive++;},changes:(a,b)=>[change('Impact blast damage',a.damage*.5*a.explosive,b.damage*.5*b.explosive,'',2)]},
  {id:'ORDNANCE',name:'Extra grenade slot',category:'ORDNANCE',description:'Grenade capacity +1 and one grenade supplied immediately. An extra visible belt canister carries the charge.',maxTier:4,effect:'grenade',apply:s=>{s.grenadeMax++;},changes:(a,b)=>[change('Grenade capacity',a.grenadeMax,b.grenadeMax,'',0)]},
  {id:'TRAUMA SYSTEM',name:'Vital reinforcement',category:'SURVIVAL',description:'Maximum health +25 and immediate healing +40. Reinforced chest plates show the upgrade.',maxTier:4,effect:'armor',apply:s=>{s.maxHealth+=25;s.health=Math.min(s.maxHealth,s.health+40);},changes:(a,b)=>[change('Maximum health',a.maxHealth,b.maxHealth,' HP',0),change('Current health',a.health,b.health,' HP',0)]},
  {id:'JET ASSEMBLY',name:'Jump thrusters',category:'MOBILITY',description:'Jump impulse +15%. Brighter jet bursts accompany the increased jump height.',maxTier:4,effect:'jump',apply:s=>{s.jump*=1.15;},changes:(a,b)=>[change('Jump impulse',a.jump,b.jump,' m/s',2),change('Jump height',a.jump*a.jump/44,b.jump*b.jump/44,' m',2)]},
];
export const survivalUpgrades:readonly Upgrade[]=[

 {id:'EXTENDED DODGE',name:'Extended Dodge',category:'KINETIC SUIT',description:'Energy dodge distance +1.25m per level. Three levels.',maxTier:3,effect:'dodge',apply:s=>{s.dodgeDistance=Math.min(9.75,(s.dodgeDistance??6)+1.25);},changes:(a,b)=>[change('Dodge distance',a.dodgeDistance??6,b.dodgeDistance??6,' m',2)]},
 {id:'KINETIC IMPACT',name:'Kinetic Impact',category:'KINETIC SUIT',description:'Dodge contact damage +20 per level. Each enemy is hit once per activation.',maxTier:3,effect:'dodge',apply:s=>{s.dodgeDamage=Math.min(95,(s.dodgeDamage??35)+20);},changes:(a,b)=>[change('Dodge contact damage',a.dodgeDamage??35,b.dodgeDamage??35,'',0)]},
 {id:'ENERGY EFFICIENCY',name:'Energy Efficiency',category:'KINETIC SUIT',description:'Dodge energy cost -15 per level, minimum55. Still recharges only through legitimate movement.',maxTier:3,effect:'dodge',apply:s=>{s.dodgeCost=Math.max(55,(s.dodgeCost??100)-15);},changes:(a,b)=>[change('Energy cost',a.dodgeCost??100,b.dodgeCost??100,' /100',0)]},

 {id:'AMMO SCAVENGER',name:'Ammo Scavenger',category:'SUPPLY',description:'Ammo drop chance +15% of the base rate per level. Five levels: +15%, +30%, +45%, +60%, +75%.',maxTier:5,effect:'scavenger',apply:s=>{s.ammoScavenger=Math.min(5,(s.ammoScavenger??0)+1);},changes:(a,b)=>[change('Ammo drop chance',survivalBalance.ammoDrop*(1+.15*(a.ammoScavenger??0))*100,survivalBalance.ammoDrop*(1+.15*(b.ammoScavenger??0))*100,'%',1)]},
 {id:'SHIELD PLATING',name:'Field armor',category:'SURVIVAL',description:'Armor capacity +25 and armor restored to the new capacity. Absorbs 70% of incoming damage until depleted.',maxTier:4,effect:'armor',apply:s=>{s.armorCapacity=(s.armorCapacity??50)+25;s.armor=s.armorCapacity;},changes:(a,b)=>[change('Armor capacity',a.armorCapacity??50,b.armorCapacity??50,'',0),change('Armor',a.armor??50,b.armor??50,'',0)]},
 {id:'RELOAD ACTUATOR',name:'Fast reload',category:'WEAPON',description:'Reload actuator speed +20%. Applies to every equipped weapon.',maxTier:4,effect:'reload',apply:s=>{s.reloadSpeed=(s.reloadSpeed??1)*1.2;},changes:(a,b)=>[change('Reload speed multiplier',a.reloadSpeed??1,b.reloadSpeed??1,'×',2)]},
 {id:'BLAST CHAMBER',name:'Wider blast',category:'DEMOLITION',description:'Explosion radius +15 percentage points. Applies to explosive rounds and thrown grenades.',maxTier:3,effect:'explosive',apply:s=>{s.splashRadius=(s.splashRadius??0)+.15;},changes:(a,b)=>[change('Blast radius multiplier',1+(a.splashRadius??0),1+(b.splashRadius??0),'×',2)]}
];
// Saturated runs receive one-wave boosts rather than resetting permanent tier caps.
const fieldBoosts:readonly Upgrade[] = [
  {id:'FIELD DAMAGE',name:'Ballistic overcharge',category:'NEXT WAVE ONLY',description:'One wave of +10% rifle damage with charged projectiles. Expires after that wave.',maxTier:Infinity,effect:'damage',temporary:true,apply:s=>{s.damageBoost=.1;},changes:(a,b)=>[change('Effective rifle damage',a.damage*(1+a.damageBoost),b.damage*(1+b.damageBoost),'',2)]},
  {id:'FIELD CYCLING',name:'Cycling overdrive',category:'NEXT WAVE ONLY',description:'One wave of +10% fire rate and an energized muzzle coil. Expires after that wave.',maxTier:Infinity,effect:'cycling',temporary:true,apply:s=>{s.rateBoost=.1;},changes:(a,b)=>[change('Effective fire rate',a.rate*(1+a.rateBoost),b.rate*(1+b.rateBoost),' /s',2)]},
  {id:'FIELD MOBILITY',name:'Servo overdrive',category:'NEXT WAVE ONLY',description:'One wave of +10% movement speed and a bright thruster wake. Expires after that wave.',maxTier:Infinity,effect:'mobility',temporary:true,apply:s=>{s.speedBoost=.1;},changes:(a,b)=>[change('Effective movement speed',a.speed*(1+a.speedBoost),b.speed*(1+b.speedBoost),' m/s',2)]},
];
export function upgradeOptions(levels:ReadonlyMap<string,number>,random=Math.random,eligible:(u:Upgrade)=>boolean=()=>true):Upgrade[]{
  const available=[...upgradeDefinitions,...survivalUpgrades].filter(u=>(levels.get(u.id)??0)<u.maxTier&&eligible(u));
  for(let i=available.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[available[i],available[j]]=[available[j],available[i]];}
  const options=available.slice(0,3);
  for(const boost of fieldBoosts){if(options.length===3)break;options.push(boost);}
  return options;
}
export function previewUpgrade(upgrade:Upgrade,stats:Stats){const after={...stats};upgrade.apply(after);return {before:{...stats},after,changes:upgrade.changes(stats,after)};}
export type UpgradePhase='idle'|'complete'|'preview'|'selected'|'applying'|'finished';
export class UpgradeFlow {
  phase:UpgradePhase='idle';elapsed=0;options:Upgrade[]=[];selected:Upgrade|null=null;
  begin(options:Upgrade[]){
    if(this.phase!=='idle'&&this.phase!=='finished')return false;
    if(options.length!==3||new Set(options.map(u=>u.id)).size!==3)throw new Error('Three distinct upgrades required');
    this.options=options;this.selected=null;this.elapsed=0;this.phase='complete';return true;
  }
  tick(dt:number){
    if(this.phase==='complete'||this.phase==='applying')this.elapsed+=dt;
    if(this.phase==='complete'&&this.elapsed>=1.75){this.phase='preview';this.elapsed=0;}
    else if(this.phase==='applying'&&this.elapsed>=1.1){this.phase='finished';this.elapsed=0;}
  }
  select(id:string){
    if(this.phase!=='preview'&&this.phase!=='selected')return false;
    const selected=this.options.find(u=>u.id===id);if(!selected)return false;
    this.selected=selected;this.phase='selected';return true;
  }
  confirm(stats:Stats,levels:Map<string,number>){
    const u=this.selected;
    if(this.phase!=='selected'||!u||(levels.get(u.id)??0)>=u.maxTier)return null;
    // Lock before applying: repeated clicks/Enter cannot apply twice.
    this.phase='applying';this.elapsed=0;
    const result=previewUpgrade(u,stats);
    if(!u.temporary)levels.set(u.id,(levels.get(u.id)??0)+1);
    return {upgrade:u,...result};
  }
  reset(){this.phase='idle';this.elapsed=0;this.options=[];this.selected=null;}
}
