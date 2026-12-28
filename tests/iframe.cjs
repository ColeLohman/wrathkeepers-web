const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(process.env.GAME_DIR||path.join(__dirname,'..'));
const output=process.env.SHOTS_DIR||'screenshots';
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-angle=swiftshader']});
 try{
 const p=await browser.newPage({viewport:{width:1024,height:620}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(90000);
 await p.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.host==='frame.test')return route.fulfill({contentType:'text/html',body:'<iframe width="960" height="540" src="https://game.test/index.html" allow="gamepad; fullscreen"></iframe>'});
  const file=path.join(root,u.pathname);
  return u.host==='game.test'&&fs.existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404});
 });
 await p.goto('https://frame.test/');
 const frame=()=>p.frame({url:'https://game.test/index.html'});
 const click=sel=>frame().click(sel);
 await click('[data-class=arcanist]');
 await p.screenshot({path:path.join(output,'iframe-menu.png')});
 await click('#start');
 const state=()=>frame().evaluate(()=>Wrathkeepers.snapshot());
 const start=await state();
 assert.equal(start.players[0].id,'arcanist');
 await p.keyboard.down('ArrowRight');
 await frame().waitForFunction(x=>Wrathkeepers.snapshot().players[0].x>x+15,start.players[0].x);await p.keyboard.up('ArrowRight');
 await p.keyboard.press('Space');await p.keyboard.press('KeyE');
 await p.keyboard.press('Escape');
 assert.equal((await state()).mode,'paused');
 const paused=await state();assert.equal(paused.players[0].potions,2);
 await p.screenshot({path:path.join(output,'iframe-pause.png')});
 await p.reload();await click('#continue');
 const resumed=await state();assert.equal(resumed.mode,'playing');assert.deepEqual(resumed.players,paused.players);
 assert.deepEqual(errors,[]);
 console.log('PASS · local simulated cross-origin 960x540 frame with game assets, webgl, keyboard, pause and reload');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
