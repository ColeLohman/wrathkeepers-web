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
 const initial=await save();
 assert.equal(initial.floor,0);
 const totals=new Set();
 const species=new Set();
 for(let i=0;i<21;i++){
  console.log("floor",i+1);const w=await save();
  assert.equal(w.stage*3+w.floor,i);
  totals.add(JSON.stringify(w.grid));
  const h=(await profile()).heroes.warden;
  assert.equal((await profile()).unlocked,false);
  for(const [slot,first] of Object.entries({mantle:0,charm:3,greaves:9,legend:15})){
   if(i<=first)assert.equal(h[slot],false,slot+' appeared early');
   if(i>=first+3)assert(h[slot],slot+' missing after boss');
  }
  assert.equal(h.cleared,Math.floor(i/3));
  if(w.stage>=3){
   const types=new Set(w.enemies.map(e=>e.species));
   assert.equal(types.size,3);assert(!types.has(undefined));
   types.forEach(s=>species.add(s));
   if(w.boss){
    const fixture=structuredClone(w),hero=fixture.players[0],boss=fixture.boss;
    fixture.spawners.forEach(s=>s.hp=0);fixture.enemies=[];
    Object.assign(hero,{x:boss.x+110,y:boss.y-80,invuln:20});
    boss.spell=.01;boss.hp=Math.round(boss.maxHp*.45);
    await load(fixture);
    const casting=await save(),kind=['ice','sun','roots','magma'][w.stage-3];
    assert(casting.zones.some(z=>z.kind===kind&&z.boss));
    if(kind==='ice')assert(casting.zones.length>=10);
    if(kind==='sun')assert(casting.enemies.some(e=>e.species==='Scarab'));
    if(kind==='roots')assert(Math.abs(casting.boss.x-boss.x)>50);
    if(kind==='magma')assert(casting.boss.stream>0);
    // Save and resume during a countdown. The impact should hit only once.
    const mark=casting.zones.find(z=>z.x===hero.x&&z.y===hero.y);
    assert(mark);mark.left=.01;
    casting.zones=[mark];casting.boss.spell=100;
    casting.projectiles=[];casting.enemies=[];
    casting.players[0].invuln=0;
    await load(casting);
    const hit=await save();
    assert.equal(hit.zones.length,0);const guarded=Math.hypot(casting.boss.x-hero.x,casting.boss.y-hero.y)<192;
    const damage=guarded?Math.round(.8*mark.damage):mark.damage;
    assert.equal(hit.players[0].hp,hero.hp-Math.round(damage*(1+(w.stage-1)*.025)));
    if(kind==='ice')assert(hit.players[0].chill>0);
   }
  }
  const v=w.vault;
  assert(!v.open);
  const [a,b]=v.room;assert(!w.grid[b][a]);
  w.enemies=w.enemies.filter(e=>e.elite);w.barrels=[];w.pickups=[];
  w.players[0].nextXp=99999;w.players[0].invuln=500;
  w.spawners.forEach(s=>s.timer=500);
  Object.assign(w.players[0],{x:v.x-(v.east?62:0),y:v.y-(v.east?0:62),attack:0});
  await load(w);
  await p.keyboard.press('Space');
  await p.waitForFunction(()=>JSON.parse(Wrathkeepers.exportSave()).vault.open);
  const opened=await save();assert(opened.grid[b][a]);
  const chest=opened.chests.find(c=>c.vault);assert(chest);
  opened.keys=0;Object.assign(opened.players[0],{x:chest.x,y:chest.y});
  await load(opened);
  await p.waitForFunction(()=>JSON.parse(Wrathkeepers.exportSave()).finds.length===1);
  const looted=await save();assert(looted.chests.find(c=>c.vault).open);
  assert.equal(looted.keys,0);
  await load(looted);
  assert.equal((await save()).finds.length,1);
  Object.assign(looted.players[0],looted.exit);
  await load(looted);
  assert.equal(await p.evaluate(()=>Wrathkeepers.snapshot().mode),'playing');
  looted.enemies=[];looted.spawners.forEach(s=>s.hp=0);
  if(looted.boss){
   looted.boss.hp=1;looted.players[0].magic=0;looted.players[0].potions=2;
   await load(looted);await p.keyboard.press('KeyE');
  }else await load(looted);
  if(i<20){
   await p.waitForSelector('#next-realm');
   assert.match(await p.innerText('#modal-content'),/FLOOR TIME/);
   assert.match(await p.innerText('#modal-content'),/RUN TIME/);
   await p.click('#next-realm');
   assert((await save()).floorStart>0);
  }
  else await p.waitForSelector('#end-menu');
 }
 assert.equal(totals.size,21);
 assert.equal(species.size,12);
 assert((await profile()).heroes.warden.legend);
 assert((await profile()).unlocked);
 await p.reload();await p.click('#difficulty');await p.click('#mode-plus');await p.click('#arcade');await p.click('#start');
 const hard=await save();
 assert(hard.plus&&hard.players[0].gear.legend);
 assert(hard.enemies[0].maxHp>initial.enemies[0].maxHp&&hard.enemies[0].speed>initial.enemies[0].speed);
 assert.equal(hard.spawners[0].hp,357);
 hard.pickups=[{type:'gold',x:320,y:320}];await load(hard);assert.equal((await save()).gold,20);
 await p.reload();await p.click('#continue');assert((await save()).plus);
 const set=structuredClone(initial);
 set.enemies=[];set.barrels=[];set.players[0].hp=150;
 set.pickups=['mantle','greaves','charm'].map(slot=>({slot,type:'relic',x:320,y:320}));
 await load(set);
 const equipped=await save();assert.equal(equipped.players[0].maxHp,250);
 assert.equal(equipped.players[0].hp,180);
 await p.keyboard.press('Shift');assert((await save()).players[0].dash<=1.26);
 const hurt=structuredClone(equipped);
 hurt.enemies=[{...initial.enemies[0],hp:1,x:402,y:320,speed:0,attack:10}];
 await load(hurt);await p.keyboard.press('Space');
 await p.waitForFunction(()=>Wrathkeepers.snapshot().players[0].hp===183);
 const duplicate=structuredClone(equipped);
 duplicate.pickups=[{slot:'mantle',type:'relic',x:320,y:320}];await load(duplicate);
 assert.equal((await save()).players[0].maxHp,250);assert.equal((await save()).gold,30);
 for(const id of ['ranger','valkyrie','arcanist','warden']){
  const state=structuredClone(initial);
  state.enemies=[];state.barrels=[];state.pickups=[{type:'relic',slot:'legend',x:320,y:320}];
  Object.assign(state.players[0],{id,shots:2,attack:0});
  if(id==='arcanist'||id==='warden'){
    state.enemies=[{x:415,y:320},{x:415,y:400}].map(e=>({...initial.enemies[0],...e,hp:500,maxHp:500,speed:0,attack:5}));
  }
  await load(state);assert((await profile()).heroes[id].legend);
  await p.keyboard.press('Space');
  const shot=await save();
  if(id==='ranger')assert.equal(shot.projectiles.length,3);
  if(id==='valkyrie')assert.equal(shot.projectiles[0].damage,114);
  if(state.enemies.length){
   await p.waitForFunction(()=>JSON.parse(Wrathkeepers.exportSave()).enemies.every(e=>e.hp<500));
  }
 }
 assert.deepEqual(errors,[]);console.log('PASS · 21 secret vaults, gates, free chests, new game plus, double gold, persistent legendary drops and all four weapon effects');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
