// Coordinates are in tiles. The first and last rooms are the arrival and boss arenas.
window.WrathkeepersCampaign=window.OathkilnCampaign = (() => {
  const maps = [
    {
      name:'Keep ramparts', boss:'Briar Regent', health:1020,
      rooms:[[2,2,8,8],[13,2,7,7],[23,2,8,8],[2,13,7,7],[12,12,9,9],[24,13,7,7],[2,23,8,8],[13,24,7,7],[22,22,9,9]],
      links:[[0,1],[1,2],[2,5],[5,8],[8,7],[7,6],[6,3],[3,0],[1,4],[4,7]],
      shortcuts:[[3,4],[4,5]], seals:[2,4,6]
    },
    {
      name:'Crystal causeways', boss:'Prism Seer', health:1660,
      rooms:[[13,25,7,6],[4,20,6,7],[23,20,6,7],[13,13,7,7],[1,9,7,7],[25,9,7,7],[12,1,9,9]],
      links:[[0,1],[0,2],[1,3],[2,3],[1,4],[2,5],[4,6],[5,6],[3,6]],
      shortcuts:[[3,4],[3,5]], seals:[4,3,5]
    },
    {
      name:'Furnace switchbacks', boss:'Cinder King', health:2860,
      rooms:[[24,24,7,7],[13,24,7,7],[2,23,7,8],[2,13,7,7],[13,13,7,7],[24,13,7,7],[24,2,7,7],[14,2,6,7],[1,1,10,9]],
      links:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8]],
      shortcuts:[[1,4],[4,7]], seals:[2,5,7]
    }
  ];
  // The third floor in each realm keeps the original boss arena.
  const floors=[
    [
      {name:'The Gatehouse',rooms:[[2,2,8,8],[14,2,6,7],[24,2,7,7],[2,13,8,7],[13,12,8,9],[24,13,7,7],[2,24,8,7],[23,24,8,7],[13,24,7,7]],
       links:[[0,3],[3,6],[6,8],[8,7],[7,5],[5,2],[2,1],[1,4],[4,3]],shortcuts:[[0,1],[4,5]],seals:[6,2,4]},
      {name:'The Wolf Pens',rooms:[[1,12,7,9],[6,2,7,7],[6,24,7,7],[13,13,7,7],[20,2,7,7],[20,24,7,7],[24,12,8,9]],
       links:[[0,1],[0,2],[1,4],[2,5],[1,3],[3,5],[3,6],[4,6]],shortcuts:[[2,3],[3,4]],seals:[2,3,4]},
      maps[0]
    ],[
      {name:'Mirror Lake',rooms:[[1,1,7,7],[13,5,7,7],[25,1,7,7],[2,13,6,6],[24,13,7,6],[1,24,7,7],[13,20,7,7],[24,24,7,7]],
       links:[[0,1],[0,3],[1,2],[2,4],[3,5],[5,6],[6,7],[4,7],[3,1]],shortcuts:[[4,6],[3,6]],seals:[2,5,6]},
      {name:'Starless Crossing',rooms:[[24,1,7,7],[13,1,7,6],[1,1,7,7],[12,12,9,9],[1,13,7,7],[24,13,7,7],[24,24,7,7],[2,24,7,7],[13,25,7,6]],
       links:[[0,1],[1,2],[2,3],[3,0],[3,4],[3,5],[3,6],[3,7],[6,8],[7,8]],shortcuts:[[2,4],[5,6]],seals:[4,1,6]},
      maps[1]
    ],[
      {name:'Ashen Foundry',rooms:[[12,1,9,6],[2,1,6,7],[2,14,6,6],[13,11,7,8],[24,2,7,6],[24,13,7,7],[2,24,7,7],[13,24,7,7],[24,24,7,7]],
       links:[[0,1],[0,4],[1,2],[2,6],[6,7],[7,3],[3,5],[5,8],[4,5]],shortcuts:[[3,2],[7,8]],seals:[4,6,3]},
      {name:'The Iron Maw',rooms:[[1,24,7,7],[1,12,7,7],[1,1,7,7],[12,1,7,7],[12,13,7,7],[12,24,7,7],[24,24,7,7],[24,12,7,7],[24,1,7,7]],
       links:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8]],shortcuts:[[1,4],[4,7]],seals:[2,5,7]},
      maps[2]
    ]
  ];
  // Hand-authored paths list the rooms in traversal order. Branches can share junctions.
  function floorPlan(name,rooms,paths,shortcuts,seals){
    const links=paths.flatMap(path=>path.slice(1).map((to,i)=>[path[i],to]));
    return {name,rooms,links,shortcuts,seals};
  }
  function addRealm(name,boss,health,hint,roster,levels){
    const arena=levels[2];
    Object.assign(arena,{boss,health,hint,roster,realm:name});
    maps.push(arena);floors.push(levels);
  }
  // Roster entries are heavy, ranged and skirmisher in that order.
  addRealm('Ice Kingdom','Rime Colossus',4500,'Cross the frost lines before the ice spikes rise.',
    ['Frostguard','Shardweaver','Rimewolf'],[
    floorPlan('The Calving Strait',
      [[1,24,7,7],[2,12,7,7],[4,1,7,7],[13,7,6,7],[13,19,6,7],[21,1,7,7],[24,12,7,7],[23,24,8,7]],
      [[0,1,2,3,4,7],[3,5,6,7]],[[1,4],[3,6]],[2,4,6]),
    floorPlan('Snowblind Pass',
      [[12,24,8,7],[1,21,7,8],[1,10,6,7],[9,12,6,7],[18,12,6,7],[25,22,7,7],[26,10,6,7],[12,1,9,8]],
      [[0,1,2,7,6,5,0],[2,3,4,6]],[[0,3],[4,7]],[1,5,3]),
    floorPlan('Palace of Rime',
      [[1,13,7,7],[2,2,7,7],[2,24,7,7],[11,12,8,9],[14,2,7,7],[14,24,7,7],[22,11,10,11]],
      [[0,1,4,6,5,2,0],[0,3,6]],[[3,4],[3,5]],[4,3,5])
  ]);
  addRealm('Desert Necropolis','Sunless Pharaoh',4700,'Slip between the sun rays and clear the scarabs before they swarm.',
    ['Tomb Sentinel','Embalmer','Scarab'],[
    floorPlan('The Buried Road',
      [[1,2,7,7],[12,3,8,7],[24,2,7,7],[24,13,7,7],[14,14,6,6],[3,13,7,7],[2,24,7,7],[13,24,7,7],[24,24,7,7]],
      [[0,1,2,3,4,5,6,7,8],[1,4,7]],[[0,5],[3,8]],[2,5,7]),
    floorPlan('Scarab Procession',
      [[24,24,7,7],[13,24,7,7],[1,24,7,7],[6,13,7,7],[19,13,7,7],[24,2,7,7],[1,2,7,7],[12,1,8,8]],
      [[0,1,2,3,4,5,7,6,3],[0,4]],[[1,3],[4,7]],[1,6,5]),
    floorPlan('Tomb of Noon',
      [[13,25,7,7],[3,21,7,7],[23,21,7,7],[1,10,7,7],[24,10,7,7],[12,13,8,8],[11,1,10,9]],
      [[0,1,3,6,4,2,0],[3,5,4]],[[0,5],[5,6]],[3,5,4])
  ]);
  addRealm('Haunted Forest','Hollow Hart',5400,'Escape the closing ring of roots. The Hart blinks to the edge of the grove.',
    ['Barkbound','Lantern Wisp','Thornling'],[
    floorPlan('Widow’s Trail',
      [[1,2,7,7],[10,9,7,7],[1,16,7,7],[13,1,6,6],[24,3,7,7],[23,14,7,7],[13,20,7,7],[2,25,7,7],[24,25,7,7]],
      [[0,1,2,7,6,5,4,3,1],[6,8]],[[1,6],[5,8]],[2,4,6]),
    floorPlan('The Lantern Mire',
      [[25,12,7,8],[22,1,7,7],[12,6,7,7],[2,1,7,7],[1,13,7,7],[3,24,7,7],[13,19,7,7],[24,24,7,7]],
      [[0,1,2,3,4,5,6,7],[2,6],[0,6]],[[2,4],[0,7]],[3,6,1]),
    floorPlan('Heartwood Hollow',
      [[24,24,7,7],[13,25,7,7],[2,24,7,7],[1,13,7,7],[1,2,7,7],[13,1,7,7],[24,2,7,7],[25,13,7,7],[11,11,11,11]],
      [[0,1,2,3,4,5,6,7,0],[2,8,6]],[[4,8],[1,8]],[3,5,7])
  ]);
  addRealm('Volcanic Underworld','Abyssal Sovereign',9400,'Keep moving through the meteor barrage. Dash through the rotating fire streams.',
    ['Basalt Titan','Magma Drake','Cinderbat'],[
    floorPlan('Basalt Descent',
      [[1,1,7,7],[13,1,7,7],[24,1,7,7],[1,13,7,7],[13,12,7,8],[25,13,7,7],[1,24,7,7],[13,24,7,7],[24,24,7,7]],
      [[0,3,6,7,4,1,2,5,8],[3,4,5]],[[0,1],[7,8]],[6,2,4]),
    floorPlan('The Broken Anvil',
      [[12,1,8,7],[2,3,7,7],[23,3,7,7],[6,13,7,7],[19,13,7,7],[1,24,7,7],[24,24,7,7],[12,23,8,8]],
      [[0,1,3,4,2,0],[3,5,7,6,4]],[[3,7],[4,7]],[1,5,6]),
    floorPlan('The Last Caldera',
      [[2,24,7,7],[2,13,7,7],[2,2,7,7],[13,2,7,7],[24,2,7,7],[24,13,7,7],[24,24,7,7],[11,12,10,9],[12,24,9,8]],
      [[0,1,2,3,4,5,6,8],[1,7,5],[3,7]],[[0,7],[7,8]],[2,7,6])
  ]);
  // Each pair leads into the original dungeon. Names and objectives stay fixed
  // on a replay. The seed chooses the shortcut and the position of the vault.
  const chapters=[
    [['Thistlewatch','rescue'],['The Still Chapel','ward'],['Poacher’s Hollow','hunt'],['Moonlit Kennels','light'],['Thornwood March','runes'],['The Black Orchard','duel']],
    [['Sunken Gallery','runes'],['Glimmerfen','hunt'],['The Glass Prison','rescue'],['The Singing Steps','ward'],['Starfall Crossing','light'],['The Blind Observatory','duel']],
    [['Smelter’s Row','light'],['The Siege Foundry','ward'],['Chains of Brass','hunt'],['The Slag Pits','rescue'],['Ashfall Stair','runes'],['The Red Bastion','duel']],
    [['Winter’s End','rescue'],['Avalanche Run','runes'],['Glacier Watch','ward'],['The White Hunt','hunt'],['The Northern Lights','light'],['The Frozen Court','duel']],
    [['The Sunken Bazaar','hunt'],['The Bone Archive','runes'],['Oasis of Embers','light'],['The Silent Caravan','rescue'],['The Solar Disc','ward'],['The Jackal Court','duel']],
    [['Mothlight Marsh','light'],['The Crooked Path','rescue'],['The Watching Trees','runes'],['The Witching Hour','hunt'],['The Elder Circle','ward'],['The Fallen Stag','duel']],
    [['The Last Refuge','ward'],['The Broken Chain','rescue'],['Rivers of Fire','light'],['Obsidian Quarry','hunt'],['The Seven Scars','runes'],['The Hellmouth','duel']]
  ];
  const champions=['Briar Knight','Mirrorblade','The Iron Gaoler','Winterfang','Scarab Lord','The Woodwraith','Maw of Ash'];
  const trials={
    rescue:['Free the spirits','Touch the four blue cages to free the spirits. Watch for ambushes.'],
    ward:['Defend the shrines','Step into each blue shrine and defeat its red-marked attackers.'],
    light:['Kindle the beacon','Collect three flames at the blue braziers and deliver them to the beacon.'],
    runes:['Trace the runes','Walk over the numbered runes in order. Follow the bright blue marker.'],
    hunt:['Hunt the sentries','Defeat the four red sentries before they can surround you.'],
    duel:['Defeat the champion','Break the two pylons, then defeat the champion.']
  };
  function chapter(stage,floor,part){
    if(part===2)return null;
    const [name,kind]=chapters[stage][floor*2+part];
    return {name,kind,label:trials[kind][0],hint:trials[kind][1],champion:champions[stage]};
  }
  // Paths on a 3 x 3 lattice. Entries are connected in order, then the
  // second path connects the middle row or column.
  const roads=[
    ['036785214','345'],['678521034','147'],
    ['210367854','345'],['852103674','147'],
    ['012543678','147'],['630147852','345'],
    ['876543012','147'],['258741036','345'],
    ['301258764','345'],['103678524','147'],
    ['785210364','147'],['587630124','345']
  ];
  function approach(stage,floor,part){
    const n=stage*6+floor*2+part,info=chapter(stage,floor,part);
    const [route,loop]=roads[(n*5+stage)%roads.length];
    // Deterministic offsets give each approach its own room footprints.
    const cells=Array.from({length:9},(_,i)=>{
      const width=6+(i*7+n)%3,height=6+(i*5+Math.floor(n/3))%3;
      const x=1+(i%3)*11+((n*17+i*11)%5<2?1:0);
      const y=1+Math.floor(i/3)*11+((n*6+i*3)%7<3?1:0);
      return [x,y,width,height];
    });
    const ids=Array.from(route,Number),indices=path=>Array.from(path,d=>ids.indexOf(+d));
    const rooms=ids.map(i=>cells[i]);
    // Opposite corners offer alternate diagonal crossings through the center.
    const choices=[['04','48'],['24','46'],['04','46'],['24','48']][(n+stage)%4];
    const seals=[[2,6,4,7],[3,7,1,5],[6,2,5,3],[1,4,7,2]][(stage+floor+part)%4];
    return floorPlan(info.name,rooms,[indices(route),indices(loop)],choices.map(indices),seals);
  }
  // A journey keeps the two original trials and finale at 0, 1 and 2.
  // The fork leads through 3 and 4. The realm ordeal is 5 and a side quest is 6.
  const journeys=[
   {
    roads:['Kingswood','Hawthorn Rise','The Falconry','The Bell Tower','The Crown Road','Old Watch'],
    ordeal:'The Thorn Maze',hazard:'Thorns spread in a line under your feet. Sidestep the roots.',
    quests:[
     ['The Last Standard','The watch lost its banners in the retreat. Carry each standard to the rally bell.','carry'],
     ['No More Chains','Hounds are still penned below the keep. Break the kennels and rout the handlers.','siege'],
     ['The Empty Throne','The Regent’s three heirs guard a stolen crown. Draw them out at the marked stones.','duelists']]
   },{
    roads:['Veilwater','The High Mirrors','Cathedral Glass','The Luminous Scar','Duskmere','The Orrery'],
    ordeal:'Prism Labyrinth',hazard:'Mirrors fire converging volleys. Move across their line.',
    quests:[
     ['The False Stars','The seer has copied the night sky. Hunt the false stars through their reflections.','echo'],
     ['A Broken Lens','Each fragment still holds a memory. Take all three back to the lens.','carry'],
     ['Silence in Glass','The choir is trapped in crystal. Ring the bells in sequence and silence the echoes.','chain']]
   },{
    roads:['Coal Vein','The Rivet Works','Ember Canal','The Brass Choir','Anvil Road','The Crucible'],
    ordeal:'The Bellows',hazard:'Furnaces vent in a cross. Dash diagonally between the vents.',
    quests:[
     ['Four Cold Forges','The smiths need cold iron. Silence the furnaces and kill the overseers.','siege'],
     ['Strike While Hot','Wake the five anvils in order. Their sparks will draw the old smiths.','chain'],
     ['The Unpaid Guard','Defend the miners at each rally point until the King’s soldiers fall.','stand']]
   },{
    roads:['Blue Fjord','Storm Shelf','The Pale Reach','Shardfall','Glass Harbor','The White Spire'],
    ordeal:'The Long Winter',hazard:'Snowbursts freeze a widening ring. Stay inside or dash through.',
    quests:[
     ['Beneath the Ice','The fishers are stranded on drifting floes. Protect each beacon from the pack.','stand'],
     ['Wolf Moon','The pack leaders left marks in the snow. Call each alpha and survive the hunt.','duelists'],
     ['A Far Hearth','The last lighthouse is dark. Bring back three undying coals.','carry']]
   },{
    roads:['The Salt Road','Lion Gate','Gilded Steps','The Red Quarry','Bronze Delta','The Sun Vault'],
    ordeal:'Hall of Scales',hazard:'Solar idols fire rotating spokes. Slip between the rays.',
    quests:[
     ['Weight of a Soul','Hunt the grave robbers and put their returning shadows to rest.','echo'],
     ['Names in Sand','Read the five tomb seals in order to restore the names of the lost.','chain'],
     ['The Scarab Tax','Break the tribute altars and defeat the Pharaoh’s collectors.','siege']]
   },{
    roads:['Silverleaf','The Old Gallows','Wispwater','Blackbriar','Fallow Vale','The Hollow Oak'],
    ordeal:'The Hungry Grove',hazard:'Roots close around you as thornlings emerge. Keep moving.',
    quests:[
     ['The Missing Hunters','Follow each hunter’s call. Defeat what answers from the trees.','duelists'],
     ['Ghost Lights','Carry three lost lights to the lantern at the forest edge.','carry'],
     ['A Verdant Pact','The dryads cannot hold the clearing alone. Defend their three heart trees.','stand']]
   },{
    roads:['Ashen Stair','Flint Citadel','Sulfur Springs','The Iron Maw Below','The Last Bridge','Doomspire'],
    ordeal:'Heart of the Rift',hazard:'A meteor train follows your path. Dodge away from its trail.',
    quests:[
     ['The Last Ferryman','Follow the river bells in order and clear the crossing for the dead.','chain'],
     ['Cinders Remember','Hunt the fallen champions. Their ashes will rise once more.','echo'],
     ['No Second Dawn','Shatter the anchors and destroy the wardens before the rift opens again.','siege']]
   }
  ];
  const missions={
   carry:['Relic run','Bring one blue relic at a time to the gold altar.'],
   siege:['Siege','Destroy four purple engines and slay the red commanders.'],
   stand:['Last stand','Touch each blue brazier and defeat both waves of guards.'],
   duelists:['Blood pact','Touch the three blue seals. Face each challenger and its retinue.'],
   chain:['Resonance','Trace the five blue runes in order. Defeat the guards at each.'],
   echo:['Echo hunt','Kill the red quarry. Each one splits into two echoes.'],
   relay:['Crossing','Charge the blue waystones in pairs, then carry their light to the gate.']
  };
  // Each Hard hunt has its own district, guard formations and lieutenant.
  const hunts=[
    ['The Traitor’s Horn','Garran the Red','The gate captain sold the watch to the Regent. Silence his horn before it calls the garrison.','brute',['pack','archers','escort']],
    ['Behind the Mirror','The Other Seer','A second seer leads a company through the glass. Follow her reflections.','archer',['echo','archers','echo']],
    ['Ash on the Wind','Kiln Marshal','The king’s marshal is branding conscripts in the slag pits. Cut him off at the furnace.','brute',['twins','pack','twins']],
    ['The White Trail','Snowblind','A frost wolf stalks the supply road. Follow the tracks before the pack joins the Colossus.','imp',['pack','echo','pack']],
    ['Tomb of the Bow','The Gilded Eye','An entombed marksman has risen to defend the Pharaoh. Scatter his honor guard.','archer',['archers','twins','archers']],
    ['Lanterns for the Lost','The Pallbearer','A will-o’-the-wisp leads the dead to the Hart. Trace its green fire through the wood.','archer',['echo','pack','echo']],
    ['The Last War Drum','Vorr the Black','The war drummer is marching a reserve army to the throne. Stop the procession.','brute',['twins','echo','twins']]
  ].map(([name,lieutenant,story,type,bands])=>({name,lieutenant,story,type,bands,kind:'pursuit',
    hint:'Touch three blue tracks, defeat each patrol and slay the lieutenant.'}));
  function mission(stage,floor,part,way){
   if(part===7)return hunts[stage];
   const r=journeys[stage],q=r.quests[floor];
   // Both roads, the ordeal and the quest offer different objectives on a floor.
   const ordeal=[
    ['chain','stand','relay'],['relay','echo','siege'],['stand','siege','duelists'],
    ['echo','chain','stand'],['duelists','relay','echo'],['carry','stand','chain'],['siege','duelists','relay']
   ][stage][floor];
   const deck=['carry','stand','relay','echo','duelists','chain','siege'].filter(k=>k!==q[2]&&k!==ordeal);
   const kind=part===6?q[2]:part===5?ordeal:deck[(stage+floor*2+way*2+part-3)%deck.length];
   const [label,hint]=missions[kind];
   const road=r.roads[floor*2+way];
   const name=part===6?q[0]:part===5?r.ordeal+' · '+['Dusk','Night','Dawn'][floor]:road+(part===4?' · '+label:'');
   return {name,kind,label,hint,story:part===6?q[1]:'',hazard:r.hazard};
  }
  // Carve a seeded spanning tree through the district, then add one of two loops.
  // Each quest and branch has a separate footprint and route through the tree.
  function district(stage,floor,part,way){
   const key=part===7?180+stage:(((stage*3+floor)*4+part-3)*2+(part<5?way:0));
   let state=(key+1)*31337;
   const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
   const rooms=Array.from({length:16},(_,i)=>{
    const a=6+Math.floor(random()*2),b=6+Math.floor(random()*2);
    return [1+i%4*8+Math.floor(random()*(8-a)),1+Math.floor(i/4)*8+Math.floor(random()*(8-b)),a,b];
   });
   const start=[0,3,12,15][key%4],stack=[start],order=[start],links=[],edges=[];
   for(let i=0;i<16;i++){
    if(i%4<3)edges.push([i,i+1]);
    if(i<12)edges.push([i,i+4]);
   }
   while(stack.length){
    const i=stack.at(-1);
    const next=edges.filter(e=>e.includes(i)).map(e=>e[0]===i?e[1]:e[0]).filter(j=>!order.includes(j));
    if(!next.length){stack.pop();continue;}
    const j=next[Math.floor(random()*next.length)];
    links.push([i,j]);order.push(j);stack.push(j);
   }
   const loops=edges.filter(([i,j])=>!links.some(e=>e.includes(i)&&e.includes(j)));
   const indices=pair=>pair.map(i=>order.indexOf(i));
   return {name:mission(stage,floor,part,way).name,rooms:order.map(i=>rooms[i]),links:links.map(indices),
    shortcuts:[loops[0],loops.at(-1)].map(indices),seals:[3,11,6,14,8,12,4]};
  }
  const total=floors.reduce((n,realm)=>n+realm.length,0);
  // One row per realm. Within each trio the opener introduces the region,
  // the hunt puts pressure on captains, and the finale saves room for the boss.
  // Ordinary HP by floor, obelisk HP (open/finale), captain HP, spawn interval.
  const encounters=[
    [[.87,1,1.08],   [210,260],  290, 6.2],
    [[1.18,1.28,1.36],[320,385],  525, 5.6],
    [[1.43,1.54,1.62],[450,510],  690, 5.1],
    [[1.64,1.8,1.89], [555,640], 1000, 4.7],
    [[1.95,2.12,2.2], [695,775], 1220, 4.3],
    [[2.26,2.43,2.51],[840,915], 1470, 3.9],
    [[2.55,2.77,2.9], [970,1090],1920, 3.6]
  ];
  // Normal ramps from the Cinder Throne. NG+ retains its previous absolute curve.
  const pressure=[0,0,.025,.05,.075,.10,.125];
  function encounter(stage,floor,players,plus,journey=false,hard=false){
    const [hp,seals,captain,interval]=encounters[stage],pair=players>1;
    const field=journey?[.96,.96,.98,1,1.04,1.1,1.15][stage]:1;
    const guard=journey?[.93,.94,.98,1,1.04,1.24,1.35][stage]:1;
    const duel=journey?[1,1.08,1.10,1.02,1,1.48,plus?1.32:1.65][stage]:1;
    const rise=pressure[stage],health=plus?1.75:hard?1.42+rise:1+rise;
    return {
      enemy:field*hp[floor]*(pair?1.18:1)*health,
      seal:Math.round(field*seals[Number(floor===2)]*(pair?1.45:1)*(plus?1.7:hard?1.38:1+rise/2)),
      captain:Math.round(guard*captain*(pair?1.5:1)*health),
      boss:Math.round(duel*maps[stage].health*(pair?1.75:1)*(plus?2:hard?1.5:1+rise)),
      interval:interval-(floor===2?.2:0),
      reinforcements:3+Math.floor(stage/2)+Number(pair)+Number(plus||hard)
    };
  }
  function combat(stage,plus,hard){
    const rise=pressure[stage];
    return {
      speed:plus?1.18:hard?1.13:1+rise*.6,
      damage:plus?1.45:hard?1.28:1+rise,
      tempo:plus?1.4:hard?1.23:1+rise,
      skill:plus?1.2:hard?1.15:1+rise*.8,
      food:plus?65:hard?55:65-Math.round(rise*40)
    };
  }
  const blessingXp=level=>100+320*(level-1);
  const rare={
    mantle:['Frostguard Mantle','+30 maximum health'],
    greaves:['Windstep Greaves','Dash recharges 30% faster'],
    charm:['Bloodstone Charm','Heal 3 HP per kill']
  };
  const legends={
    warden:['Earthsplitter','Cleave at any range · +45% vs captains and bosses'],
    ranger:['Starfall','Two extra arrows at 28% damage'],
    arcanist:['Stormglass','Two arcs at 60% · +50% vs captains and bosses'],
    valkyrie:['Sunpiercer','Every third blade deals triple damage']
  };
  // Vaults are carved outside the main footprint only when the seal breaks.
  function vault(rooms,random){
    const east=random()<.5;
    const side=([x,y,w,h])=>east?x+w:y+h;
    const options=rooms.filter(r=>side(r)>=28);
    const [x,y,w,h]=options[Math.floor(random()*options.length)];
    const edge=east?x+w:y+h;
    const mid=Math.floor(east?y+h/2:x+w/2);
    const at=(a,b)=>east?[a,b]:[b,a];
    const [u,v]=at(edge-.7,mid+.5),[a,b]=at(35,mid-3);
    return {x:u*64,y:v*64,edge,mid,east,room:[a,b,6,7],open:false};
  }
  function uncover(w){
    const v=w.vault;
    if(!v||v.open)return;
    const [x,y,a,b]=v.room;
    for(let j=y;j<y+b;j++)w.grid[j].fill(1,x,x+a);
    for(let i=v.edge;i<=35;i++)for(let j=v.mid-1;j<=v.mid+1;j++){
      if(v.east)w.grid[j][i]=1;else w.grid[i][j]=1;
    }
    w.rooms.push(v.room);v.open=true;
    w.chests.push({x:(x+a/2)*64,y:(y+b/2)*64,open:false,vault:true});
  }
  function layout(stage,random,size,floor=2,part=2,way=0){
    const map=part>=3?district(stage,floor,part,way):part===2?floors[stage][floor]:approach(stage,floor,part),grid=Array.from({length:size},()=>Array(size).fill(0));
    const centers=map.rooms.map(([x,y,w,h])=>{
      for(let j=y;j<y+h;j++)grid[j].fill(1,x,x+w);
      return [Math.floor(x+w/2),Math.floor(y+h/2)];
    });
    const extra=map.shortcuts[Math.floor(random()*map.shortcuts.length)];
    for(const [from,to] of [...map.links,extra]){
      const [x,y]=centers[from],[u,v]=centers[to],steps=Math.max(Math.abs(u-x),Math.abs(v-y));
      for(let i=0;i<=steps;i++){
        const a=Math.round(x+(u-x)*i/steps),b=Math.round(y+(v-y)*i/steps);
        for(let j=b-1;j<=b+1;j++)grid[j].fill(1,a-1,a+2);
      }
    }
    return {map,grid,centers};
  }

  // Index by the current tier. The last temper is a reward for a full clear.
  const prices=[75,450,1400,2600,4000,6000,9000];
  const forgeRealms=[0,1,2,3,4,5,7];
  const relicRealms={mantle:1,charm:2,greaves:4,legend:6};
  function canForge(h,key,gold){
    return Object.hasOwn(slots,key)&&h.cleared>=forgeRealms[h[key]]&&gold>=prices[h[key]];
  }
  const slots={weapon:['Weapon',2,'damage'],armor:['Armor',15,'HP'],boots:['Boots',5,'speed']};
  const thresholds=[0,300,800,1550,2550,3900,5600,7700,10200,13200,16500,20100,24000,28300,34500,43500];
  const rank=xp=>thresholds.filter(n=>xp>=n).length;
  const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  function loadHero(row){
    const h={xp:count(row?.xp),cleared:Math.min(maps.length,count(row?.cleared))};
    for(const key of Object.keys(relicRealms))h[key]=row?.[key]===true;
    for(const key of Object.keys(slots))h[key]=Math.min(prices.length,count(row?.[key]));
    // Older profiles recorded purchases but no boss history. Honor their highest tier.
    if(row?.cleared==null){
      const owned=Math.max(h.weapon,h.armor,h.boots);
      h.cleared=forgeRealms[owned-1]||0;
    }
    return h;
  }
  function load(raw,classes){
    const heroes={};
    for(const id of Object.keys(classes))heroes[id]=loadHero(raw?.heroes?.[id]);
    const receipts=Object.create(null);
    for(const [id,r] of Object.entries(raw?.receipts||{})){
      receipts[id]={xp:count(r?.xp),gold:count(r?.gold)};
    }
    return {heroes,gold:count(raw?.gold),receipts,unlocked:raw?.unlocked===true,plusWins:count(raw?.plusWins),hardWins:count(raw?.hardWins)};
  }
  // Carry only newly earned base stats through a realm gate. Preserve run blessings.
  function refreshGear(p,c,h){
    const gear=p.gear;
    const before=stats(c,gear);
    for(const key of ['xp',...Object.keys(slots)])gear[key]=Math.max(gear[key],h[key]);
    gear.cleared=Math.max(gear.cleared,h.cleared);
    const after=stats(c,gear);
    if(after.damage!==before.damage)p.damage*=after.damage/before.damage;
    p.speed+=after.speed-before.speed;
    p.maxHp+=after.hp-before.hp;
    if(p.hp>0)p.hp+=after.hp-before.hp;
  }
  function stats(c,h){
    const levels=rank(h.xp)-1;
    return {...c,hp:c.hp+(h.mantle?30:0)+levels*5+slots.armor[1]*h.armor,
      damage:c.damage+Math.floor(levels/2)+slots.weapon[1]*h.weapon,speed:c.speed+slots.boots[1]*h.boots};
  }
  // Replaying an earlier checkpoint only credits rewards above that run's previous totals.
  function credit(profile,world,xp,gold){
    const paid=profile.receipts[world.runId]??={xp:0,gold:0};
    world.mastery+=xp; world.gold+=gold;
    const earned=Math.max(0,world.mastery-paid.xp);
    for(const id of new Set(world.players.map(p=>p.id)))profile.heroes[id].xp+=earned;
    profile.gold+=Math.max(0,world.gold-paid.gold);
    paid.xp=Math.max(paid.xp,world.mastery);paid.gold=Math.max(paid.gold,world.gold);
  }
  return {maps,floors,total,chapter,mission,hunts,encounter,combat,blessingXp,rare,legends,vault,uncover,layout,slots,prices,forgeRealms,relicRealms,canForge,thresholds,rank,load,loadHero,stats,refreshGear,credit};
})();
