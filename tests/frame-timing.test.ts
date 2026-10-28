import test from 'node:test';
import assert from 'node:assert/strict';
import {simulationDelta} from '../src/frameProfile.ts';
import {Body} from '../src/platform.ts';
import {configureTerrainPads} from '../src/terrainHeight.ts';
test('walking travels equally through steady and uneven rendered frames',()=>{
 configureTerrainPads([{x:0,z:0,w:100,d:100}]);
 function travel(cadence:number[]){const body=new Body(),p={x:0,y:0,z:0};let wall=0,i=0;while(wall<2000-1e-8){const ms=Math.min(cadence[i++%cadence.length],2000-wall);wall+=ms;body.step(p,7*simulationDelta(ms),0,simulationDelta(ms),[]);}return p.x;}
 const steady=travel([1000/60]),uneven=travel([1000/60,50,1000/15,1000/60]);
 assert.ok(Math.abs(steady-14)<1e-6);assert.ok(Math.abs(uneven-steady)<1e-6,`uneven frames walked ${uneven}m versus ${steady}m`);
});
test('a suspended tab cannot teleport the player on resume',()=>{assert.equal(simulationDelta(5000),.1);assert.equal(simulationDelta(-1),0);});
