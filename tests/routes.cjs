// Check room and vault access for both shortcut choices, even with intact barrels.
const assert=require('node:assert/strict');
global.window=global;require('../campaign.js');
const c=WrathkeepersCampaign;
let openings=0;
const layouts=new Set();
for(let stage=0;stage<c.maps.length;stage++)for(let floor=0;floor<3;floor++)for(let part=0;part<(floor===2?8:7);part++)for(const way of part===3||part===4?[0,1]:[0])for(const shortcut of [0,.99]){
 const {map,grid,centers}=c.layout(stage,()=>shortcut,43,floor,part,way);
 layouts.add(JSON.stringify(grid));
 const seen=new Set();
 for(const side of [0,.99])for(let j=0;j<100;j++){
  const key=[side,j/100],v=c.vault(map.rooms,()=>key.shift());
  if(seen.has(JSON.stringify(v)))continue;
  seen.add(JSON.stringify(v));
  const w={rooms:map.rooms.slice(),grid:grid.map(r=>r.slice()),vault:v,chests:[]};
  const [x,y]=v.room;assert(!grid[y][x]);
  c.uncover(w);c.uncover(w);assert.equal(w.chests.length,1);
  const barrels=map.rooms.flatMap(([x,y])=>[[x+.55,y+.55],[x+1.2,y+.35]]);
  const reached=new Set(),queue=[[centers[0][0]-1,centers[0][1]-1]];
  for(const [x,y] of queue){
   if(reached.has(x+','+y))continue;
   if(!w.grid[y]?.[x]||barrels.some(([a,b])=>Math.hypot(a-x-.5,b-y-.5)<31/64))continue;
   reached.add(x+','+y);queue.push([x-1,y],[x+1,y],[x,y-1],[x,y+1]);
  }
  const [a,b]=centers.at(-1);
  for(const [i,j] of [...centers,[a,b+2],[v.x/64,v.y/64],[x+3,y+3]]){
   assert(reached.has(Math.floor(i)+','+Math.floor(j)),map.name+' unreachable '+[i,j]);
  }
  openings++;
 }
}
const quests=new Set(),roads=new Set();
for(let stage=0;stage<7;stage++)for(let floor=0;floor<3;floor++){
 const options=[[3,0],[4,0],[3,1],[4,1],[5,0],[6,0]].map(([part,way])=>c.mission(stage,floor,part,way));
 assert.equal(new Set(options.map(o=>o.kind)).size,6);
 quests.add(options[5].name);roads.add(options[0].name);roads.add(options[2].name);
}
assert.equal(quests.size,21);assert.equal(roads.size,42);
assert.equal(layouts.size,392);
assert.equal(new Set(c.hunts.map(h=>h.lieutenant)).size,7);
for(const [stage,hunt] of c.hunts.entries()){
 assert.equal(hunt.bands.length,3);
 assert.equal(c.mission(stage,2,7,0),hunt);
}
console.log('PASS ·',layouts.size,'layouts,',openings,'vault placements and exits reachable with intact barrels');
