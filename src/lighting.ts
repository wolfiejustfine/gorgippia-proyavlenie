import * as T from 'three'

// PCSS in the two light frusta. Both lights use the same fixed near and far for
// perspective depth reconstruction. The larger radius belongs to the window.
export const near=.024,far=1.85
export function emitter(scene:T.Group,light:T.SpotLight,daylight=false){
  scene.add(light,light.target)
  light.castShadow=true
  const shadow=light.shadow
  shadow.camera.near=near
  shadow.camera.far=far
  light.distance=far
  shadow.normalBias=daylight?.00043:.00023
  shadow.bias=daylight?-.000047:-.000085
  shadow.mapSize.setScalar(daylight?1536:2048)
  shadow.radius=daylight?.115:.012
  return light
}

// The desk and paper show shadows at full scale. Keep short shadows on
// tiny parts (screw heads, brackets and bristles) to four depth reads.
const contactShadow=/* glsl */`
  float getShadow(sampler2D depths,vec2 size,float strength,float bias,float radius,vec4 coord){
    vec3 p=coord.xyz/coord.w;
    if(p.z>1.||p.z<0.||min(min(p.x,p.y),min(1.-p.x,1.-p.y))<0.)return 1.;
    p.z+=bias;
    vec2 d=vec2(.78,.32)/size;
    vec2 e=vec2(-d.y,d.x);
    float lit=texture2DCompare(depths,p.xy+d,p.z)+texture2DCompare(depths,p.xy-d,p.z)
             +texture2DCompare(depths,p.xy+e,p.z)+texture2DCompare(depths,p.xy-e,p.z);
    return mix(1.,.25*lit,strength);
  }
`
// Sample the penumbra in shadow-map space. The receiver depth gradient compensates
// the slope of thin paper and wood, keeping fine shadows attached to the surface.
const source=T.ShaderChunk.shadowmap_pars_fragment
const penumbra=/* glsl */`
  float lightDistance(float d) {
    return ${near*far} / (${far} - d*${far-near});
  }
  float getShadow(sampler2D depths,vec2 size,float strength,float bias,float radius,vec4 coord){
    vec3 p=coord.xyz/coord.w;
    vec3 dx=dFdx(p),dy=dFdy(p);
    vec3 plane=cross(dx,dy);
    vec2 gradient=abs(plane.z)>1e-12?clamp(-plane.xy/plane.z,vec2(-1.6),vec2(1.6)):vec2(0.);
    if(p.z>1.||p.z<0.||min(min(p.x,p.y),min(1.-p.x,1.-p.y))<0.)return 1.;
    float z=lightDistance(p.z);
    float sizeUV=radius*.246/z;
    p.z+=bias;
    float angle=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 dir=vec2(cos(angle),sin(angle));
    mat2 spiral=mat2(-.73737,.67549,-.67549,-.73737);
    float blocker=0.,weight=0.;
    // Small occluders touching the receiver need more samples near the centre.
    for(int i=0;i<9;i++){
      float r=float(i)/9.;
      vec2 dp=dir*(r*r*sizeUV+.5/size.x);
      float depth=unpackRGBAToDepth(textureLod(depths,p.xy+dp,0.));
      float diff=p.z+dot(gradient,dp)-depth;
      if(diff>0.){blocker+=lightDistance(depth);weight+=1.;}
      dir=spiral*dir;
    }
    if(weight==0.)return 1.;
    float b=blocker/weight;
    float penumbra=clamp(sizeUV*(z-b)/b,1.08/size.x,.038);
    float light=0.;
    for(int i=0;i<18;i++){
      vec2 dp=dir*penumbra*sqrt((float(i)+.5)/18.);
      light+=step(p.z+dot(gradient,dp),unpackRGBAToDepth(textureLod(depths,p.xy+dp,0.)));
      dir=spiral*dir;
    }
    return mix(1.,light/18.,strength);
  }
`
const chunk=(method:string)=>source.slice(0,source.indexOf('float getShadow('))+method+source.slice(source.indexOf('vec2 cubeToUV('))
const softShadow=chunk(penumbra),shortShadow=chunk(contactShadow)

export function soften(scene:T.Scene){
  if(navigator.hardwareConcurrency<=4)return
  const visited=new Set<T.Material>()
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh)||!o.receiveShadow)return
    const m=o.material
    if(!(m instanceof T.MeshStandardMaterial)||visited.has(m))return
    visited.add(m)
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey()
    const detailed=m.userData.penumbra===true
    m.onBeforeCompile=(shader,renderer)=>{
      previous.call(m,shader,renderer)
      shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',detailed?softShadow:shortShadow)
    }
    m.customProgramCacheKey=()=>key+(detailed?'-soft':'-contact')
  })
}
