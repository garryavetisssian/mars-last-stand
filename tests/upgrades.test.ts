import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UpgradeFlow,upgradeDefinitions,survivalUpgrades,upgradeOptions,previewUpgrade} from '../src/upgrades.ts';
const stats=()=>({damage:18,rate:6,speed:7,mag:30,crit:.05,pierce:0,explosive:0,grenadeMax:3,maxHealth:100,health:60,jump:9,damageBoost:0,rateBoost:0,speedBoost:0});
test('completion delay prevents early preview, selection or confirmation',()=>{
 const flow=new UpgradeFlow(),s=stats(),levels=new Map<string,number>();flow.begin(upgradeOptions(levels));
 assert.equal(flow.select(flow.options[0].id),false);assert.equal(flow.confirm(s,levels),null);
 flow.tick(1.49);assert.equal(flow.phase,'complete');flow.tick(.27);assert.equal(flow.phase,'preview');assert.equal(flow.selected,null);
});
test('review and reselection never change stats; confirmation applies exactly once',()=>{
 const flow=new UpgradeFlow(),s=stats(),levels=new Map<string,number>();flow.begin(upgradeDefinitions.slice(0,3));flow.tick(1.8);
 assert.equal(flow.confirm(s,levels),null);flow.select('CYCLING SYSTEM');flow.select('BALLISTICS');assert.equal(s.damage,18);assert.equal(levels.size,0);
 const result=flow.confirm(s,levels)!;assert.ok(Math.abs(result.after.damage-21.6)<1e-9);assert.equal(result.after.rate,6);assert.equal(s.damage,18);assert.equal(levels.get('BALLISTICS'),1);
 assert.equal(flow.confirm(s,levels),null);assert.equal(flow.select('SERVO ARRAY'),false);flow.tick(1);assert.equal(flow.phase,'applying');flow.tick(.11);assert.equal(flow.phase,'finished');
});
test('all ten upgrades change their actual stat and provide before/after feedback',()=>{
 const expected=[['speed',7.84],['rate',7.08],['damage',21.6],['mag',40],['crit',.13],['pierce',1],['explosive',1],['grenadeMax',4],['maxHealth',125],['jump',10.35]] as const;
 upgradeDefinitions.forEach((u,i)=>{const result=previewUpgrade(u,stats());const [key,want]=expected[i];assert.ok(Math.abs(result.after[key]-want)<1e-9,u.id);assert.ok(result.changes.some(c=>c.before!==c.after),u.id);});
});
test('four stacked tiers retain their cap across subsequent waves',()=>{
 const flow=new UpgradeFlow(),levels=new Map<string,number>();let s=stats();
 for(let i=0;i<4;i++){flow.begin(upgradeDefinitions.slice(0,3));flow.tick(1.8);flow.select('CYCLING SYSTEM');s=flow.confirm(s,levels)!.after;flow.tick(1.2);}
 assert.ok(Math.abs(s.rate-11.63266656)<1e-8);assert.equal(levels.get('CYCLING SYSTEM'),4);assert.ok(upgradeOptions(levels).every(u=>u.id!=='CYCLING SYSTEM'));
 flow.begin(upgradeDefinitions.slice(0,3));flow.tick(1.8);flow.select('CYCLING SYSTEM');assert.equal(flow.confirm(s,levels),null);assert.equal(levels.get('CYCLING SYSTEM'),4);
});
test('exhausted pool keeps three useful choices without resetting permanent tiers',()=>{
 const levels=new Map([...upgradeDefinitions,...survivalUpgrades].map(u=>[u.id,u.maxTier]));const options=upgradeOptions(levels);assert.equal(options.length,3);assert.equal(new Set(options.map(u=>u.id)).size,3);assert.ok(options.every(u=>u.temporary));
 for(const u of options){const result=previewUpgrade(u,stats());assert.ok(result.changes.some(c=>c.before!==c.after));}assert.ok([...levels].every(([id,t])=>[...upgradeDefinitions,...survivalUpgrades].find(u=>u.id===id)!.maxTier===t));
});
test('duplicate wave completion cannot replace an open offer',()=>{
 const flow=new UpgradeFlow();flow.begin(upgradeDefinitions.slice(0,3));assert.equal(flow.begin(upgradeDefinitions.slice(3,6)),false);assert.equal(flow.options[0].id,'SERVO ARRAY');flow.reset();assert.equal(flow.phase,'idle');assert.equal(flow.selected,null);
});

test('armor capacity and reload upgrades drive the stats used in combat',()=>{const s={...stats(),armor:10,armorCapacity:50,reloadSpeed:1};const a=previewUpgrade(survivalUpgrades.find(u=>u.id==='SHIELD PLATING')!,s).after;assert.equal(a.armorCapacity,75);assert.equal(a.armor,75);const b=previewUpgrade(survivalUpgrades.find(u=>u.id==='RELOAD ACTUATOR')!,s).after;assert.equal(b.reloadSpeed,1.2);assert.ok(1.6/b.reloadSpeed!<1.6);});

test('dodge upgrade numerical previews and three-level caps are connected',()=>{for(const [id,key,want] of [['EXTENDED DODGE','dodgeDistance',9.75],['KINETIC IMPACT','dodgeDamage',95],['ENERGY EFFICIENCY','dodgeCost',55]] as const){const u=survivalUpgrades.find(u=>u.id===id)!;let s=stats();for(let i=0;i<6;i++)s=previewUpgrade(u,s).after;assert.equal((s as any)[key],want);assert.equal(u.maxTier,3);assert.ok(previewUpgrade(u,stats()).changes.some(c=>c.before!==c.after));}});
