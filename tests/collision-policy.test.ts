import test from 'node:test';import assert from 'node:assert/strict';import {blocksProjectiles,blocksCharacters,fragmentCollision,collisionGroups,collisionLayers as L} from '../src/collisionPolicy.ts';import {Body} from '../src/platform.ts';import {NavigationGrid} from '../src/navigation.ts';
test('small fragments and every organic remain are nonblocking regardless of render scale',()=>{for(const kind of ['organic','metal','rock','pipe'])assert.equal(fragmentCollision(kind,{x:.3,y:.3,z:.3}).characterBlocking,false);assert.equal(fragmentCollision('organic',{x:8,y:8,z:8}).characterBlocking,false);assert.equal(fragmentCollision('pipe',{x:5,y:.12,z:.12}).characterBlocking,false);assert.equal(fragmentCollision('metal',{x:3,y:2,z:.1}).characterBlocking,false);assert.equal(fragmentCollision('concrete',{x:1.4,y:1.2,z:.8}).characterBlocking,true);});
test('an explicitly decorative proxy neither supports nor blocks a character or navigation',()=>{const debris={x:0,z:3,w:3,d:3,h:2,hp:100,characterBlocking:false,navigationObstacle:false};const p={x:-4,y:0,z:3};const b=new Body();for(let i=0;i<300;i++)b.step(p,.03,0,1/60,[debris]);assert.ok(p.x>3);assert.ok(Math.abs(p.y)<.02);const path=new NavigationGrid().path({x:-4,y:0,z:3},{x:4,y:0,z:3},[debris],1);assert.ok(path.length<=9);});
test('decorative physics masks exclude actors while solid wreckage explicitly includes them',()=>{const mask=collisionGroups(L.decorative,L.ground|L.major);assert.equal(mask&L.actor,0);assert.ok(collisionGroups(L.solidDebris,L.ground|L.actor)&L.actor);});

test('explicit debris masks never consume bullets or obstruct actors; major cover and boss corpse remain solid',()=>{for(const category of ['small-debris','visual-particle','ordinary-corpse'] as const){assert.equal(blocksProjectiles({category}),false);assert.equal(blocksCharacters({category}),false);}for(const category of ['solid-gameplay','large-fragment','boss-corpse'] as const){assert.equal(blocksProjectiles({category}),true);assert.equal(blocksCharacters({category}),true);}assert.equal(blocksProjectiles({assetId:'SMALL-DEBRIS'}),false);assert.equal(blocksProjectiles({assetId:'ORGANIC-CORPSE'}),false);});
test('static overlap permits outward escape without permitting a new wall crossing',()=>{const c={x:0,z:0,w:3,d:3,h:3,hp:1};const p={x:1.6,y:0,z:0},b=new Body();for(let i=0;i<30;i++)b.step(p,.04,0,1/60,[c]);assert(p.x>2.5);const wall={x:4,z:0,w:.1,d:5,h:4,hp:1};b.step(p,5,0,.016,[c,wall]);assert(p.x<3.45);});

test('meaningful loose debris requires substantial width, thickness and volume',()=>{assert.equal(fragmentCollision('concrete',{x:1.6,y:1.3,z:.9}).characterBlocking,true);for(const size of [{x:5,y:.2,z:3},{x:4,y:.5,z:.3},{x:.5,y:.5,z:.5}])assert.equal(fragmentCollision('metal',size).characterBlocking,false);});

test("compact substantial wreckage uses occupied volume, not a longest-axis cutoff",()=>{assert.equal(fragmentCollision("metal",{x:1.4,y:1.3,z:1}).characterBlocking,true);assert.equal(fragmentCollision("metal",{x:1.4,y:1.3,z:1},.25).characterBlocking,false);assert.equal(fragmentCollision("concrete",{x:NaN,y:2,z:2}).characterBlocking,false);});

test('ordinary corpses support walk-over and standing without wall or navigation blocking',()=>{
 const corpse={x:0,z:3,w:3,d:3,base:0,h:.9,hp:90,category:'ordinary-corpse' as const,supportOnly:true,characterBlocking:true,navigationObstacle:false,projectileBlocking:false};
 assert.equal(blocksCharacters(corpse),false);assert.equal(blocksProjectiles(corpse),false);
 for(const radius of [.55,.65]){const p={x:-3,y:0,z:3},body=new Body();let peak=0;
  for(let i=0;i<240;i++){body.step(p,.025,0,1/60,[corpse],radius);peak=Math.max(peak,p.y);}
  assert.ok(p.x>2.9,'Corpse became a wall');assert.ok(peak>.8,'Character passed through the corpse instead of walking over it');
  p.x=0;p.y=.9;body.reset();for(let i=0;i<60;i++)body.step(p,0,0,1/60,[corpse],radius);assert.ok(Math.abs(p.y-.9)<.02,'Standing on corpse is unstable');
 }
 const path=new NavigationGrid().path({x:-4,y:0,z:3},{x:4,y:0,z:3},[corpse],1);assert.ok(path.length<=9,'Walkable corpse blocks navigation');
});
