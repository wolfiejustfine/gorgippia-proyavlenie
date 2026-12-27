import * as T from 'three'
import {imprint} from './contact'
import {ferrule,lathe} from './fieldKit'
import {finish} from './patina'
import {group,mat,mesh,pi,V,type Surfaces} from './workshop'

const {sin,cos,abs}=Math
const paint=/* glsl */`
  vec3 p=stockPoint*1000.;
  float side=stockUV.x;
  vec2 grain=vec2(p.x*.006,side*.126);
  vec4 rub=texture2D(patina,grain);
  vec4 chip=texture2D(patina,grain*vec2(4.,2.)+.07);
  vec4 fibre=texture2D(patina,grain*vec2(.73,3.8));
  float ridge=1.-smoothstep(.0,.113,abs(fract(side+.5)-.5));
  float grip=smoothstep(3.,41.,p.x);
  float nearEdge=1.-smoothstep(.04,1.,stockUV.y);
  float split=.41*chip.g+.25*rub.g+.19*chip.r+.15*fibre.a;
  float lost=smoothstep(.683,.835,split+ridge*.136+.061*grip+nearEdge*.14);
  float polished=.23*grip+.35*ridge+.23*rub.g;
  vec3 enamel=diffuseColor.rgb*(.82+.58*(rub.g-.5)+.46*(fibre.r-.5)+.24*grip);
  enamel+=vec3(.138,.049,.021)*(ridge*.56+chip.b+fibre.b);
  diffuseColor.rgb=mix(enamel,vec3(.72,.39,.148)*(.47+.73*fibre.g),lost);
  roughnessFactor=clamp(.489+.185*(chip.a-.5)-.17*polished+.33*lost,.29,.87);
`

const cedar=/* glsl */`
  float t=stockUV.y;
  vec3 p=stockPoint*1000.;
  // The cut crosses straight grain running down the shaft. Fibre direction
  // is independent of the slope and width of each individual knife stroke.
  vec2 g=vec2(p.x*.004, .031*p.y+.024*p.z);
  vec4 fibre=texture2D(patina,g+vec2(.32,.43));
  vec4 fleck=texture2D(patina,stockUV*vec2(.092,.18));
  vec4 blade=texture2D(patina,vec2(p.x*.003,stockUV.x*.133+.003*fibre.g));
  float streak=.24*fibre.r+.17*fibre.g+.11*fleck.a+.31*blade.a+.17*blade.g;
  float torn=smoothstep(.59,.76,streak+.1*fleck.b);
  float grime=smoothstep(.77,1.05,t+.08*(fleck.g-.5));
  float red=1.-smoothstep(.0,.031, t+fibre.g*.026-.009);
  vec3 pulp=mix(vec3(.79,.525,.264),vec3(.32,.14,.054),torn*.88);
  pulp*=max(.39,.93+.37*(fibre.a-.5)+.27*(fleck.g-.5)+.64*(blade.r-.5));
  diffuseColor.rgb=mix(pulp,vec3(.115,.049,.018),red*.85);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.065,.044),grime*(.24+.4*fibre.g));
  roughnessFactor=.69+.18*fibre.g;
`

const graphite=/* glsl */`
  vec4 n=texture2D(patina,stockUV*vec2(.24,.35));
  float glint=smoothstep(.69,.98,stockUV.y+n.r*.07);
  diffuseColor.rgb=vec3(.047,.044,.043)*(.55+.75*n.g+.37*n.b+.37*glint);
  roughnessFactor=.46+.23*(n.g-.5)-.218*glint;
  metalnessFactor=.47+.12*n.a;
`

// A rounded hexagon, scalloped paint boundary and six adjoining knife
// strokes. Duplicate the joins so a shaving can catch light independently
// of the neighbouring flat. All three meshes share exact boundary positions.
function shaft(pencil:T.Group){
  const starts=[54.3,53.42,55.8,53.37,54.95,54.19]
  const strokes=[3.13,4.22,2.4,4.13,3.05,4.28]
  const depth=[.062,.17,-.09,.12,-.16,.19]
  const samples=[0,.036,.089,.21,.33,.447,.53,.618,.71,.83,.923,.964,1]
  function point(i:number,t:number,part:number,f:number){
    const j=(i+1)%6,a=pi*i/3-pi/6
    const blend=(values:number[])=>values[i]*(1-t)+values[j]*t
    const arch=4*t*(1-t)
    const cut=blend(starts)+strokes[i]*arch+(.28*sin(23*t+i)+.39*sin(9*t+2*i))*arch
    const lead=70.83+.37*cos(a+t*pi/3+.9)+.32*sin(4*(a+t*pi/3))-.24*arch
    const bevel=(t===0||t===1)?.084:0
    const r=4.63-bevel
    const y=r*(cos(a)*(1-t)+cos(a+pi/3)*t)
    const z=r*(sin(a)*(1-t)+sin(a+pi/3)*t)
    const theta=Math.atan2(z,y)
    const gy=1.137*cos(theta)+.132,gz=1.137*sin(theta)-.097
    if(part===0)return V(cut-f,y,z)
    if(part===1){
      const offset=sin(pi*f)*(blend(depth)+(.28*arch+.09*sin(12*t)*arch)*cos(i*4+f*3))
      return V(cut+(lead-cut)*f,y*(1-f)+gy*f+cos(theta)*offset,z*(1-f)+gz*f+sin(theta)*offset)
    }
    const radius=(1-f)*(1-.18*arch*sin(3*f))+.086*f
    return V(lead+(74.95-lead)*f,.132+(gy-.132)*radius+.08*f,-.097+(gz+.097)*radius-.086*f)
  }
  const mats=[finish(mat(0x811c1d),paint),finish(mat(0xe4c18c),cedar),finish(mat(0x2a2928),graphite)]
  const levels=[[0,.18,1.35,5,21,49,82,116],[0,.12,.43,.69,.88,1],[0,.42,.84,.98,1]]
  for(let part=0;part<3;part++){
    const xyz:number[]=[],uv:number[]=[],indices:number[]=[],n=samples.length
    for(let i=0;i<6;i++)for(const f of levels[part])for(let q=0;q<n;q++){
      const t=samples[q],p=point(i,t,part,f)
      if(!part&&f===116)p.x=-56.55
      const k=xyz.length/3
      xyz.push(p.x*.001,p.y*.001,p.z*.001);uv.push(i+t,f)
      if(q&&f){
        const a=k-1-n,b=k-n,c=k-1
        if(part)indices.push(a,b,c,c,b,k)
        else indices.push(a,c,b,c,k,b)
      }
    }
    if(part===2){
      const tip=xyz.length/3
      xyz.push(.07497,.000212,-.000183);uv.push(0,1)
      for(let i=0;i<6;i++)for(let q=1;q<n;q++){
        const k=((i+1)*levels[2].length-1)*n+q
        indices.push(tip,k-1,k)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices);g.computeVertexNormals()
    const normal=g.attributes.normal
    if(!part){
      // A narrow radius along the arrises, leaving the centres truly planar.
      for(let k=0;k<normal.count;k++){
        const a=Math.floor(k/(n*levels[0].length))*pi/3
        const t=samples[k%n]
        const angle=a+(t===0?-pi/6:t===1?pi/6:t<.04?-.061:t>.96?.061:0)
        normal.setXYZ(k,0,cos(angle),sin(angle))
      }
    }
    mesh(pencil,g,mats[part])
  }
}

// The desk and the plan differ in height by almost a millimetre. Use the
// actual plan triangles as the second receiver so the contact ends exactly
// at its irregular edge. Ordinary PCSS handles the detached tip shadow.
function pencilShade(root:T.Group,pencil:T.Group,s:Surfaces,sheet:T.Mesh){
  for(const paper of [false,true]){
    const receiver=group(root,-.206,paper?.00077:.00008,.30)
    receiver.name='pencil-shadow'
    receiver.rotation.y=.735
    const shade=s.contact(receiver,-.001,0,.125,.021,.78,false,0)
    imprint(shade,pencil,navigator.hardwareConcurrency>4?640:272)
    if(!paper)continue
    sheet.updateWorldMatrix(true,false)
    const g=sheet.geometry.clone()
    const {width:w,height:h}=shade.geometry.parameters
    g.applyMatrix4(shade.matrixWorld.clone().invert().multiply(sheet.matrixWorld))
    const {position:p,uv}=g.attributes,idx=g.index!,triangles:number[]=[]
    for(let i=0;i<p.count;i++){
      uv.setXY(i,.5+p.getX(i)/w,.5+p.getY(i)/h)
      p.setZ(i,p.getZ(i)+.000034)
    }
    for(let i=0;i<idx.count;i+=3){
      const tri=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)]
      if(tri.some(k=>Math.abs(p.getX(k))<w*.54&&Math.abs(p.getY(k))<h*.72&&p.getZ(k)>-.00016))
        triangles.push(...tri)
    }
    g.clearGroups();g.setIndex(triangles)
    shade.geometry.dispose()
    const surface:T.Mesh=shade
    surface.geometry=g
  }
}

export function drawingPencil(root:T.Group,s:Surfaces,sheet:T.Mesh){
  const pencil=group(root,-.206,.00474,.3)
  // 4.72 mm brass ring on paper and 4.01 mm apothem on walnut.
  pencil.rotation.set(0,.735,-.0134,'YXZ')
  pencil.name='desk-pencil'
  shaft(pencil)
  const {geo,metal}=ferrule(14,4.72,true)
  mesh(pencil,geo,metal,-.07,0,0).rotation.z=-pi/2
  const rubber=lathe([[0,0],[2.7,.06],[3.32,.19],[3.89,.52],[4.19,.87],[4.34,1.45],[4.41,6.6],[4.29,7.23],[0,7.3]])
  const p=rubber.attributes.position
  for(let i=0;i<p.count;i++){
    const end=Math.max(0,1-p.getY(i)/.004)
    p.setY(i,p.getY(i)+end*(p.getZ(i)*.138+.00013*sin(p.getX(i)*1444)))
  }
  rubber.computeVertexNormals()
  const gum=finish(mat(0x84392e,.91),`
    vec4 dust=texture2D(patina,stockPoint.xz*73.+stockPoint.y*42.);
    float graphite=(1.-smoothstep(.0001,.003,stockPoint.y))*(.21+.84*dust.g);
    diffuseColor.rgb=mix(diffuseColor.rgb*(.6+.7*dust.r),vec3(.027,.018,.016),graphite);
  `)
  mesh(pencil,rubber,gum,-.077,0,0).rotation.z=-pi/2
  pencilShade(root,pencil,s,sheet)
}
