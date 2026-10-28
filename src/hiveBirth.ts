import * as T from 'three';
/** A newborn clears the real maw before dropping onto its reserved landing point. */
export function broodPosition(from:T.Vector3,to:T.Vector3,progress:number){const t=T.MathUtils.clamp(progress,0,1),p=from.clone().lerp(to,t);p.y+=Math.sin(t*Math.PI)*.45;return p;}
