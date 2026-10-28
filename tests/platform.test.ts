import {test} from 'node:test';
import assert from 'node:assert/strict';
import {terrainHeight} from '../src/terrainHeight.ts';
import {Body,jumpLink} from '../src/platform.ts';
const box=()=>({x:0,z:0,w:5,d:2,h:1,hp:100});
test('fall lands on the box top and stays there',()=>{const p={x:0,y:2,z:0},b=new Body(),c=box();for(let i=0;i<240;i++)b.step(p,0,0,1/60,[c]);assert.equal(p.y,1);assert.equal(b.grounded,true);b.requestJump();b.step(p,0,0,1/60,[c]);assert.ok(p.y>1);});
test('walk off and destroyed support fall to ground without trapping',()=>{const p={x:0,y:1,z:0},b=new Body(),c=box();for(let i=0;i<90;i++)b.step(p,.1,0,1/60,[c]);assert.ok(Math.abs(p.y-terrainHeight(p.x,p.z))<.02);p.x=0;p.y=1;c.hp=0;for(let i=0;i<60;i++)b.step(p,0,0,1/60,[c]);assert.equal(p.y,0);});
test('body cannot cross a box side below its top',()=>{const p={x:0,y:0,z:-3},b=new Body(),c=box();for(let i=0;i<90;i++)b.step(p,0,.1,1/60,[c]);assert.ok(p.z<=-1.5);assert.equal(p.y,0);});
test('melee edge link yields a real physical ascent and stable landing',()=>{const c=box(),p={x:0,y:0,z:-1.9},b=new Body();const link=jumpLink(p,{x:0,y:1,z:0},[c])!;assert.ok(link);b.requestJump();let peak=0;for(let i=0;i<120;i++){const delta=link.landing.z-p.z;const dz=Math.sign(delta)*Math.min(Math.abs(delta),4.2/60);b.step(p,0,dz,1/60,[c],.65,10);peak=Math.max(peak,p.y);}assert.ok(peak>1.8);assert.equal(p.y,1);assert.equal(b.grounded,true);});
test('unreachable tops have no jump link',()=>{assert.equal(jumpLink({x:0,y:0,z:-4},{x:0,y:4,z:0},[{...box(),h:4}]),null);});
test('buffered jump before landing triggers without another press',()=>{const p={x:0,y:.05,z:0},b=new Body();b.grounded=false;b.coyote=0;b.vy=-2;b.requestJump();for(let i=0;i<5;i++)b.step(p,0,0,1/60,[]);assert.ok(p.y>0);assert.ok(b.vy>0);});

test('expanded bounds permit crossing old perimeter but natural escarpment blocks the outer edge',()=>{const p={x:34,y:0,z:0},b=new Body();for(let i=0;i<180;i++)b.step(p,.5,0,1/60,[]);assert.ok(p.x>88&&p.x<98);});
test('elevated ceiling permits interior movement and blocks upward head collision',()=>{const roof={x:0,z:0,w:10,d:10,h:3.2,base:3,hp:100};const p={x:0,y:0,z:0},b=new Body();b.step(p,.1,0,1/60,[roof]);assert.ok(p.x>0);b.requestJump();let peak=0;for(let i=0;i<90;i++){b.step(p,0,0,1/60,[roof]);peak=Math.max(peak,p.y);}assert.ok(peak<=1.201);assert.equal(p.y,0);});
test('narrow stair proxies climb without jump or ceiling clipping',()=>{const stairs=Array.from({length:15},(_,i)=>({x:0,z:i*.25,w:1.8,d:.28,h:(i+1)*.2,base:0,hp:100,step:true}));const p={x:0,y:0,z:-.2},b=new Body();for(let i=0;i<200;i++)b.step(p,0,.02,1/60,stairs);assert.ok(p.y>2.9);});
