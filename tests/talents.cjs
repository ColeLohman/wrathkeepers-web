// Node-only checks against game functions. No test hooks ship in the build.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const source=name=>fs.readFileSync(path.join(process.env.GAME_DIR||path.join(__dirname,'..'),name),'utf8');
const noop=()=>{},document={addEventListener:noop,getElementById:()=>({addEventListener:noop,getContext:()=>({setTransform:noop})})};
const build=new Function('window','document','addEventListener','setTimeout','localStorage','innerWidth','innerHeight','devicePixelRatio',
 source('campaign.js')+'\nreturn ('+source('game.js').split('demo=makeWorld(')[0]+`
 burst=float=()=>{};
 return {weaponHit,dashHero,hurt,magic,attack,
  prepare(id){
   const p=makePlayer(id);
   world=makeWorld(0,[p],71);
   Object.assign(world,{spawners:[],barrels:[],vault:null,boss:null,enemies:[]});
   Object.assign(p,{x:320,y:320,invuln:0});
   return [p,world];
  }};
})());`);
const {weaponHit,dashHero,hurt,magic,attack,prepare}=build({},document,noop,noop,{getItem:()=>null},960,540,1);
function foe(w,x){
 const enemy={x,y:320,hp:1000};
 w.enemies.push(enemy);return enemy;
}
const strike=(p,e,main=true)=>weaponHit(p,e,{damage:100,main,x:e.x,y:e.y,originX:p.x,originY:p.y});
{
 const [p,w]=prepare('arcanist');
 p.invuln=1;hurt(p,20);assert.equal(p.ward,0);
 p.invuln=0;p.chill=1;hurt(p,20);hurt(p,20);
 assert.deepEqual([p.hp,p.taken,p.ward,p.chill,p.triggers],[155,0,16,0,1]);
 p.invuln=0;hurt(p,20);assert.equal(p.hp,135);
 magic(p);magic(p);assert.deepEqual([p.ward,p.casts,p.taken],[14,1,20]);
 const a=foe(w,355),b=foe(w,385),c=foe(w,420);
 strike(p,a);assert.deepEqual([a.hp,b.hp,c.hp],[900,965,1000]);
 p.gear.legend=true;a.elite=true;
 strike(p,a);assert.deepEqual([a.hp,b.hp,c.hp],[750,905,940]);
}
{
 const [p,w]=prepare('warden');
 const a=foe(w,385),b=foe(w,420);
 hurt(p,50);assert.equal(p.taken,40);
 strike(p,a);assert.deepEqual([a.hp,b.hp,p.triggers],[880,960,1]);
 p.invuln=0;a.hp=b.hp=0;hurt(p,50);assert.equal(p.taken,90);
}
{
 const [p,w]=prepare('ranger');
 const a=foe(w,589);strike(p,a);a.x++;strike(p,a,false);strike(p,a);
 assert.equal(a.hp,688);assert.equal(p.triggers,1);
 p.gear.legend=true;attack(p,0);
 assert.deepEqual(w.projectiles.map(b=>b.damage),[.28*p.damage,p.damage,.28*p.damage]);
}
{
 const [p,w]=prepare('valkyrie'),a=foe(w,400);
 dashHero(p);assert.deepEqual([p.dash,p.riposte],[1.4,2]);
 strike(p,a);dashHero(p);strike(p,a);
 assert.deepEqual([a.hp,p.riposte,p.triggers],[760,0,1]);
 p.gear.greaves=true;p.dash=0;dashHero(p);assert(Math.abs(p.dash-.98)<1e-8);
}
console.log('PASS · Ward, recharge, orb chains, Iron Guard, cleave, Longshot, Starfall and Riposte');
