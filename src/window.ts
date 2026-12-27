import {optics} from './lampLight'
import * as T from 'three'
import {place} from './workshop'
import {surfaceNoise} from './patina'

// Plane coordinates in metres keep the marks on the glass when the view changes.
// The outdoor image is sampled before the frame and mullions are drawn.
export function glazing(wall:T.Group,outside:T.Texture){
  const pane=new T.ShaderMaterial({
    uniforms:{...optics,landscape:{value:outside},blemish:{value:surfaceNoise()}},
    vertexShader:`
      varying vec3 world;
      varying vec4 projected;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        projected=gl_Position;
      }`,
    fragmentShader:`
      varying vec3 world;
      varying vec4 projected;
      uniform mat4 projectionMatrix;
      uniform vec3 lampPupil,lampAxis;
      uniform vec2 beamShift;
      uniform float lampOn;
      uniform sampler2D landscape;
      uniform sampler2D blemish;
      // Reflected rays intersect the backs of the archival boxes, the table,
      // and the lamp. Only low frequencies survive the second glass surface.
      vec3 reflection(vec3 p,vec3 r){
        vec2 shelf=p.xy+r.xy*((-.164-p.z)/max(.08,r.z));
        float covers=1.-smoothstep(.0,.018,max(abs(shelf.x-.035)-.184,abs(shelf.y-.10)-.095));
        float binding=.58+.42*smoothstep(.02,.16,abs(fract((shelf.x+.155)/.076)-.5));
        vec3 result=vec3(.031,.024,.021);
        if(r.y<-.01){
          vec2 table=p.xz-r.xz*p.y/r.y;
          float wood=1.-smoothstep(.0,.12,max(abs(table.x)-.897,abs(table.y-.118)-.424));
          vec2 d=(table-beamShift-vec2(-.121,.129))*vec2(4.2,6.6);
          float warmth=1./(1.+dot(d,d));
          result+=wood*(vec3(.052,.031,.022)+lampOn*warmth*warmth*vec3(1.37,.64,.20));
        }
        vec3 bulb=lampPupil-p;
        vec3 delta=bulb-r*dot(bulb,r);
        float glow=.003/(.003+dot(delta,delta));
        result+=vec3(2.5,1.27,.46)*glow*glow*lampOn*smoothstep(0.,.09,-dot(lampAxis,bulb));
        return mix(result,vec3(.091,.059,.042)*binding,covers);
      }
      void main(){
        vec2 screen=.5+.5*projected.xy/projected.w;
        vec2 q=world.xy;
        float jamb=min(min(abs(q.x+.035),abs(q.x-.407)),min(abs(q.x-.835),abs(q.x-1.08)))-.022;
        float dist=min(jamb,min(q.y+.031,abs(q.y-.396)-.01));
        float rim=1.-smoothstep(.0,.052,dist);
        vec4 bands=texture2D(blemish,q*vec2(2.34,.83));
        vec4 swirls=texture2D(blemish,q*vec2(1.25,1.8)+.39);
        vec4 dust=texture2D(blemish,q*3.2);
        // Rolled glass has a slow waviness and finer vertical striae. The back
        // face isn't perfectly parallel, so a small angular error remains.
        vec2 slope=vec2(bands.g-.5,(swirls.g-.5)*.81)+.13*(dust.ga-.5);
        vec3 face=normalize(vec3(.032*slope,1.));
        vec3 ray=normalize(world-cameraPosition);
        vec3 inside=refract(ray,face,1./1.517);
        vec3 exitRay=refract(inside,normalize(vec3(.016*slope,1.)),1.517);
        vec3 shift=exitRay-ray;
        vec2 offset=vec2(projectionMatrix[0][0],projectionMatrix[1][1])*
          (mat3(viewMatrix)*shift).xy*.26;
        vec2 texel=1./vec2(textureSize(landscape,0));
        vec2 lookup=screen+offset;
        vec3 sky=texture2D(landscape,lookup).rgb;
        vec2 spread=texel*(.86+.44*rim);
        sky=sky*.42+.145*(
          texture2D(landscape,lookup+spread).rgb+texture2D(landscape,lookup-spread).rgb+
          texture2D(landscape,lookup+vec2(spread.x,-spread.y)).rgb+
          texture2D(landscape,lookup+vec2(-spread.x,spread.y)).rgb);
        float cosine=clamp(dot(-ray,face),0.,1.);
        float f=.0422+.9578*pow(1.-cosine,5.);
        float fresnel=2.*f/(1.+f);
        vec3 light=reflection(world,reflect(ray,face));
        float spots=smoothstep(.58,.8,dust.a*.71+dust.r*.29);
        vec4 marks=texture2D(blemish,q*vec2(.48,.42)+vec2(.61,.15));
        float dry=smoothstep(.68,.82,marks.r*.46+marks.a*.54);
        float trace=smoothstep(.57,.84,texture2D(blemish,q*vec2(1.76,.18)).g);
        float residue=pow(max(0.,bands.g-.38),2.)+.36*swirls.b;
        float soil=(.44+rim*2.)*(.23*spots+.18*residue)+rim*(.1+.19*bands.g);
        // Extinction in the putty line, diffuse sky scatter in old wipe marks.
        vec3 through=sky*vec3(1.012,1.056,1.072)*(1.-soil*.74-dry*.22-trace*.054);
        vec3 col=mix(through,light,fresnel);
        col+=vec3(.085,.123,.155)*(.013+residue*.138+spots*.23+rim*.16+trace*.036);
        col*=.77+.23*smoothstep(-.003,.014,dist);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
  place(wall,new T.Mesh(new T.PlaneGeometry(1.13,.731),pane),.525,.275,-.568)
}
