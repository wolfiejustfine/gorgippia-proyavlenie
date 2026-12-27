import {optics} from './lampLight'
import * as T from 'three'
import {V} from './workshop'

type Patch={x:number,y:number,z:number,area:number,vertical:boolean,r:number,g:number,b:number,paper:number}

// Diffuse transport over small surface patches. One integral for the light that
// comes back off the desk and documents, then a second one from the spines.
// Keep the paper contribution separate so lifting it reveals the darker walnut.
export function bounce(root:T.Group,bulb:T.SpotLight,day:T.SpotLight,skip:Set<T.Material>){
  const desk:Patch[]=[],spines:Patch[]=[]
  const sources=[bulb,day].map(light=>({
    light,axis:V().subVectors(light.target.position,light.position).normalize(),
    outer:Math.cos(light.angle),inner:Math.cos(light.angle*(1-light.penumbra))
  }))
  const dir=V(),power=new T.Color()
  function incident(x:number,y:number,z:number,vertical:boolean){
    power.setRGB(.12,.112,.13)
    for(const {light,axis,outer,inner} of sources){
      dir.set(x,y,z).sub(light.position)
      const d2=dir.lengthSq()
      dir.normalize()
      const cosine=vertical?-dir.z:-dir.y
      if(cosine<=0)continue
      const cone=T.MathUtils.smoothstep(dir.dot(axis),outer,inner)
      const E=light.intensity*cosine*cone/d2
      power.r+=E*light.color.r;power.g+=E*light.color.g;power.b+=E*light.color.b
    }
  }
  // Diffuse form factor between a finite patch and a differential receiver.
  // The added area/pi term bounds the solid angle near a contact line.
  let R=0,G=0,B=0,P=0
  function integrate(patches:Patch[],x:number,y:number,z:number,nx:number,ny:number,nz:number){
    for(let i=0;i<patches.length;i++){
      const s=patches[i],dx=s.x-x,dy=s.y-y,dz=s.z-z
      const emit=s.vertical?-dz:-dy
      const receiver=dx*nx+dy*ny+dz*nz
      if(emit<=0||receiver<=0)continue
      const d2=dx*dx+dy*dy+dz*dz+s.area*.31831
      const w=s.area*emit*receiver/(d2*d2)
      R+=s.r*w;G+=s.g*w;B+=s.b*w;P+=s.paper*w
    }
  }
  // Plan, walnut, kraft and the lighter insert. Albedos in linear RGB.
  const a=.032
  for(let j=0;j<12;j++)for(let i=0;i<24;i++){
    const x=(i-13.5)*a,z=(j+.51)*a
    const u=(x+.013)*.978-(z-.20)*.209,v=(x+.013)*.209+(z-.20)*.978
    const kraft=Math.abs(u)<.139&&Math.abs(v)<.118
    const sheet=x<-.222-.18*(z-.263)&&z>.086+.18*(x+.408)
    const print=kraft&&Math.abs(u)<.09&&Math.abs(v)<.082
    if((x+.346)**2+(z-.03)**2<.0044||(x+.19)**2+(z+.015)**2<.00084)continue
    incident(x,0,z,false)
    const k=1/Math.PI
    desk.push({x,y:0,z,area:a*a,vertical:false,
      r:power.r*k*(sheet?.42:.155),g:power.g*k*(sheet?.32:.075),b:power.b*k*(sheet?.24:.041),
      paper:k*power.r*(print?.52:kraft?.235:0)})
  }
  for(let i=0;i<15;i++)for(let j=0;j<6;j++){
    const x=.035+(i-7)*.0253,y=(j+.5)*.0326
    incident(x,y,.003,true)
    R=G=B=P=0
    integrate(desk,x,y,.003,0,0,1)
    const k=[.206,.271,.111,.197,.098][Math.floor(i/3)]/Math.PI
    spines.push({x,y,z:.003,area:.0253*.0326,vertical:true,
      r:k*(power.r+R),g:k*.60*(power.g+G),b:k*.31*(power.b+B),paper:k*P})
  }
  const weight={value:1}
  const installed=new Set<T.Material>()
  const p=V(),n=V(),basis=new T.Matrix3()
  root.updateMatrixWorld(true)
  root.traverse(o=>{
    if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial)||skip.has(o.material))return
    const m=o.material,geom=o.geometry as T.BufferGeometry
    const {position,normal}=geom.attributes
    const field=new Float32Array(position.count*4)
    basis.getNormalMatrix(o.matrixWorld)
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld)
      if(p.y<-.001||p.z<-.038)continue
      n.fromBufferAttribute(normal,i).applyNormalMatrix(basis)
      R=G=B=P=0
      if(p.y>.0005)integrate(desk,p.x,p.y,p.z,n.x,n.y,n.z)
      if(p.z>.009)integrate(spines,p.x,p.y,p.z,n.x,n.y,n.z)
      const fade=T.MathUtils.smoothstep(p.z,-.038,.001)
      field[i*4]=R*fade;field[i*4+1]=G*fade;field[i*4+2]=B*fade;field[i*4+3]=P*fade
    }
    geom.setAttribute('returnLight',new T.BufferAttribute(field,4))
    if(installed.has(m))return
    installed.add(m)
    const before=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.onBeforeCompile=(shader,renderer)=>{
      before.call(m,shader,renderer)
      shader.uniforms.paperReturn=weight
      shader.uniforms.lampOn=optics.lampOn
      shader.vertexShader='attribute vec4 returnLight; varying vec3 secondary; uniform float paperReturn; uniform float lampOn;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          secondary=(returnLight.rgb+paperReturn*returnLight.w*vec3(1.,.51,.21))*mix(.18,1.,lampOn);
        `)
      shader.fragmentShader='varying vec3 secondary;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
        irradiance+=secondary*.88;
        #include <lights_fragment_end>
      `)
    }
    m.customProgramCacheKey=()=>key+'-exchange'
  })
  return weight
}


// View-dependent reflection of the real openings and the luminous underside
// of the lamp. The width of each footprint follows the finish roughness.
export function localReflections(m:T.MeshStandardMaterial,varnish=false){
  if(navigator.hardwareConcurrency<=4)return
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.onBeforeCompile=(shader,renderer)=>{
    before.call(m,shader,renderer)
    Object.assign(shader.uniforms,optics)
    shader.fragmentShader='uniform vec3 lampPupil,lampAxis; uniform float lampOn;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeDir=normalize(vViewPosition);
      vec3 p=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 r=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
      float grazes=1.-clamp(dot(eyeDir,normal),0.,1.);
      float gloss=1.-material.roughness;
      float strength=(.034+.31*grazes*grazes*grazes+metalnessFactor*.35)*gloss*gloss;

      vec3 toLamp=lampPupil-p;
      float along=max(0.,dot(r,toLamp));
      vec3 miss=toLamp-r*along;
      float cone=.048+along*material.roughness*.53;
      float hotSpot=cone*cone/(cone*cone+dot(miss,miss));
      hotSpot*=hotSpot*smoothstep(.03,.16,along)*smoothstep(.0,.11,toLamp.y)*smoothstep(.0,.045,-dot(lampAxis,toLamp));
      float range=.08/(.032+dot(toLamp,toLamp));
      outgoingLight+=vec3(4.4,1.91,.54)*strength*hotSpot*range*lampOn;

      if(r.z<-.08){
        float dist=(.555+p.z)/(-r.z);
        vec2 q=p.xy+dist*r.xy;
        float spread=.013+.29*dist*material.roughness;
        float frame=min(min(q.x+.013,1.056-q.x),min(q.y+.031,.66-q.y));
        float bar=min(abs(q.x-.407),abs(q.x-.835));
        float aperture=smoothstep(-spread,spread,frame)
          *mix(.26,1.,smoothstep(.0,.032+spread,bar));
        ${varnish?`
          // The file boxes screen the window from the central work area.
          vec2 crossSection=p.xy-r.xy*(p.z/r.z);
          float occlusion=max(abs(crossSection.x-.035)-.189,crossSection.y-.197);
          aperture*=mix(.045,1.,smoothstep(-.068,.068,occlusion));
          strength*=.19+.38*smoothstep(.0,.27,abs(p.x));
        `:''}
        outgoingLight+=strength*aperture*vec3(.29,.50,.92)*smoothstep(.08,.38,-r.z);
      }
      #include <opaque_fragment>
    `)
  }
  m.customProgramCacheKey=()=>key+(varnish?'-varnish':'-metal')
}
