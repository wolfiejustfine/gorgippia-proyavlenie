import {optics} from './lampLight'
import * as T from 'three'
import {surfaceNoise} from './patina'

// Metres, in the coordinates of the brass collar. The optical axis is +Y.
// The two spherical caps meet the approx. 41 mm bore with a small edge bevel.
const R=.077,half=.00368,aperture=.0211
export function magnifier(loupe:T.Group,lh:number,negative:T.Texture,walnut:T.Texture,w:number,h:number){
  const profile:T.Vector2[]=[]
  for(const sign of [-1,1])for(let i=0;i<=14;i++){
    const r=aperture*(sign===1?14-i:i)/14
    profile.push(new T.Vector2(r,sign*(Math.sqrt(R*R-r*r)-R+half)))
  }
  const compact=navigator.hardwareConcurrency<=4
  const uniforms={...optics,
    negative:{value:negative}, walnut:{value:walnut}, marks:{value:surfaceNoise()}, center:{value:new T.Vector2()},
    room:{value:null as T.Texture|null},inHand:{value:0},scanning:{value:false},factor:{value:1}
  }
  const glass=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 local,eye;
      void main(){
        local=position;
        // The entire model has uniform scale, including during pick-up.
        vec3 delta=cameraPosition-modelMatrix[3].xyz;
        eye=(delta*mat3(modelMatrix))/dot(modelMatrix[0].xyz,modelMatrix[0].xyz);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 local,eye;
      uniform sampler2D negative,marks,room,walnut;
      uniform float lampOn,inHand,factor;
      uniform vec3 lampPupil,lampAxis,glassCenter;
      uniform bool scanning;
      uniform vec2 center;
      uniform mat4 modelMatrix,projectionMatrix;
      const float R=${R}, halfDepth=${half}, aperture=${aperture};
      const float ior=1.518;
      const vec2 sheet=vec2(${w},${h});
      const vec3 axis=vec3(0.,1.,0.);

      vec3 reflection(vec3 p,vec3 ray,float soft){
        vec3 v=normalize(mat3(modelMatrix)*ray);
        vec3 pos=(modelMatrix*vec4(p,1.)).xyz;
        vec3 col=mix(vec3(.109,.059,.030),vec3(.115,.157,.239),smoothstep(-.4,.65,v.y));
        // The reflected window is at the same plane as on the brass.
        if(v.z<-.025){
          vec2 q=pos.xy-v.xy*((.555+pos.z)/v.z);
          float extent=min(min(q.x+.013,1.056-q.x),min(q.y+.031,.66-q.y));
          float frame=min(abs(q.x-.407),abs(q.x-.835));
          float windowLight=smoothstep(-soft,soft,extent)*mix(.13,1.,smoothstep(.005,.016+soft,frame));
          col+=windowLight*mix(vec3(.34,.48,.86),vec3(1.05,1.56,2.52),smoothstep(.02,.54,q.y));
        }
        vec3 L=lampPupil-pos;
        float t=dot(L,v);
        float disk=length(L-t*v);
        float spread=soft*(.58+t);
        vec3 toGlass=glassCenter-pos;
        float opening=dot(-normalize(L),lampAxis);
        float bulb=(1.-smoothstep(.012,.018+spread,length(toGlass-v*dot(v,toGlass))))*smoothstep(.20,.59,opening);
        float shade=1.-smoothstep(.043,.068+spread,disk);
        col+=lampOn*vec3(1.,.51,.17)*(4.7*bulb+1.62*shade)*smoothstep(0.,.26,opening)*smoothstep(.02,.14,t);
        return col;
      }

      // Refract twice. The second intersection is the far root of the rear
      // sphere. Reverse both surfaces when inspecting through the wide foot.
      void traceLens(vec3 p,vec3 ray,float side,out vec3 exitP,out vec3 direction,out vec3 rear){
        vec3 c=side*axis*(R-halfDepth);
        vec3 inside=refract(ray,normalize(p+c),1./ior);
        vec3 a=p-c;
        float t=-dot(a,inside);
        exitP=p+(t+sqrt(max(0.,t*t+R*R-dot(a,a))))*inside;
        vec3 rearN=normalize(c-exitP);
        direction=refract(inside,rearN,ior);
        rear=reflect(inside,rearN);
      }
      // The same tabletop coordinates as the walnut board in cabinet.ts.
      vec3 desk(vec3 pt){
        vec2 uv=vec2(.5+pt.x/1.79,.5-(pt.z-.118)/.848)*vec2(1.84,1.91)+vec2(.12,0.);
        return texture2D(walnut,uv).rgb*vec3(.39,.30,.23)+vec3(.003,.002,.001);
      }
      vec2 filmAt(vec3 base,vec3 ray){
        vec3 point=base+ray*((-${lh*2-.003}-base.y)/min(-.04,ray.y));
        return vec2(point.x,-point.z);
      }
      void main(){
        vec3 ray=normalize(local-eye);
        float side=local.y>=0.?1.:-1.;
        vec3 n=normalize(local+side*axis*(R-halfDepth));
        vec3 exitP,outRay,rear;
        traceLens(local,ray,side,exitP,outRay,rear);
        float cosine=clamp(dot(-ray,n),0.,1.);
        float fresnel=.0423+.9577*pow(1.-cosine,5.);
        float r=length(local.xz)/aperture;
        float edge=smoothstep(.78,.996,r);
        vec4 age=texture2D(marks,local.xz*21.+.294);
        float dust=smoothstep(.72,.862,.58*age.r+.42*age.g+.076*edge);
        float haze=.038*age.g+.059*age.b+.078*dust;
        vec3 ref=reflection(local,reflect(ray,n),.022+.19*haze);
        ${compact?'':`ref+=.28*reflection(exitP,rear,.031+.28*haze);`}
        vec3 shine=ref*fresnel+vec3(.45,.55,.69)*(haze+.038*edge);
        float opacity=1.;
        float through=0.;
        vec3 col;
        if(scanning){
          // Re-centre at the chief ray, so the exact film point selected by
          // the visitor stays under the centre at any zoom and viewing angle.
          vec3 chief=-normalize(eye);
          vec3 d=eye+axis*(R-halfDepth);
          float along=-dot(d,chief);
          vec3 start=eye+chief*(along-sqrt(max(0.,along*along+R*R-dot(d,d))));
          vec3 origin,axisRay,unused;
          traceLens(start,chief,1.,origin,axisRay,unused);
          vec2 physical=filmAt(exitP,outRay)-filmAt(origin,axisRay);
          vec2 planar=local.xz-ray.xz*(local.y/min(-.08,ray.y));
          // Retain a small amount of spherical aberration at the field edge.
          vec2 offset=mix(vec2(planar.x,-planar.y),physical*2.08,.46)/factor;
          vec2 uv=.5+(center+offset)/sheet;
          vec4 emulsion=texture2D(negative,uv);
          vec3 source=emulsion.rgb;
          ${compact?'':`
            vec2 fringe=offset/sheet*(.00035+.0041*r*r);
            source.r=texture2D(negative,uv+fringe).r;
            source.b=texture2D(negative,uv-fringe).b;
          `}
          float safe=step(max(abs(uv.x-.5),abs(uv.y-.5)),.5)*emulsion.a;
          float vignette=1.-.24*r*r-.34*edge;
          vec3 below=vec3(.024,.012,.008);
          if(safe<1.)below=desk((modelMatrix*vec4(offset.x,-${lh*2-.002},-offset.y,1.)).xyz);
          col=mix(below,source*vec3(1.12,.98,.89),safe)*vignette;
          col+=shine*.59+vec3(.004,.006,.008);
        }else{
          // The barrel masks part of the opening at grazing angles. Sample the
          // existing room capture only when a ray actually leaves the barrel.
          float valid=step(.01,-outRay.y*side);
          float distanceToRim=side>0.?${2*lh-.004}:.004;
          vec2 foot=exitP.xz+outRay.xz*((distanceToRim+side*exitP.y)/max(.04,-outRay.y*side));
          float rim=side>0.?.0298:.0204;
          through=valid*(1.-smoothstep(rim-.0018,rim+.0004,length(foot)))*inHand;
          float wall=valid*(1.-smoothstep(.016,.034,length(foot)));
          float sky=clamp(.5+.5*dot(n,ray),0.,1.);
          vec3 barrel=mix(vec3(.017,.014,.013),vec3(.043,.045,.054),wall);
          if(inHand<.999 && wall>.0){
            vec3 wood=desk((modelMatrix*vec4(foot.x,-distanceToRim,foot.y,1.)).xyz);
            barrel=mix(barrel,wood,.79*(1.-inHand)*wall);
          }
          col=barrel+shine*vec3(.73,.88,1.)*(.92+sky)+vec3(.032,.024,.016)*edge;
          opacity=mix(.69,.94,smoothstep(.04,.44,fresnel));
        }
        gl_FragColor=vec4(col,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        ${compact?'':`
        if(through>.001){
          // A distant background forms an inverted image in a positive lens.
          // The room buffer already includes the tone curve and sRGB transfer.
          vec4 p=modelMatrix*vec4(exitP,1.);
          vec3 v=normalize(mat3(modelMatrix)*outRay);
          vec4 clip=projectionMatrix*viewMatrix*vec4(p.xyz+v*.63,1.);
          vec2 uv=.5+.5*clip.xy/max(.01,clip.w);
          float bound=1.-smoothstep(.432,.498,max(abs(uv.x-.5),abs(uv.y-.5)));
          vec3 image=texture2D(room,uv).rgb;
          gl_FragColor.rgb+=through*bound*image*vec3(.64,.69,.74)*(1.-fresnel);
          gl_FragColor.a=mix(opacity,1.,through*bound);
        }`}
      }`
  })
  const object=new T.Mesh(new T.LatheGeometry(profile,80),glass)
  object.position.y=lh-.004
  object.name='optical-glass'
  loupe.add(object)
  return {
    lens(x:number,y:number,enable:boolean,factor:number){
      uniforms.center.value.set(x,y)
      uniforms.scanning.value=enable
      uniforms.factor.value=factor
    },
    background(image:T.Texture,amount:number){
      uniforms.room.value=image
      uniforms.inHand.value=amount
    }
  }
}
