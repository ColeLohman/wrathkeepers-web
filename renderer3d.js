import {creatureMaterials,createCreature} from './frontier.js';
import * as T from './vendor/three/build/three.module.js';
import {createHero,animateHero} from './heroes3d.js';
import {RealmArt,palettes} from './realm-art.js';
import {CombatVFX} from './combat-vfx.js';
import {prepareSurfaces,surface,hasSurfaces} from './surface-materials.js';
import {GLTFLoader} from './vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from './vendor/three/examples/jsm/utils/SkeletonUtils.js';
import {mergeGeometries} from './vendor/three/examples/jsm/utils/BufferGeometryUtils.js';
import {EffectComposer} from './vendor/three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from './vendor/three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from './vendor/three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from './vendor/three/examples/jsm/postprocessing/OutputPass.js';
import {SSAOPass} from './vendor/three/examples/jsm/postprocessing/SSAOPass.js';
import {RoomEnvironment} from './vendor/three/examples/jsm/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from './vendor/three/examples/jsm/geometries/RoundedBoxGeometry.js';

const U=64, COLORS={warden:0xeab975,ranger:0x76c68a,arcanist:0xb39bff,valkyrie:0x83dbe5};
const MODEL={imp:'Skeleton_Minion.glb',archer:'Skeleton_Rogue.glb',brute:'Skeleton_Warrior.glb',boss:'Skeleton_Warrior.glb'};
const V=new T.Vector3(), MAT=new T.Matrix4(), Q=new T.Quaternion(), ONE=new T.Vector3(1,1,1);
const material=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.85,...extra});
const mesh=(geometry,mat,parent,x=0,y=0,z=0)=>{const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;m.userData.generated=true;parent.add(m);return m;};
const block=(parent,x,y,z,w,h,d,mat)=>mesh(new T.BoxGeometry(w,h,d),mat,parent,x,y,z);
const seeded=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};

// Combine each material's static parts while leaving lids and shards independently movable.
function mergeParts(group){
 const batches=new Map();for(const child of [...group.children])if(child.isMesh){if(!batches.has(child.material))batches.set(child.material,[]);batches.get(child.material).push(child);}
 for(const [mat,parts] of batches){if(parts.length<2)continue;const mixed=parts.some(p=>p.geometry.index)&&parts.some(p=>!p.geometry.index);
   const geometries=parts.map(p=>{p.updateMatrix();const geometry=mixed&&p.geometry.index?p.geometry.toNonIndexed():p.geometry.clone();return geometry.applyMatrix4(p.matrix);});const geometry=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());if(!geometry)continue;parts.forEach(p=>{group.remove(p);p.geometry.dispose();});mesh(geometry,mat,group);}
}

// Sample the world-space light field on a subdivided floor. Grout, moss, ice and
// the warm pools under sconces remain fixed as the camera moves.
function pave(w,x,z){
 const g=new T.PlaneGeometry(1,1,3,3);g.rotateX(-Math.PI/2);g.translate(x+.5,0,z+.5);
 const pos=g.attributes.position,uv=g.attributes.uv,rgb=[],color=new T.Color();
 const rim=[0x477a44,0x9256c0,0x98402a,0xd2f8ff,0xd9a266,0x437133,0x8c3342][w.stage];
 const border=new T.Color(rim),snow=w.stage===3;
 for(let i=0;i<pos.count;i++){
  const u=pos.getX(i),v=pos.getZ(i);
  uv.setXY(i,u/4,v/4);
  const variation=Math.sin(u*2.8+v*.73)*Math.cos(v*2.4-u*.6)*.09+Math.sin(u*.79+v*1.34)*.095;
  let closed=0;
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4;
   if(!w.grid[Math.floor(v+.74*Math.sin(a))]?.[Math.floor(u+.74*Math.cos(a))])closed++;
  }
  const edge=Math.min(1,closed*.24);
  color.setRGB(1,1,1).lerp(border,edge*.76).multiplyScalar((1.05+variation)*(1-edge*(snow?.08:.51)));
  rgb.push(color.r,color.g,color.b);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 return g;
}
function weatherStone(mat){
 mat.vertexColors=true;
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec2 tile = vMapUv*4.;
    float cloud=sin(tile.x*1.91+sin(tile.y*2.4))+cos(tile.y*1.6+cos(tile.x*1.63));
    float sheen=smoothstep(.34,1.24,cloud+texture2D(map,vMapUv*.41).r*.74);
    roughnessFactor=mix(roughnessFactor,0.19,sheen*0.78);
    diffuseColor.rgb*=1.-sheen*.19;
    float grain=texture2D(map,vMapUv*3.83).r;
    diffuseColor.rgb*=.86+.39*grain;
  `);
 };
 mat.customProgramCacheKey=()=>'wet-stone';
}

class DungeonRenderer {
 constructor(canvas){
  this.canvas=canvas;this.models={};this.actorMap=new Map();this.objectMap=new Map();this.current=null;this.width=1;this.height=1;this.loaded=false;
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.renderer.info.autoReset=false;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;
  this.scene=new T.Scene();this.scene.background=new T.Color('#080d16');this.scene.fog=new T.FogExp2('#101925',.028);
  this.camera=new T.PerspectiveCamera(38,1,.1,120);this.camera.position.set(20,22,20);
  this.sky=new T.HemisphereLight(0x91b9df,0x302218,1.05);this.scene.add(this.sky);
  const environment=new RoomEnvironment(),pmrem=new T.PMREMGenerator(this.renderer);
  this.environmentTarget=pmrem.fromScene(environment,.05);this.scene.environment=this.environmentTarget.texture;this.scene.environmentIntensity=.46;environment.dispose();pmrem.dispose();
  this.sun=new T.DirectionalLight(0xa4caff,2.5);this.sun.position.set(2,18,-7);this.sun.castShadow=true;
  this.sun.shadow.mapSize.set(2048,2048);Object.assign(this.sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:60});this.sun.shadow.bias=-.0003;this.sun.shadow.normalBias=.04;
  this.scene.add(this.sun,this.sun.target);
  this.fill=new T.DirectionalLight(0xffc987,1.2);this.fill.position.set(-15,8,12);this.scene.add(this.fill);
  this.heroLight=new T.PointLight(0xffd8b3,16,8,2);this.heroLight.position.set(0,3,0);this.scene.add(this.heroLight);
  this.torchLights=Array.from({length:6},()=>{const l=new T.PointLight(0xff9d40,15,6,2);this.scene.add(l);return l;});
  this.rim=new T.DirectionalLight(0x98dfff,1.75);this.rim.position.set(-6,4,-9);this.scene.add(this.rim);
  this.combatFX=new CombatVFX(this.scene);
  this.fireMaterial=new T.ShaderMaterial({uniforms:{clock:{value:0}},vertexShader:'uniform float clock;varying float height;void main(){vec3 p=position;height=p.y/.42;p.x+=sin(clock*9.+height*5.+modelMatrix[3].x)*.04*height;p.z+=cos(clock*7.+height*4.)*.025*height;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'varying float height;void main(){vec3 color=mix(vec3(5.,3.4,.9),vec3(3.2,.35,.035),smoothstep(.15,1.,height));gl_FragColor=vec4(color,1.);}'});
  this.staticGroup=new T.Group();this.dynamicGroup=new T.Group();this.scene.add(this.staticGroup,this.dynamicGroup);
  const hdrTarget=new T.WebGLRenderTarget(800,600,{type:T.HalfFloatType,samples:Math.min(4,this.renderer.capabilities.maxSamples)});this.composer=new EffectComposer(this.renderer,hdrTarget);this.composer.addPass(new RenderPass(this.scene,this.camera));
  this.ao=new SSAOPass(this.scene,this.camera,800,600,12);this.ao.kernelRadius=.7;this.ao.minDistance=.001;this.ao.maxDistance=.08;this.composer.addPass(this.ao);
  this.bloom=new UnrealBloomPass(new T.Vector2(800,600),.34,.6,1.15);this.composer.addPass(this.bloom);this.composer.addPass(new OutputPass());
  this.loader=new GLTFLoader();this.ray=new T.Raycaster();this.ground=new T.Plane(new T.Vector3(0,1,0),0);
  this.glowMap=this.radialTexture();
  this.cinder=material(0xda561e,{emissive:0xff440d,emissiveIntensity:2.2});this.wood=material(0xb47b45,{map:this.woodTexture(),roughness:.88});this.iron=material(0x29353c,{metalness:.78,roughness:.34});this.chestGold=material(0xd4a54f,{metalness:.82,roughness:.24});
  this.ready=this.load();
 }
 async load(){
  const sources=window.DUNGEON_ASSETS;await prepareSurfaces(sources);
  this.stone=await new T.TextureLoader().loadAsync(sources.flagstone);this.stone.colorSpace=T.SRGBColorSpace;this.stone.wrapS=this.stone.wrapT=T.RepeatWrapping;this.stone.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
  await Promise.all(Object.entries(sources).filter(([name])=>name.endsWith('.glb')).map(async([name,data])=>{
   const raw=atob(data),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   const gltf=await this.loader.parseAsync(bytes.buffer,'');
   gltf.scene.traverse(n=>{if(n.isMesh&&n.name.startsWith('Skeleton_')){
    if(n.name.endsWith('_Eyes'))n.material=new T.MeshBasicMaterial({color:new T.Color(0xff4819).multiplyScalar(4)});
    if(/_(Cape|Cloak|Hood)$/.test(n.name))n.material=material(name.includes('Rogue')?0x47386d:0x672335,{map:surface('cloth'),roughness:.89});
    if(n.name.endsWith('_Helmet'))n.material=material(0x414559,{metalness:.74,roughness:.46});
   }});
   gltf.scene.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;n.frustumCulled=!n.isSkinnedMesh;if(n.material?.isMeshStandardMaterial&&!n.name.endsWith('_Helmet')){n.material.roughness=.68;n.material.metalness=/armor|shield|sword/i.test(n.name)?.4:.08;}}});this.models[name]=gltf;
  }));
  this.loaded=true;document.body.classList.add('assets-ready');return this;
 }
 radialTexture(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#fff');r.addColorStop(.15,'#ffffffe0');r.addColorStop(.45,'#ffffff35');r.addColorStop(1,'#ffffff00');g.fillStyle=r;g.fillRect(0,0,128,128);return new T.CanvasTexture(c);}
 woodTexture(){const c=document.createElement('canvas');c.width=c.height=256;const context=c.getContext('2d'),im=context.createImageData(256,256);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const grain=Math.sin(x*.33+Math.sin(y*.025)*2)+Math.sin(x*.97+y*.008)*.35,noise=seeded(x,y)*.4,v=92+grain*16+noise*25,i=(y*256+x)*4;im.data[i]=v;im.data[i+1]=v*.76;im.data[i+2]=v*.48;im.data[i+3]=255;}context.putImageData(im,0,0);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;return map;}
 glow(parent,color,size,x=0,y=0,z=0){const s=new T.Sprite(new T.SpriteMaterial({map:this.glowMap,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.65}));s.position.set(x,y,z);s.scale.set(size,size,size);parent.add(s);return s;}
 prop(name,parent,x,z,height,rotation=0){const source=this.models[name];if(!source)return null;const g=source.scene.clone(true);const b=new T.Box3().setFromObject(g),size=b.getSize(new T.Vector3());const s=height/Math.max(.01,size.y);g.scale.setScalar(s);g.position.set(x,-b.min.y*s,z);g.rotation.y=rotation;g.userData.baseScale=s;parent.add(g);return g;}
 reset(w,menu){
  // Release per-area materials while keeping the shared GLTF, gear and torch assets.
  const cached=new Set(Object.values(this).filter(m=>m?.isMaterial).concat(this.lootMats||[]));
  const expired=new Set();
  for(const root of [this.staticGroup,this.dynamicGroup])root.traverse(o=>{
   if((o.isSprite||o.userData.generated)&&o.material&&!cached.has(o.material))expired.add(o.material);
  });
  for(const m of expired)m.dispose();
  this.realmArt?.dispose();this.menuView=menu;
  const theme=palettes[w.stage];this.scene.background.set(theme.deep);this.scene.fog.color.set(theme.deep);this.scene.fog.density=menu?.097:.031;
  this.sky.color.set(theme.sky);this.sun.color.set(theme.sun);this.sun.intensity=menu?3.6:2.2;this.fill.intensity=menu?1.75:.85;
  this.bloom.strength=menu?.39:.29;this.scene.environmentIntensity=menu?.61:.48;
  this.rim.color.set(theme.sky);this.rim.intensity=menu?2.4:.87;
  this.torchLights.forEach(l=>l.color.set(theme.torch));
  this.openVault=!!w.vault?.open;this.current=w;this.combatFX.reset();for(const a of this.actorMap.values()){a.mixer?.stopAllAction();a.hero?.dispose();if(!a.custom)a.ring.material.dispose();}this.actorMap.clear();this.objectMap.clear();
  this.staticGroup.traverse(o=>{if(o.userData.generated&&o.geometry)o.geometry.dispose();if(o.isInstancedMesh)o.dispose();});this.dynamicGroup.traverse(o=>{if(o.userData.generated&&o.geometry)o.geometry.dispose();});this.staticGroup.clear();this.dynamicGroup.clear();for(const mat of [this.floorMat,this.wallMat,this.trim,this.brass,this.dark,this.jewel])mat?.dispose();this.torches=[];this.banners=[];
  for(const material of Object.values(this.creatureMats||{}))material.dispose();
  this.creatureMats=w.stage>=3?creatureMaterials(w.stage,theme):null;
  const tint=[0x889da2,0x9380ba,0x9c796b,0xb4def9,0xd9aa70,0x7e9170,0x766176][w.stage];
  this.floorMat=material(tint,{map:this.stone,bumpMap:this.stone,bumpScale:.11,roughness:w.stage===3?.28:.59,envMapIntensity:w.stage===3?.36:.16});
  if(!menu)weatherStone(this.floorMat);
  if(!this.wallTexture){this.wallTexture=(surface('stone')||this.stone).clone();if(!surface('stone'))this.wallTexture.repeat.set(.24,.24);this.wallTexture.needsUpdate=true;}
  this.wallMat=material(tint,{map:this.wallTexture,bumpMap:this.wallTexture,bumpScale:.06,roughness:.89});
  this.trim=material(0x969b9e,{map:this.stone,bumpMap:this.stone,bumpScale:.05,metalness:.08,roughness:.83});this.brass=material(0xa38144,{metalness:.7,roughness:.36});this.dark=material(0x282b32);
  const floorGeos=[],wallMatrices=[],trimMatrices=[];const addInstance=(arr,x,y,z,sx,sy,sz)=>arr.push(new T.Matrix4().compose(new T.Vector3(x,y,z),Q,new T.Vector3(sx,sy,sz)));
  for(let z=0;z<w.grid.length;z++)for(let x=0;x<w.grid[z].length;x++){
   if(w.grid[z][x]){
    floorGeos.push(pave(w,x,z));
    if(!w.grid[z+1]?.[x]||!w.grid[z]?.[x+1])addInstance(wallMatrices,x+.5,-.28,z+.5,1,.55,1);
   }else{
    const far=w.grid[z+1]?.[x]||w.grid[z]?.[x+1],near=w.grid[z-1]?.[x]||w.grid[z]?.[x-1];if(!far&&!near)continue;
    const courses=far?5:1;
    for(let level=0;level<courses;level++){const h=.3,offset=seeded(x+level,z)*.04;addInstance(wallMatrices,x+.5,h*(level+.5),z+.5,.98+offset,.287,.98-offset);}
    addInstance(trimMatrices,x+.5,courses*.3+.05,z+.5,1.07,.12,1.07);
    if(far&&(x+z)%4===0){this.makePillar(x+.5,z+.5);}
    if(far&&(x+z)%7===0&&(x+z)%4!==0){const side=!w.grid[z+1]?.[x];this.makeBanner(x+(side?1.19:.5),z+(side?.5:1.19),w.stage,side);}
   }
  }
  const floor=mesh(mergeGeometries(floorGeos),this.floorMat,this.staticGroup);floor.castShadow=false;floor.userData.generated=true;floorGeos.forEach(g=>g.dispose());
  for(const [matrices,mat] of [[wallMatrices,this.wallMat],[trimMatrices,this.trim]]){const inst=new T.InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.045),mat,matrices.length);matrices.forEach((m,i)=>inst.setMatrixAt(i,m));inst.castShadow=true;inst.receiveShadow=true;inst.userData.generated=true;this.staticGroup.add(inst);}
  // Dressing sits at wall edges, keeping all navigable routes readable.
  for(const d of w.decor){const x=d.x/U,z=d.y/U;if(d.type==='torch'){
   const holder=this.prop('torch_mounted.gltf.glb',this.staticGroup,x,z+.24,.58);if(holder)holder.position.y=.68;
   const fire=new T.Group();fire.position.set(x,1.20,z+.27);this.staticGroup.add(fire);const flame=mesh(new T.LatheGeometry([new T.Vector2(.025,0),new T.Vector2(.09,.06),new T.Vector2(.067,.18),new T.Vector2(.025,.32),new T.Vector2(0,.42)],14),this.fireMaterial,fire);flame.scale.set(.8,1,1);flame.castShadow=false;const glow=this.glow(fire,theme.torch,1.3);this.torches.push({x,z,fire,flame,glow,n:d.n});
  }else if((Math.floor(x)+Math.floor(z))%3===0)this.prop('rubble_large.gltf.glb',this.staticGroup,x,z,.18,seeded(x,z)*6);}
  if(!this.lootMats){
   this.lootMats=[0x43ffd1,0x52ccff,0xffae36,0xff2948].map(color=>material(color,{emissive:color,emissiveIntensity:1.35,roughness:.19,metalness:.38}));
  }
  this.rune=null;
  if(w.vault){
   const v=w.vault,a=new T.Group();this.staticGroup.add(a);
   a.position.set(v.x/U,.04,v.y/U);
   mesh(new T.TorusGeometry(.49,.024,6,32),this.lootMats[0],a).rotation.x=Math.PI/2;
   for(let i=0;i<4;i++)block(a,Math.sin(i*1.57)*.38,0,Math.cos(i*1.57)*.38,.10,.05,.10,this.brass).rotation.y=.785;
   if(!v.open){
    const seal=this.rune=new T.Group();a.add(seal);
    const stone=mesh(new T.OctahedronGeometry(.32),this.lootMats[0],seal);
    stone.scale.set(.58,1.23,.58);
    block(seal,0,0,0,.60,.60,.06,this.brass).rotation.z=.785;
    this.glow(a,0x45ffcf,1.7,0,.7,0);
   }else{
    for(let i=v.edge;i<36;i++)for(const sign of [-1,1]){
     const x=v.east?i+.5:v.mid+.5+sign*1.25,z=v.east?v.mid+.5+sign*1.25:i+.5;
     block(this.staticGroup,x,.027,z,.11,.035,.11,this.lootMats[0]);
    }
   }
  }
  for(const barrel of w.barrels||[])this.makeBarrel(barrel);
  for(const chest of w.chests)this.makeChest(chest);
  for(const s of w.spawners)this.makeObelisk(s,w.stage);
  w.trial?.sites.forEach((s,i)=>this.makeSite(s,w.trial.kind,i));
  this.makePortal(w.exit,w.stage);
  this.realmArt=new RealmArt(this.scene,w,this.floorMat,this.brass,this.wallMat,menu);

 }
 makePillar(x,z){
  const g=new T.Group();g.position.set(x,0,z);this.staticGroup.add(g);
  for(const [r,h,y] of [[.46,.17,.085],[.38,.18,.25],[.31,1.70,1.19],[.37,.13,2.08],[.44,.16,2.23],[.39,.08,2.35]])mesh(new T.CylinderGeometry(r,r*1.04,h,16),this.wallMat,g,0,y,0);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const rib=mesh(new T.CylinderGeometry(.036,.045,1.63,8),this.trim,g,Math.cos(a)*.30,1.19,Math.sin(a)*.30);}
  for(const y of [.37,1.92,2.15]){const ring=mesh(new T.TorusGeometry(y>2?.405:.327,.025,6,32),this.brass,g,0,y,0);ring.rotation.x=Math.PI/2;}
  mergeParts(g);
 }
 makeBanner(x,z,stage,side){
  const g=new T.Group();g.position.set(x,1.28,z);g.rotation.y=side?Math.PI/2:0;this.staticGroup.add(g);const rod=mesh(new T.CylinderGeometry(.022,.022,.70,10),this.brass,g,0,.49,0);rod.rotation.z=Math.PI/2;
  const geo=new T.PlaneGeometry(.52,.96,10,16),v=geo.attributes.position;for(let i=0;i<v.count;i++){const x=v.getX(i),y=v.getY(i);v.setZ(i,Math.cos(x*23)*.025);if(y<-.40)v.setY(i,y-Math.max(0,1-Math.abs(x)/.26)*.13);}geo.computeVertexNormals();const cloth=mesh(geo,material(palettes[stage].cloth,{map:surface('cloth'),bumpMap:surface('cloth'),bumpScale:.003,side:T.DoubleSide}),g);this.banners.push({cloth,rest:new Float32Array(v.array)});
  const emblem=mesh(new T.OctahedronGeometry(.105),this.brass,g,0,.07,.038);emblem.scale.set(.65,1,.13);
 }
 makeChest(chest){
  const g=new T.Group();g.position.set(chest.x/U,0,chest.y/U);g.rotation.y=-Math.PI/4;this.staticGroup.add(g);
  // Four separate sides and a recessed floor make a genuinely hollow, empty box.
  block(g,0,.065,0,.86,.10,.62,this.wood);block(g,-.4,.235,0,.075,.31,.62,this.wood);block(g,.4,.235,0,.075,.31,.62,this.wood);
  block(g,0,.235,-.275,.78,.31,.07,this.wood);block(g,0,.235,.275,.78,.31,.07,this.wood);
  block(g,0,.125,0,.69,.015,.45,material(0x251810));
  for(const x of [-.4,.4])for(const z of [-.275,.275])block(g,x,.23,z,.08,.36,.085,this.iron);
  for(const y of [.075,.37]){block(g,0,y,.312,.89,.045,.035,this.chestGold);block(g,0,y,-.312,.89,.045,.035,this.chestGold);}
  const lid=new T.Group();lid.position.set(0,.385,-.31);g.add(lid);
  for(let i=0;i<12;i++){const a=-Math.PI/2+(i+.5)*Math.PI/12,y=Math.cos(a)*.31,z=.31+Math.sin(a)*.31;const slat=block(lid,0,y,z,.89,.06,.084,this.wood);slat.rotation.x=a;for(const x of [-.30,.30]){const band=block(lid,x,y+.013,z,.048,.071,.086,this.chestGold);band.rotation.x=a;}}
  const clasp=block(lid,0,-.015,.625,.11,.17,.045,this.chestGold);
  const treasure=new T.Group();g.add(treasure);for(let i=0;i<11;i++)mesh(new T.CylinderGeometry(.055,.055,.022,10),this.chestGold,treasure,(seeded(i,2)-.5)*.48,.21+seeded(i,4)*.075,(seeded(i,5)-.5)*.27);
  const sparkle=this.glow(g,0xffc65e,.85,0,.5,0);
  mergeParts(g);mergeParts(lid);mergeParts(treasure);
  const o={g,lid,treasure,sparkle,openAmount:chest.open?1:0};lid.rotation.x=-1.9*o.openAmount;treasure.visible=sparkle.visible=!chest.open;this.objectMap.set(chest,o);
 }
 makeBarrel(barrel){
  const g=new T.Group();g.position.set(barrel.x/U,0,barrel.y/U);g.rotation.y=barrel.rotation||0;this.staticGroup.add(g);
  const intact=new T.Group(),rubble=new T.Group();g.add(intact,rubble);const h=barrel.height||.8,r=h*.36;
  // Separate bowed wooden staves and metal hoops catch light along their edges.
  for(let i=0;i<14;i++){const a=i*Math.PI*2/14;const stave=mesh(new T.CylinderGeometry(r*.94,r*.84,h,14,3,true,a,Math.PI*2/14*.95),this.wood,intact,0,h/2,0);}
  for(const y of [.12,h*.5,h-.12]){const hoop=mesh(new T.TorusGeometry(r,.029,6,28),this.iron,intact,0,y,0);hoop.rotation.x=Math.PI/2;}
  mesh(new T.CylinderGeometry(r*.92,r*.92,.045,18),this.wood,intact,0,h-.012,0);
  const shards=[];for(let i=0;i<9;i++){const a=i*2.399,reach=.18+seeded(i,barrel.x)*.35;const shard=block(rubble,Math.cos(a)*reach,.025,Math.sin(a)*reach,.065,.045,h*.52,this.wood);shard.rotation.y=a;shards.push({mesh:shard,x:shard.position.x,z:shard.position.z,a});}
  const hoop=mesh(new T.TorusGeometry(r*.9,.021,6,24),this.iron,rubble,.08,.05,0);hoop.rotation.x=Math.PI/2+.15;
  mergeParts(intact);
  intact.visible=barrel.hp>0;rubble.visible=barrel.hp<=0;this.objectMap.set(barrel,{g,intact,rubble,shards,broken:barrel.hp<=0,age:10});
 }
 updateContainers(w,dt,time){
  for(const chest of w.chests){const o=this.objectMap.get(chest);if(!o)continue;o.g.visible=this.inView(chest);const target=chest.open?1:0;o.openAmount+=(target-o.openAmount)*Math.min(1,dt*9);if(Math.abs(target-o.openAmount)<.002)o.openAmount=target;o.lid.rotation.x=-1.9*o.openAmount;o.treasure.visible=!chest.open;o.sparkle.visible=!chest.open;o.sparkle.material.opacity=.15+Math.sin(time*3)*.035;}
  for(const barrel of w.barrels||[]){const o=this.objectMap.get(barrel);if(!o)continue;o.g.visible=this.inView(barrel);if(barrel.hp<=0&&!o.broken){o.broken=true;o.age=0;}o.age+=dt;o.intact.visible=!o.broken;o.rubble.visible=o.broken;
   o.intact.rotation.z=(barrel.hit||0)>0?Math.sin(time*65)*barrel.hit*.25:0;
   if(o.broken&&o.age<1.2){const t=Math.min(1,o.age/1.1);for(const s of o.shards){s.mesh.position.set(s.x*t,.025+Math.sin(t*Math.PI)*(.25+seeded(s.a,barrel.y)*.35),s.z*t);s.mesh.rotation.set((1-t)*s.a,s.a,(1-t)*2);}}
  }
 }
 makeSite(s,kind,index){
  const g=new T.Group(),relic=new T.Group();
  this.staticGroup.add(g);g.position.set(s.x/U,0,s.y/U);g.add(relic);
  const blue=this.lootMats[1],gold=this.lootMats[2];
  const band=(parent,r,y,m,width=.03)=>{
   const t=mesh(new T.TorusGeometry(r,width,6,40),m,parent,0,y,0);
   t.rotation.x=Math.PI/2;return t;
  };
  mesh(new T.CylinderGeometry(.72,.85,.12,8),this.dark,g,0,.06,0);
  band(g,.64,.14,this.brass,.04);
  const ring=band(g,.9,.07,blue);
  const core=mesh(new T.OctahedronGeometry(.26),blue,relic,0,.95,0);
  if(kind==='rescue'){
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    block(relic,.49*Math.sin(a),.86,.49*Math.cos(a),.045,1.5,.045,this.brass);
   }
   for(const y of [.25,1.54])band(relic,.5,y,this.iron,.085);
   mesh(new T.ConeGeometry(.64,.39,8),this.brass,relic,0,1.79,0);
   mesh(new T.SphereGeometry(.13),blue,core,0,.34,0);
   core.scale.y=1.45;
  }else if(kind==='carry'||kind==='duelists'){
   for(const d of [-1,1]){
    const blade=block(relic,d*.22,.71,0,.088,1.4,.055,this.chestGold);
    blade.rotation.z=-d*.63;
    const gem=mesh(new T.OctahedronGeometry(.12),s.beacon?gold:blue,relic,d*.64,1.28,0);gem.scale.y=1.8;
   }
   const wheel=mesh(new T.TorusGeometry(.42,.05,8,32),this.brass,relic,0,.95,0);
   if(s.beacon){
    mesh(new T.CylinderGeometry(.62,.48,.32,8),this.iron,relic,0,.35,0);
    band(relic,.62,.51,gold);core.material=gold;
   }
   relic.rotation.y=Math.PI/4;
  }else if(kind==='light'||kind==='stand'){
   mesh(new T.CylinderGeometry(.19,.37,.56,8),this.trim,relic,0,.39,0);
   mesh(new T.CylinderGeometry(.48,.22,.29,8),this.iron,relic,0,.74,0);
   band(relic,.47,.89,this.brass,.056);
   core.scale.y=1.9;core.position.y=1.32;
   for(const d of [-1,1])mesh(new T.ConeGeometry(.13,.36,6),gold,core,.23*d,-.07,0).rotation.z=-d*.4;
   if(s.beacon)relic.scale.setScalar(1.38);
  }else if(kind==='ward'||kind==='relay'){
   for(const d of [-1,1]){
    block(relic,.54*d,.73,0,.19,1.25,.19,this.trim);
    block(relic,.36*d,1.54,0,.2,.83,.2,this.brass).rotation.z=d*.63;
   }
   mesh(new T.TorusGeometry(.39,.035,6,36),this.brass,relic,0,.95,0);
   relic.rotation.y=Math.PI/4;
  }else{
   // Raised tally marks match the rune number on the map.
   relic.rotation.y=Math.PI/4;
   for(let j=0;j<=index;j++)block(relic,(j-index/2)*.22,.18,0,.09,.05,.65,blue);
   core.scale.set(.55,1,.55);
  }
  this.glow(core,0x48cfff,1.95,0,0,0);
  this.objectMap.set(s,{relic,core,ring,y:core.position.y});
 }
 updateSites(w,time){
  const t=w.trial;
  if(!t?.sites.length)return;
  const next=t.sites.find(s=>!s.lit),blocked=w.enemies.some(e=>e.guard&&e.hp>0);
  for(const s of t.sites){
   const {core,ring,relic,y}=this.objectMap.get(s);
   const active=!blocked&&!s.lit&&(t.kind==='carry'?!!s.beacon===t.cargo:
    t.kind==='relay'?Math.floor(t.sites.indexOf(s)/2)===Math.floor(t.sites.indexOf(next)/2):
    t.kind==='chain'||t.kind==='runes'?s===next:!s.beacon||s===next);
   relic.visible=!s.lit||t.kind!=='rescue';
   core.visible=active;core.rotation.y=time*2;core.position.y=y+.1*Math.sin(time*3);
   ring.material=s.lit||s.beacon&&active?this.lootMats[2]:active?this.lootMats[1]:this.trim;
   ring.scale.setScalar(active?1+.06*Math.sin(time*4):.86);
  }
 }
 makeObelisk(s,stage){const g=new T.Group();g.position.set(s.x/U,0,s.y/U);this.staticGroup.add(g);const colors=[0x68ddcb,0xb48aff,0xff9550],color=colors[stage]??palettes[stage].accent;
  mesh(new T.CylinderGeometry(.56,.68,.2,8),this.dark,g,0,.1,0);mesh(new T.CylinderGeometry(.37,.5,.16,8),this.brass,g,0,.28,0);
  const crystal=mesh(new T.OctahedronGeometry(.48,0),material(color,{emissive:color,emissiveIntensity:.8,metalness:.45,roughness:.2}),g,0,1.12,0);crystal.scale.y=1.6;
  const ring=mesh(new T.TorusGeometry(.77,.016,8,64),material(color,{emissive:color,emissiveIntensity:2}),g,0,.6,0);ring.rotation.x=Math.PI/2;
  for(let i=0;i<4;i++){const a=i*Math.PI/2;block(g,Math.cos(a)*.48,.56,Math.sin(a)*.48,.12,.65,.12,this.trim);}
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   const tooth=mesh(new T.OctahedronGeometry(.105),this.brass,ring,Math.cos(a)*.77,Math.sin(a)*.77,0);tooth.scale.set(1,.68,1.65);
  }
  const glow=this.glow(g,color,2.8,0,1,0);this.objectMap.set(s,{g,crystal,ring,glow});
 }
 makePortal(exit,stage){const g=new T.Group();g.position.set(exit.x/U,0,exit.y/U);g.rotation.y=Math.PI/4;this.staticGroup.add(g);const stone=this.wallMat;
  for(let i=0;i<=12;i++){const a=i*Math.PI/12;const b=block(g,Math.cos(a)*.94,1.35+Math.sin(a)*.96,0,.28,.33,.4,stone);b.rotation.z=a-Math.PI/2;}
  block(g,-.94,.65,0,.3,1.4,.45,stone);block(g,.94,.65,0,.3,1.4,.45,stone);
  const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{clock:{value:0},open:{value:0},color:{value:new T.Color([0x5edbd1,0xbc8cff,0xf4ad61][stage]??palettes[stage].accent)}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform float clock;uniform float open;uniform vec3 color;void main(){vec2 p=(vUv-.5)*2.;float r=length(p);float a=atan(p.y,p.x);float swirl=sin(a*5.+r*20.-clock*3.)*.5+.5;float rim=pow(max(0.,1.-abs(r-.83)*8.),2.);float power=(1.-smoothstep(.8,1.,r));vec3 c=color*(.15+swirl*.45+rim*2.8)*(0.3+open*.7);gl_FragColor=vec4(c,power*(.65+open*.25));}'});
  const portal=mesh(new T.PlaneGeometry(1.7,2.3,1,1),mat,g,0,1.22,.025);portal.castShadow=false;this.portal={g,mat,glow:this.glow(g,0xecc78c,3.1,0,1.2,0)};
 }
 makeActor(e,player){
  if(player){const hero=createHero(e.id,e.gear),g=new T.Group();g.add(hero.root);this.dynamicGroup.add(g);const ring=mesh(new T.RingGeometry(.30,.335,48),new T.MeshBasicMaterial({color:COLORS[e.id],transparent:true,opacity:.65,side:T.DoubleSide,depthWrite:false}),g,0,.018,0);ring.rotation.x=-Math.PI/2;ring.castShadow=false;const a={g,hero,ring,legend:!!e.gear?.legend,lastX:e.x,lastY:e.y,lastAttack:0};this.actorMap.set(e,a);return a;}
  const id=e.type,stage=this.current.stage;
  if(stage>=3){
   const actor=createCreature(e,stage,this.creatureMats,mesh,mergeParts);
   this.dynamicGroup.add(actor.g);this.actorMap.set(e,actor);return actor;
  }
  const model=id==='boss'?['imp','archer','boss'][stage]:id;
  const source=this.models[MODEL[model]],rig=cloneSkeleton(source.scene),g=new T.Group();
  g.add(rig);this.dynamicGroup.add(g);
  const boss=id==='boss',archer=model==='archer';
  const scale=boss?1.62:e.elite?1.23:id==='brute'?.96:.73;
  rig.scale.set(scale,scale*1.16,scale);
  // Equip each skeleton at its animated grip, so attacks carry the weapon.
  const hand=rig.getObjectByName(T.PropertyBinding.sanitizeNodeName('handslot.r')),weapon=new T.Group();
  hand.add(weapon);
  const shaft=mesh(new T.CylinderGeometry(.027,.034,archer?.84:.91,8),this.iron,weapon,0,.12,0);
  if(archer){
   for(const sign of [-1,1]){
    const limb=block(weapon,0,sign*.34,.07,.048,.39,.04,this.brass);
    limb.rotation.x=sign*.73;
   }
   block(weapon,0,0,.205,.009,.96,.009,this.wood);
  }else{
   const mace=mesh(new T.IcosahedronGeometry(boss?.235:.137,1),this.iron,weapon,0,.54,0);
   mesh(new T.TorusGeometry(boss?.217:.131,.024,6,10),this.brass,weapon,0,.54,0).rotation.x=Math.PI/2;
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3,r=boss?.269:.16;
    const spike=mesh(new T.ConeGeometry(.048,boss?.19:.115,5),this.brass,weapon,r*Math.sin(a),.54+r*Math.cos(a),0);
    spike.rotation.z=-a;
   }
  }
  mergeParts(weapon);
  if(boss&&stage!==2){
   const crown=new T.Group(),color=stage===0?0x60fa98:0xd484ff;
   const jewel=this.jewel=material(color,{emissive:color,emissiveIntensity:1.3});
   rig.getObjectByName('head').add(crown);
   if(stage===0){
    for(const side of [-1,1]){
     const beam=mesh(new T.CylinderGeometry(.052,.13,.96,7),this.wood,crown,side*.68,.91,0);
     beam.rotation.z=-side*.8;
     for(let i=0;i<3;i++){
      const tine=mesh(new T.ConeGeometry(.103,.62-i*.06,6),i===1?this.brass:jewel,crown,side*(.56+.23*i),1.11+i*.19,0);
      tine.rotation.z=side*(.26-i*.24);
     }
     const pad=mesh(new T.IcosahedronGeometry(.28,0),this.wood,rig.getObjectByName('chest'),side*.35,.16,0);
     pad.scale.y=.75;
    }
    mesh(new T.OctahedronGeometry(.15),jewel,crown,0,.73,.53);
   }else{
    mesh(new T.TorusGeometry(.93,.035,6,48),this.brass,crown,0,.68,-.34);
    for(let i=-4;i<=4;i++){
     const a=i*.45;
     const facet=mesh(new T.OctahedronGeometry(.155),jewel,crown,Math.sin(a)*.94,.68+Math.cos(a)*.94,-.34);
     facet.rotation.z=-a;facet.scale.y=i%2?1.5:2.55;
    }
   }
   mergeParts(crown);this.glow(g,color,2.2,0,1.75,0);
  }
  if(boss&&stage===2){
   const helm=new T.Group();rig.getObjectByName('head').add(helm);
   const crown=mesh(new T.CylinderGeometry(.535,.512,.14,16,1,true),this.brass,helm,0,.852,0);
   for(let i=0;i<10;i++){
    const a=i*Math.PI/5,rx=Math.sin(a),rz=Math.cos(a);
    const point=mesh(new T.OctahedronGeometry(.104),this.brass,helm,rx*.51,1.03,rz*.51);
    point.scale.set(1,i%2?2.2:3.7,1);
    mesh(new T.OctahedronGeometry(.058),this.cinder,helm,rx*.561,.865,rz*.561);
   }
   mergeParts(helm);
   for(const sign of [-1,1]){
    const pad=new T.Group();rig.getObjectByName('chest').add(pad);pad.position.set(sign*.36,.185,0);
    const shell=mesh(new T.IcosahedronGeometry(.254,1),this.iron,pad);
    shell.scale.set(1,.65,1);mesh(new T.TorusGeometry(.243,.024,6,14),this.brass,pad).rotation.x=Math.PI/2;
    for(let i=0;i<3;i++){
     const tooth=mesh(new T.ConeGeometry(.054,.30,6),this.cinder,pad,sign*.154,.166,i*.12-.12);
     tooth.rotation.z=-sign*.51;
    }
    mergeParts(pad);
   }
   this.glow(g,0xff6c27,2.4,0,1.7,0);
  }
  if(e.elite){
   const banner=new T.Group();rig.getObjectByName('chest').add(banner);
   for(const side of [-1,1]){
    const crystal=mesh(new T.OctahedronGeometry(.155),this.lootMats[3],banner,side*.4,.26,0);
    crystal.scale.y=2.2;crystal.rotation.z=-side*.65;
   }
   mesh(new T.TorusGeometry(.51,.024,6,20),this.lootMats[3],banner,0,.48,-.29);
   this.glow(g,0xe71830,1.95,0,1.42,0);
  }
  const mixer=new T.AnimationMixer(rig),actions={};for(const clip of source.animations)actions[clip.name]=mixer.clipAction(clip);
  const ring=mesh(new T.RingGeometry(boss?.67:.27,boss?.71:.30,48),new T.MeshBasicMaterial({color:0xc94022,transparent:true,opacity:.42,side:T.DoubleSide,depthWrite:false}),g,0,.022,0);ring.rotation.x=-Math.PI/2;ring.castShadow=false;
  const a={g,rig,mixer,actions,head:rig.getObjectByName('head'),state:null,lastX:e.x,lastY:e.y,lastAttack:0,ring,dead:false};this.actorMap.set(e,a);return a;
 }
 animateActor(e,player,dt,time,menu=false){const a=this.actorMap.get(e)||this.makeActor(e,player);const movement=Math.hypot(e.x-a.lastX,e.y-a.lastY),moving=movement>.01;
  if((e.champion||e.guard)&&!a.marker){
   if(e.champion)a.g.scale.multiplyScalar(1.22);
   a.marker=mesh(new T.OctahedronGeometry(.14),this.lootMats[e.champion?2:3],a.g,0,2.25,0);
   a.marker.scale.y=1.6;
  }
  if(a.marker)a.marker.rotation.y=time*3;
  if(a.hero){let angle=menu?.51+Math.sin(time*.5)*.1:Math.atan2(e.dx,e.dy),delta=angle-a.g.rotation.y;delta=Math.atan2(Math.sin(delta),Math.cos(delta));a.g.rotation.y+=delta*Math.min(1,dt*14);a.g.position.set(e.x/U,menu?.36:0,e.y/U);a.g.scale.setScalar(menu?1:1.09);a.ring.visible=!menu;animateHero(a.hero,e,dt,moving,time);a.lastX=e.x;a.lastY=e.y;a.ring.material.opacity=e.hp<=0?.15:.65;a.g.visible=true;return;}
  if(a.custom){
   a.g.position.set(e.x/U,0,e.y/U);
   const target=e.facing??(moving?Math.atan2(e.x-a.lastX,e.y-a.lastY):a.g.rotation.y);
   const delta=target-a.g.rotation.y;
   a.g.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*14);
   a.animate(time,moving);a.lastX=e.x;a.lastY=e.y;a.g.visible=true;return;
  }
  let state='Idle';
  if(e.hp<=0)state='Death_A';else if(e.magic>.4)state='Spellcast_Shoot';else if(e.attack>.5&&!menu)state=e.type==='archer'?'1H_Ranged_Shoot':'1H_Melee_Attack_Slice_Horizontal';else if(moving)state='Running_A';
  if(a.state!==state){a.actions[a.state]?.fadeOut(.1);const action=a.actions[state]||a.actions.Idle;if(state==='Death_A'){action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;}else action.setLoop(T.LoopRepeat,Infinity);action.reset().fadeIn(.12).play();a.state=state;}
  if(e.attack>a.lastAttack+.08&&state!=='Idle'&&state!=='Running_A')a.actions[state]?.reset();
  let angle=player?Math.atan2(e.dx,e.dy):moving?Math.atan2(e.x-a.lastX,e.y-a.lastY):a.g.rotation.y;
  if(menu)angle=player?Math.PI/4:Math.PI*1.2;
  let delta=angle-a.g.rotation.y;delta=Math.atan2(Math.sin(delta),Math.cos(delta));a.g.rotation.y+=delta*Math.min(1,dt*14);
  const hovering=e.type==='boss'&&this.current.stage===1;
  if(hovering)a.rig.position.y=.29+Math.sin(time*2.2)*.09;
  a.g.position.set(e.x/U,0,e.y/U);a.lastX=e.x;a.lastY=e.y;a.lastAttack=e.attack;
  // Hit flashes preserve material textures instead of replacing the whole model.
  a.ring.material.opacity=player?(e.hp<=0?.15:.65):.25;
  a.mixer.update(dt*(e.dashing>0?2:1));if(a.head)a.head.scale.setScalar(e.type==='boss'?.62:.68);a.g.visible=true;
 }
 pickup(item,time){let g=this.objectMap.get(item);if(!g){g=new T.Group();this.dynamicGroup.add(g);this.objectMap.set(item,g);const gold=material(0xe5b54b,{metalness:.8,roughness:.3}),glass=material(0x9f6bea,{emissive:0x6b3195,emissiveIntensity:.6,metalness:.15,roughness:.15});
   if(item.type==='relic'){
    const legend=item.slot==='legend',gem=this.lootMats[legend?2:1];
    const core=mesh(new T.OctahedronGeometry(.18),gem,g,0,.48,0);
    core.scale.set(legend?.50:1,legend?2.6:1.45,.64);
    if(legend){block(g,0,.29,0,.51,.055,.075,this.brass);block(g,0,.16,0,.055,.34,.052,this.iron);}
    mesh(new T.TorusGeometry(.35,.017,8,32),gem,g).rotation.x=Math.PI/2;
    this.glow(g,legend?0xff9933:0x38caff,1.5,0,.50,0);
   }
   if(item.type==='gold'){for(let i=0;i<4;i++)mesh(new T.CylinderGeometry(.10,.10,.025,12),gold,g,seeded(i,3)*.15,.03*i,seeded(i,5)*.1);}
   if(item.type==='potion'){mesh(new T.SphereGeometry(.13,12,12),glass,g,0,.1,0);mesh(new T.CylinderGeometry(.05,.045,.13,10),glass,g,0,.23,0);mesh(new T.CylinderGeometry(.055,.055,.045,10),this.brass,g,0,.31,0);this.glow(g,0xa674ff,.6,0,.15,0);}
   if(item.type==='key'){const ring=mesh(new T.TorusGeometry(.075,.025,8,16),gold,g,-.08,.09,0);ring.rotation.x=Math.PI/2;block(g,.07,.09,0,.2,.04,.04,gold);block(g,.15,.09,.04,.03,.04,.1,gold);this.glow(g,0xf8c84d,.5,0,.1,0);}
   if(item.type==='food'){mesh(new T.CylinderGeometry(.23,.2,.04,20),this.brass,g,0,.02,0);const meat=mesh(new T.SphereGeometry(.14,12,8),material(0xa65328),g,0,.12,0);meat.scale.set(1.3,.7,1);const bone=mesh(new T.CylinderGeometry(.025,.025,.2,8),material(0xe7d1a2),g,.17,.1,0);bone.rotation.z=Math.PI/2;}
  }g.position.set(item.x/U,.07+Math.sin(time*2+item.x)*.03,item.y/U);g.rotation.y=time*.3;return g;}
 project(x,y,z=0){V.set(x/U,z/U,y/U).project(this.camera);return{x:(V.x*.5+.5)*this.width,y:(-.5*V.y+.5)*this.height};}
 unproject(x,y){this.ray.setFromCamera(new T.Vector2(x/this.width*2-1,1-y/this.height*2),this.camera);const p=new T.Vector3();this.ray.ray.intersectPlane(this.ground,p);return{x:p.x*U,y:p.z*U};}
 draw(w,{dt,time,mode,width,height,camera,selected}){
  if(!this.loaded)return;
  const menu=mode==='menu';if(this.current!==w||this.menuView!==menu||this.openVault!==!!w.vault?.open)this.reset(w,menu);this.realmArt.update(time);
  if(this.width!==width||this.height!==height){this.width=width;this.height=height;this.renderer.setSize(width,height,false);this.composer.setSize(width,height);this.camera.aspect=width/height;this.camera.updateProjectionMatrix();}
  const x=camera.x/U,z=camera.y/U;
  const distance=w.players.length>1?12.6:11.2;
  // Perspective gives height and depth; this heading matches screen-relative controls.
  if(menu){
   const orbit=Math.PI/4+Math.sin(time*.39)*.14;
   const radius=selected==='arcanist'?5.98:5.56;
   this.camera.position.set(x+Math.sin(orbit)*radius,2.18,z+Math.cos(orbit)*radius);
   this.camera.lookAt(x,selected==='arcanist'?1.54:1.34,z);
  }else{
   this.camera.position.set(x+distance*.64, distance*.96,z+distance*.64);this.camera.lookAt(x,.3,z);
  }
  this.camera.setViewOffset(width,height,menu?-width*.239:0,menu?-height*.016:0,width,height);this.camera.updateMatrixWorld();this.ao.ssaoMaterial.uniforms.cameraProjectionMatrix.value.copy(this.camera.projectionMatrix);this.ao.ssaoMaterial.uniforms.cameraInverseProjectionMatrix.value.copy(this.camera.projectionMatrixInverse);
  this.sun.position.set(x-5,18,z-8);this.sun.target.position.set(x,0,z);this.heroLight.position.set(x+(menu?1.2:0),menu?2.8:3.23,z+(menu?1.65:0));
  this.heroLight.intensity=menu?6:16;
  const nearest=[...this.torches].sort((a,b)=>(a.x-x)**2+(a.z-z)**2-((b.x-x)**2+(b.z-z)**2));this.torchLights.forEach((l,i)=>{const t=nearest[i];l.visible=!!t;if(t){l.position.set(t.x,1.48,t.z+.5);l.intensity=menu?6:(w.stage===3?5:16)+Math.sin(time*8+t.n*13)*2;}});
  this.fireMaterial.uniforms.clock.value=time;for(const b of this.banners){const v=b.cloth.geometry.attributes.position;for(let i=0;i<v.count;i++){const y=b.rest[i*3+1],t=(.48-y)/.96;v.setZ(i,b.rest[i*3+2]+Math.sin(time*2.4+t*4+b.cloth.parent.position.x)*.035*t);}v.needsUpdate=true;b.cloth.geometry.computeVertexNormals();}
  for(const t of this.torches){t.flame.scale.y=1.0+Math.sin(time*13+t.n*7)*.3;t.glow.material.opacity=.48+Math.sin(time*9+t.n)*.06;}
  const present=new Set([...w.players,...w.enemies,...(w.boss?[w.boss]:[])]);
  for(const [e,a] of this.actorMap)if(!present.has(e)||(a.hero&&a.legend!==!!e.gear?.legend)){this.dynamicGroup.remove(a.g);a.mixer?.stopAllAction();a.hero?.dispose();a.g.traverse(o=>{if(o.userData.generated)o.geometry?.dispose();});if(!a.custom)a.ring.material.dispose();this.actorMap.delete(e);}
  for(const p of w.players)this.animateActor(p,true,dt,time,menu);
  for(const e of [...w.enemies,...(w.boss?[w.boss]:[])]){if(e.hp>0&&this.inView(e))this.animateActor(e,false,dt,time,menu);else if(this.actorMap.has(e))this.actorMap.get(e).g.visible=false;}
  for(const s of w.spawners){const o=this.objectMap.get(s);o.crystal.visible=o.ring.visible=o.glow.visible=s.hp>0;o.crystal.rotation.y=time*.6;o.crystal.position.y=1.1+Math.sin(time*2)*.09;o.ring.rotation.z=time*.6;o.ring.rotation.x=Math.PI/2+Math.sin(time*1.3)*.31;o.ring.position.y=.91+Math.sin(time*1.7)*.21;}
  if(this.rune){this.rune.rotation.y=time*1.7;this.rune.position.y=.7+.09*Math.sin(time*3);}
  this.updateSites(w,time);
  this.updateContainers(w,dt,time);
  const liveItems=new Set(w.pickups);for(const [key,g] of this.objectMap)if(key.type&&g.isGroup&&!liveItems.has(key)){this.dynamicGroup.remove(g);
   g.traverse(o=>{if(o.userData.generated)o.geometry?.dispose();if(o.isSprite)o.material.dispose()});
   this.objectMap.delete(key);}
  for(const item of w.pickups)this.pickup(item,time);
  this.portal.mat.uniforms.clock.value=time;this.portal.mat.uniforms.open.value=(!w.trial||w.trial.done)&&w.spawners.every(s=>s.hp<=0)&&!w.enemies.some(e=>e.elite&&e.hp>0)&&(!w.boss||w.boss.hp<=0)?1:0;
  this.combatFX.update(w,dt,time);
  this.renderer.info.reset();this.composer.render();
 }
 inView(e){V.set(e.x/U,1,e.y/U).project(this.camera);return Math.abs(V.x)<1.22&&Math.abs(V.y)<1.4&&V.z<1;}
 diagnostics(){return{arches:!!this.realmArt?.shafts,sites:this.current?.trial?.sites.length||0,gateOpen:this.portal?.mat.uniforms.open.value,loaded:this.loaded,renderer:'WebGL 3D',ambientOcclusion:true,realm:this.current?.stage,species:[...this.actorMap.keys()].map(e=>e.species).filter(Boolean),heroStyle:'detailed-arcade',surfaceTextures:hasSurfaces(),antialiasSamples:this.composer.renderTarget1.samples,heroes:[...this.actorMap].filter(([e,a])=>a.hero).map(([e,a])=>({id:e.id,model:a.hero.root.name,height:a.hero.height,articulated:true})),models:Object.keys(this.models).length,actors:this.actorMap.size,calls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,chests:this.current?.chests.map(c=>{const o=this.objectMap.get(c);return{open:c.open,lidAngle:o?.lid.rotation.x,treasureVisible:o?.treasure.visible};})||[],barrels:(this.current?.barrels||[]).map(b=>{const o=this.objectMap.get(b);return{hp:b.hp,intactVisible:o?.intact.visible,rubbleVisible:o?.rubble.visible};})};}
}
window.DungeonRenderer=DungeonRenderer;
