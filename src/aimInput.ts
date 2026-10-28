export function pointerNDC(x:number,y:number,rect:{left:number;top:number;width:number;height:number}){return {x:(x-rect.left)/Math.max(1,rect.width)*2-1,y:1-(y-rect.top)/Math.max(1,rect.height)*2};}
/** Latest pointer sample, separate from AI cadence. Timings are CPU submission, not display scanout. */
export class AimInput{
 x=0;y=0;sequence=0;private at=0;private aimSeq=0;private renderSeq=0;private fireSeq=0;
 metrics={events:0,eventQueueMaxMs:0,aimMaxMs:0,reticleSubmitMaxMs:0,fireSampleAgeMs:0};
 private canvas:HTMLCanvasElement;private cross:HTMLElement;private changed:(x:number,y:number)=>void;private diagnostic:boolean;
 constructor(canvas:HTMLCanvasElement,cross:HTMLElement,changed:(x:number,y:number)=>void,diagnostic=false){this.canvas=canvas;this.cross=cross;this.changed=changed;this.diagnostic=diagnostic;}
 private rect={left:0,top:0,width:1,height:1};
 resize(){this.rect=this.canvas.getBoundingClientRect();if(!this.sequence){this.x=this.rect.left+this.rect.width/2;this.y=this.rect.top+this.rect.height/2;}this.map();}
 private map(){const p=pointerNDC(this.x,this.y,this.rect);this.changed(p.x,p.y);}
 pointer(e:PointerEvent){if(!e.isPrimary&&e.pointerType!=='mouse')return;const samples=e.getCoalescedEvents?.();const latest=samples?.length?samples[samples.length-1]:e;this.x=latest.clientX;this.y=latest.clientY;this.sequence++;this.at=performance.now();this.map();this.cross.style.transform=`translate3d(${this.x}px,${this.y}px,0) translate(-50%,-50%)`;if(this.diagnostic){this.metrics.events++;this.metrics.eventQueueMaxMs=Math.max(this.metrics.eventQueueMaxMs,Math.max(0,this.at-latest.timeStamp));}}
 aim(){if(this.diagnostic&&this.aimSeq!==this.sequence){this.aimSeq=this.sequence;this.metrics.aimMaxMs=Math.max(this.metrics.aimMaxMs,performance.now()-this.at);}}
 rendered(){if(this.diagnostic&&this.renderSeq!==this.sequence){this.renderSeq=this.sequence;this.metrics.reticleSubmitMaxMs=Math.max(this.metrics.reticleSubmitMaxMs,performance.now()-this.at);}}
 fired(){if(this.diagnostic){this.fireSeq=this.sequence;this.metrics.fireSampleAgeMs=performance.now()-this.at;}}
 reset(){this.metrics={events:0,eventQueueMaxMs:0,aimMaxMs:0,reticleSubmitMaxMs:0,fireSampleAgeMs:0};}
 snapshot(){return {...this.metrics,sequence:this.sequence,aimSequence:this.aimSeq,renderSequence:this.renderSeq,fireSequence:this.fireSeq,x:this.x,y:this.y};}
}
