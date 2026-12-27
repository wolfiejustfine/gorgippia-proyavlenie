import * as THREE from 'three'
import {printTongs} from './printTongs'

// The rim and the floor of the enamel tray are at different distances from the camera.
// An independent damped spring drives the surface as the user lifts either side.
export function tray(base:THREE.Texture,photo:THREE.Texture){
  const set=new THREE.Group()
  const geo=new THREE.PlaneGeometry(1672,941,144,90)
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i)
    const u=(x+16)/(1-y*.00021)
    const d=Math.min(711-Math.abs(u),412-Math.abs(y-15))
    const z=42*Math.exp(-Math.pow(d/33,2))-14
    p.setXYZ(i,x*(1-z/1450)*1.025,y*(1-z/1450)*1.025,z)
  }
  const tongs=printTongs()
  set.add(tongs.rig)
  const uni={lift:{value:0},grip:{value:tongs.shadow},base:{value:base},photo:{value:photo},crop:{value:new THREE.Vector3(.5,.5,1)},aspect:{value:1.5},progress:{value:0},time:{value:0},swell:{value:0},motion:{value:0}}
  const shader=new THREE.ShaderMaterial({
    uniforms:uni,
    vertexShader:`
    varying vec2 vUV;
    void main(){
      vUV=vec2(uv.x,1.-uv.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    uniform sampler2D base,photo;
    uniform float time,progress,swell,motion,aspect;
    uniform vec3 crop;
    uniform float lift;
    uniform vec4 grip;
    varying vec2 vUV;
    float noise2(vec2 p){
      vec3 a=fract(vec3(p.xyx)*.1031);
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float grain(vec2 p) {
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(noise2(i),noise2(i+vec2(1.,0.)),f.x),
                 mix(noise2(i+vec2(0.,1.)),noise2(i+1.),f.x),f.y);
    }
    float edge(vec2 p){return min(min(p.x,p.y),min(1.-p.x,1.-p.y));}
    void main(){
      vec2 uv=vUV;
      vec3 room=texture2D(base,vec2(uv.x,1.-uv.y)).rgb;
      // Only a corner leaves the solution. The far edge stays submerged.
      float bend=smoothstep(.86,1.355,uv.x+uv.y)*lift;
      vec2 sheetUV=uv+vec2(-.025,.092)*bend;
      float v=(sheetUV.y-.216)/.611;
      float u=(sheetUV.x-mix(.184,.148,v))/mix(.592,.662,v);
      vec2 paper=vec2(u,v);
      // Wavefronts couple a long, tilting wave to short capillary ripples.
      float x=uv.x*1.78,y=uv.y;
      float wave=sin(x*6.+time*2.7+y*2.)*swell;
      float carry=sin(y*14.-time*2.34+x*5.)*motion;
      float h=y+.028*wave+.009*carry+swell*(x-.85)*.054;
      float inside=smoothstep(-.138,-.095,edge(paper));
      vec2 ray=vec2(.0046*carry+.001*wave,.006*wave+.003*carry);
      vec2 q=paper+ray;
      float frame=edge(q);
      if(edge(paper)>-.012){
        vec2 st=(q-.5)*vec2(1.055,-1.055*aspect/1.82)+.5;
        st=(st-.5)*crop.z+vec2(crop.x,1.-crop.y);
        vec3 orig=texture2D(photo,clamp(st,0.,1.)).rgb;
        float brightness=pow(max(0.,dot(orig,vec3(.26,.64,.1))),.55);
        float fibers=grain(paper*vec2(340.,212.))-.5;
        float patches=grain(paper*vec2(6.,4.))-.5;
        float offset=patches*.4+(grain(paper*28.)-.5)*.1+fibers*.035;
        float spread=progress*1.85-.4+offset+.024*wave;
        float silver=smoothstep(.04+brightness*.44,.65+brightness*.53,spread);
        float detail=1.-.94*silver*(1.-brightness*.96);
        detail=mix(1.,detail,smoothstep(.024,.027,min(frame,min(q.y,1.-q.y)*.65)));
        float glow=1.-.28*length(paper-vec2(.37,.48))+.018*fibers+.04*patches;
        float falloff=.73+.34*exp(-5.*length(paper-vec2(.64,.35)))+.11*patches;
        vec3 sheet=vec3(.84,.245,.144)*pow(max(.025,detail),1.76)*glow*falloff;
        sheet+=vec3(.028,.003,.0015);
        float mask=smoothstep(-.003,.002,frame);
        sheet*=1.+.42*bend-.24*sin(bend*3.14159);
        room=mix(room,sheet,mask);
      }
      float crest=sin(h*26.+x*3.1+sin(x*5.+time*1.7)*.98+time*2.1);
      float spec=pow(max(0.,crest),100.)*.4+pow(max(0.,crest),7.)*.083;
      float stripe=sin(h*62.+x*8.-time*3.8+1.6*sin(x*3.+time));
      float flash=pow(max(0.,stripe),70.)*.062;
      float pool=grain(vec2(x*2.7+time*.13,h*7.));
      float sheen=(spec+flash)*(.035+.71*motion)*smoothstep(.0,.86,abs(x-.88))*smoothstep(.16,.76,pool);
      room+=inside*sheen*vec3(1.,.34,.19);
      room*=1.+.06*inside*wave;
      if(grip.w>0.){
        vec2 delta=(uv-.5)*vec2(1713.8,-964.5)-grip.xy-vec2(6.,-9.);
        vec2 axis=vec2(sin(grip.z),-cos(grip.z));
        float distanceToTool=length(delta-axis*clamp(dot(delta,axis),0.,360.));
        room*=1.-grip.w*.54*(1.-smoothstep(8.,39.+26.*lift,distanceToTool));
      }
      gl_FragColor=vec4(room,1.);
      #include <colorspace_fragment>
    }`
  })
  const body=new THREE.Mesh(geo,shader)
  set.add(body)
  let velocity=0,tilt=0,water=0,drift=0
  return {set,
    select(tex:THREE.Texture,crop=[.5,.5,1]){uni.crop.value.fromArray(crop);uni.photo.value=tex; uni.aspect.value=tex.image.width/tex.image.height},
    kick(force:number){velocity=THREE.MathUtils.clamp(velocity+force*5,-7,7)},
    update(dt:number,time:number,value:number,reduced:boolean,t:number,transfer:number){
      uni.lift.value=tongs.pose(transfer)
      const baseWave=!reduced && value>0&&value<1 ? Math.cos(value*Math.PI*5)*.7:0
      let left=dt
      while(left>0){
        const h=Math.min(left,1/120)
        velocity+=((baseWave-tilt)*72-velocity*8)*h
        tilt+=velocity*h
        drift+=((tilt-water)*96-5.7*drift)*h
        water+=drift*h
        left-=h
      }
      body.rotation.y=reduced?0:tilt*.039
      body.rotation.x=reduced?0:(water-tilt)*.015
      uni.time.value=time
      uni.progress.value=value
      uni.swell.value=reduced?0:water
      uni.motion.value=reduced?0:Math.min(1,.11+Math.abs(drift)*.16+Math.abs(water)*.5)
      if(t<.04)velocity=tilt=water=drift=0
    }
  }
}
