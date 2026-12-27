import {optics} from './lampLight'
import * as T from 'three'
import {mat,mesh,pi,random,V} from './workshop'
import {finish} from './patina'

// A compact, opaque bundle casts the shadow. The outside fibres share one
// indexed strip mesh per brush. The centreline is fixed in 3D, only the
// narrow cross section faces the camera. Subpixel ends fade by coverage.
function strands(){
  return new T.ShaderMaterial({
    uniforms:{...optics,screenHeight:{value:1}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:/* glsl */`
      attribute vec3 tangent;
      attribute vec3 pigment;
      attribute vec3 fibre;
      uniform float screenHeight,lampOn;
      uniform vec3 beamOrigin;
      varying vec4 tone;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 line=normalize(mat3(modelViewMatrix)*tangent);
        vec3 eye=normalize(-p.xyz);
        vec3 lateral=normalize(cross(line,eye));
        float w=abs(fibre.x);
        float px=-p.z*2./(screenHeight*projectionMatrix[1][1]);
        float halfWidth=max(w,px*.52);
        p.xyz+=sign(fibre.x)*halfWidth*lateral;
        gl_Position=projectionMatrix*p;
        vec3 lamp=normalize((viewMatrix*vec4(beamOrigin,1.)).xyz-p.xyz);
        vec3 day=normalize((viewMatrix*vec4(.585,.397,-.46,1.)).xyz-p.xyz);
        vec3 n=normalize(mat3(modelViewMatrix)*normal);
        float front=max(.0,dot(n,lamp));
        float through=smoothstep(.35,1.,fibre.y);
        float glint=dot(line,normalize(eye+lamp));
        float spec=pow(max(0.,1.-glint*glint),30.);
        vec3 light=vec3(.39,.27,.15)+lampOn*vec3(.94,.53,.21)*(front*.87+.34*through);
        light+=vec3(.19,.28,.49)*max(0.,dot(n,day));
        vec3 radiance=pigment*light+vec3(.21,.127,.067)*spec*lampOn;
        tone=vec4(radiance,min(.94,w/halfWidth)*fibre.z);
      }
    `,
    fragmentShader:/* glsl */`
      varying vec4 tone;
      void main(){
        gl_FragColor=tone;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
}

export function tuft(brush:T.Group,h:number,wide:boolean){
  const rnd=random(wide?882:5061),small=navigator.hardwareConcurrency<=4
  const {sin,cos,sqrt}=Math
  const length=wide?24.7:14.5,lean=wide?.89:-.62
  const position:number[]=[],normal:number[]=[],tangent:number[]=[],fibre:number[]=[],pigment:number[]=[],idx:number[]=[]
  const sections=small?3:5
  const clusters=small?17:31
  for(let j=0;j<clusters;j++){
    const angle=j*2.39996+.12*rnd(),rho=sqrt((j+.5)/clusters)
    const curl=(rnd()-.5)*1.45,spread=wide?1.86+rnd()*.34:.49+rnd()*.49
    const l=length*(1.025-.084*rho-rnd()*.118+(wide?.052:-.068)*rho)
    const tint=.69+rnd()*.45
    for(let i=0;i<(small?13:24);i++){
      const a=angle+(rnd()-.5)*.49,r=Math.min(1,rho+.22*(rnd()-.45))
      const x=sin(a)*r*3.48,z=cos(a)*r*3.48
      const fly=i===0||rnd()<.038
      const kick=(fly?2.88:.49)*(.34+rnd())
      const splay=spread+(rnd()-.5)*.34
      const dx=lean+kick*sin(a)+(splay-1)*x+curl
      const dz=kick*cos(a)+(splay-1)*z-.38*curl
      const bend=(rnd()-.48)*(wide?2.64:1.75)*(fly?2.12:1)
      const reach=l*(.77+.34*rnd()+(fly?.092:0))
      const b=tint*(.36+rnd()*1.04)*(wide?1:.87)
      const w=(.046+.041*rnd())*(fly?.79:1)
      const base=position.length/3
      for(let k=0;k<=sections;k++){
        const t=k/sections,u=t*t*(1.75-.75*t),du=t*(3.5-2.25*t),wave=sin(t*pi)*bend
        const gloss=b*(.18+.36*t+.142*t*t)*(.52+.48*r)
        const dust=(.019+.19*rnd())*Math.max(0,1-4.9*t)
        const opacity=1-.52*t**4
        for(const side of [-1,1]){
          position.push((x+u*dx+wave)*.001,(h-.51+reach*t)*.001,(z+u*dz-.61*wave)*.001)
          tangent.push(du*dx+pi*cos(t*pi)*bend,reach,du*dz-.61*pi*cos(t*pi)*bend)
          normal.push(sin(a),.18,cos(a))
          fibre.push(w*.001*(1-.89*t**3)*side,t,opacity)
          pigment.push(.51*gloss+dust,.298*gloss+.74*dust,.128*gloss+.51*dust)
        }
        const m=base+k*2
        if(k)idx.push(m-2,m-1,m,m,m-1,m+1)
      }
      // The strand layout stays fixed when tessellation changes.
      for(let k=sections;k<(small?4:6);k++)rnd()
    }
  }
  const geo=new T.BufferGeometry()
  for(const [name,data] of Object.entries({position,normal,tangent,pigment,fibre}))
    geo.setAttribute(name,new T.Float32BufferAttribute(data,3))
  geo.setIndex(idx)
  const m=strands(),hair=new T.Mesh(geo,m)
  m.forceSinglePass=true
  hair.onBeforeRender=r=>{m.uniforms.screenHeight.value=r.domElement.height}
  brush.add(hair)
  const core=new T.LatheGeometry([[0,-.7],[3.57,-.68],[3.36,.3],[wide?3.41:2.97,length*.25],
    [wide?3.08:1.93,length*.39],[wide?1.91:.84,length*.51],[0,length*.68]]
    .map(([r,y])=>new T.Vector2(r*.001,y*.001)),56)
  const p=core.attributes.position
  for(let i=0;i<p.count;i++){
    const t=p.getY(i)*1000/length,a=Math.atan2(p.getX(i),p.getZ(i))
    const r=1+t*(.15*cos(11*a)+.11*sin(16*a))
    p.setXYZ(i,r*p.getX(i)+.001*t*t*lean,p.getY(i)*(1+.045*t*sin(9*a)),r*p.getZ(i))
  }
  core.computeVertexNormals()
  const base=finish(mat(0x865130,.89),/* glsl */`
    vec4 fibres=texture2D(patina,stockUV*vec2(.66,.042));
    float dust=1.-smoothstep(.0,.0016,stockPoint.y+fibres.g*.001);
    diffuseColor.rgb*=max(.15,.83+1.6*(fibres.a-.5)+.6*(fibres.g-.5));
    diffuseColor.rgb+=dust*vec3(.19,.113,.05)*fibres.r;
    diffuseColor.a=1.-smoothstep(.21,.85,stockUV.y);
  `)
  // Fade the bundle into the loose strands without a hard cone-shaped edge.
  base.transparent=true;base.depthWrite=false
  mesh(brush,core,base,0,h*.001,0).renderOrder=-1
}
