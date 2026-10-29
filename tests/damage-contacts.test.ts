import test from 'node:test';import assert from 'node:assert/strict';
test('nonblocking remains receive swept contact once, only before the first blocking impact',async()=>{
 const api=await import('../src/damageContacts.ts').catch(()=>null);assert.ok(api?.damageContacts,'Nonblocking damage contact query is missing');
 const target=(x:number)=>({x,z:0,w:1,d:1,base:0,h:1,hp:90,category:'ordinary-corpse' as const,projectileBlocking:false,mesh:{userData:{onDamage:()=>{}}}}),near=target(3),behindWall=target(7),seen=new Set<typeof near>();
 const a={x:0,y:.5,z:0},b={x:10,y:.5,z:0};let hits=api.damageContacts(a,b,[near,behindWall],.5,seen);assert.equal(hits.length,1);assert.equal(hits[0].target,near);assert.equal(hits[0].t,.25);
 seen.add(near);assert.equal(api.damageContacts(a,b,[near,behindWall],.5,seen).length,0);near.hp=0;assert.equal(api.damageContacts(a,b,[near],1).length,0);
 assert.equal(api.damageContacts({x:0,y:2,z:0},{x:10,y:2,z:0},[behindWall],1).length,0);
});
