// Articulated creatures for the four outer realms. Their feet, wings and horns
// are local to the rig so a moving monster keeps its silhouette from every angle.
import * as T from './vendor/three/build/three.module.js';

export function creatureMaterials(stage,p){
 const mat=(color,metalness=.2,roughness=.67,glow=0)=>new T.MeshStandardMaterial({
  color,metalness,roughness,emissive:glow,emissiveIntensity:1.55,flatShading:true,side:T.DoubleSide
 });
 return {
  shell:mat([0x65b9dd,0x156877,0x493225,0x322336][stage-3],.42,.46),
  dark:mat(p.rock),light:mat([0xd5ffff,0xffc44d,0xadcb64,0xc34823][stage-3],.48,.38),
  bone:mat([0xbce8fa,0xe3c389,0xe9dcb9,0xbf9177][stage-3]),
  gem:mat(p.accent,.12,.28,p.accent),gold:mat(0xebad49,.7,.32),
  red:mat(0xfa2332,.1,.2,0xf91d28),ink:mat(0x120f21)
 };
}

export function createCreature(e,stage,m,mesh,merge){
 const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group();g.position.set(x,y,z);parent?.add(g);return g;
 };
 const root=group(),rig=group(root),body=group(rig),limbs=[],wings=[];
 const boss=e.type==='boss',big=e.type==='brute',ranged=e.type==='archer';
 const beast=e.species==='Rimewolf'||e.species==='Hollow Hart';
 const bat=e.species==='Cinderbat'||e.species==='Magma Drake';
 const bug=e.species==='Scarab',wisp=e.species==='Lantern Wisp';
 const flying=bat||wisp||(stage===4&&boss);
 const ball=(g,mat,x,y,z,a,b,c,detail=0)=>{
  const o=mesh(new T.IcosahedronGeometry(1,detail),mat,g,x,y,z);o.scale.set(a,b,c);return o;
 };
 const rod=(g,mat,a,b,r,end=r,sides=7)=>{
  const start=new T.Vector3(...a),dir=new T.Vector3(...b).sub(start),mid=start.addScaledVector(dir,.5);
  const o=mesh(new T.CylinderGeometry(end,r,dir.length(),sides),mat,g,mid.x,mid.y,mid.z);
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return o;
 };
 const ring=(g,mat,y,z,r,width)=>mesh(new T.TorusGeometry(r,width,6,28),mat,g,0,y,z);
 const spike=(g,mat,x,y,z,u,v,w,r)=>rod(g,mat,[x,y,z],[u,v,w],r,.003,5);
 const face=(g,y,z,width)=>{
  for(const s of [-1,1]){
   ball(g,m.ink,s*width,y,z,.092,.062,.052);
   ball(g,m.gem,s*width,y,z+.035,.062,.03,.035);
  }
 };
 const wing=(s,r)=>{
  const g=group(body,s*.2,1.06,-.09);wings.push({g,s});
  const points=[[0,0,0],[s*.36,.58,0],[s*r,.22,-.22],[s*r*.78,-.06,-.18],[s*r*.6,-.34,-.2],[s*.22,-.27,-.1]];
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  geo.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);geo.computeVertexNormals();
  mesh(geo,m.light,g);
  for(const i of [1,2,3,4,5])rod(g,m.dark,points[0],points[i],.04,.012);
  rod(g,m.dark,points[1],points[2],.055,.01);
  spike(g,m.bone,...points[1],s*.39,.75,.04,.04);
 };
 const leg=(x,y,z,phase,thickness)=>{
  const g=group(body,x,y,z);limbs.push({g,phase});
  rod(g,m.dark,[0,0,0],[0,-y+.09,0],thickness,thickness*.69);
  ball(g,m.shell,0,-y*.56,.035,thickness*1.25,thickness*1.5,thickness);
  ball(g,m.dark,0,-y+.085,.06,thickness,.1,thickness*1.46);
 };
 if(beast){
  ball(body,m.shell,0,.69,0,.34,.39,.68,1);
  ball(body,m.light,0,.88,.32,.39,.43,.41);
  rod(body,m.shell,[0,.8,.3],[0,1.18,.54],.29,.21);
  ball(body,m.bone,0,1.19,.58,.27,.32,.3,1);
  ball(body,m.bone,0,1.08,.8,.17,.16,.24);
  ball(body,m.ink,0,1.1,.98,.13,.083,.075);
  face(body,1.24,.811,.13);
  spike(body,m.light,0,.65,-.48,0,1.03,-1.02,.18);
  for(const s of [-1,1]){
   leg(s*.18,.62,.38,s,.105);leg(s*.18,.62,-.36,-s,.12);
   spike(body,m.bone,s*.18,1.28,.56,s*.36,1.61,.46,.12);
   if(boss){
    rod(body,m.gold,[s*.13,1.36,.5],[s*.76,1.9,.41],.085,.05);
    for(let j=0;j<4;j++){
     const x=s*(.23+j*.17),y=1.45+j*.145;
     spike(body,j%2?m.gem:m.light,x,y,.48,x+s*(j*.11-.1),y+.49,.34,.065);
    }
    for(let i=0;i<5;i++)ball(body,m.gem,s*.32,.74+.05*Math.sin(i),i*.16-.34,.032,.046,.05);
   }else for(let i=0;i<4;i++)spike(body,m.bone,s*.14,.94,.27-i*.16,s*.24,1.24,.06-i*.16,.075);
  }
 }else if(bug){
  ball(body,m.dark,0,.27,0,.41,.26,.48,1);
  for(const s of [-1,1]){
   ball(body,m.shell,s*.16,.38,-.045,.2,.19,.41,1);
   rod(body,m.gold,[s*.04,.53,-.31],[s*.04,.54,.26],.028);
   for(let i=0;i<3;i++){
    const g=group(body,s*.29,.28,(i-1)*.24);limbs.push({g,phase:i===1?s:-s});
    rod(g,m.gold,[0,0,0],[s*.2,.075,0],.054,.04);
    spike(g,m.ink,s*.2,.075,0,s*.28,-.28,(i-1)*.14,.055);
   }
   spike(body,m.gold,s*.15,.24,.35,s*.09,.29,.68,.075);
  }
  face(body,.32,.4,.14);
 }else if(wisp){
  ball(body,m.gem,0,1,0,.17,.32,.17,1);
  ring(body,m.gold,1,0,.37,.04);
  for(const y of [.63,1.37])ball(body,m.shell,0,y,0,.28,.16,.28);
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3;
   rod(body,m.gold,[Math.cos(a)*.21,.67,Math.sin(a)*.21],[Math.cos(a)*.21,1.33,Math.sin(a)*.21],.02);
   spike(body,m.gem,Math.cos(a)*.16,.6,Math.sin(a)*.16,0,.15,0,.04);
  }
 }else if(bat){
  ball(body,m.dark,0,.92,0,.25,.27,.46,1);
  ball(body,m.light,0,1.09,.3,.25,.25,.24);
  face(body,1.13,.49,.12);
  for(const s of [-1,1]){
   wing(s,ranged?1.1:.74);
   spike(body,m.bone,s*.12,1.24,.25,s*.27,1.52,.09,.092);
   spike(body,m.bone,s*.09,.99,.46,s*.09,.82,.51,.04);
  }
  if(ranged){
   rod(body,m.dark,[0,.94,-.28],[0,.68,-.88],.14,.045);
   spike(body,m.gem,0,.68,-.88,0,.91,-1.18,.095);
   for(let i=0;i<4;i++)spike(body,m.gem,0,1.1,.08-i*.14,0,1.36-i*.07,-.1-i*.14,.07);
  }
 }else{
  const robe=stage===4||ranged,armor=stage===5?m.dark:m.shell;
  if(robe){
   rod(body,m.shell,[0,.22,0],[0,.99,0],.39,.22,10);
   for(let j=0;j<4;j++)rod(body,j%2?m.gold:m.bone,[0,.25+.13*j,0],[0,.29+.13*j,0],.39-.031*j,.38-.031*j,10);
  }else for(const s of [-1,1])leg(s*.18,.68,0,s,.15);
  ball(body,armor,0,.93,0,.4,.48,.28,1);
  rod(body,m.gold,[0,.69,0],[0,.77,0],.32,.34,12);
  ball(body,m.gem,0,1.04,.283,.078,.15,.067);
  ball(body,stage===4?m.gold:m.dark,0,1.45,.015,.3,.32,.275,1);
  face(body,1.46,.254,.114);
  for(const s of [-1,1]){
   const arm=group(body,s*.385,1.15,0);limbs.push({g:arm,phase:-s,arm:true});
   rod(arm,armor,[0,0,0],[s*.08,-.43,.14],.165,.11);
   ball(arm,m.light,s*.08,-.48,.16,.145,.14,.14);
   ball(arm,armor,0,0,0,.247,.208,.239,1);
   if(stage===3){
    for(let j=0;j<3;j++)spike(arm,j===1?m.gem:m.bone,s*.05,.06,j*.12-.13,s*(.28+j*.07),.32+j*.07,j*.12-.12,.1);
    for(let j=0;j<(boss?5:2);j++)spike(body,j%2?m.shell:m.light,s*(j*.064+.03),1.58,0,s*(j*.125+.04),2.16-j*.09,-.14,.09);
   }else if(stage===4){
    for(let j=0;j<6;j++)rod(body,j%2?m.gold:m.shell,[s*.26,1.72-j*.105,-.06],[s*.29,1.615-j*.105,0],.12,.13,6);
    ball(arm,m.gold,0,.09,0,.245,.09,.25);
   }else if(stage===5){
    rod(body,m.dark,[s*.22,1.56,0],[s*.4,1.93,-.18],.08,.02);
    for(let j=0;j<4;j++)ball(arm,j%2?m.light:m.gem,s*.14,.09+j*.055,-.1+j*.06,.07,.09,.1);
   }else{
    for(let j=0;j<3;j++)spike(arm,m.dark,s*.1,.05,j*.12-.15,s*.36,.34,j*.12-.19,.105);
    rod(body,m.light,[s*.18,1.6,0],[s*.43,1.77,.03],.11,.067);
    spike(body,m.bone,s*.43,1.77,.03,s*.51,2.07,-.1,.074);
    if(boss)wing(s,1.25);
   }
   if(s===1&&(ranged||boss||stage===4)){
    rod(arm,m.gold,[.13,-.96,.21],[.13,.42,.21],.033);
    ball(arm,m.gem,.13,.49,.21,.092,.16,.092);
    if(stage===4)ring(arm,m.gold,.54,.21,.179,.035);
   }
  }
  if(boss&&stage===4){
   ring(body,m.gold,1.74,-.31,.57,.052);
   ball(body,m.gem,0,1.94,-.19,.26,.26,.08,1);
   for(let i=0;i<14;i++){
    const a=i*Math.PI/7;spike(body,m.gold,.54*Math.cos(a),1.74+.54*Math.sin(a),-.31,.78*Math.cos(a),1.74+.78*Math.sin(a),-.31,.05);
   }
  }
 }
 if(e.elite)ring(body,m.red,1.46,-.28,.55,.034);
 for(const {g} of [...limbs,...wings])merge(g);
 merge(body);
 const size=boss?1.58:e.elite?1.19:big?.98:ranged?.87:beast?.87:bug?1:.73;
 rig.scale.setScalar(size);
 const ringMesh=mesh(new T.RingGeometry(size*.36,size*.4,32),e.elite?m.red:m.gem,root,0,.019,0);
 ringMesh.rotation.x=-Math.PI/2;ringMesh.castShadow=false;
 return {g:root,rig,custom:true,lastX:e.x,lastY:e.y,ring:ringMesh,animate(t,moving){
   const step=Math.sin(t*(bug?19:9)+e.y*.008)*(moving?.5:.055);
   body.position.y=flying?.11+.1*Math.sin(t*3):Math.abs(step)*.074;
   body.rotation.x=e.rush>0?.25:0;
   for(const l of limbs)l.g.rotation.x=step*l.phase-(l.arm&&e.attack>.5?.91:0);
   for(const w of wings)w.g.rotation.z=w.s*Math.sin(t*(boss?3:10))*.43;
   if(wisp)body.rotation.y=t*1.25;
 }};
}
