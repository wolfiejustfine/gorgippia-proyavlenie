import * as T from 'three'

// One repeatable linear texture, four independent scales of wear. Keeping the
// masks in object UVs lets the marks move with a prop and its reflections change.
function buildMasks(){
  let seed=427
  const rand=()=>(seed=seed*16807%2147483647)/2147483647
  const n=512
  const surface=document.createElement('canvas')
  surface.width=surface.height=n
  const ctx=surface.getContext('2d',{willReadFrequently:true})!
  ctx.fillStyle='black';ctx.fillRect(0,0,n,n)
  ctx.strokeStyle='white'
  for(let i=0;i<380;i++){
    const x=rand()*n,y=rand()*n
    const a=rand()**2.5*Math.PI,dx=Math.cos(a),dy=Math.sin(a)
    const len=2+rand()**5*83,k=rand()*.07*len
    ctx.lineWidth=.25+rand()**3*.9
    ctx.globalAlpha=.18+rand()*.8
    for(const ox of [-n,0,n])for(const oy of [-n,0,n]){
      const u=x+ox,v=y+oy
      if(u+len<0||u-len>n||v+len<0||v-len>n)continue
      ctx.beginPath();ctx.moveTo(u,v)
      ctx.quadraticCurveTo(u+len*.5*dx+k*dy,v+len*.5*dy-k*dx,u+len*dx,v+len*dy)
      ctx.stroke()
    }
  }
  const lines=ctx.getImageData(0,0,n,n).data
  const bytes=new Uint8ClampedArray(n*n*4)
  const fbm=new Float32Array(n*n)
  // Periodic value noise. Short and long scales share a seed, not a UV origin.
  for(let m=8;m<=256;m*=2){
    const grid=Float32Array.from({length:m*m},()=>rand()-.5)
    const amp=m<=32?.58:.34
    for(let i=0;i<n;i++){
      const v=i*m/n,a=v|0,b=(a+1)%m,f=v-a,w=f*f*(3-2*f)
      for(let j=0;j<n;j++){
        const u=j*m/n,c=u|0,d=(c+1)%m,g=u-c,t=g*g*(3-2*g)
        const lo=grid[a*m+c]*(1-t)+grid[a*m+d]*t
        const hi=grid[b*m+c]*(1-t)+grid[b*m+d]*t
        fbm[i*n+j]+=(lo*(1-w)+hi*w)*amp
      }
    }
  }
  for(let i=0;i<n*n;i++){
    bytes[4*i]=rand()*255
    bytes[4*i+1]=128+fbm[i]*187
    bytes[4*i+2]=lines[4*i]
    bytes[4*i+3]=128+(rand()-.5)*122+(rand()-.5)*128+fbm[(i+41718)%(n*n)]*97
  }
  const t=new T.DataTexture(new Uint8Array(bytes.buffer),n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.anisotropy=4;t.needsUpdate=true
  return t
}

let noise:T.Texture|undefined
export function surfaceNoise(){return noise??=buildMasks()}
export function finish<M extends T.MeshStandardMaterial>(m:M,effect:string){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  const vary='varying vec3 stockPoint; varying vec2 stockUV;\n'
  m.onBeforeCompile=(shader,renderer)=>{
    before.call(m,shader,renderer)
    shader.uniforms.patina={value:surfaceNoise()}
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      stockPoint=position;
      stockUV=uv;
    `)
    shader.fragmentShader=vary+'uniform sampler2D patina;\n'+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      {
        vec2 distEdge=.5-abs(stockUV-.5);
        float edge=min(distEdge.x,distEdge.y);
        ${effect}
      }
    `)
  }
  m.customProgramCacheKey=()=>key+effect
  return m
}

export const polish=/* glsl */`
  vec2 grain=stockPoint.xz*vec2(4.3,4.7);
  vec4 pores=texture2D(patina,grain);
  vec4 wear=texture2D(patina,grain*.46+vec2(.35,.22));
  float scratches=pores.b+wear.b*.46;
  float rubbed=smoothstep(.35,.82,wear.g*.82+pores.a*.18);
  float luminance=dot(diffuseColor.rgb,vec3(.32,.54,.14));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(luminance),.30)*vec3(.754,.646,.516);
  diffuseColor.rgb*=max(.15,1.+(pores.r-.5)*.54+(wear.g-.5)*.56+(pores.a-.5)*.84);
  // Shallow score lines scatter the grazing light, exposing warmer fibres underneath.
  diffuseColor.rgb+=vec3(.165,.092,.044)*scratches;
  roughnessFactor=clamp(roughnessFactor+.109-rubbed*.102+(pores.r-.5)*.18+scratches*.29,.28,.84);
  float back=smoothstep(-.19,.06,stockPoint.z);
  diffuseColor.rgb*=.57+.43*back;
`

// The contact field follows the millboard. Yarn-scale breakup is sampled
// in cloth space, never from a repeated outline around the atlas rectangle.
export const clothWear=/* glsl */`
  vec4 fibre=texture2D(patina,loom*.83);
  vec4 stain=texture2D(patina,loom*.27+vec2(.64,.31));
  float polish=handling.y;
  float dry=handling.z;
  float grain=fibre.a*.49+fibre.g*.31+stain.g*.20-.5;
  float loose=smoothstep(.15,.80,handling.x*(.69+fibre.g*.43)+grain*.9);
  vec3 linen=diffuseColor.rgb*vec3(1.,1.085,1.16);
  linen*=.974+(.31*fibre.r+.29*fibre.a+.31*stain.g-.455)*(1.-polish*.59);
  linen=mix(linen,vec3(.39,.268,.147),loose*.54);
  linen*=1.-.139*polish;
  linen=mix(linen,vec3(.393,.33,.239),dry*(.32+.17*grain));
  // Small reflected component from either neighbour inside each gap.
  // Albedos in linear RGB, modulated by the covered solid angle.
  float across=(foldCoord.x-.035)/.076;
  float slot=round(across)+sign(across-round(across));
  vec3 adjacent=abs(slot)<.5 ? vec3(.092,.055,.034) :
    abs(slot)>1.5 ? vec3(.134,.081,.052) : vec3(.244,.124,.057);
  float covered=clamp(1.-handling.w,0.,1.);
  diffuseColor.rgb=linen*handling.w*(1.+covered*adjacent*.86);
  roughnessFactor=clamp(.827+.17*grain+.094*loose-.449*polish,.34,.97);
`

export const enamel=/* glsl */`
  vec2 st=(stockPoint.xy+vec2(.43,1.)*stockPoint.z)*11.7;
  vec4 flakes=texture2D(patina,st),oxide=texture2D(patina,st*.54+.22);
  float seam=1.-smoothstep(.0,.0036,abs(stockPoint.y-.005));
  float pits=smoothstep(.68,.796,flakes.g*.42+flakes.a*.44+oxide.r*.14+seam*.086);
  float wear=clamp(pits*.88+oxide.b*.27+flakes.b*.17,0.,1.);
  diffuseColor.rgb=diffuseColor.rgb*(.33+oxide.g*.66)+vec3(.015,.012,.01)*flakes.r;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.245,.097),wear);
  roughnessFactor=clamp(.415+(flakes.g-.5)*.29+wear*.15+flakes.r*.062,.31,.76);
  metalnessFactor=.48+.31*wear;
`

export const brassWear=/* glsl */`
  vec2 axis=vec2(dot(stockPoint,vec3(1.,.11,.03)),dot(stockPoint,vec3(-.03,.86,.89)));
  vec4 pat=texture2D(patina,axis*14.+stockUV*.053);
  float oxide=smoothstep(.31,.76,pat.g*.59+pat.r*.41);
  diffuseColor.rgb*=vec3(.99,.915,.85)*(1.-oxide*.57);
  roughnessFactor=clamp(.30+.24*oxide+.12*pat.a,.26,.68);
`


// Rag fibres are short, the moisture from a thumb mark has a much wider spread.
// Keep the stamp texture under the same paper grain so its ink skips raised fibres.
export const pulp=/* glsl */`
  vec4 fibres=texture2D(patina,stockUV*vec2(1.63,1.34));
  vec4 tide=texture2D(patina,stockUV*.83+.37);
  float limit=1.-smoothstep(0.,.135,edge);
  float bruise=smoothstep(.57,.74, .54*tide.g+.25*fibres.a+.21*tide.r+.084*limit);
  float rim=(1.-smoothstep(.0,.009,edge))*(.2+.65*tide.a);
  float mottled=.925+.275*(tide.a-.5)+.176*(fibres.g-.5)+.21*(fibres.r-.5);
  diffuseColor.rgb*=max(.15,mottled)*mix(vec3(1.),vec3(.69,.48,.32),bruise*.32+limit*.28);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.76,.44),rim*.38);
  roughnessFactor=.87+.115*(fibres.g-.5);
`
export const kraftWear=pulp+/* glsl */`
  float crease=abs(distEdge.x-.08*(1.-2.*distEdge.y)-distEdge.y*.61);
  float corner=1.-smoothstep(.034,.128,length(distEdge));
  float fold=(1.-smoothstep(0.,.016,crease))*corner;
  diffuseColor.rgb*=.88+.36*(fibres.a-.5)+.20*(tide.g-.5)-.27*fold;
  diffuseColor.rgb+=vec3(.27,.19,.09)*max(0.,1.-crease*270.)*corner;
  diffuseColor.rgb+=vec3(.21,.148,.085)*(1.-smoothstep(.0,.002,edge))*tide.r;
`

export const acetate=/* glsl */`
  vec4 scuff=texture2D(patina,stockUV*vec2(2.,.48));
  float ridge=1.-smoothstep(.0006,.009,min(distEdge.x*4.,distEdge.y));
  diffuseColor.rgb+=vec3(.043,.027,.021)*(.18+scuff.g)+vec3(.095,.067,.039)*ridge;
  diffuseColor.rgb*=.82+scuff.r*.38;
  roughnessFactor=.57+.19*scuff.g-.16*ridge;
`

export const nickedMetal=/* glsl */`
  vec2 st=(stockPoint.xy+vec2(.6,-.83)*stockPoint.z)*12.;
  vec4 haze=texture2D(patina,st);
  vec4 scuff=texture2D(patina,stockUV*.57+vec2(.6,.11));
  float chips=smoothstep(.69,.82,haze.g*.52+scuff.a*.34+haze.r*.14);
  float rub=clamp(.42*scuff.b+.23*haze.b+.88*chips,0.,1.);
  diffuseColor.rgb*=.84+.60*(scuff.g-.5)+.48*(haze.a-.5);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.35,.19),rub);
  roughnessFactor=clamp(roughnessFactor+.21*(scuff.g-.5)+.15*(haze.r-.5)-.16*rub,.205,.74);
`
