import * as T from 'three'
import {finish,pulp} from './patina'
import {cellulose} from './stationery'
import {localReflections} from './indirect'
import {grounding} from './contact'
import {group,mesh,mat,paint,random,pi,V,type Surfaces} from './workshop'

type Shape=(point:T.Vector3)=>void
const {cos,sin,abs,sqrt}=Math

// One continuous rolled brass profile and both mounting lugs, in mm.
// Store prominence in U, a constant per-file patina coordinate in V.
function stamping(id:number,angles:number[]){
  const pos:number[]=[],tri:number[]=[],uv:number[]=[]
  const start=()=>pos.length/3
  const add=(x:number,y:number,z:number,high:number)=>{
    pos.push(x*.001,y*.001,z*.001);uv.push(high,id+.25)
  }
  function connect(a:number,n:number,close=true){
    for(let i=0;i<n-(close?0:1);i++){
      const b=a+i,c=a+(i+1)%n
      tri.push(b,c,b+n,b+n,c,c+n)
    }
  }
  // Round the four corners without a mitre gap. Intermediate points let
  // the shoulders seat against the slightly bowed face of the case.
  const path=[
    [24.95,14.48,1.64,-.10,.09],[25.08,14.56,1.65,.32,.19],
    [24.97,14.48,1.61,1.32,.19],[24.79,14.32,1.49,1.72,.38],
    [24.38,13.94,1.34,1.79,.27],[24.06,13.66,1.28,1.74,.07],
    [23.84,13.44,1.21,2.38,.49],[23.58,13.19,1.14,3.10,.78],
    [23.32,12.96,1.01,3.32,1],[22.92,12.67,.9,3.41,.84],
    [22.28,12.09,.73,3.43,.67],[21.98,11.86,.68,3.52,.98],
    [21.72,11.6,.59,3.48,.88],[21.49,11.39,.51,3.16,.54],
    [21.46,11.36,.51,1.9,.13],[21.67,11.55,.62,.18,.09]
  ]
  for(const [w,h,r,z,high] of path){
    const from=start()
    for(let q=0;q<4;q++){
      const sx=q===1||q===2?-1:1,sy=q>1?-1:1
      for(let j=0;j<=6;j++){
        const a=(q+j/6)*pi*.5
        add(sx*(w-r)+r*cos(a),sy*(h-r)+r*sin(a),z,high)
      }
      for(let j=1;j<8;j++){
        const f=1-j/4
        if(q%2)add(sx*w,sy*(h-r)*f,z,high)
        else add(sx*(w-r)*f,sy*h,z,high)
      }
    }
    const n=start()-from
    if(from)connect(from-n,n)
  }
  const n=28
  for(const side of [-1,1]){
    const center=side*25.92
    let first=true
    for(const [r,z,high] of [[3.23,-.18,.13],[3.32,.51,.21],[3.21,1.27,.68],
      [3.06,1.56,.86],[2.86,1.6,.52],[2.54,1.45,.09],[2.05,1.53,.29],
      [1.92,1.81,.12],[1.92,2.53,.53],[1.76,2.75,.95],[.01,2.76,.10]]){
      const offset=start()
      for(let j=0;j<n;j++){
        const a=j*2*pi/n
        add(center+r*cos(a),r*sin(a),z,high)
      }
      if(!first)connect(offset-n,n)
      first=false
    }
    // A real recess across the dome. The milled flanks catch the light,
    // the floor remains in shadow even at an oblique viewing angle.
    const a=angles[side===1?1:0]
    const rows=[-1.79,-1.7,-1.45,-1,-.53,-.29,-.225,-.167,-.134,.134,.167,.225,.29,.53,1,1.45,1.7,1.79]
    for(const v of rows){
      const from=start()
      for(let j=0;j<=14;j++){
        const u=(j/7-1)*sqrt(1.8*1.8-v*v)
        const f=1-(u*u+v*v)/3.24
        const milled=abs(v)<.21
        const z=2.70+.79*sqrt(Math.max(0,f))-(milled?(abs(v)<.15?.50:.37):0)
        add(center+u*cos(a)-v*sin(a),v*cos(a)+u*sin(a),z,milled?0:abs(v)<.25?.99:.74)
      }
      if(v!==rows[0])connect(from-15,15,false)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(tri)
  return geo
}

const brass=/* glsl */`
  float file=stockUV.y;
  vec2 mm=stockPoint.xy*1000.;
  vec2 st=(mm+stockPoint.z*vec2(324.,694.))*.038+vec2(.376,.751)*file;
  vec4 speck=texture2D(patina,st);
  vec4 tarnish=texture2D(patina,st*.337+.19);
  float relief=stockUV.x;
  float age=file<1.? .19:file<2.? .37:file<3.? .27:file<4.? .47:.72;
  float touch=(1.-smoothstep(.0,12.,length((mm-vec2(-10.,-13.))*vec2(.58,2.))))*(file<1.?1.:.09);
  float rubbed=clamp(relief*(.67+touch*.51+speck.a*.20),0.,1.);
  float oxide=smoothstep(.22,.84,.40*tarnish.g+.25*speck.g+.14*speck.r+
     .46*age+.33*(1.-relief)-.33*rubbed);
  vec4 lines=texture2D(patina,st*vec2(.65,1.32)+.41);
  float cut=speck.b+.51*tarnish.b+.74*lines.b;
  oxide=clamp(oxide+.28*smoothstep(.57,.87,lines.g)*(.56+.44*speck.r),0.,1.);
  vec3 colour=mix(vec3(.69,.341,.109),vec3(.99,.699,.32),rubbed);
  colour=mix(colour,vec3(.12,.068,.028),.87*oxide);
  colour=mix(colour,vec3(.051,.086,.057),smoothstep(.66,.93,tarnish.g)*oxide*.77);
  diffuseColor.rgb=colour*(.34+.69*smoothstep(.01,.46,relief))*(.84+speck.r*.28+.44*cut);
  roughnessFactor=clamp(.454+.17*oxide-.209*rubbed+.24*cut+.17*(speck.a-.5),.20,.79);
  metalnessFactor=.91-.43*oxide;
`

const fibrePaper=/* glsl */`
  vec2 local=stockUV*vec2(.985,.53)+cardOffset;
  vec4 rag=texture2D(normalMap,local);
  vec4 fox=texture2D(patina,local*.46+.23);
  float ink=1.-smoothstep(.047,.16,diffuseColor.g);
  float dry=smoothstep(.566,.84,.59*rag.b+.24*fox.g+.17*fox.r);
  float rim=1.-smoothstep(.017,.132,edge+.014*(fox.g-.5));
  float shade=1.-smoothstep(.01,.062,edge);
  float stockTone=clamp(.95+.69*(rag.b-.5)-.28*rag.a+.23*(fox.g-.5)+.19*(fox.r-.5),.52,1.35);
  diffuseColor.rgb*=stockTone*mix(vec3(1.),vec3(.77,.59,.39),rim*.73)*(1.-shade*.48);
  diffuseColor.rgb+=vec3(.104,.05,.024)*ink*dry;
  roughnessFactor=.89-.17*ink+.09*(rag.b-.5);
`

function insert(s:Surfaces,id:number){
  const rand=random(719+1081*id)
  const texture=paint(832,452,c=>{
    c.scale(2,2)
    c.fillStyle=['#e3c697','#e5c595','#ebd2aa','#dfbd8e','#e7cda5'][id]
    c.fillRect(0,0,416,226)
    c.globalCompositeOperation='multiply';c.globalAlpha=.92
    c.drawImage(s.fiber.image,0,0,416,226)
    c.globalCompositeOperation='source-over';c.globalAlpha=1
    const light=c.createRadialGradient(90+230*rand(),55+111*rand(),5,208,113,237)
    light.addColorStop(0,'#fff2c616');light.addColorStop(.64,'#80401004')
    light.addColorStop(1,'#89451737');c.fillStyle=light;c.fillRect(0,0,416,226)
    // Baseline, type size and physical dimensions are the approved ones.
    c.font='147px Georgia';c.fillStyle='#1f1008';c.textAlign='center'
    c.shadowColor='#492410a6';c.shadowBlur=.93+rand()*.85
    c.fillText(['I','II','III','IV','V'][id],208,168)
  })
  const paper=mat(0xfff8ec,.93,0,{map:texture})
  if(navigator.hardwareConcurrency<=4)return finish(paper,pulp)
  finish(paper,fibrePaper)
  paper.normalMap=cellulose()
  const before=paper.onBeforeCompile,key=paper.customProgramCacheKey()
  paper.onBeforeCompile=(shader,renderer)=>{
    before.call(paper,shader,renderer)
    shader.uniforms.cardOffset={value:new T.Vector2(id*.372,id*.529)}
    shader.fragmentShader='uniform vec2 cardOffset;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec2 reliefUV=stockUV*vec2(.985,.53)+cardOffset;
      vec2 tooth=texture2D(normalMap,reliefUV).rg-.5;
      normal=normalize(normal+.43*(tooth.x*tbn[0]+tooth.y*tbn[1]));`)
  }
  paper.customProgramCacheKey=()=>key+'-archive-card'
  return paper
}

export function holder(parent:T.Group,s:Surfaces,h:number,id:number,shape:Shape,angles:number[]){
  const y=h*.607+[.0002,.00052,-.00075,.00002,-.00027][id]
  const turn=[.012,-.007,.003,-.012,.018][id]
  const mount=group(parent,0,y,.001)
  mount.name='holder'
  // Apply the same deformation at each bearing point. The sheet and rear
  // plate follow the local curvature even on the most heavily loaded box.
  function seat(g:T.BufferGeometry,offset=0){
    const {position:p}=g.attributes
    const v=V()
    for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j)
      const x=v.x*cos(turn)-v.y*sin(turn),z=v.z+offset
      v.set(x,y+v.x*sin(turn)+v.y*cos(turn),.001)
      shape(v)
      p.setXYZ(j,v.x,v.y-y,v.z-.001+z)
    }
    g.computeVertexNormals()
    return g
  }
  const shade=s.contact(mount,0,0,.056,.034,.79,false,0)
  shade.rotation.x=0;shade.position.set(0,0,0)
  shade.geometry.dispose()
  shade.geometry=new T.PlaneGeometry(.0812,.0493,27,19)
  seat(shade.geometry,.00014)
  grounding(shade,.0504,.0291)
  const alloy=finish(mat(0xffffff,.44,.79),brass)
  alloy.envMapIntensity=1.84
  localReflections(alloy)
  mesh(mount,seat(stamping(id,angles)),alloy).name='brass'
  const sheet=new T.PlaneGeometry(.0445,.024,24,12)
  const {position:p,uv}=sheet.attributes
  const depth=[2.52,2.41,2.63,2.38,2.31][id]
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    p.setZ(i,.001*(depth+.098*sin(7*u+2*v+id)*sin(4*v+id)+.084*cos(12*u+id)*v*v))
  }
  mesh(mount,seat(sheet),insert(s,id)).name='number'
}

