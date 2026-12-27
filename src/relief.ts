import {optics} from './lampLight'
import * as T from 'three'

// Linear data only. RG stores signed tangent slopes, B height, A surface wear.
// Averaging slopes in the mip chain attenuates the relief below pixel size.
function field(data:Uint8ClampedArray,w:number,h:number){
  const t=new T.DataTexture(new Uint8Array(data.buffer),w,h)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return t
}

// Extract the short-scale relief in the very same UV space as the walnut.
// Long colour changes belong to the stain. A bright scratch cuts through the
// finish instead of standing proud of it. One texel covers about 0.53 mm.
export function walnutRelief(albedo:T.Texture){
  const im=albedo.image as HTMLImageElement,w=im.naturalWidth,h=im.naturalHeight
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d',{willReadFrequently:true})!
  c.drawImage(im,0,0)
  const pixels=c.getImageData(0,0,w,h).data
  const out=new Uint8ClampedArray(w*h*4)
  const tone=new Float32Array(w*h),height=new Float32Array(w*h)
  for(let i=0;i<tone.length;i++)tone[i]=pixels[i*4]*.68+pixels[i*4+1]*.32
  for(let y=0;y<h;y++){
    const above=(y+h-4)%h*w,below=(y+4)%h*w
    const a=(y+h-1)%h*w,b=(y+1)%h*w
    for(let x=0;x<w;x++){
      const i=y*w+x,left=y*w+(x+w-6)%w,right=y*w+(x+6)%w
      const mean=(tone[above+x]+tone[below+x]+tone[left]+tone[right])*.25
      const across=(tone[a+x]+tone[b+x])*.5
      const pits=Math.max(0,across-tone[i]-5)
      const cut=Math.max(0,tone[i]-mean-16)
      const grain=tone[i]-mean
      // Shape the walls of the vessels without making highlights into spikes.
      height[i]=Math.max(-41,Math.min(23,.69*grain+.30*(tone[i]-across)-pits*.64-cut*1.6))
      out[i*4+2]=135+height[i]*3.1
      out[i*4+3]=112+pits*4.6+cut*6.4+Math.abs(grain)*.88
    }
  }
  for(let y=0;y<h;y++){
    const a=(y+h-1)%h*w,b=(y+1)%h*w
    for(let x=0;x<w;x++){
      const j=y*w+x
      // The decoded colour image is top-down. Positive tangent V points up.
      out[j*4]=127.5+2.55*(height[y*w+(x+w-1)%w]-height[y*w+(x+1)%w])
      out[j*4+1]=127.5+3.26*(height[b+x]-height[a+x])
    }
  }
  const t=field(out,w,h)
  t.flipY=true
  return t
}

// A continuous plain weave, 60 warp ends by 56 picks. Both sets of yarn
// change height under the crossing strand. Individual slubs and a slight
// drift of the centre lines break the repetition of a regular checkerboard.
let flax:T.DataTexture|undefined
export function flaxRelief(){
  if(flax)return flax
  let seed=75317
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647
  const n=768,warp=60,weft=56,tau=2*Math.PI
  const threads=(count:number)=>Array.from({length:count},()=>({
    shift:(rnd()-.5)*.135, width:.455+.142*rnd(),phase:tau*rnd(),tone:rnd()-.5
  }))
  const ends=threads(warp),picks=threads(weft)
  const height=new Float32Array(n*n),out=new Uint8ClampedArray(4*n*n)
  const crown=(x:number)=>Math.sqrt(Math.max(0,1-x*x))
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const s=x/n,t=y/n,i=y*n+x
    const u=s*warp+.26*Math.sin(tau*(2*t+s))+.09*Math.sin(tau*(5*t-s))
    const v=t*weft+.24*Math.sin(tau*(s+2*t))+.08*Math.sin(tau*(3*s+4*t))
    const col=Math.round(u),row=Math.round(v)
    const a=ends[col%warp],b=picks[row%weft]
    const du=u-col-a.shift-.09*Math.sin(tau*t*6+a.phase)
    const dv=v-row-b.shift-.085*Math.sin(tau*s*7+b.phase)
    const high=(col+row)%2?-1:1
    const vertical=crown(du/(a.width+.043*Math.sin(tau*4*t+a.phase)))
    const horizontal=crown(dv/(b.width+.049*Math.sin(tau*5*s+b.phase)))
    const over=vertical*.69+high*.235*Math.cos(dv*Math.PI)
    const under=horizontal*.69-high*.235*Math.cos(du*Math.PI)
    const strand=over>under?a:b
    const along=over>under?v:u,across=over>under?du:dv
    const twist=Math.sin(tau*(3*across+.63*along)+strand.phase)
    const split=Math.sin(tau*(5*across-.21*along)+strand.phase+twist*.6)
    const slub=Math.max(0,Math.sin(tau*(over>under?4*t:5*s)+strand.phase))**8
    const fibre=rnd()-.5
    height[i]=Math.max(over,under)+twist*.033+split*.038+fibre*.065+slub*.074
    out[4*i+2]=height[i]*236+7
    out[4*i+3]=127+strand.tone*138+fibre*85+twist*30+split*34+slub*26
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x
    out[4*i]=127.5+201*(height[y*n+(x+n-1)%n]-height[y*n+(x+1)%n])
    out[4*i+1]=127.5+201*(height[((y+n-1)%n)*n+x]-height[((y+1)%n)*n+x])
  }
  flax=field(out,n,n)
  flax.channel=1
  return flax
}

// Each face keeps its own physical pitch regardless of the decorative atlas.
// The texture's frame is defined in undeformed cloth, then carried by the mesh.
export function wrapFlax(part:T.Mesh,w:number,h:number,d:number,id:number,H:number){
  const geo=part.geometry
  const {uv,position}=geo.attributes
  const physical=new T.BufferAttribute(new Float32Array(uv.count*2),2)
  const wear=new T.BufferAttribute(new Float32Array(uv.count*4),4)
  const faces=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]]
  const {sin,exp,abs,max,min}=Math
  const bell=(a:number)=>exp(-a*a)
  const lid=part.name==='cap',spine=part.name==='spine',patch=part.name==='repair'
  const index=geo.getIndex()!
  const done=new Uint8Array(uv.count)
  const scale=[1.02,.97,1.13,1,1.04][id]
  const edgeUse=[.78,.42,.17,.48,.39][id]
  geo.groups.forEach(({start,count},face)=>{
    const [across,up]=faces[face]
    for(let j=start;j<start+count;j++){
      const i=index.getX(j)
      if(done[i])continue
      done[i]=1
      const x=(position.getX(i)+part.position.x)*1000
      const y=(position.getY(i)+part.position.y)*1000
      const depth=-(position.getZ(i)+part.position.z)*1000
      const top=H*1000-y,side=36.4-abs(x),front=bell(max(0,depth)/10)
      const inward=id===0?36.4-x:id===4?36.4+x:side
      const atEdge=bell(side/2.95)
      const u=uv.getX(i),v=uv.getY(i)
      const pressure=bell((x+22)/14)*bell((y-86-.26*x)/24)
      const grip=id===0&&spine?min(1,pressure+.59*bell((x+34)/6)*bell((y-95)/46)
        +.64*bell((x+3)/17)*bell((y-98)/8)):0
      const fold=top-.59*(36-x)-.75*sin(.31*(36-x))
      const creases=id===1?bell((36-x)/19)*bell((fold-12)/9)*front:0
      const scuff=id===2?bell((x-20)/12)*bell((y-1.11*x+4)/6)*front:0
      const dent=id===4?bell((x-33)/10)*bell(y/10)*front:0
      const fade=id===4?T.MathUtils.smoothstep(x,9,36)*(lid?.64:1)*
        (.84+.16*sin(.033*y-.02*depth))*(lid?1:T.MathUtils.smoothstep(top,9,17)):0
      // Thin rim contact, a darker strip sheltered below the lid, and
      // attenuation into the narrow slots. The outer two sides are open.
      const slot=1-T.MathUtils.smoothstep(inward,-.6,4.6)
      const occlusion=slot*(.24+.61*T.MathUtils.smoothstep(min(depth,top),0,17))
      const hem=lid?0:bell((top-6.1)/3.85)*front
      const crease=id===1&&spine?bell((36-x)/19)*front*
        (.47*bell((fold-11)/2.1)-.35*bell((fold-7.5)/2.3)+.29*bell((fold-17-.32*(36-x))/2.3)):0
      const rim=lid?bell((top+1.28)/1.15)*bell((depth+1.7)/2.6):0
      const groove=lid?bell((top-3.1)/1.62)*front:0
      const tuck=lid?bell((side-2.1)/1.17):bell((side-1.7)/1.3)*front
      const glow=1-.48*hem-.16*tuck-.26*bell(y/3.5)-crease+.39*rim-(id===4?.49:.24)*groove
      const ridge=lid?bell((side-1.6)/1.5)*.46+bell((depth+1.4)/1.7)*.21:0
      const repairEdge=id===3&&spine?bell((x+22.4)/1.9)*bell((top-18)/13):0
      const edgePress=patch?.40*bell((1-u)*18)+.36*bell(v*23):0
      const shadow=glow*(1-occlusion)*(patch?1.17:1)*(1+edgePress+ridge-.39*repairEdge)
      const ridges=.5+.5*sin(.41*y-.26*depth+id*13+1.6*sin(.07*y))
      const rubbing=(.22+.63*ridges)*atEdge*edgeUse+
        (lid?.75*bell((depth+2)/2.8)*(.57+.43*sin(.27*x+id)):edgeUse*.48*bell(y/3.6))
      const polish=patch?.46:grip+.07*creases
      wear.setXYZW(i,rubbing+.84*grip+.55*creases+.46*scuff+.91*dent+.29*rim,
        polish,fade,shadow*(1+.11*scuff-.09*creases))
      // V runs across the lid and continues down the turned-over lip.
      // Drape the yarn around loaded areas without changing the atlas marks.
      let a=(u-.5)*across*1000,b=(v-.5)*up*1000
      if(lid&&face===4)b=-82+top*-1-1.8
      if(patch){a=u*w*1000;b=v*h*1000+5*u*(1-v)}
      a+=.37*sin(.042*b+.013*a+id*4)+.48*grip+.29*dent
      b+=.35*sin(.095*a+.025*b+id*6)+.76*creases+dent*.73
      physical.setXY(i,a*scale/70+id*.239,b*scale/67+id*.371)
      // Select intact cloth for the side panels and lid. No frontal scar
      // may be duplicated on an adjoining face or stretched over a 4 mm lip.
      if(patch){
        uv.setXY(i,.48+u*.195,.61+v*.154)
      }else if(!spine||face!==4){
        uv.setXY(i,.14+.72*u,lid&&face===4?.68+.027*v:.28+.62*v)
      }
    }
  })
  geo.setAttribute('uv1',physical)
  geo.setAttribute('handlingData',wear)
}

export function flaxHandling(m:T.MeshStandardMaterial){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  const vary='varying vec4 handling; varying vec2 loom; varying vec3 foldCoord;\n'
  m.onBeforeCompile=(shader,renderer)=>{
    before.call(m,shader,renderer)
    shader.vertexShader=vary+'#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nattribute vec4 handlingData;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nhandling=handlingData;loom=uv1;foldCoord=vec3(modelMatrix*vec4(position,1.));')
    shader.fragmentShader=vary+shader.fragmentShader
  }

  m.customProgramCacheKey=()=>key+'-handled'
}

const wood=/* glsl */`
  vec4 relief=texture2D(normalMap,vNormalMapUv);
  float exposed=relief.a-.50;
  float valley=relief.b-.50;
  vec2 slope=(relief.rg-.5)*vec2(.62,.44);
  normal=normalize(normal+tbn[0]*slope.x+tbn[1]*slope.y);
  diffuseColor.rgb*=max(.70,1.+valley*.41-.13*exposed);
  // Worn hollows interrupt the coherent highlight on the varnish.
  roughnessFactor=clamp(roughnessFactor+.24*exposed-.14*valley,.25,.89);
  // Broad return under the shade. Pores and abraded patches break up the
  // reflected light before tone mapping, even at shallow viewing angles.
  vec2 foot=(stockPoint.xz-poolShift-vec2(-.115,-.039))*vec2(7.7,8.35);
  float pool=1./(1.+dot(foot,foot));
  float glint=clamp(.97+2.6*valley-.86*exposed-2.7*slope.y,.17,2.1);
  totalEmissiveRadiance+=vec3(.255,.080,.012)*pool*pool*pool*glint*radianceOn;
`

const cloth=/* glsl */`
  vec4 yarn=texture2D(normalMap,vNormalMapUv,-.22);
  float crossing=yarn.b-.69;
  float nap=1.-handling.y*.63;
  vec2 slope=(yarn.rg-.5)*1.82*nap;
  normal=normalize(normal+tbn[0]*slope.x+tbn[1]*slope.y);
  vec3 eyeFlax=normalize(vViewPosition);
  float grazes=1.-clamp(dot(nonPerturbedNormal,eyeFlax),0.,1.);
  diffuseColor.rgb*=clamp(1.015+nap*(1.37*crossing+.56*(yarn.a-.55)),.33,1.56);
  roughnessFactor=clamp(roughnessFactor-.16*crossing,.34,.97);
  // Velvet-like return off the raised ends. Laid-down fibres carry a
  // broad, directional, warm reflection of the lamp instead.
  vec3 pt=foldCoord;
  vec3 lamp=normalize(mat3(viewMatrix)*(pupil-pt));
  vec3 halfLamp=normalize(lamp+eyeFlax);
  float streak=dot(halfLamp,tbn[0])+.28;
  float glint=1./(1.+9.*streak*streak+2.*pow(abs(dot(halfLamp,tbn[1])),2.));
  totalEmissiveRadiance+=handling.w*(vec3(.018,.014,.011)*grazes*grazes*nap*yarn.b
    +vec3(.30,.135,.043)*handling.y*radianceOn*glint*glint*max(dot(lamp,normal),0.));
`

// Share Three's tangent frame and replace the old, unrelated normal lookup.
// The original PBR maps remain the economical path on small devices.
export function detail(m:T.MeshStandardMaterial,texture:T.DataTexture,kind:'flax'|'wood'){
  m.normalMap=texture
  m.roughnessMap=null
  if(kind==='wood')m.roughness=.455
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.onBeforeCompile=(shader,renderer)=>{
    before.call(m,shader,renderer)
    shader.uniforms.poolShift=optics.beamShift;shader.uniforms.radianceOn=optics.lampOn;shader.uniforms.pupil=optics.lampPupil
    shader.fragmentShader='uniform vec2 poolShift; uniform float radianceOn; uniform vec3 pupil;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',kind==='wood'?wood:cloth)
    if(kind==='flax'){
      const diffuse=T.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )','texture2D( map, vMapUv, .66 )')
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',diffuse)
    }
  }
  m.customProgramCacheKey=()=>key+'-relief-'+kind
}
