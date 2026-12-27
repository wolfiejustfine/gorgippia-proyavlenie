import {optics} from './lampLight'
import * as T from 'three'
import {surfaceNoise} from './patina'

// The frosted bulb is centred on the reflector axis. All points on a latitude
// therefore receive the same diffuse irradiance. Solve the transport between
// the rings once, leaving only the view-dependent reflection to the shader.
import {centre,radius} from './lampLight'
function liningLight(profile:T.Vector2[]){
  const slices=56,step=Math.PI*2/slices
  const bands=profile.slice(1).map((b,j)=>{
    const a=profile[j]
    const len=b.distanceTo(a)
    const r=(a.x+b.x)*.5,y=(a.y+b.y)*.5
    const nr=(b.y-a.y)/len,ny=(a.x-b.x)/len
    const d2=r*r+(centre-y)**2
    const cosine=Math.max(0,((centre-y)*ny-r*nr)/Math.sqrt(d2))
    const direct=.0052*cosine/d2
    return {r,y,nr,ny,area:r*len*step,power:new T.Vector3(direct,direct*.488,direct*.149)}
  })
  const transfer=bands.map(a=>bands.map(b=>{
    let weight=0
    for(let i=0;i<slices;i++){
      const c=Math.cos((i+.5)*step),dy=b.y-a.y
      const emit=(a.r*c-b.r)*b.nr-dy*b.ny
      const receive=(b.r*c-a.r)*a.nr+dy*a.ny
      if(emit<=0||receive<=0)continue
      const d2=a.r*a.r+b.r*b.r-2*a.r*b.r*c+dy*dy
      // The glass globe masks a portion of the opposite wall.
      const t=T.MathUtils.clamp((a.r*(a.r-b.r*c)+(centre-a.y)*dy)/d2,0,1)
      if(a.r*a.r+(centre-a.y)**2-t*t*d2<radius*radius)continue
      weight+=emit*receive*b.area/(Math.PI*d2*d2)
    }
    return weight
  }))
  const rho=new T.Vector3(.82,.71,.53)
  let flux=bands.map(b=>b.power.clone().multiply(rho))
  const total=flux.map(v=>v.clone())
  for(let k=0;k<4;k++){
    flux=transfer.map((row,j)=>{
      const reflected=new T.Vector3()
      for(let i=0;i<row.length;i++)reflected.addScaledVector(flux[i],row[i])
      reflected.multiply(rho)
      total[j].add(reflected)
      return reflected
    })
  }
  return profile.map((_,i)=>total[Math.max(0,i-1)].clone().lerp(total[Math.min(i,total.length-1)],.5))
}

export function reflector(shade:T.Group,inner:T.Vector2[]){
  inner.unshift(new T.Vector2(.011,.066),new T.Vector2(.0175,.0667),new T.Vector2(.024,.0666))
  const geo=new T.LatheGeometry(inner,112)
  let distance=0
  for(let j=0;j<inner.length;j++){
    if(j)distance+=inner[j].distanceTo(inner[j-1])
    for(let i=0;i<=112;i++)geo.attributes.uv.setY(i*inner.length+j,distance/.094)
  }
  const rings=liningLight(inner)
  const light=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
  for(let i=0;i<light.count;i++){
    const c=rings[i%rings.length]
    light.setXYZ(i,c.x,c.y,c.z)
  }
  geo.setAttribute('bounceLight',light)
  const material=new T.ShaderMaterial({
    uniforms:{lampOn:optics.lampOn,finishMap:{value:surfaceNoise()},bulb:{value:new T.Vector3(0,centre,0)}},
    vertexShader:`
      attribute vec3 bounceLight;
      varying vec3 localPos,softLight,eye,n;
      varying vec2 enamelUV;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        n=normalize(normalMatrix*normal);
        eye=-p.xyz;
        enamelUV=uv;
        localPos=position;
        softLight=bounceLight;
      }`,
    fragmentShader:`
      varying vec3 localPos,softLight,eye,n;
      varying vec2 enamelUV;
      uniform sampler2D finishMap;
      uniform vec3 bulb; uniform float lampOn;
      uniform mat4 modelViewMatrix;
      void main(){
        vec4 pits=texture2D(finishMap,enamelUV*vec2(4.,.81));
        vec4 age=texture2D(finishMap,enamelUV*vec2(2.,.43)+.127);
        float damage=smoothstep(.55,.78,.39*age.g+.31*pits.a+.30*pits.r);
        float cloud=.37*(age.g-.5)+.57*(pits.g-.5)+.84*(pits.r-.5);
        // The rolled rim interrupts the return just inside the mouth.
        float lip=smoothstep(.0018,.018,localPos.y+.00064*age.g);
        float neck=smoothstep(.012,.029,length(localPos.xz));
        vec3 L=mat3(modelViewMatrix)*(bulb-localPos);
        vec3 V=normalize(eye),N=normalize(n);
        float spread=.046+.28*${radius}/length(L)+.061*pits.g;
        float offset=1.-clamp(dot(reflect(-V,N),normalize(L)),0.,1.);
        float lobe=spread/(spread+offset);
        float facing=max(0.,dot(N,V));
        float scatter=lobe*lobe*(.83+.28*cloud);
        vec3 lining=softLight*max(.18,1.+cloud*.69-.31*damage-.27*pits.b);
        vec3 reflected=vec3(1.81,.94,.33)*scatter*(1.-damage*.74);
        vec3 col=(lining+reflected)*mix(vec3(.23,.135,.08),vec3(.95,.91,.86),lip)*mix(.19,1.,neck);
        col+=vec3(.155,.071,.021)*(1.-facing)*lip*neck;
        gl_FragColor=vec4(mix(vec3(.115,.13,.16)*(.5+facing*.5)*lip,col,lampOn),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const inside=new T.Mesh(geo,material)
  inside.castShadow=true
  shade.add(inside)
  inside.name='lamp-bowl'
  // Continuous pear-shaped frosted envelope. The luminous sphere still
  // occupies the same 30 mm diameter and has the same lower pole.
  const profile:T.Vector2[]=[]
  for(let i=0;i<=20;i++){
    const a=2.09*i/20
    profile.push(new T.Vector2(radius*Math.sin(a),centre-radius*Math.cos(a)))
  }
  for(const [x,y] of [[11.75,42.5],[10.23,44.9],[8.93,47.6],[8.26,50],[8.12,53.8],[7.9,55.1]])
    profile.push(new T.Vector2(x*.001,y*.001))
  const bulb=new T.ShaderMaterial({
    uniforms:{lampOn:optics.lampOn},
    vertexShader:`
      varying vec3 eye,n;
      varying float height;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;eye=-p.xyz;height=position.y;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 eye,n;
      varying float height;
      uniform float lampOn;
      void main(){
        float c=max(dot(normalize(n),normalize(eye)),0.);
        float frost=smoothstep(.0,.92,c);
        float socket=smoothstep(.031,.052,height);
        vec3 milk=mix(vec3(.68,.38,.16),vec3(3.6,2.1,1.04),pow(frost,1.24));
        gl_FragColor=vec4(mix(vec3(.09,.105,.14)*(.65+.35*frost),mix(milk,vec3(.43,.227,.091),socket),lampOn),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const globe=new T.Mesh(new T.LatheGeometry(profile,64),bulb)
  globe.name='lamp-glass';shade.add(globe)
  // Ceramic socket, shaded under the shoulder. Brass threaded insert is
  // mostly hidden by the glazed lip and the bulb's neck.
  const section=[
    [7.6,55,.16],[8.12,52.3,.21],[8.6,51.9,.45],[9.1,52,.52],[9.4,52.6,.33],
    [9.5,53.2,.19],[10.1,52.5,.57],[11.3,52.5,.9],[12.35,53,.81],[12.8,53.8,.66],
    [12.9,55,.57],[12.46,55.9,.42],[12.1,56.2,.29],[12.6,56.7,.45],[12.82,57.3,.54],
    [12.86,60.9,.38],[13.2,62,.24],[13.9,62.5,.31],[14.5,63.4,.32],[14.6,66.8,.09]]
  const socket=new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(x*.001,y*.001)),56)
  const color=[]
  for(let i=0;i<socket.attributes.position.count;i++){
    const j=i%section.length,k=section[j][2]
    color.push(k,k*(j<6?.42:.59),k*(j<6?.1:.29))
  }
  socket.setAttribute('color',new T.Float32BufferAttribute(color,3))
  const glaze=new T.MeshStandardMaterial({vertexColors:true,roughness:.31})
  glaze.onBeforeCompile=shader=>{
      shader.uniforms.lampOn=optics.lampOn
      shader.fragmentShader='uniform float lampOn;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight+=diffuseColor.rgb*1.35*lampOn;\n#include <opaque_fragment>')
  }
  const holder=new T.Mesh(socket,glaze)
  holder.name='lamp-socket';shade.add(holder)
}
