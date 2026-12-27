import * as T from 'three'
import {group,mat,mesh,pi,V,type Surfaces} from './workshop'
import {grounding} from './contact'
import {finish} from './patina'
import {localReflections} from './indirect'
import {tuft} from './tuft'

const {sin,cos,hypot,exp,min,max}=Math
const fall=(x:number)=>exp(-x*x)
const clamp=(x:number)=>max(0,min(1,x))
const lightProfile=navigator.hardwareConcurrency<=4

// Radii and heights on the lathe are in millimetres. Keep the two sides of
// the roll and the pressed foot in a single shadow-casting surface.
export function lathe(profile:number[][],steps=lightProfile?24:48){
  return new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r*.001,y*.001)),steps)
}

// Shared drawn brass with dark compression marks and exposed shoulders.
// Y is the distance from the bottom of the crimp, in local space.
export function ferrule(length:number,radius:number,eraser=false){
  const r=radius,h=length
  const path=[[0,.04],[r-.34,0],[r-.14,.03],[r,.17],[r,.39],[r-.09,.52]]
  const rings=eraser?[1.6,2.8,4.0,9.7,10.9]:[1.46,2.62,4.31]
  for(const a of rings)path.push([r-.08,a-.36],[r+.04,a-.2],[r-.13,a-.08],
    [r-.2,a+.055],[r-.14,a+.17],[r+.03,a+.28],[r-.08,a+.41])
  const lip=eraser?r:r+.44
  path.push([r-.10,h-2.17],[lip-.16,h-1.6],[lip-.16,h-1.18],[lip-.23,h-.91],
    [lip-.18,h-.7],[lip,h-.49],[lip+.02,h-.23],[lip-.12,h-.03],[lip-.3,h],
    [lip-.42,h-.1],[lip-.45,h-.87],[0,h-.87])
  const steps=lightProfile?18:32
  const geo=lathe(path,steps)
  const {position:p}=geo.attributes
  const c=new T.BufferAttribute(new Float32Array(p.count*3),3)
  for(let i=0;i<p.count;i++){
    const [rad,y]=path[i%path.length]
    const press=clamp(1-min(...rings.map(a=>Math.abs(a+.035-y)))/.2)
    const groove=1-.78*press-.44*fall((y-h+.92)/.17)
    const dust=eraser?0:clamp((y-h+1.6)/1.3)
    c.setXYZ(i,groove,groove,groove+(.24*dust))
    const bite=1-.021*press*(.4+.6*sin(14*pi*Math.floor(i/path.length)/steps)**2)
    p.setXYZ(i,p.getX(i)*bite,p.getY(i),p.getZ(i)*bite)
  }
  geo.setAttribute('color',c)
  const metal=finish(mat(eraser?0xd4a263:0xe9b67a,.41,.81,{vertexColors:true}),/* glsl */`
    vec2 st=vec2(stockUV.x,stockPoint.y*39.);
    vec4 mark=texture2D(patina,st*.83);
    vec4 spun=texture2D(patina,st*vec2(.047,1.26));
    float seam=1.-smoothstep(.0,.009,abs(stockUV.x-.322+mark.g*.002));
    float key=clamp(.24*mark.r+.42*mark.g+.27*mark.a+.07*spun.g,0.,1.);
    float oxide=smoothstep(.50,.75,key+.08*seam);
    float bright=smoothstep(.65,.89,spun.g*.56+spun.r*.44)+mark.b*.7;
    vec3 base=diffuseColor.rgb*(.77+.34*(spun.r-.5)+.46*(mark.g-.5));
    float dirt=clamp(.91*oxide+.35*seam,0.,1.);
    diffuseColor.rgb=mix(base,vec3(.113,.056,.024),dirt)+vec3(.29,.19,.09)*bright;
    roughnessFactor=clamp(.36+.24*dirt-.13*bright+.16*(spun.r-.5),.24,.78);
    metalnessFactor=.87-.57*dirt;
  `)
  metal.envMapIntensity=1.65
  localReflections(metal)
  return {geo,metal}
}

const alloy=/* glsl */`
  vec2 st=vec2(stockUV.x*2.,stockPoint.y*11.);
  vec4 oxide=texture2D(patina,st);
  vec4 pits=texture2D(patina,st*3.+vec2(.1,.37));
  vec4 scuff=texture2D(patina,vec2(st.x*.5,st.y*3.1+.018*oxide.g));
  float y=stockPoint.y*1000.;
  float rim=smoothstep(72.8,75.2,y);
  float heel=1.-smoothstep(1.,4.7,y);
  float touch=clamp(rim+heel+.46*smoothstep(.38,.82,oxide.g),0.,1.);
  float scratch=scuff.b+.39*oxide.b;
  float bloom=.37*oxide.g+.29*pits.g+.15*oxide.a+.13*pits.r+.06*scuff.g;
  float patinaMask=smoothstep(.538,.681,bloom+.052*heel-.135*rim);
  float pinholes=smoothstep(.58,.73,pits.g*.52+pits.a*.36+pits.r*.12);
  float bare=clamp(touch*.69+scratch+.12*pits.r,0.,1.);
  float etched=clamp(.88*patinaMask+.94*pinholes-.14*bare,0.,.94);
  float wiped=sin(y*13.+oxide.g*.45)*max(0.,1.-fwidth(y)*5.);
  vec3 colour=diffuseColor.rgb*max(.19,.81+.61*(oxide.g-.5)+.69*(pits.r-.5)
    +.21*(scuff.g-.5)+.072*wiped+.42*scratch);
  colour*=mix(vec3(1.),vec3(.121,.08,.066),etched);
  diffuseColor.rgb=colour*mix(vec3(.83,.735,.61),vec3(1.13,1.12,1.045),bare);
  metalnessFactor=clamp(.71+.23*bare-.53*etched,.26,.95);
  roughnessFactor=clamp(.425+.24*etched+.12*(scuff.g-.5)+.16*(pits.a-.5)-.19*bare,.218,.79);
`

// Centre at the lip, followed by two slopes dx/dy and dz/dy. The centres
// are one shaft radius inside the return, with the butt on the pressed floor.
const rests=[[-17.85,15.46,-.162,-.059],[11.3,-21.04,.094,-.078]]
function cavity(){
  // Diffuse exchange between facing strips of the inner wall. The opening
  // subtends a progressively smaller solid angle as the depth increases.
  const n=15,r=27,steps=24,dh=72/n
  const direct=Array.from({length:n},(_,i)=>{
    const d=(i+.5)*dh
    return .055+.79*r*r/(r*r+1.76*d*d)
  })
  const transfer=direct.map((_,i)=>direct.map((_,j)=>{
    let f=0
    for(let k=0;k<steps;k++){
      const gap=r*(1-cos((k+.5)*2*pi/steps))
      const d2=2*r*gap+((i-j)*dh)**2
      f+=gap*gap*2*r*dh/(d2*d2*steps)
    }
    return f
  }))
  let flux=direct
  for(let k=0;k<3;k++)flux=transfer.map((row,i)=>direct[i]+.37*row.reduce((s,f,j)=>s+f*flux[j],0))
  return flux
}

function beaker(tin:T.Group,s:Surfaces){
  const path=[[0,1.3],[23.6,1.3],[24.8,1.04],[25.4,.28],[25.9,.015],[27.04,.015],
    [27.68,.32],[28.13,.97],[28.15,1.65],[27.98,2.18],[27.68,2.49],[27.66,2.79],[27.9,3.26]]
  for(let y=4;y<72;y+=lightProfile?6:3)path.push([27.9+y*.011,y])
  path.push([28.7,71.8],[28.62,72.59],[28.45,72.95],[28.53,73.47],[29.24,73.70],
    [29.73,74.18],[29.84,74.9],[29.65,75.48],[29.04,75.99],[28.3,76.1],[27.56,75.92],[27.12,75.5],[26.99,74.89])
  const inside=path.length
  path.push([27.22,74.2],[27.68,73.4],[27.72,71.7])
  for(let y=70;y>4;y-=lightProfile?7:5)path.push([26.93+y*.011,y])
  path.push([26.86,4.11],[26.61,3.31],[25.62,2.71],[24.5,2.47],[14,2.47],[0,2.47])
  const steps=lightProfile?48:80,g=lathe(path,steps)
  const {position:p}=g.attributes,shade=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const flux=cavity()
  for(let i=0;i<p.count;i++){
    const j=i%path.length,[r,y]=path[j],a=Math.floor(i/path.length)*pi*2/steps
    const impact=(angle:number,h:number,w:number,d:number)=>fall(2*sin((a-angle)*.5)*28/w)*fall((y-h)/d)
    const pressure=clamp((y-3)/5)*clamp((73-y)/6)
    const dent=.86*impact(.41,54,6.1,10)+.47*impact(-.81,22,5.4,6.7)+.62*impact(1.61,30,6.1,15)
    const d=r+pressure*(.105*sin(4*a+y*.052)+.048*sin(7*a-y*.173)-dent)
    p.setXYZ(i,d*sin(a)*.001,(y+clamp((y-68)/7)*(.086*sin(3*a)+.031*sin(9*a)))*.001,d*cos(a)*.001)
    let k=.51+.49*clamp(y/8)
    if(j>=inside){
      const tier=clamp((74-y)/72)*14,lo=Math.floor(tier)
      k=flux[lo]+(tier-lo)*(flux[min(lo+1,14)]-flux[lo])
    }
    if(j>=inside-3)for(const [x,z,u,v] of rests){
      const dist=hypot(d*sin(a)-x-u*(y-75),d*cos(a)-z-v*(y-75))
      k*=1-.76*fall(max(0,dist-3)/5)
    }
    if(j<inside-3)k*=1-.5*fall((y-73.41)/.46)-.42*fall((y-2.54)/.38)
    shade.setXYZ(i,k,k,k)
  }
  g.setAttribute('color',shade);g.computeVertexNormals()
  const n=g.attributes.normal
  for(let j=0;j<path.length;j++){
    const b=j+steps*path.length
    const avg=V().fromBufferAttribute(n,j).add(V().fromBufferAttribute(n,b)).normalize()
    for(const i of [j,b])n.setXYZ(i,avg.x,avg.y,avg.z)
  }
  const grain=s.iron.normalMap.clone()
  grain.repeat.set(2,1.05)
  const m=finish(mat(0xb9a894,.51,.73,{vertexColors:true,normalMap:grain}),alloy)
  m.normalScale.set(.43,.30);m.envMapIntensity=1.75
  localReflections(m)
  // The brushed wall spreads both sources vertically. Keep the angular
  // location of their reflections tied to the eye and the perturbed normal.
  if(!lightProfile){
    const before=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.onBeforeCompile=(shader,renderer)=>{
      before.call(m,shader,renderer)
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 lateral=normalize(r.xz);
        float wall=smoothstep(.0272,.0284,length(stockPoint.xz))*smoothstep(.001,.007,stockPoint.y);
        float streak=wall*(1.-material.roughness)*metalnessFactor;
        float cool=smoothstep(.67,.98,dot(lateral,normalize(vec2(.73,-.51))));
        float warm=smoothstep(.68,.99,dot(lateral,normalize(toLamp.xz)));
        outgoingLight+=streak*(vec3(.117,.044,.009)*warm+vec3(.076,.124,.23)*cool);
        #include <opaque_fragment>
      `)
    }
    m.customProgramCacheKey=()=>key+'-drawn'
  }
  mesh(tin,g,m)
  grounding(s.contact(tin,0,0,.074,.074,.95,true),.055,.055,true)
}

const handle=/* glsl */`
  vec2 st=vec2(stockUV.x,stockPoint.y*11.);
  vec4 oak=texture2D(patina,st*vec2(.83,.14));
  vec4 varnish=texture2D(patina,st*.59);
  float burnished=smoothstep(.33,.73,varnish.g+.19*oak.g);
  float pores=smoothstep(.61,.8,oak.g*.45+oak.a*.38+varnish.r*.17);
  float ambient=.12+.88*smoothstep(.029,.081,stockPoint.y);
  float line=sin(382.*st.x+oak.g*3.+st.y*5.);
  diffuseColor.rgb*=ambient*(.84+.78*(oak.g-.5)+.28*line*max(0.,1.-fwidth(st.x)*90.)-.38*pores);
  diffuseColor.rgb+=vec3(.21,.117,.058)*varnish.b*ambient;
  roughnessFactor=.63-.29*burnished+.21*pores;
`

export function fieldKit(root:T.Group,s:Surfaces){
  const tin=group(root,-.19,0,-.015)
  beaker(tin,s)
  for(let i=0;i<2;i++){
    const [x,z,dx,dz]=rests[i],bottom=3.12
    const brush=group(tin,(x+dx*(bottom-75))*.001,bottom*.001,(z+dz*(bottom-75))*.001)
    brush.quaternion.setFromUnitVectors(V(0,1),V(dx,1,dz).normalize())
    const h=i?108:94
    const oak=finish(mat(i?0x733c20:0x8c512b),handle)
    mesh(brush,lathe([[0,0],[1.38,0],[1.89,.8],[2.05,3],[2.53,23],[2.84,44],[3.16,h-29],[3.09,h-21],[0,h-21]]),oak)
    const {geo,metal}=ferrule(22,3.48)
    mesh(brush,geo,metal,0,(h-22)*.001,0)
    tuft(brush,h,!!i)
  }
}
