import * as T from './vendor/three/build/three.module.js';
const maps={};let ready;
export function prepareSurfaces(sources){
 if(ready)return ready;
 ready=(async()=>{if(!sources?.surfaces)return;const atlas=await new T.TextureLoader().loadAsync(sources.surfaces);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8;
  for(const [name,x,y] of [['metal',0,.5],['leather',.5,.5],['cloth',0,0],['stone',.5,0]]){const map=atlas.clone();map.offset.set(x+.006,y+.006);map.repeat.set(.488,.488);map.wrapS=map.wrapT=T.ClampToEdgeWrapping;map.needsUpdate=true;maps[name]=map;}
 })();return ready;
}
export function surface(name){return maps[name]||null;}
export function hasSurfaces(){return Object.keys(maps).length===4;}
