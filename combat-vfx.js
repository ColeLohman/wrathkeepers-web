import * as T from './vendor/three/build/three.module.js';
const COLORS={warden:0xffbd64,ranger:0xa8e797,arcanist:0xa9a1ff,valkyrie:0xb6e6ff};
const add=(g,geo,mat,x=0,y=0,z=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m;};
export class CombatVFX {
 constructor(scene){this.root=new T.Group();scene.add(this.root);this.shots=new Map();this.zones=new Map();this.bursts=[];this.cooldowns=new WeakMap();this.lights=Array.from({length:4},()=>{const l=new T.PointLight(0xffb66b,0,3,2);this.root.add(l);return l;});}
 disposeGroup(g){g.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});g.removeFromParent();}
 reset(){for(const mesh of this.zones.values())this.disposeGroup(mesh);this.zones.clear();for(const s of this.shots.values()){this.disposeGroup(s.g);s.unused.forEach(m=>m.dispose());}for(const b of this.bursts)this.disposeGroup(b.g);this.shots.clear();this.bursts=[];this.cooldowns=new WeakMap();this.lights.forEach(l=>l.intensity=0);}
 shot(p,color){const g=new T.Group();this.root.add(g);const metal=new T.MeshStandardMaterial({color:0xc9d3df,metalness:.85,roughness:.28}),wood=new T.MeshStandardMaterial({color:0x5b3d27,roughness:.9}),glow=new T.MeshBasicMaterial({color,transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false});const body=new T.Group();g.add(body);
  if(p.type==='arrow'){const shaft=add(body,new T.CylinderGeometry(.013,.013,.43,8),wood);shaft.rotation.z=-Math.PI/2;const tip=add(body,new T.ConeGeometry(.04,.12,8),metal,.26,0,0);tip.rotation.z=-Math.PI/2;for(let i=0;i<3;i++){const feather=add(body,new T.PlaneGeometry(.13,.055),glow,-.18);feather.rotation.x=i*Math.PI/3;}}
  else if(p.type==='axe'){const handle=add(body,new T.CylinderGeometry(.018,.018,.40,8),wood);handle.rotation.z=.35;const blade=add(body,new T.CylinderGeometry(.135,.135,.026,6),metal,0,.12,0);blade.rotation.x=Math.PI/2;}
  else if(p.type==='blade'){const blade=add(body,new T.OctahedronGeometry(.15),metal);blade.scale.set(2,.3,.65);}
  else{add(body,new T.IcosahedronGeometry(p.enemy?.085:.11,2),glow);for(let i=0;i<2;i++){const ring=add(body,new T.TorusGeometry(.15,.013,5,20),glow);ring.rotation.x=i*Math.PI/2;}}
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6*3),3));geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,0,1,0,0,1,1,1],2));
  // MSAA can interpolate just outside the trail UVs on Apple GPUs. Fractional
  // powers of negative values produce NaNs that spread through the bloom blur.
  const ribbon=new T.Mesh(geometry,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{color:{value:new T.Color(color)}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform vec3 color;void main(){vec2 uv=clamp(vUv,0.,1.);float a=pow(uv.x,1.5)*pow(max(0.,1.-abs(uv.y*2.-1.)),1.2);gl_FragColor=vec4(color*1.8,a*.65);}'}));g.add(ribbon);
  const s={g,body,ribbon,angle:Math.atan2(p.dy,p.dx),age:0,unused:[metal,wood,glow]};this.shots.set(p,s);return s;
 }
 cast(p){const g=new T.Group();g.position.set(p.x/64,.025,p.y/64);this.root.add(g);const mats=[],color=COLORS[p.id],make=()=>{const m=new T.MeshBasicMaterial({color,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});mats.push(m);return m;};
  for(const [r,w] of [[.8,.016],[1.0,.024],[1.18,.008]]){const ring=add(g,new T.RingGeometry(r-w,r+w,96),make());ring.rotation.x=-Math.PI/2;}
  for(let i=0;i<12;i++){const a=i*Math.PI/6,rune=add(g,new T.OctahedronGeometry(.055),make(),Math.cos(a)*.94,.025,Math.sin(a)*.94);rune.scale.set(.6,.3,1.5);rune.rotation.y=-a;}
  this.bursts.push({g,mats,age:0});if(this.bursts.length>8)this.disposeGroup(this.bursts.shift().g);
 }
 // Project countdowns onto the floor so characters occlude the effect.
 updateZones(zones=[]){
  const colors={ice:0x53eaff,sun:0xffc736,roots:0x86fa52,magma:0xff431e};
  for(const [z,mesh] of this.zones)if(!zones.includes(z)){
   this.disposeGroup(mesh);this.zones.delete(z);
  }
  for(const z of zones){
   let mesh=this.zones.get(z);
   if(!mesh){
    const mat=new T.ShaderMaterial({
     transparent:true,depthWrite:false,
     uniforms:{color:{value:new T.Color(colors[z.kind])},progress:{value:0}},
     vertexShader:'varying vec2 coord;void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`varying vec2 coord;uniform float progress;uniform vec3 color;
      void main(){
       float r=length(coord);
       if(r>1.)discard;
       float edge=smoothstep(.91,.95,r);
       float front=1.-smoothstep(.01,.059,abs(r-progress));
       float fill=1.-smoothstep(progress,progress+.03,r);
       float ticks=step(.89,cos(12.*atan(coord.y,coord.x+.00001)))*step(.78,r);
       float glow=max(max(edge,ticks),front);
       gl_FragColor=vec4(color*(.85+glow*.92),min(1.,.12+fill*.32+.78*glow));
      }`
    });
    mesh=add(this.root,new T.PlaneGeometry(2,2),mat,z.x/64,.038,z.y/64);
    mesh.rotation.x=-Math.PI/2;mesh.scale.setScalar(z.radius/64);mesh.renderOrder=2;
    this.zones.set(z,mesh);
   }
   mesh.material.uniforms.progress.value=1-z.left/z.duration;
  }
 }
 update(w,dt,time){this.updateZones(w.zones);const active=new Set(w.projectiles);for(const [p,s] of this.shots)if(!active.has(p)){this.disposeGroup(s.g);s.unused.forEach(m=>m.dispose());this.shots.delete(p);}
  let light=0;
  for(const p of w.projectiles){const color=p.enemy?(p.tint??0xff7849):p.legendary?0xffc14b:COLORS[w.players[p.owner].id],s=this.shots.get(p)||this.shot(p,color);s.age+=dt;s.g.position.set(p.x/64,p.enemy?.73:.93,p.y/64);s.g.rotation.y=-s.angle;
   if(p.type==='axe')s.body.rotation.z=time*24;else if(p.type==='orb'||p.enemy){s.body.rotation.x=time*4;s.body.rotation.z=time*6;}
   const tail=Math.min(p.type==='arrow'?.75:.55,s.age*8),width=p.type==='arrow'?.025:.08,pos=s.ribbon.geometry.attributes.position;pos.setXYZ(0,-tail,-width,0);pos.setXYZ(1,-tail,width,0);pos.setXYZ(2,0,-width,0);pos.setXYZ(3,0,-width,0);pos.setXYZ(4,-tail,width,0);pos.setXYZ(5,0,width,0);pos.needsUpdate=true;
   if(light<this.lights.length){const l=this.lights[light++];l.position.copy(s.g.position);l.color.set(color);l.intensity=3;}
  }while(light<this.lights.length)this.lights[light++].intensity=0;
  for(const p of w.players){const previous=this.cooldowns.get(p)||0;if(p.magic>previous+.2)this.cast(p);this.cooldowns.set(p,p.magic||0);}
  for(let i=this.bursts.length-1;i>=0;i--){const b=this.bursts[i];b.age+=dt;const t=b.age/.8;if(t>=1){this.disposeGroup(b.g);this.bursts.splice(i,1);continue;}b.g.scale.setScalar(.35+t*3.7);b.g.rotation.y=time*.25;b.mats.forEach(m=>m.opacity=Math.sin(t*Math.PI)*.65);}
 }
}
