/** Horizontal screen axes from the current view, including perimeter camera turns. */
export function viewMovement(right:number,up:number,q:{x:number;y:number;z:number;w:number}){
 const rx=1-2*(q.y*q.y+q.z*q.z),rz=2*(q.x*q.z-q.w*q.y),length=Math.hypot(rx,rz);
 // Project both visible camera axes onto the ground, including steep or transient low views.
 const x=length>1e-5?rx/length:1,z=length>1e-5?rz/length:0;
 const ux=2*(q.x*q.y-q.w*q.z),uz=2*(q.y*q.z+q.w*q.x),upLength=Math.hypot(ux,uz),fx=upLength>1e-5?ux/upLength:z,fz=upLength>1e-5?uz/upLength:-x;
 const inputLength=Math.hypot(right,up),scale=inputLength>1?1/inputLength:1;
 return {x:(right*x+up*fx)*scale,z:(right*z+up*fz)*scale};
}
