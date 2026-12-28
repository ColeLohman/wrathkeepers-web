/* Original articulated arcade heroes. Geometry and animation authored for Emberfall. */
import * as T from './vendor/three/build/three.module.js';
import {surface} from './surface-materials.js';
import {RoundedBoxGeometry} from './vendor/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from './vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

const Y=new T.Vector3(0,1,0);
const GOLD=0xc99b43, STEEL=0xadb7c4;
const palettes={
 warden:{skin:0xbc8861,cloth:0x7e2426,leather:0x423022,metal:0x8e7560,trim:GOLD,hair:0x41291d,width:1.12,height:2.27},
 ranger:{skin:0xd4ae81,cloth:0x28543a,leather:0x523b25,metal:0x798078,trim:0xb09a58,hair:0x966331,width:.86,height:2.30},
 arcanist:{skin:0xc0a087,cloth:0x203563,leather:0x493d32,metal:0x797f96,trim:0xd1ad56,hair:0xd8d1bb,width:.94,height:2.76},
 valkyrie:{skin:0xd7a77d,cloth:0x244d70,leather:0x4b3026,metal:0xcbb166,trim:0xf0d49b,hair:0xbc853a,width:.87,height:2.53}
};
let weave;
function fabric(){if(weave)return weave;const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),image=ctx.createImageData(64,64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const n=216+((x*13+y*37)%21)+((x+y)%2)*13,i=(y*64+x)*4;image.data[i]=image.data[i+1]=image.data[i+2]=n;image.data[i+3]=255;}ctx.putImageData(image,0,0);weave=new T.CanvasTexture(c);weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.colorSpace=T.SRGBColorSpace;return weave;}
function mat(color,kind='cloth'){
 const map=surface(kind)||(kind==='cloth'?fabric():null),metal=kind==='metal',cloth=kind==='cloth';
 const material=new T.MeshPhysicalMaterial({color,map,bumpMap:map,bumpScale:metal?.004:cloth?.002:.003,roughness:metal?.38:kind==='skin'?.68:kind==='leather'?.76:.90,metalness:metal?.82:0,sheen:cloth?.35:kind==='skin'?.12:0,sheenColor:new T.Color(color),sheenRoughness:.8,clearcoat:metal?.15:0,clearcoatRoughness:.4,specularIntensity:kind==='skin'?.38:1});
 // Preserve class colors while adding surface wear; bump retains the full fine detail.
 if(map){const detail=metal?.45:cloth?.65:.55;material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\n#ifdef USE_MAP\ndiffuseColor.rgb = diffuse * mix(vec3(1.0), sampledDiffuseColor.rgb, ${detail});\n#endif`);};material.customProgramCacheKey=()=>`hero-surface-${kind}-v4`;}
 return material;
}
function part(parent,geo,material,x=0,y=0,z=0){const uv=geo.attributes.uv;if(uv){let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(let i=0;i<uv.count;i++){minX=Math.min(minX,uv.getX(i));minY=Math.min(minY,uv.getY(i));maxX=Math.max(maxX,uv.getX(i));maxY=Math.max(maxY,uv.getY(i));}if(minX<0||minY<0||maxX>1||maxY>1)for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)-minX)/(maxX-minX||1),(uv.getY(i)-minY)/(maxY-minY||1));}
 const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;m.userData.generated=true;parent.add(m);return m;}
function ell(parent,m,x,y,z,sx,sy,sz,segments=24){const g=new T.SphereGeometry(1,Math.max(segments,18),16);g.scale(sx,sy,sz);return part(parent,g,m,x,y,z);}
function box(parent,m,x,y,z,w,h,d){return part(parent,new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.16),m,x,y,z);}
function profile(parent,m,points,x=0,y=0,z=0,depth=1,segments=24){const curve=new T.CatmullRomCurve3(points.map(([r,h])=>new T.Vector3(r,h,0)));const profile=curve.getPoints(Math.max(24,points.length*5)).map(v=>new T.Vector2(Math.max(.0001,v.x),v.y));const geo=new T.LatheGeometry(profile,Math.max(segments,24));geo.scale(1,1,depth);return part(parent,geo,m,x,y,z);}
function tube(parent,m,points,r=.015){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));return part(parent,new T.TubeGeometry(curve,Math.max(8,points.length*5),r,6,false),m);}
function rod(parent,m,a,b,r1=.025,r2=r1){const av=new T.Vector3(...a),bv=new T.Vector3(...b),delta=bv.clone().sub(av),mid=av.clone().add(bv).multiplyScalar(.5);const o=part(parent,new T.CylinderGeometry(r2,r1,delta.length(),10),m,...mid.toArray());o.quaternion.setFromUnitVectors(Y,delta.normalize());return o;}
function panel(parent,m,outline,depth=.035){const shape=new T.Shape();outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();return part(parent,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.012,bevelThickness:.01}),m);}
function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
function mergeRigid(g){for(const c of [...g.children])if(c.isGroup)mergeRigid(c);const batches=new Map();for(const c of [...g.children])if(c.isMesh){if(!batches.has(c.material))batches.set(c.material,[]);batches.get(c.material).push(c);}for(const [m,list] of batches){if(list.length<2)continue;const geos=list.map(o=>{o.updateMatrix();return (o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix);});const merged=mergeGeometries(geos);geos.forEach(o=>o.dispose());if(!merged)continue;list.forEach(o=>{g.remove(o);o.geometry.dispose();});part(g,merged,m);}}
function bands(parent,m,x,y,z,r,depth=1){return profile(parent,m,[[r,y-.025],[r,y+.025]],x,0,z,depth);}
function gem(parent,m,x,y,z,size=.055){const o=part(parent,new T.OctahedronGeometry(size),m,x,y,z);o.scale.z=.6;return o;}

export function createHero(id,gear={}){
 const p=palettes[id],root=new T.Group(),body=group(root,0,1.01,0);
 root.name=`ArcadeHero_${id}`;
 const m={skin:mat(p.skin,'skin'),cloth:mat(p.cloth),leather:mat(p.leather,'leather'),metal:mat(p.metal,'metal'),gold:mat(p.trim,'metal'),hair:mat(p.hair,'hair'),dark:mat(0x19191c),white:mat(0xe1dfd1,'skin'),steel:mat(STEEL,'metal')};
 m.gem=new T.MeshStandardMaterial({color:id==='arcanist'?0x83c7ff:id==='ranger'?0x94cd86:0xe1ad60,emissive:id==='arcanist'?0x2265c9:0x56330b,emissiveIntensity:.65,metalness:.3,roughness:.22});
 const muscular=id==='warden',wizard=id==='arcanist',valk=id==='valkyrie',ranger=id==='ranger';
 // A full-height torso, anatomically spaced shoulders, and a small head establish adult proportions.
 profile(body,muscular?m.skin:valk?m.metal:m.cloth,[[.18,0],[.21,.08],[.19,.19],[.25,.38],[.295,.50],[.25,.57],[.13,.62]],0,0,0,.64);
 if(muscular){for(const s of [-1,1]){ell(body,m.skin,s*.13,.45,.12,.15,.11,.08);ell(body,m.skin,s*.085,.24,.13,.08,.12,.04);}for(const s of [-1,1])tube(body,m.leather,[[s*.23,.56,.08],[s*.15,.36,.175],[s*.07,.12,.14]],.04);}
 if(valk){for(const s of [-1,1])ell(body,m.metal,s*.115,.43,.145,.125,.13,.062);tube(body,m.gold,[[-.23,.52,.13],[0,.35,.225],[.23,.52,.13]],.02);gem(body,m.gem,0,.48,.216,.07);}
 if(ranger){const vest=panel(body,m.leather,[[-.20,.08],[-.21,.36],[-.13,.54],[0,.47],[.13,.54],[.21,.36],[.20,.08]]);vest.position.z=.115;for(let i=0;i<6;i++){rod(body,m.gold,[-.04,.16+i*.047,.159],[.04,.19+i*.047,.159],.005);rod(body,m.gold,[.04,.16+i*.047,.16],[-.04,.19+i*.047,.16],.005);}}
 // Belt, embossed clasp, and overlapping hip panels.
 profile(body,m.leather,[[.213,.025],[.218,.105]],0,0,0,.76);box(body,m.gold,0,.069,.179,.10,.10,.032);gem(body,m.gem,0,.07,.206,.034);
 if(!wizard){for(let i=-2;i<=2;i++){const t=panel(body,muscular?m.cloth:valk?m.metal:m.cloth,[[-.045,.03],[-.066,-.24],[.01,-.30],[.067,-.24],[.045,.03]],.016);t.position.set(i*.082,-.005,.12-Math.abs(i)*.013);t.rotation.y=i*.17;}}
 const head=group(body,0,.755,0);
 ell(body,m.skin,0,.645,0,.085,.11,.085);
 // Cheekbones, brow, nose, jaw, ears and inset eyes remain readable under the game camera.
 profile(head,m.skin,[[valk?.035:.045,-.155],[valk?.072:.093,-.12],[valk?.105:.12,-.035],[valk?.106:.117,.065],[.085,.126],[.015,.15]],0,0,0,.87,16);
 for(const s of [-1,1]){ell(head,m.skin,s*.119,-.015,0,.025,.046,.028,10);ell(head,m.skin,s*.064,-.055,.075,.042,.027,.018);ell(head,m.dark,s*.044,.016,.100,.027,.008,.007,10);ell(head,m.white,s*.044,.014,.106,.016,.004,.003,10);const brow=box(head,m.hair,s*.047,.036,.105,.057,.012,.015);brow.rotation.z=-s*.13;}
 ell(head,m.skin,0,-.008,.105,valk?.015:.018,.040,.025,10);box(head,m.hair,0,-.098,.089,.046,.006,.01);
 const hair=group(head);profile(hair,m.hair,[[.122,.025],[.13,.080],[.10,.137],[.012,.16]],0,0,-.018,.86);
 if(muscular){const beard=profile(head,m.hair,[[.01,-.265],[.069,-.20],[.109,-.105],[.09,-.08]],0,0,.068,.68,10);const beardVertices=beard.geometry.attributes.position;for(let i=0;i<beardVertices.count;i++)beardVertices.setZ(i,beardVertices.getZ(i)+Math.max(0,-beardVertices.getY(i)-.10)*.72);beard.geometry.computeVertexNormals();for(const s of [-1,1]){const moustache=ell(head,m.hair,s*.038,-.07,.108,.049,.015,.014);moustache.rotation.z=-s*.12;}}
 // Segmented limbs pivot at anatomical joints instead of stretching during movement.
 const arms={},legs={};
 for(const s of [-1,1]){
  const name=s<0?'right':'left',arm=group(body,s*.285,.51,0),fore=group(arm,0,-.30,0),hand=group(fore,0,-.285,0);
  ell(arm,muscular?m.skin:wizard?m.cloth:ranger?m.cloth:m.skin,0,-.08,0,.105,.16,.103);
  profile(arm,muscular?m.skin:wizard?m.cloth:ranger?m.cloth:m.skin,[[.069,-.315],[.085,-.24],[.097,-.13],[.072,.015]],0,0,0,.95);
  ell(fore,m.skin,0,-.02,0,.069,.075,.069);
  profile(fore,wizard?m.cloth:m.skin,[[.046,-.27],[.061,-.18],[.079,-.065],[.062,.018]],0,0,0,.95);
  if(!wizard){profile(fore,ranger?m.leather:m.metal,[[.053,-.27],[.076,-.11],[.081,-.085]],0,0,.002,.96);bands(fore,m.gold,0,-.1,0,.082);bands(fore,m.gold,0,-.248,0,.061);}
  else{profile(fore,m.cloth,[[.11,-.28],[.074,-.09],[.075,.02]],0,0,0,1);bands(fore,m.gold,0,-.255,0,.105);}
  ell(hand,m.skin,0,-.052,.017,.045,.07,.042,12);ell(hand,m.skin,-s*.045,-.032,.032,.016,.037,.018,8);
  if(!wizard){const shoulder=ell(arm,muscular?m.metal:valk?m.metal:m.leather,s*.012,.014,-.004,muscular?.15:.13,.088,.14);for(let i=0;i<3;i++)ell(arm,m.gold,s*.09,-.02+i*.035,.102,.014,.014,.014,8);if(muscular)for(let i=0;i<3;i++)part(arm,new T.ConeGeometry(.03,.125,6),m.steel,s*(.06+i*.035),.1,.02-i*.045);}
  const leg=group(body,s*.118,-.015,0),shin=group(leg,0,-.445,0),foot=group(shin,0,-.43,.035);
  profile(leg,valk?m.skin:muscular?m.skin:m.cloth,[[.062,-.43],[.087,-.29],[.113,-.12],[.108,0]],0,0,0,.94);
  ell(shin,m.skin,0,-.005,.015,.069,.065,.067);
  profile(shin,ranger?m.leather:muscular?m.leather:valk?m.metal:m.cloth,[[.045,-.41],[.065,-.34],[.083,-.11],[.07,.005]],0,0,0,.93);
  if(!wizard){bands(shin,m.gold,0,-.06,0,.082);bands(shin,m.gold,0,-.34,0,.059);const knee=ell(shin,valk?m.gold:m.metal,0,.005,.049,.068,.066,.033);}
  ell(foot,valk?m.metal:m.leather,0,-.035,.047,.072,.07,.139,12);box(foot,m.dark,0,-.083,.051,.145,.032,.25);
  arms[name]={upper:arm,fore,hand};legs[name]={upper:leg,shin,foot};
 }
 const cape=group(body,0,.52,-.105),clothPanels=[];
 // Tailored cloth surfaces with sculpted folds. All capes articulate with the stride.
 const capeGeo=new T.PlaneGeometry(wizard?.65:valk?.61:.48,wizard?1.3:.94,10,14),pos=capeGeo.attributes.position;
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),t=(y+(wizard?1.3:.94)/2)/(wizard?1.3:.94);pos.setXYZ(i,x*(1.15-t*.55),y-(wizard?1.3:.94)/2,-.055-Math.sin((1-t)*Math.PI)*.13+Math.cos(x*37)*.022*(1-t));}capeGeo.computeVertexNormals();
 const capeMat=m.cloth.clone();capeMat.onBeforeCompile=m.cloth.onBeforeCompile;capeMat.customProgramCacheKey=m.cloth.customProgramCacheKey;capeMat.side=T.DoubleSide;const capeMesh=part(cape,capeGeo,capeMat);const capeRest=new Float32Array(capeGeo.attributes.position.array);clothPanels.push(cape);
 if(wizard){
  const robe=group(body,0,0,0);const geo=new T.CylinderGeometry(.205,.37,.96,32,8,true),v=geo.attributes.position;for(let i=0;i<v.count;i++){const y=v.getY(i),a=Math.atan2(v.getZ(i),v.getX(i)),fold=1+Math.cos(a*12)*.055;v.setXYZ(i,v.getX(i)*fold,y,v.getZ(i)*fold*.76);}geo.computeVertexNormals();part(robe,geo,m.cloth,0,-.44,0);bands(robe,m.gold,0,-.885,0,.37,.76);bands(robe,m.gold,0,-.81,0,.349,.76);
  for(const s of [-1,1]){tube(body,m.gold,[[s*.10,.57,.10],[s*.15,.31,.175],[s*.11,.08,.174]],.017);tube(robe,m.gold,[[s*.10,0,.18],[s*.14,-.43,.22],[s*.23,-.9,.235]],.015);}
  for(let i=0;i<5;i++){const y=.40-i*.08;gem(body,m.gold,0,y,.173,.023);}for(const s of [-1,1])for(let i=0;i<3;i++){const ornament=part(robe,new T.TorusGeometry(.038,.006,4,5),m.gold,s*(.14+i*.025),-.3-i*.18,.245);}
  const beard=profile(head,m.hair,[[0,-.49],[.07,-.37],[.115,-.16],[.097,-.067]],0,0,.089,.52,12);const beardVertices=beard.geometry.attributes.position;for(let i=0;i<beardVertices.count;i++)beardVertices.setZ(i,beardVertices.getZ(i)+Math.max(0,-beardVertices.getY(i)-.10)*.40);beard.geometry.computeVertexNormals();for(const s of [-1,1])tube(head,m.hair,[[s*.005,-.056,.133],[s*.048,-.07,.138],[s*.10,-.13,.108]],.018);
  const brim=part(head,new T.CylinderGeometry(.265,.25,.032,24),m.cloth,0,.12,0);profile(head,m.cloth,[[.20,.13],[.17,.20],[.095,.46],[.027,.68],[0,.77]],0,0,0,1,18);bands(head,m.gold,0,.19,0,.177);gem(head,m.gem,0,.245,.155,.051);
  for(let i=0;i<4;i++)gem(head,m.gold,Math.sin(i*1.9)*(.13-i*.026),.31+i*.085,Math.cos(i*1.9)*(.13-i*.026),.023);
  const staff=group(arms.right.hand,0,-.04,.028);rod(staff,m.leather,[0,-.8,0],[0,.9,0],.025,.022);for(const y of [-.65,.39,.68,.88])bands(staff,m.gold,0,y,0,.034);for(const s of [-1,1])tube(staff,m.gold,[[0,.61,0],[s*.13,.82,0],[s*.09,1.02,0],[s*.045,1.07,0]],.025);const crystal=part(staff,new T.OctahedronGeometry(.115),m.gem,0,.91,0);crystal.scale.y=1.6;arms.right.weapon=staff;
 } else if(muscular){
  profile(head,m.metal,[[.137,.03],[.15,.06],[.136,.15],[.07,.20],[.015,.225]],0,0,-.025,.88,14);bands(head,m.gold,0,.047,-.025,.15,.89);box(head,m.gold,0,.095,.124,.035,.16,.025);
  for(const s of [-1,1]){const curve=new T.CatmullRomCurve3([new T.Vector3(s*.11,.12,-.015),new T.Vector3(s*.225,.17,-.01),new T.Vector3(s*.255,.29,.005),new T.Vector3(s*.21,.39,.03)]);const hornGeo=new T.TubeGeometry(curve,12,.05,8,false);const attr=hornGeo.attributes.position;for(let i=0;i<attr.count;i++){const t=Math.floor(i/9)/12,center=curve.getPointAt(t);const v=new T.Vector3().fromBufferAttribute(attr,i).sub(center).multiplyScalar(1-t*.92).add(center);attr.setXYZ(i,v.x,v.y,v.z);}hornGeo.computeVertexNormals();part(head,hornGeo,m.white);}
  const axe=group(arms.right.hand,0,-.05,.025);rod(axe,m.leather,[0,-.38,0],[0,.88,0],.026);for(let i=0;i<5;i++)bands(axe,m.gold,0,-.20+i*.085,0,.030);const blade=panel(axe,m.steel,[[-.04,.61],[-.22,.75],[-.37,.68],[-.32,.45],[-.14,.42],[-.04,.50],[.04,.50],[.14,.42],[.32,.45],[.37,.68],[.22,.75],[.04,.61]],.045);blade.position.z=-.025;tube(axe,m.gold,[[-.32,.47],[-.15,.45],[-.05,.52],[.05,.52],[.15,.45],[.32,.47]].map(([x,y])=>[x,y,.027]),.011);gem(axe,m.gem,0,.58,.057,.052);arms.right.weapon=axe;
 } else if(ranger){
  // Open hood, pointed ears, and a real recurved bow replace the former crossbow silhouette.
  const hoodGeo=new T.SphereGeometry(.174,32,20,Math.PI*.76,Math.PI*1.48,0,Math.PI*.83);hoodGeo.scale(1,1.16,1);part(head,hoodGeo,m.cloth,0,.035,-.025);
  for(const s of [-1,1]){const ear=part(head,new T.ConeGeometry(.025,.13,6),m.skin,s*.155,.002,0);ear.rotation.z=-s*.92;tube(head,m.gold,[[s*.135,.03,.055],[s*.11,.13,.079],[s*.03,.195,.046]],.008);}
  const bow=group(arms.left.hand,0,-.03,.03);tube(bow,m.leather,[[0,-.59,0],[.04,-.50,.06],[.03,-.27,.17],[0,0,.20],[.03,.27,.17],[.04,.50,.06],[0,.59,0]],.023);rod(bow,m.white,[0,-.59,0],[0,.59,0],.003);for(const s of [-1,1])bands(bow,m.gold,0,s*.06,.20,.028);arms.left.weapon=bow;
  const quiver=group(body,-.12,.25,-.20);quiver.rotation.z=-.3;profile(quiver,m.leather,[[.08,-.30],[.09,.20],[.094,.23]],0,0,0,.78);bands(quiver,m.gold,0,.19,0,.096,.78);for(let i=0;i<5;i++){const x=(i%3-1)*.043,z=(i%2)*.06;rod(quiver,m.leather,[x,-.12,z],[x,.41,z],.006);const feather=box(quiver,m.white,x,.37,z,.035,.07,.007);feather.rotation.z=.2;}
 } else {
  // Winged gold helm, flowing hair, articulated gold greaves, sword and heater shield.
  for(const s of [-1,1])for(let i=0;i<4;i++)tube(head,m.hair,[[s*(.045+i*.023),.10,-.07],[s*(.09+i*.015),-.13,-.10],[s*(.105+i*.02),-.32,-.075]],.025);
  profile(head,m.metal,[[.138,.034],[.145,.09],[.11,.18],[.03,.23]],0,0,-.012,.86,16);box(head,m.gold,0,.09,.123,.032,.16,.028);gem(head,m.gem,0,.16,.115,.039);
  for(const s of [-1,1])for(let i=0;i<4;i++){const wing=panel(head,i%2?m.gold:m.steel,[[0,0],[s*(.20-i*.025),.075+i*.055],[s*(.29-i*.029),.19+i*.042],[s*.025,.13]],.012);wing.position.set(s*.128,.10,-.035-i*.018);wing.rotation.y=s*.16;}
  const sword=group(arms.right.hand,0,-.04,.025);rod(sword,m.leather,[0,-.16,0],[0,.15,0],.024);ell(sword,m.gold,0,-.18,0,.04,.04,.035);rod(sword,m.gold,[-.14,.15,0],[.14,.15,0],.025);const blade=panel(sword,m.steel,[[-.052,.18],[-.043,.82],[0,1.01],[.043,.82],[.052,.18]],.022);blade.position.z=-.011;rod(sword,m.gold,[0,.21,.022],[0,.74,.022],.007);arms.right.weapon=sword;
  const shield=group(arms.left.fore,0,-.12,.11);const shape=[[-.21,.23],[0,.28],[.21,.23],[.18,-.15],[0,-.34],[-.18,-.15]];panel(shield,m.gold,shape,.045);const inset=panel(shield,m.cloth,shape.map(([x,y])=>[x*.86,y*.86]),.02);inset.position.z=.055;const crest=panel(shield,m.gold,[[-.11,.08],[-.04,.05],[0,.16],[.04,.05],[.11,.08],[.04,-.04],[0,-.19],[-.04,-.04]],.012);crest.position.z=.09;gem(shield,m.gem,0,.01,.117,.045);arms.left.weapon=shield;
 }
 // Mantles fasten at the collar and overlap the shoulder joints.
 if(muscular||ranger||wizard){
  for(const sign of [-1,1]){
   const fold=ell(body,m.cloth,sign*.161,.553,.039,.194,.066,.146);
   fold.rotation.z=sign*.11;
   tube(body,m.gold,[[sign*.021,.536,.182],[sign*.13,.502,.181],[sign*.29,.538,.142]],.011);
   const clasp=ell(body,m.gold,sign*.205,.532,.181,.049,.05,.014);
   gem(body,m.gem,sign*.205,.532,.203,.028);
  }
  if(ranger){
   for(const sign of [-1,1]){
    tube(head,m.hair,[[sign*.089,.11,.076],[sign*.114,-.039,.071],[sign*.125,-.172,.08],[sign*.093,-.26,.121]],.019);
    tube(head,m.cloth,[[0,.199,.085],[sign*.119,.147,.062],[sign*.151,-.014,.04],[sign*.141,-.162,.027]],.029);
   }
  }
 }
 if(muscular){
  for(const sign of [-1,1]){
   const guard=panel(head,m.metal,[[0,.06],[.06,.049],[.062,-.074],[.026,-.123],[0,-.05]],.012);
   guard.position.set(sign*.096,0,.078);guard.rotation.y=sign*.82;
   if(sign<0)guard.scale.x=-1;
   tube(head,m.gold,[[sign*.103,.062,.091],[sign*.129,-.021,.062],[sign*.119,-.089,.048]],.008);
  }
 }
 if(!wizard){
  for(const leg of Object.values(legs)){
   const toe=ell(leg.foot,m.metal,0,-.033,.132,.079,.058,.082);
   for(let i=0;i<3;i++){
    const strap=ell(leg.foot,m.leather,0,.006+i*.018,.09-i*.03,.076,.021,.034);
    strap.rotation.x=.4;
   }
  }
 }
 // Layered equipment, engraved trim, stitching and individually modeled hair strands.
 for(const [name,arm] of Object.entries(arms)){
  const sign=name==='right'?-1:1;
  if(!wizard){for(let k=0;k<3;k++){const plate=ell(arm.upper,ranger?m.leather:m.metal,sign*.035,-.025-k*.055,-.017,.126-k*.011,.055,.128-k*.006);for(let j=0;j<4;j++)ell(arm.upper,m.gold,sign*(.04+j*.020),-.035-k*.055,.09,.008,.008,.006,8);}for(let j=0;j<5;j++)box(arm.fore,m.gold,0,-.12-j*.023,.072,.075,.005,.009);}
  for(let j=0;j<4;j++){ell(arm.hand,m.skin,(j-1.5)*.018,-.096,.030,.011,.032,.019,8);}
 }
 for(const leg of Object.values(legs)){if(!wizard){const shinplate=panel(leg.shin,ranger?m.leather:m.metal,[[-.045,-.06],[.045,-.06],[.035,-.31],[0,-.36],[-.035,-.31]],.012);shinplate.position.z=.065;tube(leg.shin,m.gold,[[0,-.07,.085],[-.018,-.17,.083],[0,-.30,.075],[.018,-.17,.083],[0,-.07,.085]],.005);}}
 for(let i=0;i<11;i++){const x=(i-5)*.016;if(wizard||muscular){const end=wizard?-.47:-.245,start=-.10,depth=wizard?.14:.12;tube(head,m.hair,[[x,start,depth],[x*.8,(start+end)*.5,depth+.055],[x*.18,end,depth+.095]],.007);}else if(valk){tube(head,m.hair,[[x,.11,-.101],[x*1.2,-.1,-.123],[x*1.6,-.31,-.09]],.01);}}
 if(wizard||ranger){for(const sign of [-1,1])for(let i=0;i<9;i++){const y=.15+i*.043;rod(body,m.gold,[sign*.16,y,.164],[sign*.15,y+.013,.168],.003);}}
 // A woven mail gorget and small linked rings under the warrior's harness.
 if(muscular||valk){for(let row=0;row<3;row++)for(let col=0;col<7;col++){const link=part(body,new T.TorusGeometry(.012,.003,4,8),m.steel,(col-3)*.026,.555-row*.022,.102+Math.abs(col-3)*.008);link.rotation.y=(col-3)*.12;}}
 // Forged fittings stay attached to the animated weapon, pauldrons and greaves.
 const grip=(ranger?arms.left:arms.right).weapon;
 if(grip&&gear.legend){
  const radiant=new T.MeshStandardMaterial({color:0xffd77e,emissive:0xff8c26,emissiveIntensity:1.8,metalness:.65,roughness:.25});
  m.legend=radiant;
  const height=ranger?.46:wizard?.86:valk?.34:.62;
  for(const sign of [-1,1]){
   const jewel=gem(grip,radiant,sign*.072,height,ranger?.12:.07,.051);
   jewel.scale.y=2.7;jewel.rotation.z=-sign*.31;
  }
  part(grip,new T.TorusGeometry(.117,.009,6,24),radiant,0,height,ranger?.12:.065);
 }
 for(let i=0;grip&&i<Math.min(5,gear.weapon);i++){
  gem(grip,m.gem,0,(ranger?.12:.21)+i*.05,ranger?.205:.033,.023);
 }
 for(const side of ['left','right']){
  for(let i=0;i<Math.min(5,gear.armor);i++){
   gem(arms[side].upper,m.gem,(i-2)*.035,-.021,.115,.022);
  }
  for(let i=0;i<Math.min(5,gear.boots);i++){
   bands(legs[side].shin,m.gold,0,-.18-i*.03,0,.082);
  }
 }
 // Each cloak carries a class crest woven into the moving fabric.
 const silk=document.createElement('canvas');silk.width=384;silk.height=640;
 const ink=silk.getContext('2d');
 ink.fillStyle='#'+p.cloth.toString(16).padStart(6,'0');ink.fillRect(0,0,384,640);
 ink.strokeStyle='#ffdc8e';ink.lineWidth=5;
 for(const d of [12,26])ink.strokeRect(d,d,384-d*2,640-2*d);
 for(let i=0;i<7;i++){
  const x=48+i*48;ink.beginPath();ink.moveTo(x-19,590);ink.lineTo(x,565);ink.lineTo(x+19,590);ink.stroke();
 }
 ink.translate(192,305);ink.scale(1,.81);
 const points=[8,5,12,6][['warden','ranger','arcanist','valkyrie'].indexOf(id)];
 for(let i=0;i<points;i++){
  ink.rotate(2*Math.PI/points);
  ink.beginPath();ink.moveTo(0,36);ink.lineTo(-23,79);ink.lineTo(0,137);ink.lineTo(23,79);ink.closePath();ink.stroke();
 }
 for(const r of [29,105,144]){ink.beginPath();ink.arc(0,0,r,0,Math.PI*2);ink.stroke()}
 const crest=new T.CanvasTexture(silk);crest.colorSpace=T.SRGBColorSpace;crest.anisotropy=4;
 capeMat.color.set(0xffffff);capeMat.map=crest;capeMat.onBeforeCompile=()=>{};capeMat.customProgramCacheKey=()=>'embroidered';
 // A layered gorget, articulated gilded shoulders and contrasting breastplate.
 for(const s of [-1,1]){
  const upper=arms[s<0?'right':'left'].upper;
  const fabric=ranger?m.leather:wizard?m.cloth:m.metal;
  for(let j=0;j<3;j++){
   const shell=ell(upper,fabric,s*(.061+j*.012),.057-j*.059,0,.157-j*.014,.07,.176-j*.009);
   shell.rotation.z=-s*(.18+j*.07);
   const rim=ell(upper,m.gold,s*(.064+j*.012),.034-j*.059,0,.158-j*.014,.038,.18-j*.009);
   rim.rotation.z=shell.rotation.z;
  }
  const stud=gem(upper,m.gem,s*.083,.046,.173,.032);stud.scale.y=1.48;
  for(let j=0;j<5;j++){
   const a=j*.55+.35;
   ell(upper,m.gold,s*(.055+.155*Math.cos(a)),.094,.153*Math.sin(a),.013,.014,.013,10);
  }
  if(muscular||valk){
   const outline=[[.009,.30],[.007,.486],[.168,.575],[.252,.458],[.177,.317],[.072,.245]];
   const plate=panel(body,muscular?m.leather:m.metal,outline.map(([x,y])=>[x*s,y]),.031);
   plate.position.z=.177;plate.rotation.y=s*.31;
   tube(body,m.gold,[[s*.218,.469,.162],[s*.159,.357,.19],[s*.068,.286,.223],[0,.321,.225]],.012);
   for(let j=0;j<3;j++)rod(body,m.gold,[s*.05,.38+j*.04,.222],[s*.141,.417+j*.04,.192],.006);
  }
  if(ranger||wizard){
   tube(body,m.gold,[[s*.204,.532,.17],[s*.12,.465,.205],[0,.414,.218]],.01);
   for(let j=0;j<3;j++)gem(body,m.gold,s*(.03+.04*j),.44+.023*j,.212-.012*j,.015);
  }
 }
 const clasp=part(body,new T.TorusGeometry(.061,.012,8,12),m.gold,0,.433,.235);
 clasp.scale.y=1.29;gem(body,m.gem,0,.435,.244,.051).scale.y=1.35;
 if(muscular){
  for(const s of [-1,1]){
   tube(head,m.gold,[[s*.14,.07,.02],[s*.093,.081,.097],[s*.041,.079,.123],[0,.044,.136]],.009);
   for(let i=0;i<3;i++)gem(head,m.gold,s*(.048+i*.03),.115,.111-i*.018,.012);
   tube(grip,m.gold,[[s*.084,.579,.045],[s*.217,.67,.045],[s*.313,.64,.045],[s*.271,.53,.045],[s*.16,.503,.045]],.009);
  }
  gem(head,m.gem,0,.107,.145,.027);
 }
 root.scale.set(p.width*.96,.93,.96);
 mergeRigid(root);
 const hero={root,body,head,arms,legs,cape,capeMesh,capeRest,materials:[...Object.values(m),capeMat],id,phase:0,attack:0,cast:0,death:0,wasAttack:0,wasMagic:0,height:p.height*.93};
 hero.dispose=()=>{crest.dispose();root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});hero.materials.forEach(m=>m.dispose());};
 return hero;
}

const lerp=(a,b,t)=>a+(b-a)*t;
export function animateHero(h,e,dt,moving,time){
 const {body,head,arms,legs,id}=h;
 if(e.attack>h.wasAttack+.06)h.attack=1;
 if(e.magic>h.wasMagic+.15)h.cast=1;
 h.wasAttack=e.attack||0;h.wasMagic=e.magic||0;
 h.attack=Math.max(0,h.attack-dt/(id==='warden'?.46:.33));h.cast=Math.max(0,h.cast-dt/.70);
 h.death=lerp(h.death,e.hp<=0?1:0,Math.min(1,dt*7));
 h.phase+=dt*(e.dashing>0?20:10);
 const stride=moving&&e.hp>0?1:0,sin=Math.sin(h.phase),swing=sin*.58*stride;
 body.position.y=1.01+(moving?Math.abs(Math.cos(h.phase))*.027:Math.sin(time*2)*.008);
 body.rotation.set(-h.death*1.45+(e.dashing>0?.2:0),0,0);body.position.y-=h.death*.65;
 head.rotation.y=Math.sin(time*.7)*.04;head.rotation.x=-h.cast*.1;
 for(const [name,sign] of [['right',1],['left',-1]]){
  const leg=legs[name],arm=arms[name];leg.upper.rotation.x=swing*sign;leg.shin.rotation.x=Math.max(0,-sin*sign)*.65*stride;leg.foot.rotation.x=-leg.shin.rotation.x*.25;
  arm.upper.rotation.set(-swing*sign*.55,0,sign*.10);arm.fore.rotation.set(-.14-Math.max(0,sin*sign)*.20*stride,0,0);
 }
 if(!moving){arms.right.fore.rotation.x=-.36;arms.left.fore.rotation.x=-.28;arms.right.upper.rotation.x=-.12;arms.left.upper.rotation.x=-.10;legs.right.upper.rotation.z=-.025;legs.left.upper.rotation.z=.025;}
 else{legs.right.upper.rotation.z=legs.left.upper.rotation.z=0;}
 // Bent knees, staggered feet and an open guard keep weapons clear of the torso.
 const ready=e.hp>0&&!moving;
 if(ready){
  const breath=.023*Math.sin(time*2);
  legs.right.upper.rotation.set(.16,0,-.107);legs.left.upper.rotation.set(-.165,0,.131);
  legs.left.shin.rotation.x=.175;legs.right.shin.rotation.x=.06;
  legs.right.foot.rotation.set(-.22,-.21,0);legs.left.foot.rotation.set(-.01,.19,0);
  arms.right.upper.rotation.set(-.27+breath,0,-.32);arms.left.upper.rotation.set(-.17-breath,0,.30);
  arms.right.fore.rotation.x=-.51;arms.left.fore.rotation.x=-.45;
  body.rotation.y=.12;head.rotation.y-=.09;
 }else{legs.right.foot.rotation.y=legs.left.foot.rotation.y=0;}
 const hit=Math.sin((1-h.attack)*Math.PI);
 if(h.attack>0){if(id==='ranger'){arms.left.upper.rotation.set(-1.1,0,-.1);arms.left.fore.rotation.x=-.2;arms.right.upper.rotation.set(-.65,-.6,.2);arms.right.fore.rotation.x=-1.65+hit*.4;body.rotation.y=-.22;}else{arms.right.upper.rotation.x=-.30-hit*1.7;arms.right.upper.rotation.z=.10-hit*.35;arms.right.fore.rotation.x=-.15-hit*.5;body.rotation.y=hit*.24;}}
 else body.rotation.y=lerp(body.rotation.y,0,Math.min(1,dt*8));
 if(arms.right.weapon){
  const weapon=arms.right.weapon;
  weapon.rotation.x=(ready?.87:.45)*(1-hit);
  weapon.rotation.z=(id==='arcanist'?.37:.66)*(1-hit);
 }
 if(id==='ranger'){
  arms.left.weapon.rotation.set(.61*(1-hit),.86,-.56*(1-hit));
 }
 if(id==='valkyrie')arms.left.weapon.rotation.set(.39,-.21,.08);
 if(h.cast>0){arms.left.upper.rotation.x=-1.6*Math.sin(h.cast*Math.PI);arms.left.upper.rotation.z=-.35;arms.right.upper.rotation.x=-.6;}
 const cloth=h.capeMesh.geometry.attributes.position,rest=h.capeRest;
 for(let i=0;i<cloth.count;i++){const x=rest[i*3],y=rest[i*3+1],t=Math.min(1,Math.max(0,-y/(id==='arcanist'?1.3:.94)));cloth.setZ(i,rest[i*3+2]+Math.sin(time*3.2+t*5+x*9)*(.025+stride*.055)*t*t);}
 cloth.needsUpdate=true;h.capeMesh.geometry.computeVertexNormals();
 h.cape.rotation.x=.08+(moving?.15:0)+Math.sin(h.phase*.7)*(.025+stride*.07);h.cape.rotation.z=sin*.035*stride;
 if(e.hp<=0){arms.right.upper.rotation.z=.7;arms.left.upper.rotation.z=-.6;}
}
