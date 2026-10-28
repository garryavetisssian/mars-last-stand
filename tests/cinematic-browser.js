export async function run(){
 const q=window.marsQA;await q.environmentReady();const frame=()=>new Promise(requestAnimationFrame),rows=[];
 const resume=()=>{if(q.get().state==='PAUSED')q.pause();};
 for(const accumulated of [false,true])for(const wave of [1,10,20,30,40,50,60,70]){
  q.start();q.prepareWave(wave);q.setProtected(true);q.step(10);q.encounter(Array.from({length:wave===1?6:24},(_,i)=>i%5),16);q.enemyState().forEach(e=>e.hp=e.max=1000000);
  if(accumulated){for(let j=0;j<48;j++)q.vfxSystem.organicStain(q.marine.position.clone().add({x:Math.sin(j*13)*20,y:0,z:Math.cos(j*7)*20}),1+j%3,j%5);for(const c of q.arena.covers.filter(c=>c.hp>0&&Number.isFinite(c.hp)&&/OBS-(TANK|GENERATOR|MACHINERY|CRATE)/.test(c.visual?.assetId??'')).slice(0,10))q.damageCover(c,100000,4,4);q.step(8);}
  for(let i=0;i<45;i++){resume();await frame();}q.profile.reset();let last=performance.now(),times=[];for(let i=0;i<240;i++){resume();await frame();const now=performance.now();times.push(now-last);last=now;}
  times.sort((a,b)=>a-b);rows.push({wave,accumulated,kind:accumulated?'synthetic accumulated stress, NOT sustained full run':'fresh checkpoint',meanMs:times.reduce((a,b)=>a+b,0)/times.length,p95Ms:times[227],p99Ms:times[237],worstMs:times.at(-1),cpu:q.profile.snapshot(),render:q.renderInfo(),resources:q.profileResources(),vfx:q.vfx(),navigation:q.navigation(),audio:q.audio().active,heap:performance.memory?{used:performance.memory.usedJSHeapSize,total:performance.memory.totalJSHeapSize}:null});
  const out=document.querySelector('#playability-result');out.textContent=JSON.stringify({running:true,completed:rows.length,rows});
 }q.pause();return {rows,note:'240 real frames/case; synthetic accumulation is not a sustained eight-wave run. GPU elapsed is available under cpu.gpu when supported; transparent overdraw is not measured; texture count is not byte memory.'};
}