const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const url=process.env.GAME_URL||pathToFileURL(path.resolve('index.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const p=await browser.newPage({viewport:{width:960,height:540}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 // Run the actual DOM, input, combat and persistence without a GPU.
 await p.route('**/renderer3d.bundle.js',r=>r.fulfill({contentType:'application/javascript',body:
   'window.DungeonRenderer=class {loaded=true;ready=Promise.resolve();draw(){} project(){return {x:0,y:0}} diagnostics(){return {loaded:true}}}'}));
 await p.route('**/assets/packed.js',r=>r.fulfill({body:''}));
 await p.goto(url);p.setDefaultTimeout(6000);
 const profile=()=>p.evaluate(()=>Wrathkeepers.profile());
 const save=()=>p.evaluate(()=>JSON.parse(Wrathkeepers.exportSave()));
 const load=async w=>{
  assert(await p.evaluate(w=>Wrathkeepers.importSave(JSON.stringify(w)),w));
  await p.click('#continue');await p.waitForTimeout(80);
 };
 await p.click('#arcade');await p.click('#start');
 const base=await save();
 base.seed=1;base.enemies=[];base.pickups=[];base.barrels=[];base.chests=[{x:320,y:320,open:false}];base.keys=1;
 base.players[0].nextXp=5000;
 await load(base);
 assert.equal((await profile()).gold,75);
 await load(base);
 assert.equal((await profile()).gold,75);
 assert.equal((await profile()).heroes.warden.xp,35);
 await p.keyboard.press('Escape');await p.click('#quit-btn');
 await p.click('#forge');await p.click('[data-slot=weapon]');await p.focus('#buy');
 await p.keyboard.press('Space');assert.equal((await profile()).gold,75);
 await p.click('#buy');assert.equal((await profile()).gold,0);
 assert(await p.isDisabled('[data-slot=weapon]'));
 await p.keyboard.press('Escape');await p.click('#continue');
 await p.keyboard.press('Space');await p.waitForFunction(()=>Wrathkeepers.snapshot().projectiles>0);
 await p.reload();await p.click('#continue');
 assert.equal((await save()).players[0].damage,38);
 const death=await save();death.players[0].hp=0;await load(death);
 await p.waitForSelector('#again');await p.click('#again');
 assert.equal((await save()).players[0].damage,40);
 const w=await save();
 w.floor=2;w.boss={x:26*64,y:26*64,hp:680,maxHp:680,type:'boss',speed:65,spell:3,attack:1,hit:0};
 w.enemies=[];w.pickups=[];w.chests=[];w.players[0].nextXp=5000;
 Object.assign(w.players[0],{x:w.boss.x+80,y:w.boss.y,invuln:50});
 w.boss.hp=w.boss.maxHp=1;
 await load(w);await p.keyboard.press('KeyE');
 assert.equal((await save()).boss.hp,1);
 w.spawners.forEach(s=>s.hp=0);await load(w);await p.keyboard.press('KeyE');
 await p.waitForFunction(()=>Wrathkeepers.profile().gold===100);
 assert.equal((await profile()).heroes.warden.xp,535);
 await p.reload();await p.click('#forge');await p.click('[data-slot=armor]');await p.click('#buy');await p.click('#leave-forge');
 await p.click('#arcade');await p.click('#start');await p.click('#new-confirm');
 const fresh=await save();assert.equal(fresh.players[0].maxHp,240);
 assert.equal(fresh.players[0].level,1);assert.equal(fresh.players[0].xp,0);
 // Force a legacy current realm. Its old gold cannot be minted on load.
 const legacy=structuredClone(base);delete legacy.floor;delete legacy.vault;
 legacy.grid=legacy.grid.slice(0,33).map(row=>row.slice(0,33));legacy.seen=legacy.seen.slice(0,33).map(row=>row.slice(0,33));delete legacy.runId;delete legacy.rooms;delete legacy.barrels;
 delete legacy.balanceVersion;delete legacy.floorStart;
 legacy.spawners.forEach(s=>delete s.remaining);
 Object.assign(legacy.players[0],{level:3,nextXp:226,xp:113,rate:.46,range:275});
 legacy.gold=850;legacy.boss=null;legacy.chests=[];
 await load(legacy);
 const migrated=await save();
 assert.equal(migrated.boss.hp,1020);
 assert.equal(migrated.players[0].xp,370);assert.equal(migrated.players[0].nextXp,740);
 assert.equal(migrated.players[0].range,345);assert.equal(migrated.spawners[0].remaining,3);
 assert.equal(migrated.balanceVersion,3);
 await load(migrated);assert.equal((await save()).players[0].xp,370);
 assert.equal((await save()).barrels.length,18);
 assert.equal((await profile()).gold,25);
 await p.evaluate(()=>{window.EmberfallDesktop={gamepads:[{mapping:'standard',index:3,axes:[0,0,0,0],buttons:[]}]};});
 await p.keyboard.press('Escape');await p.click('#quit-btn');await p.click('#coop');
 await p.selectOption('#partner','ranger');await p.click('#arcade');await p.click('#start');await p.click('#new-confirm');
 const pair=await save();assert.equal(pair.players[1].damage,22);assert.equal(pair.boss,null);pair.seed=1;
 assert.equal(pair.spawners[0].hp,305);
 pair.keys=1;pair.chests=base.chests;await load(pair);
 assert.deepEqual((await save()).players.map(q=>q.xp),[26,26]);
 const result=await profile();assert.equal(result.heroes.ranger.xp,35);assert.equal(result.heroes.warden.xp,570);
 assert.equal(result.gold,100);
 const maps=await p.evaluate(()=>{
  const hashes=new Set(),c=WrathkeepersCampaign;
  for(let stage=0;stage<7;stage++)for(const floor of [0,1,2])for(const choice of [0,.99]){
   const {grid,centers}=c.layout(stage,()=>choice,43,floor);
   hashes.add(JSON.stringify(grid));
   const queue=[centers[0]],seen=new Set();
   for(const [x,y] of queue){
    if(seen.has(x+','+y))continue;
    seen.add(x+','+y);
    for(const [a,b] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]])if(grid[b]?.[a])queue.push([a,b]);
   }
   if(seen.size!==grid.flat().filter(Boolean).length)throw Error('Disconnected floor');
  }
  return hashes.size;
 });
 assert.equal(maps,42);
 // Same-class co-op receives one award and every class has the same rank cap.
 const capped=await p.evaluate(()=>{
  const c=WrathkeepersCampaign,pr=c.load({heroes:{warden:{boots:999,armor:-1}}},{warden:{}});
  const run={runId:'run-test',players:[{id:'warden'},{id:'warden'}],gold:0,mastery:0};
  c.credit(pr,run,50000,110);
  const h=pr.heroes.warden;
  return [h.xp,pr.gold,h.boots,h.armor,c.rank(h.xp)];
 });
 assert.deepEqual(capped,[50000,110,7,0,16]);
 assert.deepEqual(errors,[]);console.log('PASS: 42 connected layouts, replay, defeat, reload, gear, mastery, co-op, shield, legacy saves, Space guard.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
