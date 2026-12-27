import * as T from 'three'
import {mat} from './workshop'
import {surfaceNoise} from './patina'
import {localReflections} from './indirect'

// Grain in millimetres, independent of the number of segments in the lathe.
// Use two oblique projections so the little hammered dimples have no UV seam.
export function stoveEnamel(hood:boolean,orientation:T.Quaternion){
  const m=mat(0xffffff,.4,.16)
  m.envMapIntensity=1.48
  m.customProgramCacheKey=()=>hood?'baked-hood':'baked-frame'
  m.onBeforeCompile=shader=>{
    const decl='varying vec3 mm,face; varying vec2 stock;\n'
    shader.uniforms.skin={value:surfaceNoise()}
    shader.vertexShader=decl+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      mm=position*1000.;face=normal;stock=uv;`)
    shader.fragmentShader=decl+'uniform sampler2D skin;\n'+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec3 nf=normalize(face);
      vec2 a=mm.xy+mm.z*vec2(.37,.68);
      vec2 b=mm.xz+mm.y*vec2(-.42,.51);
      vec4 pores=texture2D(skin,a*.0181);
      vec4 dust=texture2D(skin,b*.0107+.3);
      vec4 fine=texture2D(skin,(a-.56*b)*.038+.72);
      float pit=.53*pores.g+.47*dust.g;
      float fleck=.47*fine.r+.35*pores.a+.18*dust.a;
      float ripple=pit-.5;
      float score=pores.b+.38*dust.b;
      float grip=0.,edgeWear=0.,powder=0.,scuff=0.;
      ${hood?`
        // One worn grip beside the lower roll, slightly to the reader's right.
        vec3 delta=(mm-vec3(34.,11.,61.))*vec3(.039,.081,.05);
        grip=1.-smoothstep(.15,1.26,length(delta)+ripple*.53);
        edgeWear=1.-smoothstep(.4,2.4,abs(mm.y-3.85));
        edgeWear+=.69*(1.-smoothstep(.1,2.1,abs(mm.y-68.5)));
        powder=.28*smoothstep(.32,.98,nf.y);
      `:`
        float baseRadius=length(mm.xz);
        powder=smoothstep(.73,1.,nf.y)*(1.-smoothstep(24.,32.,mm.y));
        edgeWear=smoothstep(64.,71.,baseRadius)*(1.-smoothstep(8.,14.,mm.y));
        // The elbow washer leaves a crescent where the tool was tightened.
        vec3 e=mm-vec3(-43.,156.,9.);
        float z=dot(e,vec3(-.115485,-.145362,.982615));
        float radial=length(e-z*vec3(-.115485,-.145362,.982615));
        scuff=(1.-smoothstep(.05,.46,abs(radial-7.82+.21*ripple)))*
          smoothstep(11.,12.5,z)*smoothstep(1.,6.,e.x-e.y);
      `}
      float scratch=score*(.28+grip*.7+edgeWear*.55);
      float bare=max(scuff*.74,smoothstep(.73,.866,.5*pit+.5*fleck+.115*edgeWear+.057*grip)
        *clamp(.015+edgeWear+.22*grip,0.,1.));
      vec3 coating=vec3(.034,.028,.024)*(1.+ripple*.46+.22*(fleck-.5)-.12*grip);
      coating+=vec3(.026,.019,.013)*(scratch+powder*(.15+.93*smoothstep(.64,.86,fleck)));
      diffuseColor.rgb=mix(coating,vec3(.23,.18,.135),bare);
      roughnessFactor=.378+.14*ripple+.097*(fleck-.5)+.095*powder-.092*grip+.21*scratch;
      metalnessFactor=.115+.68*bare;
      if(stock.x>.5){
        float oxide=smoothstep(.27,.75,pit+.43*(fleck-.5)+.18*(1.-stock.y));
        diffuseColor.rgb=stock.x<1.5?mix(vec3(.58,.324,.116),vec3(.18,.091,.042),oxide):
          mix(vec3(.215,.192,.16),vec3(.063,.048,.036),oxide);
        metalnessFactor=.83-.22*oxide;
        roughnessFactor=.287+.205*oxide+.073*score;
        if(stock.x>2.5){
          diffuseColor.rgb=vec3(.017,.014,.011)*(1.+ripple*.39);
          metalnessFactor=.015;roughnessFactor=.69;
        }
      }
      float recess=stock.y;
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 tooth=vec3(fine.g-.5,pores.g-.5,dust.g-.5)+.42*(fine.rga-.5);
        normal=normalize(normal+mat3(viewMatrix)*finishBasis*tooth*
          (stock.x<.5?.036+.016*powder:.075));
      `)
      .replace('#include <opaque_fragment>',`
        outgoingLight*=recess;
        #include <opaque_fragment>
      `)
    shader.uniforms.finishBasis={value:new T.Matrix3().setFromMatrix4(new T.Matrix4()
      .makeRotationFromQuaternion(orientation))}
    shader.fragmentShader='uniform mat3 finishBasis;\n'+shader.fragmentShader
  }
  localReflections(m)
  return m
}
