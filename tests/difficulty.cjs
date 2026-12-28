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
 const click=id=>p.click('#'+id);
 await click('difficulty');
 assert(await p.isDisabled('#mode-hard'));assert(await p.isDisabled('#mode-plus'));
 await p.keyboard.press('Escape');
 await click('start');
 const original=await save();assert(!original.hard&&!original.plus);
 const legacy=structuredClone(original);
 for(const key of ['hard','hunts','intercepted'])delete legacy[key];
 await load(legacy);assert.equal((await save()).hard,false);
 // A prior clear unlocks the two modes, without replacing a saved Normal game.
 await p.evaluate(()=>{
  const v=Wrathkeepers.profile();v.unlocked=true;delete v.hardWins;
  localStorage.setItem('oathkiln-profile-v1',JSON.stringify(v));
 });
 await p.reload();await click('difficulty');await click('mode-hard');
 assert.match(await p.innerText('#campaign-range'),/154/);
 await click('continue');assert(!(await save()).hard);
 await click('pause');await click('quit-btn');await click('difficulty');await click('mode-hard');
 await click('start');await click('new-confirm');
 const start=await save();assert(start.hard&&!start.plus);
 const gate=structuredClone(start);
 Object.assign(gate,{floor:2,part:1,cleared:true,enemies:[],spawners:[],trial:{kind:'duel',done:true,sites:[]}});
 Object.assign(gate.players[0],{invuln:50,nextXp:100000});
 await load(gate);
 await p.focus('#accept-hunt');await p.keyboard.press('Space');assert.equal((await save()).part,1);
 await click('accept-hunt');
 let hunt=await save();assert.equal(hunt.part,7);assert.equal(hunt.trial.sites.length,3);
 for(const invalid of [{plus:true},{hard:false},{floor:1},{hunts:8},{intercepted:true}]){
  assert(!await p.evaluate(w=>Wrathkeepers.importSave(JSON.stringify(w)),{...hunt,...invalid}));
 }
 for(let i=0;i<3;i++){
  hunt.enemies=[];hunt.pickups=[];
  const {x,y}=hunt.trial.sites[i];
  Object.assign(hunt.players[0],{x,y});await load(hunt);
  hunt=await save();assert(hunt.trial.sites[i].lit);assert(hunt.enemies.some(e=>e.guard));
  if(i===0){
   await p.reload();await click('continue');hunt=await save();
   assert(hunt.hard&&hunt.trial.sites[0].lit&&!hunt.trial.done);
  }
 }
 assert(hunt.enemies.some(e=>e.lieutenant));
 const gold=hunt.gold,potions=hunt.players[0].potions;
 hunt.enemies=[];await load(hunt);
 const paid=await save();assert(paid.intercepted);assert.equal(paid.hunts,1);assert.equal(paid.gold,gold+500);
 assert.equal(paid.players[0].potions,potions+2);
 await load(paid);assert.equal((await save()).gold,paid.gold);
 Object.assign(paid.players[0],paid.exit);await load(paid);
 await click('next-realm');
 const ordeal=await save();assert.equal(ordeal.part,5);assert(ordeal.intercepted);
 ordeal.trial.sites.forEach(s=>s.lit=true);ordeal.enemies=[];ordeal.spawners=[];
 Object.assign(ordeal.players[0],ordeal.exit);await load(ordeal);
 await click('accept-quest');const side=await save();assert(side.intercepted);assert.equal(side.part,6);
 side.enemies=[];side.trial.sites.forEach(s=>s.lit=true);Object.assign(side.players[0],side.exit);
 await load(side);await click('next-realm');
 const arena=await save();assert(arena.hard&&arena.intercepted&&arena.quests===1);
 const half=async arena=>{
  arena.boss.hp=arena.boss.maxHp/2;arena.enemies=[];arena.spawners=[];arena.pickups=[];
  Object.assign(arena.players[0],{x:arena.boss.x+110,y:arena.boss.y,invuln:50,magic:0,attack:0});
  await load(arena);return save();
 };
 const safe=await half(arena);assert(!safe.enemies.some(e=>e.lieutenant));
 safe.boss.hp=0;Object.assign(safe.players[0],safe.exit);await load(safe);await click('next-realm');
 const next=await save();assert(next.hard&&!next.intercepted&&next.hunts===1&&next.stage===1);
 await load(gate);await click('next-realm');const skipped=await save();
 assert.equal(skipped.part,5);assert(!skipped.intercepted);
 skipped.trial.sites.forEach(s=>s.lit=true);skipped.enemies=[];skipped.spawners=[];
 Object.assign(skipped.players[0],skipped.exit);await load(skipped);await click('next-realm');
 const reinforced=await half(await save());
 assert.equal(reinforced.enemies.filter(e=>e.lieutenant).length,1);assert(reinforced.boss.called);
 await load(reinforced);assert.equal((await save()).enemies.filter(e=>e.lieutenant).length,1);
 reinforced.boss.hp=0;Object.assign(reinforced.players[0],reinforced.exit);
 await load(reinforced);assert.equal(await p.evaluate(()=>Wrathkeepers.snapshot().mode),'playing');
 const foe=reinforced.enemies.find(e=>e.lieutenant);
 Object.assign(foe,{x:reinforced.players[0].x+80,y:reinforced.players[0].y,hp:1});
 reinforced.players[0].y-=100;await load(reinforced);await p.keyboard.press('KeyE');
 await p.waitForFunction(()=>JSON.parse(Wrathkeepers.exportSave()).zones.some(z=>z.radius===98));
 await click('pause');await click('quit-btn');await click('arcade');await click('start');await click('new-confirm');
 const arcade=await save();assert(arcade.hard&&!arcade.journey);
 assert.deepEqual(errors,[]);console.log('PASS · locks, mode selection, legacy saves, hunt patrols, reward, skip, reinforcement, death blast, Arcade');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
