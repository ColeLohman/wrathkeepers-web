import * as T from './vendor/three/build/three.module.js';

// Values are in world tiles. All ornaments live outside the collision grid.
export const palettes=[
  {accent:0x54e5c3,deep:0x05222b,mist:0x235668,sky:0x89cadd,sun:0xadd7ff,rock:0x273b46,cloth:0x9c3228,torch:0xff8835},
  {accent:0xdb8aff,deep:0x140e37,mist:0x583c8f,sky:0xa892ff,sun:0xadbfff,rock:0x342d56,cloth:0x553292,torch:0xc895ff},
  {accent:0xff8736,deep:0x370e14,mist:0xbb3f16,sky:0xff9c69,sun:0xffc69a,rock:0x39242a,cloth:0x932118,torch:0xff581e},
  {accent:0x62eaff,deep:0x102d59,mist:0x79c9ec,sky:0xc3f5ff,sun:0xe0faff,rock:0x375887,cloth:0x275cba,torch:0x63dcff},
  {accent:0xffc438,deep:0x492335,mist:0xf69c47,sky:0xffda93,sun:0xffe7b0,rock:0x22515b,cloth:0x0c8796,torch:0xffb33c},
  {accent:0xa2ff73,deep:0x102633,mist:0x347455,sky:0x8fdfc6,sun:0xffebb7,rock:0x38282a,cloth:0x6b3567,torch:0x7bffbb},
  {accent:0xff512b,deep:0x260e22,mist:0xe13710,sky:0xda7795,sun:0xffad76,rock:0x251928,cloth:0xa0103c,torch:0xff6a0e}
];
const tau=Math.PI*2;
function random(i){const n=Math.sin(i*78.233+12.54)*43758.5453;return n-Math.floor(n);}
function seal(color,stage){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 const ctx=canvas.getContext('2d');ctx.translate(512,512);ctx.strokeStyle=color;ctx.lineJoin='round';
 const ring=(r,width)=>{ctx.lineWidth=width;ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.stroke();};
 const path=(points,width)=>{ctx.lineWidth=width;ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.stroke();};
 for(const [r,w] of [[485,3],[470,8],[409,3],[397,4],[327,2],[147,4],[131,2]])ring(r,w);
 for(let i=0;i<48;i++){
  ctx.save();ctx.rotate(i*tau/48);const a=i%3;
  path([[-10,423],[0,450],[10,423]],4);
  if(a===0)path([[-12,447],[12,447],[0,430],[0,456]],3);
  if(a===1)path([[-8,434],[11,444]],4);
  if(a===2)path([[0,421],[0,455]],3);
  ctx.restore();
 }
 const n=[8,6,12,6,10,5,9][stage];
 for(let i=0;i<n;i++){
  ctx.save();ctx.rotate(i*tau/n);
  path([[0,141],[-54,259],[0,389],[54,259],[0,141]],5);
  path([[0,198],[-17,270],[0,359],[17,270],[0,198]],3);
  path([[-80,317],[0,276],[80,317]],3);
  path([[0,16],[-19,54],[0,123],[19,54],[0,16]],4);
  ctx.restore();
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
function abyss(stage,p){
 return new T.ShaderMaterial({
  uniforms:{t:{value:0},low:{value:new T.Color(p.deep)},high:{value:new T.Color(p.mist)},heat:{value:stage===6?2.6:stage===2?1:0}},
  vertexShader:'varying vec2 pos; void main(){vec4 w=modelMatrix*vec4(position,1.);pos=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`varying vec2 pos;uniform vec3 low, high;uniform float t,heat;
   float hash(vec2 p){return fract(sin(dot(p,vec2(42.1,91.7)))*4375.77);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);}
   void main(){vec2 q=pos*.57+vec2(t*.026,0.);
    float h=noise(q)*.55+noise(q*2.7-t*.04)*.26+noise(q*6.1)*.13+noise(q*16.)*.06;
    float r=1.-smoothstep(.005,.055,abs(.49-h));
    vec3 c=mix(low,high,smoothstep(.25,.83,h));
    gl_FragColor=vec4(c+heat*vec3(1.8,.26,.006)*r*r,1.);}`
 });
}

export class RealmArt {
 constructor(scene,w,stone,bronze,rock,menu){
  const stage=w.stage,p=palettes[stage];
  this.root=new T.Group();scene.add(this.root);this.materials=[];this.maps=[];this.lamps=[];
  const own=m=>{this.materials.push(m);return m;};
  const add=(geo,mat,x,y,z)=>{const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);this.root.add(obj);return obj;};
  this.fog=own(abyss(stage,p));add(new T.PlaneGeometry(170,170),this.fog,16,-2.9,16).rotation.x=-Math.PI/2;
  // Batch ornaments by material and geometry, including every leaf, shard, and nail.
  const batches=new Map(),dummy=new T.Object3D();
  const geo={block:new T.BoxGeometry(),spire:new T.CylinderGeometry(.38,.58,1,7),point:new T.ConeGeometry(.5,1,6),
   shard:new T.OctahedronGeometry(.5),rod:new T.CylinderGeometry(.5,.5,1,8),leaf:new T.IcosahedronGeometry(.5,0)};
  const put=(shape,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{
   const key=shape+mat.uuid;
   if(!batches.has(key))batches.set(key,{shape,mat,list:[]});
   dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
   batches.get(key).list.push(dummy.matrix.clone());
  };
  const dark=own(new T.MeshStandardMaterial({color:p.rock,roughness:.89,flatShading:true}));
  const moss=[0x326649,0x5a8546,0x264745].map(color=>own(new T.MeshStandardMaterial({color,roughness:1,flatShading:true})));
  const bright=own(new T.MeshStandardMaterial({color:p.accent,emissive:p.accent,emissiveIntensity:1.6,roughness:.22,metalness:.28}));
  const crystal=own(new T.MeshStandardMaterial({color:p.accent,emissive:p.accent,emissiveIntensity:.38,roughness:.2,metalness:.46,flatShading:true}));
  const flame=own(new T.MeshBasicMaterial({color:new T.Color(p.torch).multiplyScalar(4)}));
  for(let i=0;i<195;i++){
   const x=16+Math.cos(i*2.4)*(17+random(i)*18),z=16+Math.sin(i*2.4)*(17+random(i)*18);
   if(x>-.5&&x<w.grid.length+.5&&z>-.5&&z<w.grid.length+.5)continue;
   const h=1+random(i+400)*3.7,r=.6+random(i+30)*1.5;
   put('spire',dark,x,h/2-3.6,z,r,h,r,0,i);
   if(stage===1)put('shard',crystal,x,h-3.3,z,r*.35,h*.5,r*.42,.16,i,.35);
  }
  const snow=own(new T.MeshStandardMaterial({color:0xe0f8ff,roughness:.68,flatShading:true}));
  // Landmarks in the chasms stay clear of paths and hidden rooms.
  if(stage>=3)for(let z=1;z<w.grid.length-1;z+=2)for(let x=1;x<w.grid.length-1;x+=2){
   const k=x+z*71,h=1.3+random(k)*2.3;
   if(random(k+30)<.33||w.grid.slice(z-1,z+2).some(row=>row.slice(x-1,x+2).some(Boolean)))continue;
   if(stage===3){
    put('point',crystal,x,h/2-3,z,1.4,h,1.4,.18,k,.24);
    put('point',snow,x+.4,h*.28-3,z+.28,.85,h*.56,.86,0,k,-.25);
   }else if(stage===4){
    for(let i=0;i<6;i++)put('block',i===5?bronze:rock,x,-2.95+h*(i+.5)/6,z,2.25-i*.36,h/6,2.25-i*.36);
   }else if(stage===5){
    put('spire',dark,x,h/2-3,z,.54,h,.54,0,k,.11);
    for(const s of [-1,1]){
     put('spire',dark,x+s*.39,h-3,z,.22,1.44,.22,0,0,-s*.77);
     put('leaf',moss[k%3],x+s*.72,h-2.41,z,1.5,.83,1.2,.1,k);
    }
   }else{
    put('spire',dark,x,h/2-3,z,1.26,h,1.26,0,k);
    put('rod',bright,x,h-3,z,.94,.06,.94,0,k);
    put('spire',dark,x,h-2.77,z,.87,.45,.87,0,k);
   }
  }
  // Wall-facing details, with local coordinates along and out from each face.
  for(let z=1;z<w.grid.length-1;z++)for(let x=1;x<w.grid.length-1;x++){
   if(!w.grid[z][x])continue;
   for(const side of [0,1]){
    if(side?w.grid[z][x-1]:w.grid[z-1][x])continue;
    const k=x+z*37+side*1700;
    const face=(shape,mat,u,y,d,a,b,c,tilt=0,yaw=0,roll=0)=>
     put(shape,mat,x+(side?d:u),y,z+(side?1-u:d),a,b,c,tilt,side*Math.PI/2+yaw,roll);
    // Hammered rails, raised stone footings and gothic lancet windows.
    face('block',dark,.5,.095,.038,1,.19,.13);
    face('block',bronze,.5,.2,.07,1,.026,.05);
    face('block',bronze,.5,1.414,.026,1,.045,.055);
    if((x+z)%3===1&&stage<4){
     face('block',dark,.5,.84,.04,.49,1.04,.085);
     for(const s of [-1,1]){
      face('block',bronze,.5+s*.231,.733,.112,.045,.78,.042);
      face('block',bronze,.5+s*.123,1.245,.11,.047,.344,.048,0,0,s*.75);
      face('block',crystal,.5+s*.078,.771,.094,.104,.59,.025);
     }
     face('shard',bright,.50,1.15,.106,.225,.324,.055);
     face('block',bronze,.5,.338,.10,.57,.061,.17);
    }
    if(stage===0){
     for(let j=0;j<3;j++){
      const u=random(k*4+j),len=3+Math.floor(12*random(k+j*71));
      for(let i=0;i<len;i++){
       const a=k*11+j*19+i,b=.085+random(a)*.11;
       face('leaf',moss[a%3],u+Math.sin(i*.9+j)*.055,1.69-i*.075,.136+random(a+14)*.05,b,b*1.3,.075,.15,0,Math.sin(a)*.85);
      }
     }
    }else if(stage===3){
     face('leaf',snow,.5,1.58,-.16,1.48,.33,.83);
     for(let i=0;i<5;i++){
      const h=.22+random(k+i)*.76;
      face('point',i%2?crystal:snow,i*.2+.1,1.56-h/2,.085,.15,h,.19,Math.PI);
     }
    }else if(stage===4){
     for(const y of [.31,1.26,1.54])face('block',y===1.26?dark:bronze,.5,y,.072,1,.12,.12);
     if(k%2===0){
      face('block',dark,.5,.86,.107,.54,1.48,.25);
      for(const y of [.33,.47,1.51])face('block',bronze,.5,y,.12,.58,.088,.29);
      face('point',bronze,.5,1.78,.11,.67,.41,.47);
      face('rod',bright,.5,1.14,.25,.29,.065,.29,Math.PI/2);
      face('block',bronze,.5,.84,.25,.057,.45,.055);
      face('block',bronze,.5,.92,.25,.33,.056,.055);
     }
    }else if(stage===5){
     const lean=random(k)-.5;
     face('spire',dark,.5,.84,.04,.41,1.91,.33,0,0,lean*.62);
     for(const s of [-1,1]){
      face('spire',dark,.5+s*.25-lean*.4,1.4,.086,.15,1.04,.15,0,0,-s*.76);
      face('spire',dark,.5+s*.21,.28,.13,.16,.7,.14,0,0,s*.87);
      face('leaf',moss[k%3],.5+s*.33,1.85,-.18,.93,.63,.8,.33,k);
     }
     if(k%3===0){
      face('rod',bronze,.84,1.31,.14,.021,.59,.021);
      face('shard',bright,.84,.97,.14,.13,.28,.13);
     }
    }else if(stage===6){
     for(let i=0;i<3;i++){
      const h=.75+random(k+i)*1.52,u=.17+i*.33;
      face('rod',dark,u,h*.5,.045,.37,h,.31);
      face('rod',bright,u,h*.67,.045,.38,.048,.325);
      face('point',dark,u,h+.17,.045,.36,.39,.31);
     }
    }else if(random(k)>.38){
     for(let i=0;i<6;i++){
      const h=.32+random(k+i)*1.04;
      face('shard',stage===1?crystal:dark,random(k+12*i),1.57+h*.22,-.23,.19,h,.24,random(k+i)*.5,i,random(k-i)-.5);
      if(i===0)face('shard',bright,.5,1.69,-.17,.095,.59,.12,.18);
     }
    }
    for(let i=0;i<4;i++){
     const a=k+i*51,r=.055+random(a)*.13;
     face('leaf',stage===0?moss[i%3]:dark,random(a+24),.03,.12+random(a)*.15,r*1.6,r,r,0,a);
    }
   }
  }
  // Recessed arcades frame the rooms, with reliefs over uninterrupted walls.
  const shaftGeo=new T.PlaneGeometry(1,1);
  this.shafts=own(new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{hue:{value:new T.Color(p.accent)},time:{value:0}},
   vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 st;uniform vec3 hue;uniform float time;
    void main(){
     float u=(st.x-.5)/max(.15,1.-st.y*.65);
     float v=smoothstep(0.,.34,st.y)*(1.-smoothstep(.71,1.,st.y));
     float falloff=1.-smoothstep(.04,.48,abs(u));
     float streak=.68+.18*sin(58.*u+time*.38)+.14*cos(96.*u-time*.46);
     gl_FragColor=vec4(hue,v*falloff*streak*.19);
    }`
  }));
  const garden=stage===0||stage===5;
  const flowers=own(new T.MeshStandardMaterial({color:stage===0?0xffb386:0xe28aff,emissive:stage===0?0xb44617:0x992fa2,emissiveIntensity:.9}));
  const limestone=own(new T.MeshStandardMaterial({color:[0x657788,0x7f6e92,0x765555,0x98b9d7,0xae8560,0x514f4e,0x54465a][stage],roughness:.81,flatShading:true}));
  for(let z=1;z<w.grid.length-1;z++)for(let x=1;x<w.grid.length-1;x++){
   if(!w.grid[z][x])continue;
   for(const side of [0,1]){
    const solid=(offset,d)=>!w.grid[z+(side?offset:d)]?.[x+(side?d:offset)];
    if(!solid(0,-1))continue;
    const seed=x*17+z*31+side*41;
    const carve=(shape,mat,u,y,d,a,b,c,roll=0,tilt=0)=>
     put(shape,mat,x+.5+(side?d-.5:u),y,z+.5+(side?-u:d-.5),a,b,c,tilt,side*Math.PI/2,roll);
    if((x+z)%4===2&&[-1,0,1].every(i=>solid(i,-1)&&solid(i,-2))){
     for(const s of [-1,1]){
      carve('spire',limestone,s*1.24,1.5,-.53,.34,2.96,.34);
      for(const y of [1.61,2.51,2.67])carve('block',bronze,s*1.24,y,-.53,.47,.09,.48);
      carve('point',dark,s*1.24,3.29,-.53,.44,1.02,.44);
      carve('shard',bright,s*1.24,3.84,-.53,.105,.31,.105);
      for(let j=0;j<7;j++){
       const angle=(j+.5)*Math.PI/14;
       carve('block',j%2?dark:limestone,s*1.21*Math.cos(angle),2.52+1.21*Math.sin(angle),-.53,.32,.26,.4,s*angle);
       carve('block',bronze,s*1.04*Math.cos(angle),2.52+1.04*Math.sin(angle),-.30,.038,.236,.04,s*angle);
      }
     }
     carve('shard',bronze,0,3.69,-.26,.52,.85,.36);
     carve('shard',bright,0,3.66,-.06,.24,.46,.16);
     for(let j=-2;j<=2;j++){
      const h=1.90-Math.abs(j)*.147;
      carve('block',dark,j*.378,1.54+h/2,-.64,.384,h,.15);
      carve('block',crystal,j*.378,1.59+h/2,-.55,.282,h*.85,.08);
      carve('block',bronze,j*.378,2.35,-.475,.32,.06,.062);
     }
     const shaft=add(shaftGeo,this.shafts,x+.5+(side?.89:-.25),1.74,z+.5+(side?.25:.89));
     shaft.rotation.order='YXZ';shaft.rotation.y=side?Math.PI/2:0;shaft.rotation.x=-.78;shaft.scale.set(3.7,4.5,1);
    }
    if(garden&&random(seed)>.34){
     for(let i=0;i<8;i++){
      const k=seed*43+i,dx=random(k)-.5,length=.12+random(k+1)*.31;
      carve('leaf',moss[i%3],dx,length*.32,.23+random(k+3)*.27,.063,length,.07,dx*2,.64);
      if(i%4===1)carve('leaf',flowers,dx,length*.74,.34,.075,.073,.09);
     }
    }
   }
  }
  // Basalt strata, broken buttresses and suspended chains give the chasm depth.
  for(let z=0;z<w.grid.length;z++)for(let x=0;x<w.grid.length;x++){
   if(!w.grid[z][x]||w.grid[z+1]?.[x]&&w.grid[z][x+1])continue;
   const k=z*43+x,l=1.5+random(k)*1.8;
   put('spire',dark,x+.5,-.44-l/2,z+.5,1.14,l,1.14,0,k,.04);
   if(k%4===0){
    put('block',limestone,x+.5,-.6,z+.5,1.13,.22,1.13);
    for(let j=0;j<5;j++)put('rod',j===3?bright:bronze,x+.96,-.63-j*.26,z+.96,.099,.24,.099);
   }
  }
  const inlay=seal(menu?'#ffc87f':['#a7e6c7','#dbbfff','#ffad65','#b3faff','#ffdc7a','#baff92','#ff6420'][stage],stage);this.maps.push(inlay);
  const engraving=own(new T.MeshBasicMaterial({map:inlay,transparent:true,opacity:menu?.86:.49,depthWrite:false,blending:T.AdditiveBlending}));
  const disc=(x,z,size,y)=>{const plane=add(new T.PlaneGeometry(size,size),engraving,x,y,z);plane.rotation.x=-Math.PI/2;return plane;};
  if(menu){
   for(const [r,h,y,mat] of [[1.48,.14,.07,dark],[1.43,.04,.16,bronze],[1.38,.13,.24,rock],[1.31,.02,.315,bronze],[1.28,.03,.34,stone]]){
    add(new T.CylinderGeometry(r,r+.015,h,64),mat,16,y,16).receiveShadow=true;
   }
   this.dial=disc(16,16,2.64,.36);
   const halo=add(new T.PlaneGeometry(3.28,3.28),engraving,15.2,1.63,15.2);
   halo.rotation.y=Math.PI/4;this.halo=halo;
   for(const s of [-1,1]){
    const x=15.08+s*1.38,z=15.08-s*1.38;
    put('rod',dark,x,.59,z,.32,1.18,.32);
    for(const y of [.12,1.06,1.22])put('rod',bronze,x,y,z,.46,.083,.46);
    for(let i=0;i<10;i++)put('shard',flame,x+Math.sin(i)*.117,1.41,z+Math.cos(i)*.117,.09,.31+random(i)*.45,.09,.2,i,.15);
    const light=new T.PointLight(p.torch,7,4);light.position.set(x,1.62,z);this.root.add(light);this.lamps.push(light);
   }
  }else{
   const centers=w.rooms?.map(([x,z,a,b])=>[x+a/2,z+b/2])||[6,17,27.5].flatMap(x=>[6,17,27.5].map(z=>[x,z]));
   for(const [x,z] of centers){
    if(w.trial?.sites.some(s=>Math.hypot(s.x/64-x,s.y/64-z)<1)||w.exit.x/64===Math.floor(x)||w.players.some(p=>Math.hypot(p.x/64-x,p.y/64-z)<2))disc(x,z,4.1,.009);
    for(const s of [-1,1]){
     put('block',bronze,x,.005,z+2.65*s,5.32,.008,.029);
     put('block',bronze,x+2.65*s,.005,z,.032,.008,5.32);
     for(const a of [-1,1])put('block',bronze,x+2.65*s,.008,z+2.65*a,.22,.012,.22,0,.785);
    }
   }
  }
  for(const {shape,mat,list} of batches.values()){
   const inst=new T.InstancedMesh(geo[shape],mat,list.length);
   list.forEach((m,i)=>inst.setMatrixAt(i,m));inst.receiveShadow=true;this.root.add(inst);
  }
  const count=menu?145:910,arr=new Float32Array(count*3);
  for(let i=0;i<count;i++){arr[i*3]=16+(random(i+2)-.5)*(menu?7:36);arr[i*3+1]=random(i+312)*4;arr[i*3+2]=16+(random(i+75)-.5)*(menu?7:36);}
  const dust=new T.BufferGeometry();dust.setAttribute('position',new T.BufferAttribute(arr,3));
  this.motes=own(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0},color:{value:new T.Color(menu?0xffac4b:p.accent)}},
   vertexShader:`uniform float t;varying float strength;void main(){
    vec3 p=position;p.x+=.16*sin(t+p.z*9.);p.y=mod(p.y+t*(${stage===3?'-.64':'.24'}),4.);
    strength=sin(p.y*.785)*(.61+.35*sin(p.x*3.+t*2.));
    vec4 eye=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(67.*strength/max(1.,-eye.z),1.,10.);gl_Position=projectionMatrix*eye;}`,
   fragmentShader:`uniform vec3 color;varying float strength;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(color*2.,(1.-smoothstep(.04,1.,r))*strength);}`}));
  this.root.add(new T.Points(dust,this.motes));
 }
 update(t){
  this.shafts.uniforms.time.value=t;
  this.fog.uniforms.t.value=this.motes.uniforms.t.value=t;
  if(this.dial){this.dial.rotation.z=t*.048;this.halo.rotation.z=-t*.052;this.lamps.forEach((l,i)=>l.intensity=8+Math.sin(t*7+i));}
 }
 dispose(){
  this.root.removeFromParent();
  const geos=new Set();
  this.root.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.isInstancedMesh)o.dispose();});
  for(const item of [...geos,...this.maps,...this.materials])item.dispose();
 }
}
