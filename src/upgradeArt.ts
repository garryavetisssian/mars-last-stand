/** Generated raster illustrations keyed to the actual upgrade registry. */
const art:Record<string,string>={
  'SERVO ARRAY':'/assets/ui/upgrades/servo-array.jpg',
  'CYCLING SYSTEM':'/assets/ui/upgrades/cycling-system.jpg',
  'BALLISTICS':'/assets/ui/upgrades/ballistics.jpg',
  'FEED SYSTEM':'/assets/ui/upgrades/feed-system.jpg',
  'NEURAL LINK':'/assets/ui/upgrades/neural-link.jpg',
  'PENETRATION':'/assets/ui/upgrades/penetration.jpg',
  'VOLATILE CORE':'/assets/ui/upgrades/volatile-core.jpg',
  'ORDNANCE':'/assets/ui/upgrades/ordnance.jpg',
  'TRAUMA SYSTEM':'/assets/ui/upgrades/trauma-system.jpg',
  'JET ASSEMBLY':'/assets/ui/upgrades/jet-assembly.jpg',
  'EXTENDED DODGE':'/assets/ui/upgrades/extended-dodge.jpg',
  'KINETIC IMPACT':'/assets/ui/upgrades/kinetic-impact.jpg',
  'ENERGY EFFICIENCY':'/assets/ui/upgrades/energy-efficiency.jpg',
  'AMMO SCAVENGER':'/assets/ui/upgrades/ammo-scavenger.jpg',
  'SHIELD PLATING':'/assets/ui/upgrades/shield-plating.jpg',
  'RELOAD ACTUATOR':'/assets/ui/upgrades/reload-actuator.jpg',
  'BLAST CHAMBER':'/assets/ui/upgrades/blast-chamber.jpg',
  'FIELD DAMAGE':'/assets/ui/upgrades/field-damage.jpg',
  'FIELD CYCLING':'/assets/ui/upgrades/field-cycling.jpg',
  'FIELD MOBILITY':'/assets/ui/upgrades/field-mobility.jpg',
};
export const upgradeIllustrationIds=Object.keys(art);
export function upgradeIllustration(id:string){const src=art[id];return src?`<img class="upgrade-art" src="${src}" alt="${id.toLowerCase()} equipment" width="768" height="512" decoding="async">`:'';}
