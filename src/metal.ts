import * as T from 'three'
import {localReflections} from './indirect'
import {finish,nickedMetal} from './patina'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import {type Surfaces} from './workshop'

// Normal change along a mesh edge estimates signed curvature. A short diffusion
// across neighbouring triangles takes the faceting out of the wear mask.
function wearField(geometry:T.BufferGeometry){
  const {position:p,normal:n}=geometry.attributes,index=geometry.index!
  const count=p.count,weight=new Float32Array(count)
  let sum=new Float32Array(count),tmp=new Float32Array(count)
  function edge(a:number,b:number){
    const x=p.getX(a)-p.getX(b),y=p.getY(a)-p.getY(b),z=p.getZ(a)-p.getZ(b)
    const dot=x*(n.getX(a)-n.getX(b))+y*(n.getY(a)-n.getY(b))+z*(n.getZ(a)-n.getZ(b))
    const curvature=T.MathUtils.clamp(dot*.00235/(x*x+y*y+z*z+1.6e-7),-1,1)
    sum[a]+=curvature;sum[b]+=curvature;weight[a]++;weight[b]++
  }
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    edge(a,b);edge(b,c);edge(c,a)
  }
  for(let i=0;i<count;i++)sum[i]/=weight[i]||1
  for(let k=0;k<2;k++){
    tmp.fill(0)
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
      tmp[a]+=sum[b]+sum[c];tmp[b]+=sum[c]+sum[a];tmp[c]+=sum[a]+sum[b]
    }
    for(let i=0;i<count;i++)tmp[i]=.46*sum[i]+.54*tmp[i]/(weight[i]||1)
    const prev=sum;sum=tmp;tmp=prev
  }
  geometry.setAttribute('curvature',new T.BufferAttribute(sum,1))
}

function oxidation(m:T.MeshStandardMaterial,iron:boolean,brass:boolean){
  // Keep the tool marks anchored to the shaft or to the lathe axis.
  finish(m,`
    vec2 plane=(stockPoint.xy+vec2(.71,-.79)*stockPoint.z);
    vec4 islands=texture2D(patina,plane*16.8+.047);
    vec4 pits=texture2D(patina,stockUV*1.67+.264);
    ${iron?`
      float contact=.32+.32*smoothstep(.012,.036,stockPoint.x)
        +.28*smoothstep(.038,.051,-stockPoint.x);
      vec2 grain=vec2(stockPoint.x*.17,stockPoint.z+.67*stockPoint.y);
    `:`
      float radial=length(stockPoint.xz);
      float contact=.14+.46*smoothstep(.012,.025,stockPoint.y)+.21*smoothstep(.030,.035,radial);
      vec2 grain=vec2(dot(stockPoint.xz,vec2(.16,.18)),stockPoint.y+.74*radial);
    `}
    vec4 hair=texture2D(patina,grain*46.);
    float crown=smoothstep(.12,.60,curve);
    float seam=1.-smoothstep(-.40,.035,curve);
    float dirt=.59*islands.g+.23*pits.a+.18*pits.g;
    float handling=smoothstep(.20,.80,contact*.67+.67*crown+.37*(islands.a-.53)+.21*(hair.g-.5));
    float speckles=smoothstep(.57,.765,dirt+.24*seam-.097*handling+.16*(pits.r-.5));
    float tarnish=smoothstep(.265,.74,dirt+.29*seam-.17*handling);
    float scored=clamp(.65*pits.b+.63*islands.b+.35*hair.b,0.,1.);
    float bare=clamp(handling*(.48+.38*hair.g)+scored+.13*crown,0.,1.);
    vec3 base=diffuseColor.rgb*(.94+.54*(islands.g-.5)+.39*(pits.r-.5)+.21*(hair.a-.5));
    base*=1.-.38*tarnish-.39*seam;
    ${iron?`
      vec3 fresh=vec3(.385,.33,.278);
      vec3 oxide=vec3(.151,.062,.032)*(.35+1.3*pits.r);
      base=mix(base,oxide,speckles*.67);
      base=mix(base,fresh,bare*.43);
    `:`
      vec3 fresh=vec3(.94,.56,.208);
      vec3 oxide=mix(vec3(.113,.041,.013),vec3(.058,.102,.069),smoothstep(.59,.86,dirt+.21*seam));
      base=mix(base,oxide,speckles*${brass?'.81':'.38'});
      // Very shallow concentric polishing streaks on the turned collar.
      float lathe=radial*52000.+hair.a*1.35;
      float ring=(1.-smoothstep(.0,3.8,fwidth(lathe)))*smoothstep(.0246,.0255,stockPoint.y);
      base*=1.+ring*(.084*sin(lathe)+.057*sin(.43*lathe));
      base=mix(base,fresh,bare*${brass?'.59':'.093'}+scored*.19);
    `}
    diffuseColor.rgb=base;
    float etched=clamp(.82*speckles+.32*tarnish+.18*seam,0.,1.);
    metalnessFactor=mix(min(.98,metalnessFactor+.12*bare),.27,etched);
    roughnessFactor=clamp(roughnessFactor+.15*etched+.14*(hair.a-.5)-.12*bare+.032*seam,.218,.8);
  `)
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.onBeforeCompile=(shader,renderer)=>{
    before.call(m,shader,renderer)
    shader.vertexShader='attribute float curvature;varying float curve;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n curve=curvature;')
    shader.fragmentShader='varying float curve;\n'+shader.fragmentShader
  }
  m.customProgramCacheKey=()=>key+'-worn'
}

const paths=import.meta.glob('./assets/models/*.glb',{query:'?url',eager:true,import:'default'}) as Record<string,string>
export async function fitting(id:'key'|'loupe',s:Surfaces){
  const g=(await new GLTFLoader().loadAsync(paths['./assets/models/'+id+'.glb'])).scene
  g.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const m=o.material as T.MeshStandardMaterial
    const gold=m.name==='Brass'
    const key=id==='key'
    m.map=s.iron.map
    m.color.set(gold?0xffbe61:key?0x89857e:0x443c36)
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      float variation=texture2D(map,vMapUv).r;
      float abrasion=texture2D(roughnessMap,vMapUv).r;
      diffuseColor.rgb*=clamp(.65+(variation-.06)*4.6+(abrasion-.5)*.81,.17,1.25);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.58,.22),smoothstep(.15,.28,variation)*.62);
      `)
    }
    m.roughnessMap=s.iron.roughnessMap
    m.roughness=gold?.4:key?.55:.59
    m.metalness=gold?.87:.71
    m.normalMap=s.iron.normalMap
    m.normalScale.setScalar(.43)
    m.envMapIntensity=1.87
    if(navigator.hardwareConcurrency<=4)finish(m,nickedMetal)
    else{
      wearField(o.geometry)
      oxidation(m,key,gold)
    }
    localReflections(m)
    o.castShadow=o.receiveShadow=true
  })
  return g
}
