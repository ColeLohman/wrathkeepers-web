/* Wrathkeepers gameplay. Three.js renderer and CC0 assets are bundled locally. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const canvas=$('game'), ctx=canvas.getContext('2d'), mini=$('minimap'), mc=mini.getContext('2d');
const TAU=Math.PI*2, TILE=64, SIZE=43, SAVE='emberfall-run-v1', BEST='emberfall-best-v1';
const CLASSES={
  warden:{name:'Warden',role:'STEEL & STRENGTH',color:'#e7aa68',hp:220,speed:175,damage:38,rate:.43,range:345,weapon:'axe'},
  ranger:{name:'Ranger',role:'SPEED & PRECISION',color:'#8cbd9c',hp:145,speed:208,damage:22,rate:.25,range:530,weapon:'arrow'},
  arcanist:{name:'Arcanist',role:'POWER & SORCERY',color:'#a59bdf',hp:155,speed:184,damage:33,rate:.37,range:460,weapon:'orb'},
  valkyrie:{name:'Valkyrie',role:'GRACE & FURY',color:'#8fcbd9',hp:180,speed:198,damage:29,rate:.3,range:370,weapon:'blade'}
};
const talents={
 warden:{name:'Iron Guard',tip:'Guard and cleave within three tiles. Your axe is slow but hits hard.',stat:'Close strikes'},
 ranger:{name:'Longshot',tip:'Keep your distance. Center arrows gain 12% damage beyond four tiles. You have the least health.',stat:'Longshots'},
 arcanist:{name:'Arcane Ward',tip:'Orbs chain through crowds. Block one hit every 16s. Cast magic to recharge it 2s sooner.',stat:'Hits warded'},
 valkyrie:{name:'Riposte',tip:'Dash often. Your next blade hit within 2s deals 40% more damage. Stay close enough to land it.',stat:'Ripostes'}
};
const REALMS=[{name:'The Hollow Keep',subtitle:'Break the three summoning obelisks.',floor:'#354440',edge:'#202d2d',wall:'#41504a',glow:'#a8d5ac',accent:'#e3b778'},
 {name:'The Violet Depths',subtitle:'Silence the three crystal obelisks.',floor:'#393c52',edge:'#242536',wall:'#4a4c66',glow:'#b8a0f0',accent:'#b698ea'},
 {name:'The Cinder Throne',subtitle:'Shatter the obelisks. Defeat the Cinder King.',floor:'#493d37',edge:'#2b2326',wall:'#59453e',glow:'#f0ad72',accent:'#ed9061'}];
const portrait=id=>'<span aria-hidden="true" class="portrait '+id+'"></span>';
let selected='warden',coop=false,mode='menu',world=null,demo=null,W=innerWidth,H=innerHeight,dpr=1;
let camera={x:0,y:0},screenScale=1,time=0,last=0,saveTimer=0,hudTimer=0,toastTimer=0,shake=0;
let keys=new Set(),mouse={x:0,y:0,down:false,active:false},audio=null,sound=false,musicTimer=0;
let effects=[],texts=[],viewOffset={x:0,y:0};
let render3d=null, controllerIndex=null, devicePoll=0, upgradeChoice=null;
function connectedPads(){try{return Array.from(window.EmberfallDesktop?.gamepads ?? navigator.getGamepads?.() ?? []).filter(p=>p&&p.connected!==false&&p.mapping==='standard');}catch{return [];}}
function assignedPad(){return connectedPads().find(p=>p.index===controllerIndex);}
function updateDevices(){const pads=connectedPads();$('coop').disabled=!pads.length&&!coop;$('coop').textContent=coop?'✓ PLAYER 2 JOINED':pads.length?'＋ ADD PLAYER 2':'CONNECT CONTROLLER';$('device-status').textContent=pads.length?'Controller detected · Keyboard for P1, controller for P2':'Connect a controller and press a button to unlock two-player mode.';}
function resumePlay(){if(world?.players.length>1&&!assignedPad()){const p=connectedPads()[0];if(!p){$('modal-content').querySelector('p').textContent='Player 2’s controller is disconnected. Reconnect it, press a controller button, then resume.';return;}controllerIndex=p.index;}mode='playing';closeModal();}
const rand=(a,b)=>a+Math.random()*(b-a),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rng(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
function read(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
function write(key,val){try{localStorage.setItem(key,JSON.stringify(val));return true;}catch{return false;}}
function erase(key){try{localStorage.removeItem(key);}catch{}}
function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);screenScale=clamp(W/1300,.67,1.2);}
addEventListener('resize',resize);resize();
const campaign=window.WrathkeepersCampaign, PROFILE='oathkiln-profile-v1';
const LAST=campaign.maps.length-1;
campaign.maps.slice(3).forEach((map,i)=>REALMS.push({name:map.realm,glow:['#99e6ff','#ffd26e','#9bef88','#ff7047'][i]}));
const profile=campaign.load(read(PROFILE),CLASSES);
const loadout=id=>campaign.stats(CLASSES[id],profile.heroes[id]);
const bossName=()=>campaign.maps[world.stage].boss;
let profileDirty=false;
let difficulty='normal',expedition=true;
const combat=w=>campaign.combat(w.stage,w.plus,w.hard);
const tuningFor=w=>campaign.encounter(w.stage,w.floor,w.players.length,w.plus,w.journey,w.hard);
const modeName=w=>w.plus?'NG+':w.hard?'Hard':'Normal';
function selectRoute(long){
 expedition=long;
 $('campaign').setAttribute('aria-pressed',String(long));
 $('arcade').setAttribute('aria-pressed',String(!long));
 $('intro').textContent=difficulty==='hard'?(long?'Hard · 21 side quests · 7 optional lieutenant hunts':'Hard · Lieutenants reinforce each boss at half health'):long?'Seven realms · 21 floors · Branching paths & side quests':'Seven realms · 21 floors · One area per floor';
}
$('campaign').onclick=()=>selectRoute(true);
$('arcade').onclick=()=>selectRoute(false);
if(read(BEST)?.won&&!profile.unlocked){profile.unlocked=true;write(PROFILE,profile);}
// Order is independent of saved map IDs so earlier Campaign saves keep their three areas.
const pathOrder=[0,3,4,1,5,6,2];
const chapterFor=w=>w.part>=3?campaign.mission(w.stage,w.floor,w.part,w.way):campaign.chapter(w.stage,w.floor,w.part);
function areaLabel(w){
 if(!w.long)return 'Arcade';
 if(!w.journey)return 'Area '+(w.part+1)+'/3';
 if(w.part===7)return 'Hunt';
 if(w.part===6)return 'Side quest';
 return 'Area '+(w.part===2?6:pathOrder.indexOf(w.part)+1)+'/6';
}
const tasks={pursuit:3,carry:4,chain:5,stand:3,duelists:3,relay:7,siege:0,echo:0};
function buildMission(w,map,at,tuning){
 const kind=chapterFor(w).kind;
 const t=w.trial={kind,sites:[],done:false,wave:0,cargo:false,returned:0,hazard:5,pulse:0};
 const captain=(i,type)=>{
  const {x,y}=at(i),e=scaleEnemy(enemy(x,y,w.stage,type),w);
  e.hp=e.maxHp=Math.round(tuning.captain*(kind==='echo' ? .61 : .78));
  e.elite=true;e.volley=1.45;e.echo=kind==='echo';w.enemies.push(e);
 };
 if(kind==='siege'){
  for(const i of map.seals.slice(0,4)){
   const hp=Math.round(tuning.seal*.94);
   w.spawners.push({...at(i),hp,maxHp:hp,remaining:3,timer:3,phase:i});
  }
  captain(8,'brute');captain(13,'archer');
 }else if(kind==='echo'){
  for(const i of map.seals.slice(0,5))captain(i,i%2?'brute':'archer');
 }else{
  const sites=kind==='pursuit'?[4,9,14]:map.seals.slice(0,tasks[kind]);
  t.sites=sites.map(i=>({...at(i),lit:false}));
  if(kind==='carry'||kind==='relay'){
   t.sites[t.sites.length-1]={...at(kind==='carry'?7:15),lit:false,beacon:true};
  }
 }
}
function missionTargets(w){
 const t=w.trial;
 if(t.done)return [];
 if(t.kind==='echo'||t.kind==='siege')return [...w.spawners,...w.enemies.filter(e=>e.elite||e.guard)].filter(e=>e.hp>0);
 const guards=w.enemies.filter(e=>e.guard&&e.hp>0);
 if(guards.length)return guards;
 const left=t.sites.filter(s=>!s.lit);
 if(t.kind==='carry')return left.filter(s=>!!s.beacon===t.cargo);
 if(t.kind==='relay')return left.filter(s=>t.sites.indexOf(s)<2*Math.floor((7-left.length)/2)+2);
 return t.kind==='chain'?left.slice(0,1):left;
}
function missionGoal(w){
 const t=w.trial,targets=missionTargets(w);
 if(t.done)return 'GATE OPEN';
 const n=t.sites.filter(s=>s.lit).length;
 if(t.kind==='siege')return 'ENGINES '+w.spawners.filter(s=>s.hp<=0).length+'/4 · COMMANDERS '+w.enemies.filter(e=>e.elite&&e.hp>0).length+' LEFT';
 if(t.kind==='echo')return 'QUARRY & ECHOES · '+targets.length+' LEFT';
 if(t.kind==='pursuit'){
  if(targets.some(e=>e.lieutenant))return 'SLAY '+campaign.hunts[w.stage].lieutenant.toUpperCase();
  return targets[0]?.guard?'PATROL · '+targets.length+' LEFT':'TRACKS '+n+'/3';
 }
 if(targets[0]?.guard)return (t.kind==='stand'?'WAVE '+t.wave+'/2 · ':'')+'DEFEAT '+targets.length+' GUARDS';
 if(t.kind==='carry')return (t.cargo?'RETURN TO ALTAR':'COLLECT A RELIC')+' · '+t.returned+'/3';
 if(t.kind==='relay')return n===6?'POWER THE GATE':'WAYSTONES '+n+'/6';
 if(t.kind==='chain')return 'RUNE '+(n+1)+' OF 5';
 return (t.kind==='stand'?'BRAZIERS ':'CHALLENGERS ')+n+'/3';
}
function spawnBand(w,site,count,leader=false){
 for(let i=0;i<count;i++){
  const a=(i+.5)*TAU/count,x=site.x+Math.cos(a)*115,y=site.y+Math.sin(a)*115;
  const e=scaleEnemy(enemy(x,y,w.stage,['brute','imp','archer'][i%3]),w);
  e.guard=true;e.attack=1.35;
  if(leader&&i===0){
   e.elite=true;e.volley=1.3;e.hp=e.maxHp=tuningFor(w).captain;
  }
  w.enemies.push(e);burst(x,y,'#f35b74',6);
 }
}
function lieutenant(w,site,hunting){
 const hunt=campaign.hunts[w.stage];
 const e=scaleEnemy(enemy(site.x,site.y,w.stage,hunt.type),w);
 e.elite=true;e.guard=hunting;e.lieutenant=true;e.volley=1.45;e.attack=1.25;
 e.hp=e.maxHp=Math.round(tuningFor(w).captain*(hunting?1.65:1));
 w.enemies.push(e);burst(e.x,e.y,'#ff8957',18);
 toast(hunt.lieutenant+(hunting?' found · Defeat the lieutenant':' joins the fight!'));
}
function patrol(w,site){
 const n=w.trial.sites.filter(s=>s.lit).length;
 const band=campaign.hunts[w.stage].bands[n-1];
 const count={twins:2,pack:6,archers:4,echo:3,escort:3}[band];
 for(let i=0;i<count;i++){
  const a=TAU*(i+.5)/count,x=site.x+Math.cos(a)*122,y=site.y+Math.sin(a)*122;
  const type=band==='pack'?'imp':band==='archers'?'archer':band==='twins'||!i?'brute':'imp';
  const e=scaleEnemy(enemy(x,y,w.stage,type),w);
  e.guard=true;e.attack=1.3;e.echo=band==='echo';
  if(band==='twins'||i===0){
   e.elite=true;e.volley=1.6;e.hp=e.maxHp=Math.round(tuningFor(w).captain*.65);
  }
  w.enemies.push(e);burst(x,y,'#ff8957',8);
 }
 if(n===3)lieutenant(w,site,true);
}
function splitEcho(e){
 for(const a of [0,Math.PI]){
  const x=e.x+Math.cos(a)*46,y=e.y;
  const q=scaleEnemy(enemy(walkable(world,x,y)?x:e.x,y,world.stage,'imp'),world);
  q.guard=true;q.speed*=1.3;q.attack=1.1;world.enemies.push(q);
 }
 float(e.x,e.y,'ECHOES','#dcb3ff');
}
function districtHazards(w,dt){
 const t=w.trial;
 if(t.done||w.part===3||w.part===4&&!w.way)return;
 t.hazard-=dt;
 if(t.hazard>0)return;
 t.hazard=(w.part===7?4.8:w.part===5?5.4:7.5)-(w.plus ? .8 : w.hard ? .55 : 0);
 const party=w.players.filter(p=>p.hp>0);
 if(!party.length)return;
 const p=party[t.pulse++%party.length],a=t.pulse*.75;
 const mark=(x,y,k,delay=1.3,r=62)=>markZone(p.x+x,p.y+y,r,delay,12+w.stage*2,k);
 switch(w.stage){
  case 0: for(let i=-2;i<=2;i++)mark(i*92*Math.cos(a),i*92*Math.sin(a),'roots');break;
  case 1: for(let j=0;j<4;j++){
   const angle=a+j*TAU/4,x=p.x+210*Math.cos(angle),y=p.y+210*Math.sin(angle);
   if(walkable(w,x,y)){mark(x-p.x,y-p.y,'sun',.85,42);bolt({x,y},angle+Math.PI,109,15,0xdf7bff)}
  }break;
  case 2: mark(0,0,'magma');for(const d of [-1,1])for(const r of [98,196]){mark(d*r,0,'magma');mark(0,d*r,'magma')}break;
  case 3: for(let i=0;i<10;i++)mark(136*Math.cos(i*TAU/10),136*Math.sin(i*TAU/10),'ice',1.55,54);break;
  case 4: for(let i=0;i<10;i++)bolt(w.exit,a+i*TAU/10,150,16,0xffba31);
   for(const s of t.sites.length?t.sites:w.spawners)if(dist(s,p)<390&&dist(s,p)>80)for(let i=0;i<6;i++)bolt(s,a+i*TAU/6,133,15,0xffba31);
   mark(0,0,'sun');break;
  case 5: mark(0,0,'roots',1.6,92);if(t.pulse%2===1)summonAt(p,a,'imp');break;
  case 6: for(let i=0;i<5;i++)mark(p.dx*78*i,p.dy*78*i,'magma',1.25+i*.17,68);break;
 }
}
function updateMission(w){
 const t=w.trial;
 if(t.done)return;
 if(t.kind==='stand'&&t.wave===1&&!w.enemies.some(e=>e.guard&&e.hp>0)){
  t.wave=2;spawnBand(w,t.sites[t.defending],5,true);toast('Second wave · Break their charge');saveRun();return;
 }
 const site=missionTargets(w).find(s=>s.lit===false&&w.players.some(p=>p.hp>0&&dist(p,s)<62));
 if(site){
  site.lit=true;
  if(t.kind==='carry'){
   t.cargo=!site.beacon;
   if(site.beacon)site.lit=++t.returned===3;
   else spawnBand(w,site,3);
  }
  if(t.kind==='pursuit')patrol(w,site);
  if(t.kind==='stand'){t.wave=1;t.defending=t.sites.indexOf(site);spawnBand(w,site,4)}
  if(t.kind==='duelists')spawnBand(w,site,5,true);
  if(t.kind==='chain')spawnBand(w,site,3);
  if(t.kind==='relay'&&!site.beacon&&t.sites.filter(s=>s.lit).length%2===0)spawnBand(w,site,4);
  burst(site.x,site.y,'#69eeff',32);playSound('loot');
 }
 if(!missionTargets(w).length){
  t.done=true;
  const hunt=w.part===7,side=w.part===6,gold=hunt?500:side?160:50;
  reward(0,gold);w.score+=gold*10;
  if(hunt){
   w.hunts++;w.intercepted=true;
   for(const p of w.players)if(p.hp>0)p.potions+=2;
  }
  if(side){
   w.quests++;dropLoot(w.exit,'vault');
   for(const p of w.players)if(p.hp>0){p.hp=p.maxHp;p.potions+=2}
  }
  toast(hunt?'Hunt complete · +500 gold · Boss reinforcements stopped':side?'Quest complete · Party healed · Relic at the gate':'Gate open · Follow the gold diamond');
  playSound('level');saveRun();
 }else if(site)saveRun();
}

const floorTitle=w=>w.trial?chapterFor(w).name:campaign.floors[w.stage][w.floor].name;
const remaining=w=>w.part>=3?missionTargets(w):w.trial?trialTargets(w):w.floor===1?w.enemies.filter(e=>e.elite&&e.hp>0):
 w.hard&&w.boss?.hp<=0?w.enemies.filter(e=>e.lieutenant&&e.hp>0):w.spawners.filter(s=>s.hp>0);
const gateReady=w=>w.trial?w.trial.done:!remaining(w).length&&!(w.boss?.hp>0);
const locationText=w=>modeName(w)+' · Floor '+(w.stage*3+w.floor+1)+' / '+campaign.total+' · '+areaLabel(w)+' · '+REALMS[w.stage].name+' · '+floorTitle(w);
const difficulties={
 normal:['Normal','Start here','The first two realms ease you in. Enemies get faster and hit harder from the Cinder Throne onward.'],
 hard:['Hard','Seven hunts','Faster foes, less healing from food and explosive captains. Hunt each lieutenant in Campaign or fight them alongside the boss. Arcade skips the hunts.'],
 plus:['New Game +','Double gold','The toughest enemies and fastest spells. Bring your best gear. Earn twice the gold and find more relics.']
};
function refreshDifficulty(){
 const button=$('difficulty');
 button.textContent=difficulties[difficulty][0].toUpperCase()+' ▾';
 button.title=profile.unlocked?'Choose difficulty for a new run':'Preview Hard and New Game Plus';
 button.setAttribute('aria-label','Difficulty · '+difficulties[difficulty][0]);
 button.setAttribute('data-mode',difficulty);
 $('start').innerHTML=({normal:'ENTER THE DUNGEON',hard:'ENTER ON HARD',plus:'NEW GAME +'})[difficulty]+' <span>➝</span>';
 $('campaign-range').textContent=difficulty==='hard'?'126–154 areas':'126–147 areas';
}
function closeDifficulty(){
 closeModal();$('difficulty').focus();
}
$('difficulty').onclick=()=>{
 const options=Object.entries(difficulties).map(([id,[name,tag,desc]])=>{
  const locked=id!=='normal'&&!profile.unlocked;
  return '<button id="mode-'+id+'" class="mode-option" aria-pressed="'+(difficulty===id)+'" '+(locked?'disabled':'')+'><strong>'+name+'</strong><b>'+(locked?'Locked':tag)+'</b><span>'+desc+'</span></button>';
 }).join('');
 openModal('<div class="eyebrow">NEW RUN · DIFFICULTY</div><h2>Choose your challenge</h2><div class="modes">'+options+'</div><p>'+(profile.unlocked?'Resuming keeps your saved difficulty.':'Defeat the Abyssal Sovereign in Campaign or Arcade to unlock both modes.')+'</p><button class="secondary" id="close-difficulty">BACK</button>',false);
 $('close-difficulty').onclick=closeDifficulty;
 for(const id of Object.keys(difficulties))$('mode-'+id).onclick=()=>{
  if(!profile.unlocked&&id!=='normal')return;
  difficulty=id;refreshDifficulty();selectRoute(expedition);closeDifficulty();
 };
};
function collection(id){
 const h=profile.heroes[id];
 return [...Object.entries(campaign.rare),['legend',campaign.legends[id]]].map(([key,[name,desc]])=>
   `<div class="relic ${key==='legend'?'legend':''} ${h[key]?'found':''}"><strong>${h[key]?'◆':'◇'} ${name}${h[key]?'':' · R'+campaign.relicRealms[key]}</strong><span>${desc}</span></div>`).join('');
}
function dropLoot(at,source){
 const index=world.dropIndex++;
 const roll=rng(world.seed+world.stage*7001+world.floor*389+(2-world.part)*10301+index*163);
 const odds={monster:.015,elite:.32,chest:.12,vault:1,boss:1}[source];
 if(roll()>=odds*(world.plus?1.6:1))return;
 const realm=world.stage+1;
 const rares=Object.keys(campaign.rare).filter(k=>campaign.relicRealms[k]<=realm);
 const legendary=realm>=campaign.relicRealms.legend&&(
   source==='boss'&&(realm===campaign.relicRealms.legend||world.stage===LAST)||
   roll()<({monster:.03,elite:.09,chest:.06,vault:.16,boss:.35}[source])*(world.plus?1.6:1));
 // A realm boss guarantees its new relic even on a vault-free route.
 const missing=rares.find(k=>world.players.some(p=>!p.gear[k]));
 const slot=legendary?'legend':source==='boss'&&missing?missing:rares[Math.floor(roll()*rares.length)];
 world.pickups.push({x:at.x,y:at.y,type:'relic',slot});
 burst(at.x,at.y,legendary?'#ffcb5a':'#72edff',18);
}
function equip(item){
 const key=item.slot;
 if(key!=='legend'&&!Object.hasOwn(campaign.rare,key))return;
 const found=new Set(),names=new Set();
 for(const p of world.players){
  const hero=profile.heroes[p.id];
  if(!p.gear?.[key])found.add(p.id);
  hero[key]=true;
  p.gear??={};
  if(!p.gear[key]&&key==='mantle'){p.maxHp+=30;if(p.hp>0)p.hp+=30;}
  p.gear[key]=true;
  names.add((key==='legend'?campaign.legends[p.id]:campaign.rare[key])[0]);
 }
 profileDirty=true;
 const title=[...names].join(' & ');
 const msg=found.size?(key==='legend'?'Legendary':'Rare')+' · '+title+' equipped':title+' · duplicate';
 if(!found.size)reward(0,30);
 world.finds??=[];world.finds.push(msg);
 float(item.x,item.y,found.size?title.toUpperCase():'+ '+(world.plus?60:30)+' GOLD',key==='legend'?'#ffcb5a':'#72edff');
 toast(msg+(found.size?'':' salvaged for gold'));playSound('level');
}
function breakSeal(){
 const v=world.vault;
 if(!v||v.open)return;
 campaign.uncover(world);
 burst(v.x,v.y,'#65f5dd',30);playSound('magic');
 toast('Secret vault opened. Follow the jade passage for a free relic chest.');
 saveRun();
}
function scaleEnemy(e,w){
 const tuning=tuningFor(w);
 e.maxHp=e.hp=Math.round(e.hp*tuning.enemy);
 e.speed*=combat(w).speed;
 return e;
}
function eliteAttack(e,p,dt){
 e.volley-=dt;
 if(e.volley>0||!lineOfSight(e,p))return;
 e.volley=(3.4-world.stage*.15)/combat(world).tempo;
 const a=Math.atan2(p.y-e.y,p.x-e.x);
 if(e.champion){
  e.volley=e.hp<e.maxHp/2?1.9:2.6;
  const kind=['roots','ice','magma','ice','sun','roots','magma'][world.stage];
  markZone(p.x,p.y,78,1.18,18+world.stage*2,kind);
  if(e.hp<e.maxHp/2)for(let i=0;i<8;i++)bolt(e,a+i*TAU/8,155,15+world.stage,0xff893f);
 }
 for(let i=-1;i<=1;i++)world.projectiles.push({x:e.x,y:e.y,dx:Math.cos(a+i*.35)*185,dy:Math.sin(a+i*.35)*185,damage:Math.round(15+world.stage*2.5),life:2.8,enemy:true,type:'fire',tint:0xff3759});
}
const WARD_TIME=16;
const dashTime=p=>(p.gear?.greaves ? .7 : 1)*(p.id==='valkyrie'?1.4:1.8);
function dashHero(p){
 if(p.dash>0||p.hp<=0)return;
 p.dash=dashTime(p);p.dashing=.2;p.invuln=Math.max(p.invuln,.28);
 if(p.id==='valkyrie')p.riposte=2;
 tone(140,.16,'triangle',.04,200);
}
function weaponHit(p,e,b){
 const heavy=e.type==='boss'||e.elite,legend=p.gear?.legend;
 const near=p.id==='warden'&&dist(p,e)<192;
 const far=p.id==='ranger'&&b.main&&Math.hypot(b.x-b.originX,b.y-b.originY)>=270;
 const counter=p.id==='valkyrie'&&p.riposte>0;
 if(near||far||counter){
  p.triggers++;p.flash=.45;
 }
 if(counter){p.riposte=0;float(e.x,e.y,'RIPOSTE','#ffcf7c');}
 const bonus=heavy&&legend?(p.id==='warden'?1.45:p.id==='arcanist'?1.5:1):1;
 hit(e,b.damage*bonus*(near?1.2:far?1.12:counter?1.4:1),p);
 const chain=p.id==='arcanist';
 if(!chain&&!(p.id==='warden'&&(legend||near)))return;
 const radius=chain?220:108;
 const nearby=[...world.enemies,world.boss].filter(q=>q&&q!==e&&q.hp>0&&dist(q,e)<radius&&lineOfSight(e,q)).sort((a,b)=>dist(e,a)-dist(e,b));
 const targets=chain?nearby.slice(0,legend?2:1):nearby;
 for(const other of targets){
  const scale=legend ? .6 : chain ? .35 : .4;
  if(chain&&render3d?.loaded)effects.push({arc:true,x:e.x,y:e.y,x2:other.x,y2:other.y,life:.18});
  hit(other,b.damage*scale,p);
  burst(other.x,other.y,chain?'#b5c4ff':'#ffaa48',6);
 }
}

function flushProfile(){
 if(!profileDirty)return;
 if(write(PROFILE,profile))profileDirty=false;
 else toast('Storage unavailable. Progress is temporary on this device.');
}
function reward(xp,gold){
 const previous=world.players.map(p=>campaign.rank(profile.heroes[p.id].xp));
 campaign.credit(profile,world,xp,world.plus?gold*2:gold);profileDirty=true;
 world.players.forEach((p,i)=>{
  const rank=campaign.rank(profile.heroes[p.id].xp);
  if(rank>previous[i])float(p.x,p.y,'MASTERY '+rank,'#90f3ca');
 });
}
function forge(slot=null,id=selected,atGate=false){
 const h=profile.heroes[id],rank=campaign.rank(h.xp),base=campaign.thresholds[rank-1],next=campaign.thresholds[rank];
 const progress=next?(h.xp-base)/(next-base):1,stats=loadout(id);
 const rows=Object.entries(campaign.slots).map(([key,[name,bonus,unit]])=>{
  const tier=h[key],cost=campaign.prices[tier],gate=campaign.forgeRealms[tier];
  const hint=h.cleared<gate?'Beat '+campaign.maps[gate-1].boss:cost?'+'+bonus+' '+unit:'Fully forged';
  return `<button class="gear ${slot===key?'chosen':''}" data-slot="${key}" aria-pressed="${slot===key}" ${!campaign.canForge(h,key,profile.gold)?'disabled':''}>
    <span><strong>${name}</strong> <small>+ ${tier}</small></span>
    <span class="pips">${'◆'.repeat(tier)}<i>${'◇'.repeat(campaign.prices.length-tier)}</i></span>
    <span>${hint}</span><b>${cost?cost+' G':'MAX'}</b></button>`;
 }).join('');
 openModal(`<section class="smithy"><div class="eyebrow">THE FORGE <b>${profile.gold.toLocaleString()} GOLD</b></div>
 <div class="smith-title">${portrait(id)}<div><h2>${stats.name}</h2><small>${stats.hp} HP　 /　 ${stats.damage} DMG　 /　 ${stats.speed} SPEED</small></div></div>
 <div class="mastery">Mastery ${rank} / ${campaign.thresholds.length} <b>${next?h.xp+' / '+next+' XP':'MAX RANK'}</b></div><div class="track"><i style="width:${progress*100}%"></i></div>
 <p>${next?'Next rank grants +5 HP'+(rank%2===0?' and +1 damage':'')+'.':'Mastery complete.'} Shared gold · Personal upgrades. ${atGate?'Changes take effect through this gate.':'Bonuses apply at Campaign realm crossings and on new runs.'}</p>
 ${rows}<div class="relic-list"><div class="eyebrow">RELICS · FIRST AVAILABLE REALM</div>${collection(id)}</div><div class="modal-actions"><button class="secondary" id="leave-forge">BACK</button><button id="buy" class="primary" ${slot?'':'disabled'}>${slot?'FORGE '+campaign.slots[slot][0].toUpperCase()+' · '+campaign.prices[h[slot]]+' G':'SELECT AN UPGRADE'}</button></div>
 <small id="forge-message" role="status">${profileDirty?'Storage unavailable. Progress is temporary.':'Defeat bosses with this hero to unlock tiers. Gold and upgrades survive defeat.'}</small></section>`,false);
 $('leave-forge').onclick=()=>{
  if(atGate){journeyGate();$('forge-'+id).focus();return;}
  closeModal();renderMenu();$('forge').focus();};
 document.querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>{forge(b.dataset.slot,id,atGate);$('buy').focus();});
 $('buy').onclick=()=>{
  if(!slot||!$('buy')||$('buy').disabled)return;
  const price=campaign.prices[h[slot]];
  if(!campaign.canForge(h,slot,profile.gold))return;
  h[slot]++;profile.gold-=price;
  if(!write(PROFILE,profile)){
   h[slot]--;profile.gold+=price;$('forge-message').textContent='Could not save this upgrade. Your gold was returned.';return;
  }
  profileDirty=false;playSound('loot');if(!atGate)renderMenu();forge(null,id,atGate);
  $('forge-message').textContent=campaign.slots[slot][0]+' upgraded to +'+h[slot]+(atGate?'. Equipped at the crossing.':'.');
 };
}
$('forge').onclick=()=>forge();
function makePlayer(id,index=0){const c=loadout(id);return {id,index,ward:0,riposte:0,flash:0,triggers:0,casts:0,taken:0,gear:{...profile.heroes[id]},x:(5+index)*TILE,y:5*TILE,hp:c.hp,maxHp:c.hp,speed:c.speed,damage:c.damage,rate:c.rate,range:c.range,level:1,xp:0,nextXp:100,potions:3,attack:0,magic:0,dash:0,dashing:0,invuln:0,dx:.707,dy:.707,kills:0,revive:0};}
function buildTrial(w,map,centers,tuning){
 const info=campaign.chapter(w.stage,w.floor,w.part);
 const at=i=>({x:centers[i][0]*TILE,y:centers[i][1]*TILE});
 const t=w.trial={kind:info.kind,sites:[],done:false};
 if(t.kind==='duel'){
  for(const i of map.seals.slice(0,2)){
   const hp=Math.round(tuning.seal*.84);
   w.spawners.push({...at(i),hp,maxHp:hp,remaining:2,timer:5,phase:i});
  }
  const point=at(8),hp=Math.round(tuning.captain*1.95);
  const e=scaleEnemy(enemy(point.x,point.y,w.stage,'brute'),w);
  w.enemies.push({...e,hp,maxHp:hp,elite:true,champion:true,volley:1.1});
 }else if(t.kind==='hunt'){
  for(const i of map.seals){
   const p=at(i),hp=Math.round(tuning.captain*.65);
   const e=scaleEnemy(enemy(p.x,p.y,w.stage,i%2?'archer':'brute'),w);
   w.enemies.push({...e,hp,maxHp:hp,elite:true,volley:1.7});
  }
 }else{
  const count={light:3,ward:3,rescue:4,runes:4}[t.kind];
  t.sites=map.seals.slice(0,count).map(i=>({...at(i),lit:false}));
  if(t.kind==='light')t.sites.push({...at(8),beacon:true,lit:false});
 }
}
function trialTargets(w){
 const t=w.trial;
 if(t.done)return [];
 if(t.kind==='hunt'||t.kind==='duel'){
  const seals=w.spawners.filter(s=>s.hp>0);
  return seals.length?seals:w.enemies.filter(e=>e.elite&&e.hp>0);
 }
 const guards=w.enemies.filter(e=>e.guard&&e.hp>0);
 if(guards.length)return guards;
 const sites=t.sites.filter(s=>!s.lit);
 if(t.kind==='runes')return sites.slice(0,1);
 if(t.kind==='light'&&sites.length>1)return sites.filter(s=>!s.beacon);
 return sites;
}
function trialGoal(w){
 const t=w.trial;
 if(t.done)return 'GATE OPEN';
 const targets=trialTargets(w),left=targets.length;
 if(t.kind==='duel')return w.spawners.some(s=>s.hp>0)?'PYLONS '+(2-left)+'/2':'SLAY '+campaign.chapter(w.stage,w.floor,w.part).champion.toUpperCase();
 if(t.kind==='hunt')return 'SENTRIES '+(4-left)+'/4';
 if(targets[0]?.guard)return 'DEFEAT '+left+' GUARD'+(left===1?'':'S');
 const lit=t.sites.filter(s=>s.lit).length;
 if(t.kind==='light')return lit===3?'LIGHT THE BEACON':'FLAMES '+lit+'/3';
 if(t.kind==='runes')return 'TOUCH RUNE '+(lit+1)+' OF 4';
 return (t.kind==='ward'?'SHRINES ':'FREE SPIRITS ')+lit+'/'+t.sites.length;
}
function ambush(site,guard){
 const w=world,count=guard?4+w.stage%2:2;
 for(let i=0;i<count;i++){
  const a=TAU*i/count,x=site.x+Math.cos(a)*111,y=site.y+Math.sin(a)*111;
  const e=scaleEnemy(enemy(x,y,w.stage,['imp','archer','brute'][i%3]),w);
  e.guard=guard;e.attack=1.1;
  w.enemies.push(e);burst(x,y,'#84e9ff',8);
 }
}
function updateTrial(w){
 const t=w.trial;
 if(t.done)return;
 const site=trialTargets(w).find(s=>s.lit===false&&w.players.some(p=>p.hp>0&&dist(p,s)<62));
 if(site){
  site.lit=true;
  const n=t.sites.filter(s=>s.lit).length;
  burst(site.x,site.y,'#8af7f7',26);tone(280+n*84,.33,'sine',.05,110);
  if(t.kind==='ward'||t.kind==='rescue'||t.kind==='runes'&&n%2===0)ambush(site,t.kind==='ward');
  if(t.kind==='light'&&!site.beacon){
   for(const e of w.enemies)if(dist(e,site)<260)hit(e,90+35*w.stage,w.players.find(p=>p.hp>0));
   effects.push({x:site.x,y:site.y,z:5,ring:true,radius:0,life:.48,color:'#ffbd63'});
  }
  if(t.kind==='rescue')w.pickups.push({x:site.x,y:site.y,type:'food'});
  float(site.x,site.y,trialGoal(w),'#97eaff');
 }
 if(!trialTargets(w).length){
  t.done=true;
  const gold=t.kind==='duel'?100:35;
  reward(0,gold);w.score+=gold*10;
  if(t.kind==='duel')dropLoot(w.exit,'vault');
  toast('Gate open · +'+gold*(w.plus?2:1)+' gold · Follow the gold diamond');
  playSound('level');saveRun();
 }else if(site)saveRun();
}
function makeWorld(stage,players,seed=Date.now()%100000,floor=0,plus=false,long=false,part=long?0:2,way=0,journey=long,hard=false){
 const approach=part!==2;
 const r=rng(seed+(part===3||part===4?way*443:0)+stage*897+floor*231+(2-part)*8723),{map,grid,centers}=campaign.layout(stage,r,SIZE,floor,part,way),rooms=map.rooms.map(row=>row.slice());
 const [bx,by]=centers.at(-1),[sx,sy]=centers[0],tuning=campaign.encounter(stage,floor,players.length,plus,journey,hard),hp=tuning.boss;
 const w={version:1,balanceVersion:3,runId:world?.runId||('run-'+Date.now()+'-'+Math.random().toString(36).slice(2)),mastery:world?.mastery||0,
  stage,floor,long,part,way,journey,hunts:world?.hunts||0,intercepted:stage===world?.stage&&!!world.intercepted,quests:world?.quests||0,plus,hard,vault:campaign.vault(rooms,r),dropIndex:0,finds:[],seed,grid,rooms,players,score:world?.score||0,gold:world?.gold||0,keys:world?.keys||0,kills:world?.kills||0,elapsed:world?.elapsed||0,floorStart:long&&part>0?world.floorStart:world?.elapsed||0,
  zones:[],enemies:[],spawners:[],pickups:[],chests:[],barrels:createBarrels(stage,seed,rooms),projectiles:[],decor:[],
  exit:{x:bx*TILE,y:(by+2.5)*TILE},seen:Array.from({length:SIZE},()=>Array(SIZE).fill(false)),cleared:false,
  boss:approach||floor!==2?null:{...enemy(bx*TILE,by*TILE,stage,'boss'),hp,maxHp:hp,phase:0,spell:1.6,homeX:bx*TILE,homeY:by*TILE}};
 for(const p of players){p.x=(sx-1+p.index)*TILE;p.y=(sy-1)*TILE;p.hp=Math.min(p.maxHp,p.hp+p.maxHp*(long&&part>0 ? .08 : floor===0 ? .4 : .15));if(p.hp<=0)p.hp=p.maxHp*.5;p.attack=0;p.chill=0;p.invuln=2;}
 if(part>=3)buildMission(w,map,i=>({x:centers[i][0]*TILE,y:centers[i][1]*TILE}),tuning);
 else if(approach)buildTrial(w,map,centers,tuning);
 else map.seals.forEach((room,i)=>{
   const [x,y]=centers[room],hp=tuning.seal;
   if(floor===1){
    const elite=scaleEnemy(enemy(x*TILE,y*TILE,stage,'brute'),w);
    elite.hp=elite.maxHp=tuning.captain;elite.elite=true;elite.volley=stage===0?2:1.3;
    w.enemies.push(elite);return;
   }
   w.spawners.push({x:x*TILE,y:y*TILE,hp,maxHp:hp,timer:3+i*2,remaining:tuning.reinforcements,phase:r()*TAU});
 });
 for(let ri=1;ri<rooms.length;ri++){
   const [x,y,rw,rh]=rooms[ri];
   const count=part>=3?2+Number(ri%2===1||stage>=3)+Number(way&&part<5&&ri%4===0):approach?3+Number(stage>=2)+Number(stage>=5&&ri%2===1):stage===0?3:stage===1?4:(stage===2||(stage===3&&floor===0))?4+ri%2:5;
   for(let j=0;j<count;j++){
     const ex=(x+1+r()*(rw-2))*TILE,ey=(y+1+r()*(rh-2))*TILE;
     w.enemies.push(scaleEnemy(enemy(ex,ey,stage,['brute','archer','imp'][j%3]),w));
   }
   w.pickups.push({x:(x+2)*TILE,y:(y+2)*TILE,type:'food'});
   w.chests.push({x:(x+rw-1.5)*TILE,y:(y+rh-1.5)*TILE,open:false});
   if(ri%2===1)w.pickups.push({x:(x+rw-1.5)*TILE,y:(y+1.5)*TILE,type:'key'});
 }
 w.pickups.push({x:(sx+1)*TILE,y:(sy-1)*TILE,type:'potion'});
 for(let y=1;y<SIZE-1;y++)for(let x=1;x<SIZE-1;x++)if(grid[y][x]){if(r()<.055)w.decor.push({x:x*TILE,y:y*TILE,type:'bones',n:r()});if(!grid[y-1][x]&&x%3===0)w.decor.push({x:x*TILE,y:y*TILE,type:'torch',n:r()});}
 return w;
}
function createBarrels(stage,seed,rooms=Array.from({length:9},(_,i)=>[2+i%3*11,2+Math.floor(i/3)*11])){
 const random=rng(seed+stage*7919),barrels=[];
 for(const [x,y] of rooms)for(let i=0;i<2;i++){
  const roll=random();barrels.push({id:`barrel-${x}-${y}-${i}`,x:(x+(i?1.2:.55))*TILE,y:(y+(i?.35:.55))*TILE,hp:45,maxHp:45,height:i?.65:.8,rotation:i?.4:0,loot:roll<.55?'gold':roll<.8?'food':roll<.95?'potion':null,hit:0});
 }
 barrels[0].loot='gold';return barrels;
}
function hydrateWorld(w){
 w.hard??=false;w.hunts??=0;w.intercepted??=false;
 w.journey??=false;w.way??=0;w.quests??=0;w.zones??=[];w.floor??=2;w.long=w.long===true;w.part??=2;
 const tuning=tuningFor(w);
 for(const s of w.spawners)if(!Number.isInteger(s.remaining)||s.remaining<0||s.remaining>tuning.reinforcements)s.remaining=tuning.reinforcements;
 w.elapsed=Number.isFinite(w.elapsed)?Math.max(0,w.elapsed):0;
 if(!Number.isFinite(w.floorStart)||w.floorStart<0||w.floorStart>w.elapsed)w.floorStart=w.elapsed;
 w.plus=w.plus===true;w.dropIndex??=0;w.finds??=[];
 for(const p of w.players){
  const gear=campaign.loadHero(p.gear);
  // v9 saved the base stats of at most ten mastery ranks.
  if(w.balanceVersion===1){
   gear.xp=Math.min(gear.xp,13200);
   const h=profile.heroes[p.id];
   const cleared=w.stage+Number(w.boss?.hp<=0);
   if(h.cleared<cleared){h.cleared=cleared;profileDirty=true;}
  }
  p.gear=gear;
  if(!Number.isFinite(p.taken)||p.taken<0)p.taken=0;
  for(const key of ['triggers','casts','kills'])if(!Number.isSafeInteger(p[key])||p[key]<0)p[key]=0;
  p.flash=0;
  p.ward=Number.isFinite(p.ward)?clamp(p.ward,0,WARD_TIME):0;
  p.riposte=Number.isFinite(p.riposte)?clamp(p.riposte,0,2):0;
  if((w.balanceVersion||0)<3&&p.id==='ranger'){
   p.speed=Math.max(1,p.speed-10);
   p.rate*=.25/.22;
  }
  if((w.balanceVersion||0)<3&&p.id==='warden'&&p.range===325)p.range=345;
  // Preserve existing blessings and progress toward the next one on older saves.
  if(!w.balanceVersion){
   const threshold=campaign.blessingXp(p.level);
   p.xp=Math.round(p.xp/Math.max(1,p.nextXp)*threshold);p.nextXp=threshold;
   if(p.id==='warden'&&p.range===275){p.range=345;p.rate=Math.max(.09,p.rate*.43/.46)}
  }
 }
 w.balanceVersion=3;
 if(!Array.isArray(w.barrels))w.barrels=createBarrels(w.stage,w.seed,w.rooms);
 if(typeof w.runId!=='string'||!w.runId.startsWith('run-')){
  w.runId='run-legacy-'+w.seed;w.mastery=0;
  // The old haul predates the forge and is never paid again on resume.
  profile.receipts[w.runId]??={xp:0,gold:w.gold};profileDirty=true;
 }
 if(!Number.isSafeInteger(w.mastery)||w.mastery<0)w.mastery=0;
 if(!w.trial&&!w.boss&&!w.cleared&&w.stage<2&&w.floor===2){
  const x=w.exit.x-TILE,y=w.exit.y-2*TILE,hp=tuning.boss;
  w.boss={...enemy(x,y,w.stage,'boss'),hp,maxHp:hp,phase:0,spell:1.6,homeX:x,homeY:y};
 }
 if(w.boss){
  w.boss.homeX??=w.boss.x;w.boss.homeY??=w.boss.y;w.boss.phase??=0;w.boss.spell??=2;
 }
 return w;
}
function hitBarrel(barrel,damage){
 if(barrel.hp<=0)return;
 barrel.hp=Math.max(0,barrel.hp-damage);barrel.hit=.18;playSound('wood');burst(barrel.x,barrel.y,'#c29a60',6);
 if(barrel.hp===0){barrel.broken=true;world.score+=25;shake=4;burst(barrel.x,barrel.y,'#a27443',20);if(!barrel.lootDropped){barrel.lootDropped=true;if(barrel.loot)world.pickups.push({x:barrel.x,y:barrel.y,type:barrel.loot});}saveRun();}
}
// The three roles retain the existing hit, XP and targeting rules.
// Species and spell state live on the saved actor, including attacks in progress.
function enemy(x,y,stage,type='imp'){
 const spec=campaign.maps[stage],role=['brute','archer','imp'].indexOf(type);
 const hp=type==='brute'?100:type==='archer'?48:55;
 const e={x,y,type,hp,maxHp:hp,speed:type==='brute'?63:type==='boss'?65:88+stage*9,attack:rand(0,1),hit:0,active:false};
 if(spec.roster){
  e.species=role<0?spec.boss:spec.roster[role];
  e.speed=({Rimewolf:132,Scarab:145,'Lantern Wisp':92,Thornling:120,'Cinderbat':150,'Basalt Titan':52,'Magma Drake':85})[e.species]||e.speed;
  e.skill=rand(.85,2.5);
 }
 return e;
}
function bolt(e,angle,speed,damage,tint,chill=false){
 world.projectiles.push({x:e.x,y:e.y,dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed,life:2.65,damage,type:'fire',enemy:true,tint,chill});
}
function freeze(p){
 if(p.invuln>0||p.hp<=0)return;
 p.chill=1.2;float(p.x,p.y,'CHILLED','#84eeff');
}
function markZone(x,y,radius,delay,damage,kind,boss=false){
 if(!walkable(world,x,y,2))return;
 world.zones.push({x,y,radius,left:delay,duration:delay,damage,kind,boss});
}
const spellColors={ice:'#73edff',sun:'#ffe77c',roots:'#95ff87',magma:'#ff642a'};
function advanceZones(dt){
 for(const z of world.zones){
  z.left-=dt;
  if(z.left>0)continue;
  for(const p of world.players)if(dist(p,z)<z.radius){
   if(z.kind==='ice')freeze(p);
   hurt(p,z.damage);
  }
  burst(z.x,z.y,spellColors[z.kind],12);
  if(z.kind==='magma')shake=5;
 }
 world.zones=world.zones.filter(z=>z.left>0);
}
function summonAt(e,angle,type){
 if(world.enemies.length>=55)return;
 const x=e.x+Math.cos(angle)*85,y=e.y+Math.sin(angle)*85;
 if(!walkable(world,x,y)||world.barrels.some(b=>b.hp>0&&dist({x,y},b)<32))return;
 world.enemies.push(scaleEnemy(enemy(x,y,world.stage,type),world));
 burst(x,y,REALMS[world.stage].glow,8);
}
function realmAttack(e,p,d,a,dt){
 e.skill-=dt*combat(world).skill;
 if(e.rush>0){
  e.rush-=dt;
  move(e,Math.cos(e.bearing)*310*dt,Math.sin(e.bearing)*310*dt,world);
  return;
 }
 if(e.skill>0||d>410||!lineOfSight(e,p))return;
 e.skill=3.6;
 switch(e.species){
  case 'Frostguard':
   if(d>185){e.skill=.3;return;}
   markZone(e.x,e.y,145,.9,24,'ice');break;
  case 'Shardweaver':
   for(const i of [-1,1])bolt(e,a+i*.11,205,16,0x65ecff,true);
   e.skill=2.2;break;
  case 'Rimewolf':
   e.bearing=a;e.rush=.44;burst(e.x,e.y,'#85eaff',5);break;
  case 'Tomb Sentinel':
   for(let i=0;i<6;i++)bolt(e,a+i*TAU/6,145,19,0xffbf43);
   break;
  case 'Embalmer':summonAt(e,a,'imp');bolt(e,a,175,17,0x42efca);e.skill=4.4;break;
  case 'Scarab':e.bearing=a+Math.PI/3;e.rush=.28;e.skill=1.9;break;
  case 'Barkbound':
   markZone(p.x,p.y,63,1,23,'roots');break;
  case 'Lantern Wisp':
   bolt(e,a,173,18,0x96ff61);e.bearing=a+Math.PI/2;e.rush=.35;e.skill=2.4;break;
  case 'Thornling':
   for(const i of [-1,0,1])bolt(e,a+i*.45,188,13,0x8ac95e);
   e.skill=3.1;break;
  case 'Basalt Titan':
   for(let i=1;i<=4;i++)markZone(e.x+Math.cos(a)*60*i,e.y+Math.sin(a)*60*i,45,.8+i*.15,28,'magma');
   break;
  case 'Magma Drake':
   for(let i=-2;i<=2;i++)bolt(e,a+i*.23,206,18,0xff5727);
   e.skill=2.7;break;
  case 'Cinderbat':
   e.bearing=a;e.rush=.39;markZone(e.x,e.y,59,.85,19,'magma');e.skill=2.5;break;
 }
}
function realmSpell(e,p,enraged){
 const a=Math.atan2(p.y-e.y,p.x-e.x);
 switch(world.stage){
  case 3:{
   // Alternating orthogonal and diagonal frost crosses centered on the target.
   e.spell=enraged?2.35:3.2;
   const axis=e.phase%2*Math.PI/4;
   markZone(p.x,p.y,56,1.12,29,'ice',true);
   for(let i=0;i<4;i++)for(let j=1;j<=(enraged?4:3);j++){
    const b=axis+i*Math.PI/2;
    markZone(p.x+Math.cos(b)*j*74,p.y+Math.sin(b)*j*74,44,1.12+j*.06,29,'ice',true);
   }
   tone(640,.55,'sine',.04,-300);break;
  }
  case 4:{
   e.spell=enraged?2.45:3.25;
   for(let i=0;i<(enraged?3:2);i++)summonAt(e,a+(i-1)*1.6,'imp');
   for(let i=0;i<6;i++){
    const b=i*TAU/6+e.phase*.3;
    for(const speed of [145,228])bolt(e,b,speed,24,0xffcc47);
   }
   markZone(p.x,p.y,76,1.45,27,'sun',true);
   tone(170,.45,'triangle',.06,80);break;
  }
  case 5:{
   e.spell=enraged?2.35:3.1;
   burst(e.x,e.y,'#aeff94',16);
   const b=e.phase*2.4;
   e.x=e.homeX+Math.cos(b)*155;e.y=e.homeY+Math.sin(b)*155;
   burst(e.x,e.y,'#aeff94',16);
   // One gap in the ring always faces the Hart.
   const gap=Math.atan2(e.y-p.y,e.x-p.x);
   for(let i=1;i<8;i++){
    const angle=gap+TAU*i/8;
    markZone(p.x+Math.cos(angle)*122,p.y+Math.sin(angle)*122,53,1.05,26,'roots',true);
   }
   markZone(p.x,p.y,91,1.42,32,'roots',true);
   if(enraged)summonAt(e,gap,'archer');
   tone(345,.6,'triangle',.05,-210);break;
  }
  case 6:{
   e.spell=enraged?2.5:3.4;
   e.stream=enraged?7:5;e.pulse=0;e.bearing=a;
   for(const hero of world.players)if(hero.hp>0){
    for(let i=0;i<(enraged?5:3);i++){
     const b=i*2.4+e.phase;
     markZone(hero.x+Math.cos(b)*i*49,hero.y+Math.sin(b)*i*49,74,1.12+i*.27,32,'magma',true);
    }
   }
   tone(93,.5,'sawtooth',.05,-49);break;
  }
 }
}
function walkable(w,x,y,r=14){for(const [dx,dy] of [[-r,-r],[r,-r],[-r,r],[r,r]]){const gx=Math.floor((x+dx)/TILE),gy=Math.floor((y+dy)/TILE);if(!w.grid[gy]?.[gx])return false;}return true;}
function move(e,dx,dy,w){const free=(x,y)=>walkable(w,x,y)&&!(w.barrels||[]).some(b=>b.hp>0&&Math.hypot(x-b.x,y-b.y)<31);if(free(e.x+dx,e.y))e.x+=dx;if(free(e.x,e.y+dy))e.y+=dy;}
function point(x,y,z=0){if(render3d?.loaded)return render3d.project(x,y,z);return {x:W*(mode==='menu'?.70:.5)+((x-camera.x)-(y-camera.y))*.866*screenScale+viewOffset.x,y:H*(mode==='menu'?.49:.52)+((x-camera.x)+(y-camera.y))*.5*screenScale-z*screenScale+viewOffset.y};}
function unproject(x,y){if(render3d?.loaded)return render3d.unproject(x,y);let a=(x-W*.5-viewOffset.x)/(.866*screenScale),b=(y-H*.52-viewOffset.y)/(.5*screenScale);return{x:camera.x+(a+b)/2,y:camera.y+(b-a)/2};}
function poly(points,fill,stroke){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7;ctx.stroke();}}
function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fill();}
function box(x,y,size,height,top,side){const a=point(x,y,height),b=point(x+size,y,height),c=point(x+size,y+size,height),d=point(x,y+size,height),bb=point(x+size,y),cc=point(x+size,y+size),dd=point(x,y+size);poly([b,c,cc,bb],side);poly([c,d,dd,cc],side);poly([a,b,c,d],top,'#ffffff0d');}
function glow(p,r,color){const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(p.x-r,p.y-r,r*2,r*2);}
function burst(x,y,color,count=14){for(let i=0;i<count;i++)effects.push({x,y,z:18,dx:rand(-130,130),dy:rand(-130,130),dz:rand(30,150),life:rand(.3,.7),color,size:rand(2,5)});}
function float(x,y,text,color='#e9c58a'){texts.push({x,y,z:60,text,color,life:1.1});}
function toast(t){$('toast').textContent=t;$('toast').classList.add('visible');toastTimer=4;}
function initAudio(){if(!audio){try{audio=new(window.AudioContext||window.webkitAudioContext)();}catch{}}if(audio?.state==='suspended')audio.resume();}
function tone(freq,duration=.12,type='sine',vol=.04,slide=0){if(!sound||!audio)return;const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq+slide),audio.currentTime+duration);g.gain.setValueAtTime(vol,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);}
function playSound(name){if(name==='wood'){tone(135,.11,'triangle',.075,-95);tone(53,.17,'sawtooth',.03,-25);}if(name==='chest'){tone(180,.17,'triangle',.035,80);setTimeout(()=>playSound('loot'),120);}if(name==='attack')tone(210,.1,'triangle',.045,-130);if(name==='hit')tone(90,.09,'sawtooth',.025,-60);if(name==='loot'){tone(660,.15,'sine',.04);setTimeout(()=>tone(880,.2,'sine',.03),80);}if(name==='magic'){tone(140,.7,'sawtooth',.045,650);tone(75,.9,'sine',.09);}if(name==='hurt')tone(100,.22,'triangle',.065,-70);if(name==='level'){[440,554,660,880].forEach((n,i)=>setTimeout(()=>tone(n,.25,'sine',.04),i*90));}}
function startGame(resume=false){if(!render3d?.loaded)return;const wantsCoop=resume?(read(SAVE)?.players?.length>1):coop;if(wantsCoop){const pad=connectedPads()[0];if(!pad){openModal('<div class="eyebrow">PLAYER 2 NEEDS A CONTROLLER</div><h2>Connect to continue.</h2><p>Connect a controller and press one of its buttons. Your saved run is safe.</p><div class="modal-actions"><button class="primary" id="retry-pad">CHECK CONNECTION</button><button class="secondary" id="back-pad">BACK</button></div>');$('retry-pad').onclick=()=>startGame(resume);$('back-pad').onclick=closeModal;return;}controllerIndex=pad.index;}else controllerIndex=null;initAudio();if(resume){const saved=read(SAVE);if(!validSave(saved)){erase(SAVE);toast('Saved run unavailable. Start a new adventure.');return;}world=hydrateWorld(saved);selectRoute(world.long);coop=world.players.length>1;selected=world.players[0].id;
 if(coop)$('partner').value=world.players[1].id;
 if(profile.unlocked)difficulty=world.plus?'plus':world.hard?'hard':'normal';
 $('partner-row').hidden=!coop;$('coop').setAttribute('aria-pressed',String(coop));}else{world=null;world=makeWorld(0,[makePlayer(selected),...(coop?[makePlayer($('partner').value,1)]:[])],undefined,0,difficulty==='plus',expedition,expedition?0:2,0,expedition,difficulty==='hard');}effects=[];texts=[];mode='playing';setPlaying(true);closeModal();camera.x=world.players[0].x;camera.y=world.players[0].y;mouse.active=false;keys.clear();updateHud();saveRun();if(world.journey&&world.cleared){nextRealm();return;}toast(world.journey||world.trial?arrival(world):resume?locationText(world):'Break three obelisks. Attack a jade rune to reveal a vault.');}
function validSave(w){
 const size=w?.grid?.length;
 if(w?.plus!==undefined&&typeof w.plus!=='boolean')return false;
 if(w?.hard!==undefined&&(typeof w.hard!=='boolean'||w.hard&&w.plus))return false;
 if(w?.long!=null&&typeof w.long!=='boolean')return false;
 if(![33,SIZE].includes(size)||w.floor!=null&&![0,1,2].includes(w.floor))return false;
 if(w.journey!=null&&typeof w.journey!=='boolean')return false;
 if(w.hard&&w.long&&!w.journey)return false;
 if(w.intercepted!=null&&(typeof w.intercepted!=='boolean'||w.intercepted&&(!w.hard||!w.journey||w.floor!==2)))return false;
 if(w.hunts!=null&&(!Number.isInteger(w.hunts)||w.hunts<0||w.hunts>(w.hard&&w.journey?w.stage+Number(!!w.intercepted):0)))return false;
 if(w.intercepted&&(![7,5,6,2].includes(w.part)||!(w.hunts>0)))return false;
 if(w.part===7&&(!w.hard||!w.journey||w.floor!==2||!!w.intercepted!==w.trial?.done))return false;
 if(w.journey&&(!w.long||![0,1].includes(w.way)||!Number.isInteger(w.quests)||w.quests<0||w.quests>21))return false;
 if(w.long===true){
  if(!Number.isInteger(w.stage)||w.stage<0||w.stage>LAST||![0,1,2].includes(w.floor)||w.part!==7&&!(w.journey?pathOrder:[0,1,2]).includes(w.part))return false;
  if(w.part!==2){
   const t=w.trial,info=chapterFor(w);
   if(!t||t.kind!==info.kind||typeof t.done!=='boolean'||w.boss||!Array.isArray(t.sites)||
    t.sites.length!==({ ...tasks,ward:3,runes:4,rescue:4,light:4,hunt:0,duel:0})[t.kind]||
    !t.sites.every(a=>a&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&typeof a.lit==='boolean'&&w.grid[Math.floor(a.y/TILE)]?.[Math.floor(a.x/TILE)]))return false;
   if(w.part>=3){
    if(!Number.isFinite(t.hazard)||!Number.isSafeInteger(t.pulse)||![0,1,2].includes(t.wave))return false;
    if(t.kind==='stand'&&t.wave===1&&!t.sites[t.defending]?.lit)return false;
    if(['carry','relay'].includes(t.kind)&&!t.sites.every((a,i)=>!!a.beacon===(i===t.sites.length-1)))return false;
    if(t.kind==='carry'&&(typeof t.cargo!=='boolean'||![0,1,2,3].includes(t.returned)||t.sites.slice(0,3).filter(a=>a.lit).length!==t.returned+Number(t.cargo)||t.sites[3].lit!==(t.returned===3)))return false;
   }
   if(t.kind==='light'&&!t.sites.every((s,i)=>!!s.beacon===(i===3)))return false;
   if(t.done&&t.sites.some(s=>!s.lit))return false;
  }else if(w.trial)return false;
 }else if(w.trial||w.part!=null&&w.part!==2)return false;
 if(w.zones!=null&&(!Array.isArray(w.zones)||w.zones.length>500||!w.zones.every(z=>z&&Object.hasOwn(spellColors,z.kind)&&[z.x,z.y,z.radius,z.duration,z.left,z.damage].every(Number.isFinite)&&z.duration>0)))return false;
 if(w.finds!=null&&!Array.isArray(w.finds))return false;
 if(w.vault){
  const v=w.vault;
  if(size!==SIZE||!Number.isInteger(v.mid)||v.mid<3||v.mid>31||!Number.isInteger(v.edge)||v.edge<28||v.edge>32||
    !Number.isFinite(v.x)||!Number.isFinite(v.y)||!w.rooms||JSON.stringify(v.room)!==JSON.stringify(v.east?[35,v.mid-3,6,7]:[v.mid-3,35,6,7]))return false;
 }
 const finite=Number.isFinite,position=o=>o&&finite(o.x)&&finite(o.y)&&o.x>=0&&o.y>=0&&o.x<=SIZE*TILE&&o.y<=SIZE*TILE;
 return !!(w?.version===1&&!w.finished&&Number.isInteger(w.stage)&&w.stage>=0&&w.stage<=LAST&&(!w.rooms||(Array.isArray(w.rooms)&&w.rooms.length<=20&&w.rooms.every(r=>Array.isArray(r)&&r.length===4&&r.every(n=>Number.isInteger(n)&&n>0&&n<SIZE))))&&finite(w.seed)&&finite(w.score)&&Number.isSafeInteger(w.gold)&&w.gold>=0&&finite(w.keys)&&Array.isArray(w.grid)&&w.grid.length===size&&w.grid.every(r=>Array.isArray(r)&&r.length===size&&r.every(v=>v===0||v===1))&&Array.isArray(w.players)&&w.players.length>=1&&w.players.length<=2&&w.players.every((p,i)=>position(p)&&Object.hasOwn(CLASSES,p.id)&&p.index===i&&['hp','maxHp','speed','damage','rate','range','level','xp','nextXp','potions','attack','magic','dash','dashing','invuln','dx','dy'].every(k=>finite(p[k]))&&p.maxHp>0&&p.rate>0)&&['enemies','spawners','pickups','chests','projectiles','decor'].every(k=>Array.isArray(w[k])&&w[k].length<5000&&w[k].every(position))&&Array.isArray(w.seen)&&w.seen.length===size&&w.seen.every(r=>Array.isArray(r)&&r.length===size)&&position(w.exit)&&(!w.boss||position(w.boss))&&(!w.barrels||(Array.isArray(w.barrels)&&w.barrels.length<1000&&w.barrels.every(b=>position(b)&&finite(b.hp)))));
}
let saveFailed=false;
function saveRun(){
 flushProfile();
 if(!world||world.finished||!world.players.some(p=>p.hp>0))return true;
 const saved=write(SAVE,world)&&!profileDirty;
 if(!saved&&!saveFailed)toast('Save unavailable · Keep the game open and retry from Pause.');
 saveFailed=!saved;
 $('save-warning').hidden=saved;
 return saved;
}
function setPlaying(on){document.body.classList.toggle('playing',on);for(const id of ['menu','scene-caption','menu-footer'])$(id).hidden=on;$('hud').hidden=!on;}
function showMenu(){
 if(mode==='paused'&&!saveRun()){
  $('quit-btn').textContent='SAVE FAILED · RETRY';
  $('recover-save').hidden=false;
  return;
 }
 if(mode!=='paused')saveRun();
 mode='menu';setPlaying(false);closeModal();keys.clear();mouse.down=false;renderMenu();}
function renderMenu(){
 refreshDifficulty();selectRoute(expedition);
 const c=loadout(selected),trait=talents[selected];
 $('forge').textContent='⚒  FORGE  ·  '+profile.gold.toLocaleString()+' G';
 if(demo)demo.players[0]={...makePlayer(selected),x:16*TILE,y:16*TILE};
 $('scene-caption').innerHTML=`<span>MASTERY ${campaign.rank(profile.heroes[selected].xp)}　 /　 ${c.role}</span><h2>${c.name}</h2><p>${c.hp} HP　◆　${c.damage} DAMAGE　◆　${['Double axe','Longbow','Crystal staff','Sword & shield'][Object.keys(CLASSES).indexOf(selected)].toUpperCase()}</p><div class="talent" style="--hero:${c.color}"><b>${trait.name}</b> ${trait.tip}</div>`;
 $('classes').innerHTML=Object.entries(CLASSES).map(([id,c])=>`<button class="class-card ${selected===id?'selected':''}" data-class="${id}" title="${talents[id].tip}" aria-pressed="${selected===id}">${portrait(id)}<strong>${c.name}</strong><small>${c.role}</small></button>`).join('');document.querySelectorAll('[data-class]').forEach(b=>b.onclick=()=>{selected=b.dataset.class;renderMenu();});const saved=read(SAVE);
 $('continue').hidden=!validSave(saved);
 if(!$('continue').hidden){
  const floor=saved.stage*3+(saved.floor??2)+1;
  $('continue').textContent='↳ RESUME '+(saved.plus||saved.hard?modeName(saved).toUpperCase()+' ':'')+(saved.long?'CAMPAIGN':'ARCADE')+' · FLOOR '+floor+(saved.long?' · '+areaLabel(saved).toUpperCase():'');
 }
 $('export-save').hidden=$('continue').hidden||!!window.EmberfallDesktop;const best=read(BEST);$('record').textContent=best?`PERSONAL BEST / ${Number(best.score||0).toLocaleString()} POINTS`:'YOUR LEGEND STARTS HERE';}
function openModal(html,focusFirst=true){const panel=$('modal-content');panel.innerHTML=html;$('modal').hidden=false;keys.clear();mouse.down=false;panel.tabIndex=-1;setTimeout(()=>{if(!$('modal').hidden)(focusFirst?panel.querySelector('button'):panel)?.focus();},0);}
function closeModal(){$('modal').hidden=true;keys.clear();mouse.down=false;}
function clock(seconds){
 const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60;
 const prefix=hours?hours+':'+String(minutes).padStart(2,'0'):String(minutes);
 return prefix+':'+String(Math.floor(seconds%60)).padStart(2,'0');
}
const huntCount=w=>w.hard&&w.journey?' · Hunts '+w.hunts+'/7':'';
function runReport(detail=false){
 return '<div class="party-report">'+world.players.map(p=>{
  const talent=talents[p.id],hero=CLASSES[p.id];
  return `<section style="--hero:${hero.color}"><strong>P${p.index+1} · ${hero.name}</strong> <b>${talent.name}</b>
   ${detail?'<p>'+talent.tip+'</p>':''}
   <div><span>${talent.stat} <b>${p.triggers}</b></span><span>Slain <b>${p.kills}</b></span><span>Casts <b>${p.casts}</b></span><span>HP lost <b>${Math.round(p.taken)}</b></span></div></section>`;
 }).join('')+'</div>';
}
function pause(){
 if(mode==='playing'){
  mode='paused';
  saveRun();
  const recovery=window.EmberfallDesktop?.native
   ? '<p>Use Game → Export Saved Run to keep a copy before closing.</p>'
   : '<button class="secondary" id="backup">DOWNLOAD RUN</button><p>Restore this file in the Mac app via Game → Import Saved Run. Permanent Forge progress stays on this device.</p>';
  openModal('<div class="eyebrow">TAKE A BREATH, HERO</div><h2>The darkness can wait.</h2><p>'+locationText(world)+' · '+(world.vault?.open?'Vault discovered':'Vault undiscovered')+(world.trial&&!world.trial.done?'<br>'+arrival(world):'')+(world.journey?'<br>Quests completed · '+world.quests+'/21'+huntCount(world)+(world.part===6||world.part===7?'<br>'+chapterFor(world).story:''):'')+'<br>Active time · '+clock(world.elapsed)+' this run · '+clock(world.elapsed-world.floorStart)+' this floor<br>'+(saveFailed?'Save failed. Keep the game open and retry.':'Your run is saved on this device.')+'</p>'+runReport(true)+'<div class="modal-actions"><button class="primary" id="resume-btn">RETURN TO THE REALMS</button><button class="secondary" id="quit-btn">SAVE & MAIN MENU</button></div><div id="recover-save" '+(saveFailed?'':'hidden')+'>'+recovery+'</div>');
  $('resume-btn').onclick=resumePlay;
  $('quit-btn').onclick=showMenu;
  if($('backup'))$('backup').onclick=$('export-save').onclick;
 }else if(mode==='paused')resumePlay();
}
function help(){
 if(!['playing','menu'].includes(mode)||!$('modal').hidden)return;
 const previous=mode;
 if(mode==='playing')mode='help';
 const pages={
  Controls:`<table class="control-table"><tr><th>ACTION</th><th>PLAYER 1</th><th>PLAYER 2</th></tr><tr><td>Move</td><td>Arrow keys (or WASD)</td><td>Controller left stick</td></tr><tr><td>Attack (hold)</td><td>Space / J / left click</td><td>A / right trigger</td></tr><tr><td>Magic potion</td><td>E / K</td><td>X</td></tr><tr><td>Dash</td><td>Shift / L</td><td>B</td></tr><tr><td>Pause</td><td>Escape / P</td><td>Start</td></tr></table>
   <p>Hold attack to aim automatically. Aim manually with the mouse while firing or with the right stick. Dash out of colored circles before they fill, even when chilled. Magic grants 0.7s of protection and has a 1.65s cooldown.</p>
   <p><b>Co-op</b> · Connect a controller and press a button before joining. Stay together and stand near a fallen ally for three seconds to revive them. Both heroes earn blessing XP from kills.</p>`,
  Heroes:Object.entries(talents).map(([id,t])=>`<div class="guide-hero" style="--hero:${CLASSES[id].color}">${portrait(id)}<div><strong>${CLASSES[id].name}</strong> · ${t.name}<p>${t.tip}</p></div></div>`).join(''),
  Journey:`<p><b>Campaign</b> · Choose the low road for recovery or the high road for gear. Clear the ordeal and choose a side quest or head to the finale. Arcade takes you straight to each floor’s finale.</p>
   <p><b>Follow the map</b> · Blue marks objectives, red marks enemies to defeat, purple marks obelisks. Clear the seals to break the boss shield. Leave by the gold diamond.</p>
   <p><b>Hard</b> · Beat the last boss to unlock Hard and New Game Plus. In Hard, dodge the blasts left by fallen captains. Hunt each lieutenant before the ordeal or fight them when the boss reaches half health. Hard Arcade always sends the lieutenant.</p>`,
  Loot:`<p><b>Explore</b> · Walk over supplies and approach chests with a key. Break wooden barrels for loot. Attack a jade rune to reveal a secret room. Gold and keys are shared.</p>
   <p><b>Grow stronger</b> · Confirm your blessing with a click or Tab and Enter. Space never chooses an upgrade. Blessings last one run. Cyan and gold relics equip permanently for the whole party.</p>
   <p><b>Forge</b> · Each class keeps mastery and unlocks new tiers by defeating bosses. Spend gold between Campaign realms or before a new run. The final tier requires the Abyssal Sovereign.</p>`
 };
 openModal(`<div class="eyebrow">WRATHKEEPERS</div><h2>Field guide</h2><div class="guide-nav">${Object.keys(pages).map(name=>`<button id="guide-${name}">${name}</button>`).join('')}</div>
  <div id="guide-page"></div><button class="primary" id="close-help">BACK</button>`,false);
 function page(name){
  for(const key of Object.keys(pages))$('guide-'+key).setAttribute('aria-pressed',String(key===name));
  $('guide-page').innerHTML=pages[name];
 }
 for(const name of Object.keys(pages))$('guide-'+name).onclick=()=>page(name);
 page('Controls');
 $('close-help').onclick=()=>{mode=previous;closeModal();if(mode==='menu')$('help').focus();};
}
function hit(target,damage,p){if(target.hp<=0)return;if((target.type==='boss'||target.champion)&&world.spawners.some(s=>s.hp>0)){float(target.x,target.y,'SHIELDED','#b0a2e3');return;}target.hp-=damage;target.hit=.16;burst(target.x,target.y,target.type==='boss'?'#f3a068':'#c8a477',5);float(target.x,target.y,Math.round(damage).toString());playSound('hit');if(target.hp<=0){dropLoot(target,target.type==='boss'?'boss':target.elite?'elite':'monster');
 if(p.gear?.charm&&p.hp>0)p.hp=Math.min(p.maxHp,p.hp+3);
 if(target.echo)splitEcho(target);
 if(world.hard&&target.elite){
  const kind=['roots','sun','magma','ice','sun','roots','magma'][world.stage];
  markZone(target.x,target.y,98,1.35,18+world.stage*2,kind);
 }
 if(target.elite){reward(0,25);if(target.lieutenant&&!world.trial&&world.boss?.hp<=0)toast('Lieutenant fallen · Follow the gold diamond');if(!world.trial&&!target.lieutenant)toast(remaining(world).length?'Captain fallen. Hunt the remaining red markers.':'Captains defeated. The gate is open.');}
 if(target.type==='boss'){
  // A killing blow can cross the half-health threshold between spell ticks.
  callLieutenant(target);
  for(const hero of world.players){
   const h=profile.heroes[hero.id];
   h.cleared=Math.max(h.cleared,world.stage+1);
  }
  world.zones=world.zones.filter(z=>!z.boss);const gold=(world.stage+1)*100;reward(0,gold);toast(bossName()+' defeated. +'+(world.plus?gold*2:gold)+' gold. '+(remaining(world).length?'Slay the lieutenant.':'Follow the gold diamond.'));}world.score+=target.type==='boss'?5000:target.type==='brute'?125:75;world.kills++;p.kills++;gainXp(p,target.type==='boss'?500:target.type==='brute'?35:20);burst(target.x,target.y,'#e8b25f',17);if(Math.random()<.48)world.pickups.push({x:target.x,y:target.y,type:Math.random()<.17?'food':'gold'});}}
function hitSpawner(s,damage,p){if(s.hp<=0)return;s.hp-=damage;burst(s.x,s.y,'#b4a1e4',5);if(s.hp<=0){reward(0,25);float(s.x,s.y,world.plus?'+50 GOLD':'+25 GOLD');world.score+=600;gainXp(p,90);burst(s.x,s.y,'#dbacf9',35);world.pickups.push({x:s.x+25,y:s.y,type:'potion'},{x:s.x-25,y:s.y,type:'food'});playSound('magic');shake=8;const n=world.spawners.filter(o=>o.hp>0).length;toast(world.part>=3?missionGoal(world):world.trial?(n?'One pylon left.':'Shield broken. Hunt the champion!'):n?`${3-n} / 3 obelisks destroyed. Keep going.`:world.boss?.hp>0?bossName()+' is vulnerable. Hunt the red marker!':'The realm gate is open. Follow the gold diamond on your map.');}}
function gainXp(p,xp){
 // Both local players earn blessings even if one gets all the last hits.
 if(world.long){
  const factor=world.journey ? (world.part>=3 ? .14 : world.trial ? .17 : .27) : (world.trial ? .33 : .52);
  xp=Math.max(1,Math.round(xp*factor));
 }
 if(world.players.length===1)p.xp+=xp;
 else for(const hero of world.players)hero.xp+=Math.round(xp*.75);
 reward(xp,0);
}
function powerBonus(p){
 if(!world.journey)return 20;
 return p.powerPicks>=8?8:p.powerPicks>=4?12:20;
}
function chooseBlessing(p){
 if(!p.pendingBlessing){p.xp-=p.nextXp;p.level++;p.nextXp=campaign.blessingXp(p.level);p.hp=Math.min(p.maxHp,p.hp+45);p.pendingBlessing=true;}
 mode='upgrade';upgradeChoice={player:p,selected:null,opened:performance.now()};playSound('level');
 openModal(`<div class="eyebrow">${CLASSES[p.id].name.toUpperCase()} / LEVEL ${p.level}</div><h2>A little more legendary.</h2><p>Choose a blessing for player ${p.index+1}. Restored 45 health.</p><div class="blessing-options" role="group" aria-label="Choose a blessing"><button class="upgrade" data-up="power" aria-pressed="false"><strong>Ember-touched</strong><small>Deal ${powerBonus(p)}% more damage with every attack.</small></button><button class="upgrade" data-up="vitality" aria-pressed="false"><strong>Heart of the mountain</strong><small>Gain 50 maximum health and restore 75 health.</small></button><button class="upgrade" data-up="haste" aria-pressed="false"><strong>Storm's cadence</strong><small>Attack 15% faster and gain one magic potion.</small></button></div><p class="upgrade-hint">Select a blessing, then confirm. Use the mouse or Tab and Enter. Space never selects an upgrade.</p><button class="primary" id="confirm-blessing" disabled>CONFIRM BLESSING</button>`,false);
 document.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{
  if(mode!=='upgrade'||performance.now()-upgradeChoice.opened<400)return;
  upgradeChoice.selected=b.dataset.up;document.querySelectorAll('[data-up]').forEach(o=>{const selected=o===b;o.classList.toggle('chosen',selected);o.setAttribute('aria-pressed',String(selected));});$('confirm-blessing').disabled=false;
 });
 $('confirm-blessing').onclick=confirmBlessing;saveRun();
}
function confirmBlessing(){
 if(mode!=='upgrade'||!upgradeChoice?.selected)return;
 const {player:p,selected}=upgradeChoice;
 if(selected==='power'){
  p.damage*=1+powerBonus(p)/100;
  p.powerPicks=(p.powerPicks||0)+1;
 }
 if(selected==='vitality'){p.maxHp+=50;p.hp=Math.min(p.maxHp,p.hp+75);}
 if(selected==='haste'){p.rate=Math.max(.09,p.rate*.85);p.potions++;}
 p.pendingBlessing=false;upgradeChoice=null;mode='playing';closeModal();saveRun();updateHud();
}
// Attack keys can never activate the perk dialog, including the key-up of a held attack.
for(const type of ['keydown','keyup'])addEventListener(type,e=>{
 if(!$('modal').hidden&&$('close-difficulty')){
  if(e.code==='Escape'&&type==='keydown'){e.stopImmediatePropagation();closeDifficulty();}
  return;
 }
 if(!$('modal').hidden&&$('leave-forge')){
  if(e.code==='Space'||(e.code==='Enter'&&e.repeat)){e.preventDefault();e.stopImmediatePropagation();}
  if(e.code==='Escape'&&type==='keydown')$('leave-forge').click();
  return;
 }
 if(['transition','victory','dead','paused'].includes(mode)&&e.code==='Space'){e.preventDefault();e.stopImmediatePropagation();return;}
 if(mode!=='upgrade')return;
 if(e.code==='Space'){e.preventDefault();e.stopImmediatePropagation();keys.delete(e.code);return;}
 if(e.code==='Enter'&&type==='keydown'){
  if(e.repeat){e.preventDefault();e.stopImmediatePropagation();return;}
  if(upgradeChoice?.selected){e.preventDefault();e.stopImmediatePropagation();confirmBlessing();}
 }
},true);

const guarding=p=>[world.boss,...world.enemies].some(e=>e?.hp>0&&dist(e,p)<192);
function hurt(p,dmg){
 if(p.invuln>0||p.hp<=0)return;
 if(p.id==='arcanist'&&p.ward<=0){
  p.triggers++;p.ward=WARD_TIME;p.invuln=.45;p.chill=0;
  float(p.x,p.y,'WARD','#d4bcff');burst(p.x,p.y,'#b393ff',14);return;
 }
 // Guard applies while a live enemy is within fighting distance.
 if(p.id==='warden'&&guarding(p))dmg=Math.round(dmg*.80);
 dmg=world.plus?Math.ceil(dmg*1.45):Math.round(dmg*combat(world).damage);
 p.taken+=Math.min(p.hp,dmg);p.hp=Math.max(0,p.hp-dmg);p.invuln=p.id==='warden'?.78:.65;shake=5;playSound('hurt');float(p.x,p.y,'−'+Math.round(dmg),'#ff8a76');if(p.hp===0){burst(p.x,p.y,CLASSES[p.id].color,30);toast(world.players.length>1?'Hero down! Stand beside your ally for 3 seconds to revive.':'Your flame fades…');}}
function aim(p){if(p.index===0&&mouse.down&&mouse.active){const q=unproject(mouse.x,mouse.y);return Math.atan2(q.y-p.y,q.x-p.x);}const targets=[...world.enemies.filter(e=>e.hp>0&&(!e.champion||world.spawners.every(s=>s.hp<=0))),...world.spawners.filter(s=>s.hp>0),...(world.boss?.hp>0&&world.spawners.every(s=>s.hp<=0)?[world.boss]:[])].filter(e=>dist(p,e)<p.range&&lineOfSight(p,e)).sort((a,b)=>dist(p,a)-dist(p,b));if(world.vault&&!world.vault.open&&dist(p,world.vault)<(targets.length?150:p.range)&&lineOfSight(p,world.vault))targets.unshift(world.vault);
 const barrel=!targets.length?world.barrels.filter(b=>b.hp>0&&dist(p,b)<p.range&&lineOfSight(p,b)).sort((a,b)=>dist(p,a)-dist(p,b))[0]:null;const target=targets[0]||barrel;return target?Math.atan2(target.y-p.y,target.x-p.x):Math.atan2(p.dy,p.dx);}
function lineOfSight(a,b){const n=Math.ceil(dist(a,b)/24);for(let i=1;i<n;i++)if(!walkable(world,a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,1))return false;return true;}
function attack(p,angle){
 if(p.attack>0)return;
 p.attack=p.rate;const a=angle??aim(p);p.dx=Math.cos(a);p.dy=Math.sin(a);
 p.shots=(p.shots||0)+1;
 const legendary=p.gear?.legend,critical=legendary&&p.id==='valkyrie'&&p.shots%3===0;
 for(const offset of legendary&&p.id==='ranger'?[-.18,0,.18]:[0]){
  const x=Math.cos(a+offset),y=Math.sin(a+offset);
  world.projectiles.push({x:p.x+x*17,y:p.y+y*17,dx:x*560,dy:y*560,life:p.range/560,main:!offset,originX:p.x,originY:p.y,damage:p.damage*(critical?3:offset?.28:1),owner:p.index,type:CLASSES[p.id].weapon,enemy:false,legendary});
 }
 playSound('attack');burst(p.x+p.dx*18,p.y+p.dy*18,legendary?'#ffc85a':CLASSES[p.id].color,3);
}
function magic(p){if(p.magic>0||!p.potions)return;p.casts++;p.potions--;p.magic=1.65;if(p.id==='arcanist')p.ward=Math.max(0,p.ward-2);if(world.vault&&!world.vault.open&&dist(p,world.vault)<250&&lineOfSight(p,world.vault))breakSeal();p.invuln=Math.max(p.invuln,.7);playSound('magic');shake=12;effects.push({x:p.x,y:p.y,z:5,ring:true,radius:0,life:.65,color:CLASSES[p.id].color});for(const e of [...world.enemies,...(world.boss?[world.boss]:[])])if(dist(p,e)<340)hit(e,p.damage*(e.type==='boss'?2:e.elite?3:4.5),p);for(const s of world.spawners)if(dist(p,s)<340)hitSpawner(s,p.damage*3,p);for(const b of world.barrels)if(b.hp>0&&dist(p,b)<340)hitBarrel(b,p.damage*3);world.projectiles=world.projectiles.filter(b=>!b.enemy||dist(p,b)>340);burst(p.x,p.y,CLASSES[p.id].color,45);}
function controls(p,dt){let sx=0,sy=0,fire=false,cast=false,dash=false,angle=null;
 if(p.index===0){sx=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));sy=Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW'));fire=keys.has('Space')||keys.has('KeyJ')||mouse.down;cast=keys.has('KeyE')||keys.has('KeyK');dash=keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('KeyL');}
 const pad=world.players.length>1?(p.index===1?assignedPad():null):(p.index===0?connectedPads()[0]:null);
 if(pad){if(Math.hypot(pad.axes[0],pad.axes[1])>.18){sx=pad.axes[0];sy=pad.axes[1];}fire ||= pad.buttons[0]?.pressed||pad.buttons[7]?.pressed;cast ||=pad.buttons[2]?.pressed;dash ||=pad.buttons[1]?.pressed;if(Math.hypot(pad.axes[2]||0,pad.axes[3]||0)>.25){const ax=pad.axes[2],ay=pad.axes[3];angle=Math.atan2(ay-ax,ay+ax);}}
 const length=Math.hypot(sx,sy);let dx=0,dy=0;if(length>.1){dx=(sx+sy)/Math.SQRT2/Math.max(1,length);dy=(sy-sx)/Math.SQRT2/Math.max(1,length);p.dx=dx;p.dy=dy;}
 if(dash)dashHero(p);
 if(p.chill>0){dx*=.63;dy*=.63;}const old={x:p.x,y:p.y};if(p.dashing>0){move(p,p.dx*p.speed*3.2*dt,p.dy*p.speed*3.2*dt,world);if(Math.random()<.7)burst(p.x,p.y,CLASSES[p.id].color,1);}else move(p,dx*p.speed*dt,dy*p.speed*dt,world);
 const other=world.players.find(q=>q!==p&&q.hp>0);if(other&&dist(p,other)>Math.max(330,Math.min(620,W/screenScale*.58))&&dist(p,other)>dist(old,other)){p.x=old.x;p.y=old.y;}
 if(fire)attack(p,angle);if(cast)magic(p);
}
function callLieutenant(e){
 if(!world.hard||world.intercepted||e.called)return;
 e.called=true;
 lieutenant(world,{x:e.homeX,y:e.homeY},false);
}
function bossSpell(e,p,dt){
 const enraged=e.hp<=e.maxHp/2;
 if(enraged)callLieutenant(e);
 if(e.warning){
  const mark=e.warning;
  mark.left-=dt;
  if(mark.left<=0){
   for(const hero of world.players)if(dist(hero,mark)<mark.radius)hurt(hero,21);
   burst(mark.x,mark.y,'#8ee39c',32);shake=8;e.warning=null;
   if(enraged&&world.enemies.length<35)world.enemies.push(scaleEnemy(enemy(mark.x,mark.y,0,'imp'),world));
  }
 }
 if(e.stream>0){
  e.pulse-=dt;
  if(e.pulse<=0){
   for(let i=0;i<4;i++)bolt(e,e.bearing+i*TAU/4,194,23,0xff421f);
   e.stream--;e.pulse=.21;e.bearing+=.23;
  }
 }
 e.spell-=dt*combat(world).tempo;
 if(e.spell>0)return;
 const shoot=(a,speed,damage,tint)=>world.projectiles.push({x:e.x,y:e.y,dx:Math.cos(a)*speed,dy:Math.sin(a)*speed,life:3,damage,type:'fire',enemy:true,tint});
 e.phase++;
 if(world.stage>=3){realmSpell(e,p,enraged);return;}
 if(world.stage===0){
  e.spell=enraged?2:3;
  e.warning={x:p.x,y:p.y,radius:enraged?108:88,left:1.05};
  tone(125,.65,'triangle',.06,165);
 }else if(world.stage===1){
  e.spell=enraged?1.7:2.5;
  burst(e.x,e.y,'#bf93ff',20);
  const [dx,dy]=[[0,-2],[2,0],[0,1],[-2,0]][e.phase%4];
  e.x=e.homeX+dx*TILE;e.y=e.homeY+dy*TILE;
  burst(e.x,e.y,'#d0abff',24);
  const aim=Math.atan2(p.y-e.y,p.x-e.x),fan=enraged?3:2;
  for(let i=-fan;i<=fan;i++)shoot(aim+i*.23,215,15,0xbb70ff);
  tone(540,.34,'sine',.05,-230);
 }else{
  e.spell=enraged?1.8:2.8;
  const count=enraged?16:12;
  for(let i=0;i<count;i++)shoot(TAU*i/count+e.phase*.24,165,22,0xff7849);
  effects.push({x:e.x,y:e.y,z:5,ring:true,radius:0,life:.6,color:'#f17c4e'});
  tone(70,.5,'sawtooth',.04,-40);
 }
}
function drawThorns(mark){
 const ring=radius=>Array.from({length:48},(_,i)=>point(mark.x+radius*Math.cos(i*TAU/48),mark.y+radius*Math.sin(i*TAU/48),4));
 poly(ring(mark.radius),'#cb402945','#ffcf8b');
 poly(ring(mark.radius*(1-mark.left/1.05)),'#fb542782','#fff2d0');
}
let padPause=false;
function update(dt){
 if(mode!=='playing')return;
 for(const barrel of world.barrels)barrel.hit=Math.max(0,(barrel.hit||0)-dt);world.elapsed+=dt;saveTimer+=dt;hudTimer+=dt;toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('visible');
 advanceZones(dt);
 if(world.part>=3)districtHazards(world,dt);
 const alive=world.players.filter(p=>p.hp>0);if(!alive.length){finish(false);return;}
 for(const p of world.players){p.chill=Math.max(0,(p.chill||0)-dt);for(const k of ['attack','magic','dash','dashing','invuln','ward','riposte','flash'])p[k]=Math.max(0,p[k]-dt);if(p.hp>0)controls(p,dt);else{const near=alive.find(q=>dist(q,p)<85);p.revive=near?p.revive+dt:0;if(p.revive>=3){p.hp=p.maxHp*.4;p.invuln=3;p.revive=0;toast(`${CLASSES[p.id].name} returns to the fight!`);}}}
 if(mode!=='playing')return;
 const tuning=tuningFor(world);
 for(const s of world.spawners){
  if(s.hp<=0||s.remaining<=0||!alive.some(p=>dist(p,s)<530))continue;
  s.timer-=dt*combat(world).tempo;
  if(s.timer>0||world.enemies.length>=62)continue;
  s.timer=tuning.interval;
  const a=rand(0,TAU),x=s.x+Math.cos(a)*56,y=s.y+Math.sin(a)*56;
  if(!walkable(world,x,y)||alive.some(p=>dist(p,{x,y})<50))continue;
  s.remaining--;
  world.enemies.push(scaleEnemy(enemy(x,y,world.stage,Math.random()<.2?'brute':'imp'),world));
  burst(x,y,'#a18dc8',8);
 }
 const enemies=[...world.enemies,...(world.boss?[world.boss]:[])];
 for(const e of enemies){if(e.hp<=0)continue;e.hit=Math.max(0,e.hit-dt);const p=alive.reduce((a,b)=>dist(a,e)<dist(b,e)?a:b);const d=dist(e,p);e.active=d<660;if(!e.active)continue;e.attack-=dt;const a=Math.atan2(p.y-e.y,p.x-e.x);const isBoss=e.type==='boss';if(e.species)e.facing=Math.atan2(p.x-e.x,p.y-e.y);if((isBoss||e.champion)&&world.spawners.some(s=>s.hp>0)){e.hp=Math.min(e.maxHp,e.hp+dt*300);continue;}
 if(e.species&&!isBoss)realmAttack(e,p,d,a,dt);
 if(!(e.rush>0)&&!(isBoss&&(world.stage===1||world.stage===5))&&d>(e.type==='archer'?230:isBoss?70:35)){// Try a tangent when a wall blocks the direct route.
 const ox=e.x,oy=e.y;move(e,Math.cos(a)*e.speed*dt,Math.sin(a)*e.speed*dt,world);if(Math.hypot(e.x-ox,e.y-oy)<1)move(e,Math.cos(a+Math.PI/2)*e.speed*dt,Math.sin(a+Math.PI/2)*e.speed*dt,world);}
 if(d<(isBoss?90:45)&&e.attack<=0){hurt(p,isBoss?22+world.stage*2:e.type==='brute'?15+world.stage:10+world.stage*2);e.attack=isBoss?1:.9;}
 if(!e.species&&e.type==='archer'&&d<440&&e.attack<=0&&lineOfSight(e,p)){e.attack=2;world.projectiles.push({x:e.x,y:e.y,dx:Math.cos(a)*210,dy:Math.sin(a)*210,life:2.4,damage:12+world.stage*3,type:'fire',enemy:true});}
 if(e.elite)eliteAttack(e,p,dt);if(isBoss)bossSpell(e,p,dt);
 }
 // Avoid swarms collapsing into one unreadable sprite.
 for(let i=0;i<world.enemies.length;i++){const a=world.enemies[i];if(a.hp<=0||!a.active)continue;for(let j=i+1;j<world.enemies.length;j++){const b=world.enemies[j];if(b.hp<=0)continue;const d=dist(a,b);if(d>0&&d<26){const push=(26-d)*dt*2;move(a,(a.x-b.x)/d*push,(a.y-b.y)/d*push,world);move(b,(b.x-a.x)/d*push,(b.y-a.y)/d*push,world);}}}
 for(const b of world.projectiles){b.life-=dt;const steps=Math.ceil(Math.hypot(b.dx,b.dy)*dt/12);for(let i=0;i<steps&&b.life>0;i++){b.x+=b.dx*dt/steps;b.y+=b.dy*dt/steps;if(!walkable(world,b.x,b.y,3)){b.life=0;break;}if(b.enemy){for(const p of alive)if(dist(b,p)<20){if(b.chill)freeze(p);hurt(p,b.damage);b.life=0;break;}}else{const p=world.players[b.owner];const e=enemies.find(e=>e.hp>0&&dist(b,e)<(e.type==='boss'?46:e.type==='brute'?26:20));if(e){if((e.type==='boss'||e.champion)&&world.spawners.some(s=>s.hp>0)){float(e.x,e.y,'SHIELDED','#b0a2e3');}else weaponHit(p,e,b);b.life=0;}else{const s=world.spawners.find(s=>s.hp>0&&dist(b,s)<30);if(s){hitSpawner(s,b.damage,p);b.life=0;}else{if(world.vault&&!world.vault.open&&dist(b,world.vault)<33){b.life=0;breakSeal();break;}
 const barrel=world.barrels.find(o=>o.hp>0&&dist(b,o)<23);if(barrel){hitBarrel(barrel,b.damage);b.life=0;}}}}}}
 world.projectiles=world.projectiles.filter(b=>b.life>0);world.enemies=world.enemies.filter(e=>e.hp>0);
 for(const p of alive){if(p.hp<=0)continue;for(const item of world.pickups){if(item.taken||dist(item,p)>36)continue;if(item.type==='food'&&p.hp>=p.maxHp)continue;if(world.long&&item.type==='potion'&&p.potions>=9)continue;item.taken=true;playSound('loot');if(item.type==='relic')equip(item);if(item.type==='gold'){reward(0,10);world.score+=50;float(p.x,p.y,world.plus?'+20 GOLD':'+10 GOLD');}if(item.type==='food'){const amount=combat(world).food;p.hp=Math.min(p.maxHp,p.hp+amount);float(p.x,p.y,'+'+amount+' HEALTH','#a9d694');}if(item.type==='key'){world.keys++;float(p.x,p.y,'+1 KEY');}if(item.type==='potion'){p.potions++;float(p.x,p.y,'+1 MAGIC','#bc9fea');}}
 for(const chest of world.chests)if(!chest.open&&dist(p,chest)<48){if(chest.vault||world.keys>0){if(!chest.vault)world.keys--;chest.open=true;dropLoot(chest,chest.vault?'vault':'chest');reward(0,75);world.score+=350;gainXp(p,35);world.pickups.push({x:chest.x+32,y:chest.y,type:'potion'});burst(chest.x,chest.y,'#f2c366',20);float(chest.x,chest.y,world.plus?'+150 GOLD':'+75 GOLD');playSound('chest');saveRun();}else if(!chest.warned){chest.warned=true;toast('A key opens this chest. Look for the gold keys on the floor.');}}
 const gx=Math.floor(p.x/TILE),gy=Math.floor(p.y/TILE);for(let y=gy-5;y<=gy+5;y++)for(let x=gx-5;x<=gx+5;x++)if(world.seen[y]?.[x]!==undefined)world.seen[y][x]=true;
 if(p.pendingBlessing||p.xp>=p.nextXp){chooseBlessing(p);return;}}
 world.pickups=world.pickups.filter(i=>!i.taken);
 if(world.part>=3)updateMission(world);else if(world.trial)updateTrial(world);
 if(gateReady(world)&&alive.some(p=>p.hp>0&&dist(p,world.exit)<60)){
  if(world.part===4){
   if(world.way)dropLoot(world.exit,'vault');
   else for(const p of alive){p.hp=Math.min(p.maxHp,p.hp+p.maxHp*.35);p.potions+=2}
  }
  for(const item of world.pickups)if(item.type==='relic'&&!item.taken){equip(item);item.taken=true;}
  if(!world.trial&&world.stage===LAST&&world.floor===2){finish(true);return;}nextRealm();return;
 }
 if(hudTimer>.1){updateHud();hudTimer=0;}if(profileDirty||saveTimer>5){saveRun();saveTimer=0;}
}
function journeyGate(){
 const w=world,fork=w.part===0,offer=w.part===5,advance=w.part===2;
 const stage=w.stage+Number(advance&&w.floor===2),floor=(w.floor+Number(advance))%3;
 const part=w.part===7?5:advance?0:offer?2:pathOrder[pathOrder.indexOf(w.part)+1];
 const header='<div class="eyebrow">'+locationText(w)+' · CLEARED</div>';
 const times='<p class="journey-time">Floor time '+clock(w.elapsed-w.floorStart)+'　 ·　 Run time '+clock(w.elapsed)+'　 ·　 Quests '+w.quests+'/21'+huntCount(w)+'</p>';
 const go=(part,way)=>{
  if(mode!=='transition'||world!==w)return;
  if(stage!==w.stage)for(const p of w.players)campaign.refreshGear(p,CLASSES[p.id],profile.heroes[p.id]);
  world=makeWorld(stage,w.players,w.seed,floor,w.plus,true,part,way,true,w.hard);
  camera.x=w.players[0].x;camera.y=w.players[0].y;effects=[];texts=[];mode='playing';closeModal();updateHud();saveRun();
  toast(arrival(world));
 };
 if(fork){
  const roads=[0,1].map(way=>{
   const a=campaign.mission(stage,floor,3,way),b=campaign.mission(stage,floor,4,way);
   return '<button class="road" id="road-'+way+'"><small>'+(way?'HIGH ROAD · PERIL':'LOW ROAD · REFUGE')+'</small><strong>'+a.name+'</strong><span>'+a.label+' → '+b.label+'</span><p>'+a.hint+'</p><p>'+(way?b.hazard:'No roaming hazards on this path.')+'</p><b>'+(way?'Guaranteed equipment drop':'Heal 35% and gain 2 potions')+'</b></button>';
  });
  openModal(header+'<h2>Choose your path</h2><div class="roads">'+roads.join('')+'</div><p>Both paths rejoin after two areas. The reward is yours at the crossing.</p>'+times,false);
  for(const way of [0,1])$('road-'+way).onclick=()=>go(3,way);
  return;
 }
 if(offer){
  const q=campaign.mission(stage,floor,6,0);
  openModal(header+'<h2>'+q.name+'</h2><p class="eyebrow">OPTIONAL QUEST · '+q.label.toUpperCase()+'</p><p>'+q.story+' '+q.hint+'</p><p>Earn a relic, '+(w.plus?320:160)+' gold, full healing and two magic potions per surviving hero. Accepting commits the party to this quest.</p>'+times+'<div class="modal-actions"><button class="primary" id="accept-quest">TAKE QUEST ↗</button><button class="secondary" id="next-realm">SKIP TO '+campaign.floors[stage][floor].name.toUpperCase()+'</button></div>',false);
  $('accept-quest').onclick=()=>go(6,w.way);$('next-realm').onclick=()=>go(2,w.way);return;
 }
 if(w.hard&&w.floor===2&&w.part===1){
  const hunt=campaign.hunts[w.stage];
  openModal(header+'<h2>'+hunt.name+'</h2><p class="eyebrow">OPTIONAL HUNT · '+hunt.lieutenant.toUpperCase()+'</p><p>'+hunt.story+' '+hunt.hint+'</p><p>Earn 500 gold and two potions per living hero. If you skip, '+hunt.lieutenant+' joins '+bossName()+' at half health.</p>'+times+
   '<div class="modal-actions"><button class="primary" id="accept-hunt">TAKE HUNT ↗</button><button class="secondary" id="next-realm">SKIP HUNT</button></div>',false);
  $('accept-hunt').onclick=()=>go(7,w.way);$('next-realm').onclick=()=>go(5,w.way);return;
 }
 const smiths=stage!==w.stage?[...new Set(w.players.map(p=>p.id))]:[];
 const forgeLinks=smiths.length?'<p>Apply mastery and gear as you cross · '+profile.gold.toLocaleString()+' gold</p><div class="gate-forge">'+smiths.map(id=>
  '<button class="secondary" id="forge-'+id+'">⚒ FORGE · '+CLASSES[id].name.toUpperCase()+' · RANK '+campaign.rank(profile.heroes[id].xp)+'</button>').join('')+'</div>':'';
 const next={stage,floor,part,way:w.way,journey:true,long:true,trial:part!==2};
 const reward=w.part===7?'Hunt complete · +500 gold · Boss reinforcements stopped.':w.part===4?(w.way?'High road cleared · Equipment collected.':'Low road cleared · 35% healing and two potions.'):
   w.part===6?'Quest complete · Relic collected.':advance?'The crossing restores '+(stage!==w.stage?40:15)+'% health.':'';
 openModal(header+'<h2>'+floorTitle(next)+'</h2><p>'+REALMS[stage].name+' · '+arrival(next)+'</p><p>'+reward+' '+(w.vault?.open?'Vault discovered':'Vault undiscovered')+' · '+w.finds.length+' equipment drops</p>'+times+forgeLinks+
  '<button class="primary" id="next-realm">ENTER '+(advance?'FLOOR '+(stage*3+floor+1):areaLabel(next).toUpperCase())+' ↗</button>',false);
 for(const id of smiths)$('forge-'+id).onclick=()=>forge(null,id,true);
 $('next-realm').onclick=()=>go(part,advance?0:w.way);
}
function arrival(w){
 if(w.trial?.done)return 'Gate open · Follow the gold diamond';
 const info=chapterFor(w);
 if(w.hard&&w.part===2&&w.floor===2&&w.boss?.hp>0)return w.intercepted?'Break the seals. The lieutenant is dead.':'Break the seals. The lieutenant joins at half health.';
 if(!info)return ['Shatter the three obelisks.','Hunt three crimson captains.','Break the seals and defeat the '+campaign.maps[w.stage].boss+'.'][w.floor];
 return info.hint+((w.part>=5||w.part===4&&w.way)?' '+info.hazard:'');
}

function nextRealm(){
 mode='transition';world.cleared=true;saveRun();playSound('level');
 if(world.journey)return journeyGate();
 const advance=world.part===2,cross=advance&&world.floor===2;
 const part=world.long?(world.part+1)%3:2,stage=world.stage+Number(cross),floor=(world.floor+Number(advance))%3;
 const info=campaign.chapter(stage,floor,part);
 const title=info?.name||campaign.floors[stage][floor].name,map=campaign.maps[stage];
 const goal=info?.hint||['Shatter the three obelisks.','Hunt the three crimson captains.','Break three obelisks, then defeat the '+campaign.maps[stage].boss+'.'][floor];
 openModal(`<div class="eyebrow">${locationText(world)} CLEARED</div><h2>${title}</h2>
 <p>${REALMS[stage].name} · ${goal} ${info?'':floor===2&&map.hint?map.hint:floor===0&&map.roster?'Watch for '+map.roster.join(', ')+'.':''} The gate restores ${!advance?8:cross?40:15}% health and revives fallen allies.</p>
 <p>${world.vault?.open?'Secret vault discovered':'Vault undiscovered'} · ${world.finds.length} equipment drops collected</p>
 <div class="end-stats"><div><strong>${world.score.toLocaleString()}</strong><span>SCORE</span></div><div><strong>${world.kills}</strong><span>MONSTERS SLAIN</span></div><div><strong>${clock(world.elapsed-world.floorStart)}</strong><span>FLOOR TIME</span></div><div><strong>${clock(world.elapsed)}</strong><span>RUN TIME</span></div></div>
 <button class="primary" id="next-realm">ENTER ${advance?'FLOOR '+(stage*3+floor+1):'AREA '+(part+1)+' OF 3'} ↗</button>`);
 $('next-realm').onclick=()=>{
  world=makeWorld(stage,world.players,world.seed,floor,world.plus,world.long,part,0,false,world.hard);
  camera.x=world.players[0].x;camera.y=world.players[0].y;effects=[];texts=[];mode='playing';closeModal();updateHud();saveRun();toast(goal);
 };
}
function finish(won){
 if(won){profile.unlocked=true;if(world.plus)profile.plusWins++;if(world.hard)profile.hardWins++;profileDirty=true;}
 flushProfile();world.finished=true;mode=won?'victory':'dead';erase(SAVE);const best=read(BEST);if(!best||world.score>best.score)write(BEST,{score:world.score,won,date:new Date().toISOString()});playSound(won?'level':'hurt');openModal(`<div class="eyebrow">${won?'SEVEN REALMS. ONE LEGEND.':'THE FIRE IS NEVER TRULY GONE'}</div><h2>${won?'The dawn is yours.':'Rise again, hero.'}</h2><p>${won?'The Abyssal Sovereign has fallen. Choose Hard or New Game + on the hero screen.':'Your gear survives. Visit the Forge before your next run.'}</p><p>${world.finds.filter(msg=>typeof msg==='string'&&msg.endsWith(' equipped')).map(msg=>msg.replace(/[^a-zA-Z ·&]/g,'')).join(' · ')}</p><p>${modeName(world)} · ${world.journey?world.quests+' of 21 side quests completed'+huntCount(world)+' · ':''}${world.gold} gold this run · ${profile.gold} in the Forge<br>${[...new Set(world.players.map(p=>p.id))].map(id=>CLASSES[id].name+' mastery '+campaign.rank(profile.heroes[id].xp)).join('　/　 ')}</p>${runReport()}<div class="end-stats"><div><strong>${world.score.toLocaleString()}</strong><span>SCORE</span></div><div><strong>${world.kills}</strong><span>SLAIN</span></div><div><strong>${clock(world.elapsed)}</strong><span>TIME</span></div></div><div class="modal-actions"><button class="primary" id="again">ONE MORE RUN ↗</button><button class="secondary" id="end-menu">CHOOSE HERO</button></div>`);$('again').onclick=()=>startGame();$('end-menu').onclick=showMenu;}
function abilityHud(p){
 if(p.hp<=0)return '';
 const timeLeft=t=>Math.ceil(t*10)/10+'s';
 const warden=p.id==='warden',mage=p.id==='arcanist',valk=p.id==='valkyrie';
 const active=warden?guarding(p):
  mage?p.ward<=0:valk?p.riposte>0:p.flash>0;
 const state=warden?(active?'Guarding':'Guard'):mage?(active?'Warded':'Ward '+Math.ceil(p.ward)+'s'):
  valk?(active?'Riposte '+timeLeft(p.riposte):'Riposte'):'Longshot';
 return `<div class="abilities"><b class="${active?'ready':''}">${state}</b><span class="${p.dash<=0?'ready':''}">Dash ${p.dash>0?timeLeft(p.dash):'◆'}</span></div>`;
}
function updateHud(){if(!world)return;$('player-hud').innerHTML=world.players.map(p=>`<div class="player-panel" style="--hero:${CLASSES[p.id].color}">${portrait(p.id)}<div class="player-name">${CLASSES[p.id].name.toUpperCase()} <small>P${p.index+1} / LV ${p.level}</small></div><div class="health"><i style="width:${clamp(p.hp/p.maxHp*100,0,100)}%"></i></div><div class="experience"><i style="width:${clamp(p.xp/p.nextXp*100,0,100)}%"></i></div><div class="player-stats"><span>${p.hp>0?Math.ceil(p.hp)+' / '+p.maxHp+' HP':'DOWN / STAND NEAR TO REVIVE'}</span><span class="${p.magic>0?'cooling':''}">✦ ${p.potions}</span></div>${abilityHud(p)}</div>`).join('');$('realm-name').textContent=floorTitle(world);
 const n=remaining(world).length;
 $('objective').textContent=(world.hard?'HARD · ':world.plus?'NG+ · ':'')+'FLOOR '+(world.stage*3+world.floor+1)+'/'+campaign.total+(world.long?' · '+areaLabel(world).toUpperCase():'')+' · '+(world.part>=3?missionGoal(world):world.trial?trialGoal(world):n&&world.boss?.hp<=0?'SLAY THE LIEUTENANT':n?(world.floor===1?'CAPTAINS ':'OBELISKS ')+(3-n)+'/3':world.boss?.hp>0?'DEFEAT THE '+bossName().toUpperCase():'GATE OPEN');
 $('score').textContent=world.score.toLocaleString()+' PTS';$('inventory').textContent=`◆ ${world.gold} GOLD　 ⚿ ${world.keys} KEYS`;
 const foe=world.boss?.hp>0?world.boss:world.enemies.find(e=>e.champion||e.lieutenant);
 $('boss-hud').hidden=!(foe?.hp>0&&world.players.some(p=>dist(p,foe)<700));
 if(!foe)return;
 const name=foe.lieutenant?campaign.hunts[world.stage].lieutenant:foe.champion?campaign.chapter(world.stage,world.floor,world.part).champion:bossName();
 $('boss-name').textContent=name.toUpperCase()+(world.spawners.some(s=>s.hp>0)?' · SHIELDED':foe.type==='boss'&&foe.hp<=foe.maxHp/2?' · ENRAGED':'');
 $('boss-health').style.background=REALMS[world.stage].glow;
 $('boss-health').style.width=Math.max(0,foe.hp/foe.maxHp*100)+'%';}
function drawArc(e){
 const a=point(e.x,e.y,63),b=point(e.x2,e.y2,63);
 ctx.save();ctx.globalAlpha=clamp(e.life/.14,0,1);
 ctx.beginPath();ctx.moveTo(a.x,a.y);
 for(let i=1;i<6;i++){
  const f=i/6,offset=Math.sin(i*9.3+time*23)*6;
  ctx.lineTo(a.x+(b.x-a.x)*f+offset,a.y+(b.y-a.y)*f-offset);
 }
 ctx.lineTo(b.x,b.y);ctx.lineWidth=4;ctx.strokeStyle='#8e64ff99';ctx.stroke();
 ctx.lineWidth=1.5;ctx.strokeStyle='#eff2ff';ctx.stroke();ctx.restore();
}
function draw(w,dt){
 ctx.clearRect(0,0,W,H);
 if(mode==='menu'){camera.x=camera.y=16*TILE;}else{const living=w.players.filter(p=>p.hp>0),ps=living.length?living:w.players;const x=ps.reduce((n,p)=>n+p.x,0)/ps.length,y=ps.reduce((n,p)=>n+p.y,0)/ps.length;camera.x+=(x-camera.x)*Math.min(1,dt*7);camera.y+=(y-camera.y)*Math.min(1,dt*7);}
 render3d?.draw(w,{dt:mode==='playing'||mode==='menu'?dt:0,time,mode,width:W,height:H,camera,selected});
 shake=Math.max(0,shake-dt*25);
 for(const e of effects){
  if(e.arc){if(mode==='playing')e.life-=dt;drawArc(e);continue;}
  if(mode==='playing'){e.life-=dt;if(e.ring)e.radius+=dt*560;else{e.x+=e.dx*dt;e.y+=e.dy*dt;e.z+=e.dz*dt;e.dz-=dt*400;}}const p=point(e.x,e.y,e.z);ctx.globalAlpha=clamp(e.life*2,0,1);if(e.ring){ctx.strokeStyle=e.color;ctx.lineWidth=3;ctx.shadowColor=e.color;ctx.shadowBlur=18;ctx.beginPath();ctx.ellipse(p.x,p.y,e.radius*screenScale,e.radius*.6*screenScale,0,0,TAU);ctx.stroke();ctx.shadowBlur=0;}else{ctx.fillStyle=e.color;ctx.beginPath();ctx.arc(p.x,p.y,e.size*screenScale*.6,0,TAU);ctx.fill();}ctx.globalAlpha=1;}
 effects=effects.filter(e=>e.life>0);
 for(const t of texts){if(mode==='playing'){t.life-=dt;t.z+=dt*24;}const p=point(t.x,t.y,t.z);ctx.globalAlpha=clamp(t.life*2,0,1);ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.strokeStyle='#070b10';ctx.lineWidth=3;ctx.strokeText(t.text,p.x,p.y);ctx.fillStyle=t.color;ctx.fillText(t.text,p.x,p.y);ctx.globalAlpha=1;}texts=texts.filter(t=>t.life>0);
 if(mode!=='menu'){
  for(const p of w.players){
   if(p.hp>0&&(p.id==='arcanist'&&p.ward<=0||p.id==='valkyrie'&&p.riposte>0)){
    const q=point(p.x,p.y,8),edge=point(p.x+44,p.y-44,8);
    const r=Math.hypot(edge.x-q.x,edge.y-q.y);
    ctx.save();ctx.strokeStyle=CLASSES[p.id].color;ctx.lineWidth=2;
    for(let i=0;i<3;i++){
     const a=time*1.5+i*TAU/3;
     ctx.beginPath();ctx.ellipse(q.x,q.y,r,r*.61,0,a,a+1.52);ctx.stroke();
    }
    ctx.restore();
   }
   const q=point(p.x,p.y,p.id==='arcanist'?172:155);ctx.font='bold 10px Arial';ctx.textAlign='center';ctx.fillStyle=CLASSES[p.id].color;ctx.fillText('P'+(p.index+1),q.x,q.y);}
  for(const e of [...w.enemies,...w.spawners])if(e.hp>0&&e.hp<e.maxHp){const p=point(e.x,e.y,115);ctx.fillStyle='#080f18';ctx.fillRect(p.x-19,p.y,38,4);ctx.fillStyle=e.type?'#d89972':'#a19ce9';ctx.fillRect(p.x-19,p.y,38*e.hp/e.maxHp,4);}
  if(w.boss?.hp>0&&w.boss.warning)drawThorns(w.boss.warning);
  if(w.vault&&!w.vault.open&&w.players.some(p=>dist(p,w.vault)<150&&lineOfSight(p,w.vault))){
   const q=point(w.vault.x,w.vault.y,91);ctx.fillStyle='#98ffde';ctx.fillText('ATTACK RUNE',q.x,q.y);
  }
  if(w.hard)for(const e of w.enemies)if(e.lieutenant&&e.hp>0){
   const q=point(e.x,e.y,175);
   ctx.font='bold 11px Arial';ctx.textAlign='center';ctx.lineWidth=3;
   ctx.fillStyle='#ffcf89';ctx.strokeStyle='#140c0b';
   const label=campaign.hunts[w.stage].lieutenant.toUpperCase();
   ctx.strokeText(label,q.x,q.y);ctx.fillText(label,q.x,q.y);
  }
  if(w.trial&&!w.trial.done){
   for(const s of remaining(w))if(s.lit===false){
    const q=point(s.x,s.y,124);
    ctx.font='bold 12px Arial';ctx.fillStyle='#9ffaff';ctx.strokeStyle='#081624';ctx.lineWidth=3;
    const text=w.trial.kind==='pursuit'?'TRACK':['chain','runes'].includes(w.trial.kind)?String(w.trial.sites.indexOf(s)+1):s.beacon?(w.trial.kind==='carry'?'ALTAR':'BEACON'):'◆';
    ctx.strokeText(text,q.x,q.y);ctx.fillText(text,q.x,q.y);
   }
  }
  drawMap(w);
 }
}
function drawMap(w){mc.clearRect(0,0,168,168);const size=w.vault?.open?SIZE:33,k=168/size;for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(w.grid[y][x]){mc.fillStyle=w.seen[y][x]?'#668283a0':'#4e566252';mc.fillRect(x*k,y*k,k,k);}for(const s of w.spawners){mc.fillStyle=s.hp>0?'#b09dd8':'#546564';mc.fillRect(s.x/TILE*k-3,s.y/TILE*k-3,6,6);}for(const e of w.enemies)if(e.elite&&e.hp>0){mc.fillStyle='#ff5368';mc.fillRect(e.x/TILE*k-3,e.y/TILE*k-3,6,6);}
 if(w.vault?.open){mc.fillStyle='#78ffcb';mc.fillRect(w.vault.x/TILE*k-3,w.vault.y/TILE*k-3,6,6);}
 for(const e of w.pickups)if(e.type==='relic'){mc.fillStyle=e.slot==='legend'?'#ffce53':'#69eaff';mc.fillRect(e.x/TILE*k-2,e.y/TILE*k-2,4,4);}
 if(w.trial&&!w.trial.done){
  for(const e of remaining(w)){
   mc.fillStyle=e.beacon?'#ffcd65':e.type?'#ff5368':e.hp?'#b09dd8':'#63edff';
   mc.beginPath();mc.arc(e.x/TILE*k,e.y/TILE*k,4,0,TAU);mc.fill();
  }
 }
 if(w.boss?.hp>0){mc.beginPath();mc.arc(w.boss.x/TILE*k,w.boss.y/TILE*k,4,0,TAU);mc.fillStyle='#ff705b';mc.fill();}const p=w.exit;mc.save();mc.translate(p.x/TILE*k,p.y/TILE*k);mc.rotate(Math.PI/4);mc.fillStyle='#eac07b';mc.fillRect(-3,-3,6,6);mc.restore();for(const p of w.players){mc.fillStyle=p.hp>0?CLASSES[p.id].color:'#bd5555';mc.beginPath();mc.arc(p.x/TILE*k,p.y/TILE*k,3,0,TAU);mc.fill();}}
function frame(now){devicePoll++;if(devicePoll%20===0)updateDevices();if(mode==='playing'&&world.players.length>1&&!assignedPad()){pause();$('modal-content').querySelector('p').textContent='Player 2’s controller disconnected. Reconnect it and press a button before resuming.';}const startDown=connectedPads().some(p=>p.buttons[9]?.pressed);if(startDown&&!padPause&&['playing','paused'].includes(mode))pause();padPause=startDown;const dt=Math.min(.033,(now-last)/1000||.016);last=now;time+=dt;update(dt);draw(mode==='menu'?demo:world||demo,dt);if(sound&&mode==='playing'){musicTimer-=dt;if(musicTimer<=0){musicTimer=1.3;const notes=[65.41,77.78,98,87.31,65.41,116.54,98,77.78];tone(notes[Math.floor(time/1.3)%notes.length],1.2,'sine',.035);}}requestAnimationFrame(frame);}
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Slash','Tab'].includes(e.code)&&mode==='playing')e.preventDefault();if(e.repeat)return;if(e.code==='Escape'||e.code==='KeyP'){if(!$('modal').hidden&&$('close-help'))$('close-help').click();else pause();return;}if(mode==='playing'){keys.add(e.code);const player=world.players[0];if(player?.hp>0){if(['KeyE','KeyK'].includes(e.code))magic(player);if(['Space','KeyJ'].includes(e.code))attack(player);if(['ShiftLeft','ShiftRight','KeyL'].includes(e.code))dashHero(player);}}});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{keys.clear();mouse.down=false;if(mode==='playing')pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')pause();});
addEventListener('beforeunload',saveRun);
canvas.addEventListener('mousemove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;mouse.active=true;});
canvas.addEventListener('mousedown',e=>{if(mode!=='playing')return;if(e.button===0){mouse.down=true;mouse.x=e.clientX;mouse.y=e.clientY;initAudio();}});
addEventListener('mouseup',()=>mouse.down=false);canvas.addEventListener('contextmenu',e=>e.preventDefault());
$('export-save').onclick=()=>{const json=window.Emberfall.exportSave();if(!json)return;const url=URL.createObjectURL(new Blob([json],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='Wrathkeepers-saved-run.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('start').onclick=()=>{if(validSave(read(SAVE))){openModal('<div class="eyebrow">A LEGEND IN PROGRESS</div><h2>Begin a new adventure?</h2><p>A saved run already exists. Starting a new adventure replaces that save.</p><div class="modal-actions"><button class="primary" id="new-confirm">START NEW RUN</button><button class="secondary" id="new-cancel">KEEP SAVED RUN</button></div>');$('new-confirm').onclick=()=>startGame();$('new-cancel').onclick=closeModal;}else startGame();};
$('continue').onclick=()=>startGame(true);$('coop').onclick=()=>{if(!coop&&!connectedPads().length)return;coop=!coop;$('coop').textContent=coop?'✓ PLAYER 2 JOINED':'＋ ADD PLAYER 2';$('coop').setAttribute('aria-pressed',String(coop));$('partner-row').hidden=!coop;};
$('sound').onclick=()=>{sound=!sound;initAudio();$('sound').textContent=sound?'SOUND ON':'SOUND OFF';if(sound)playSound('loot');};
$('help').onclick=help;$('pause').onclick=pause;$('home').onclick=e=>{e.preventDefault();if(mode==='playing')pause();};
$('fullscreen').onclick=async()=>{if(window.webkit?.messageHandlers?.desktop){window.webkit.messageHandlers.desktop.postMessage('fullscreen');return;}try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('Use your browser’s fullscreen command.');}};
demo=makeWorld(0,[makePlayer('warden')],1647);
demo.players[0].x=demo.players[0].y=16*TILE;
demo.vault=null;demo.boss=null;demo.enemies=[];demo.spawners=[];demo.chests=[];demo.barrels=[];demo.pickups=[];
demo.decor=demo.decor.filter(d=>d.type==='torch');
renderMenu();updateDevices();$('start').disabled=true;$('continue').disabled=true;try{render3d=new DungeonRenderer($('world3d'));render3d.ready.then(()=>{$('loading').hidden=true;$('start').disabled=false;$('continue').disabled=false;requestAnimationFrame(frame);}).catch(error=>{$('loading').querySelector('p').textContent='Unable to load 3D assets. '+error.message;console.error(error);});}catch(error){$('loading').querySelector('p').textContent='This game requires WebGL 2. Please open it in a current Chrome, Edge, or Safari browser.';console.error(error);}
// Save controls for the desktop shell and read-only diagnostics for verification.
window.Wrathkeepers=window.Oathkiln=window.Emberfall={profile:()=>JSON.parse(JSON.stringify(profile)),save:saveRun,pause,pauseIfPlaying:()=>{if(mode==='playing')pause();},help,exportSave:()=>{if(!saveRun()&&world&&!world.finished)return JSON.stringify(world);const saved=read(SAVE);return validSave(saved)?JSON.stringify(saved):'';},importSave:text=>{try{const w=JSON.parse(text);if(!validSave(w))return false;if(!write(SAVE,hydrateWorld(w)))return false;world=null;mode='menu';setPlaying(false);closeModal();renderMenu();return true;}catch{return false;}},graphics:()=>render3d?.diagnostics(),snapshot:()=>world?{mode,stage:world.stage,floor:world.floor,part:world.part,long:world.long,journey:world.journey,way:world.way,quests:world.quests,hunts:world.hunts,hard:world.hard,plus:world.plus,score:world.score,gold:world.gold,keys:world.keys,chests:world.chests.map(c=>({x:c.x,y:c.y,open:c.open})),barrels:world.barrels.map(b=>({id:b.id,x:b.x,y:b.y,hp:b.hp,broken:!!b.broken,loot:b.loot,lootDropped:!!b.lootDropped})),pickups:world.pickups.map(i=>({x:i.x,y:i.y,type:i.type})),players:world.players.map(p=>({id:p.id,hp:p.hp,x:p.x,y:p.y,level:p.level,potions:p.potions})),enemies:world.enemies.length,obelisks:world.spawners.filter(s=>s.hp>0).length,bossHp:world.boss?.hp??null,projectiles:world.projectiles.length}: {mode}};
})();
