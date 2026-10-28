/** Presentation only: never round the underlying resource or combat calculation. */
export function formatNumber(value:number,digits=0){if(value===Infinity)return '∞';if(!Number.isFinite(value))return '0';const rounded=Number(value.toFixed(Math.max(0,Math.min(4,digits))));return Object.is(rounded,-0)?'0':String(rounded);}
export function formatPercent(ratio:number,digits=1){return formatNumber(ratio*100,digits)+'%';}
export function formatPickup(resource:string,amount:number){return resource.toUpperCase()+' +'+formatNumber(Math.max(0,amount));}
