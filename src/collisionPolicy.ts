export const collisionLayers={ground:1,major:2,solidDebris:4,decorative:8,actor:16} as const;
export const collisionGroups=(member:number,filter:number)=>(member<<16)|filter;
export const debrisCollision={marineHeight:2.05,largeThreshold:1.435,minThickness:.4,minMiddleSpan:1.05,minVolume:1.25};
export function fragmentCollision(kind:string,size:{x:number;y:number;z:number},solidFraction=1){const a=[Math.abs(size.x),Math.abs(size.y),Math.abs(size.z)].sort((a,b)=>a-b);const organic=kind==='organic';const solid=Number.isFinite(solidFraction)&&a.every(Number.isFinite)&&solidFraction>=.22&&!organic&&kind!=='fabric'&&a[1]>=debrisCollision.minMiddleSpan&&a[0]>=debrisCollision.minThickness&&a[0]*a[1]*a[2]*Math.min(1,solidFraction)>=debrisCollision.minVolume;return {category:organic?'organic-remains':solid?'large-debris':'small-debris',characterBlocking:solid,navigationObstacle:solid} as const;}

export type CollisionCategory='solid-gameplay'|'large-fragment'|'small-debris'|'visual-particle'|'ordinary-corpse'|'boss-corpse';
export type CollisionTarget={category?:CollisionCategory;projectileBlocking?:boolean;characterBlocking?:boolean;navigationObstacle?:boolean;assetId?:string};
export function collisionCategory(c:CollisionTarget):CollisionCategory{if(c.category)return c.category;if(c.assetId==='SMALL-DEBRIS')return 'small-debris';if(c.assetId==='ORGANIC-CORPSE')return 'ordinary-corpse';if(c.assetId==='PHYSICAL-DEBRIS')return 'large-fragment';return 'solid-gameplay';}
export function blocksProjectiles(c:CollisionTarget){const k=collisionCategory(c);return k!=='small-debris'&&k!=='visual-particle'&&k!=='ordinary-corpse'&&c.projectileBlocking!==false;}
export function blocksCharacters(c:CollisionTarget){const k=collisionCategory(c);return k!=='small-debris'&&k!=='visual-particle'&&k!=='ordinary-corpse'&&c.characterBlocking!==false;}

/** Walkable corpse ramps support feet without becoming walls or pathfinding obstacles. */
export function supportsCharacters(c:CollisionTarget&{supportOnly?:boolean}){return blocksCharacters(c)||(collisionCategory(c)==='ordinary-corpse'&&c.supportOnly===true&&c.characterBlocking!==false);}
