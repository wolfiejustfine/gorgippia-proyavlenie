import * as T from 'three'
import {board} from './boards'
import {grounding} from './contact'
import {finish} from './patina'
import {group,mat,mesh,random,V,type Surfaces} from './workshop'

const {sin,cos,abs,exp,min,max,sign}=Math
const fall=(t:number)=>exp(-t*t)
const sat=(t:number)=>min(1,max(0,t))
const ca=cos(.17),sa=sin(.17)

// Book-local millimetres. The bottom of the small pile is held flat by the
// desk. Sample the *same* warped interface in the two different book frames.
function seat(x:number,z:number){
  return .34*sin(x*.053+z*.017)+.21*cos(z*.06-x*.013)+.17*sin(x*.103-z*.055)
}
function bend(upper:boolean){
  return (p:T.Vector3)=>{
    const x=p.x*1000,y=p.y*1000,z=p.z*1000,u=x/120,v=z/95,t=y/34
    const a=upper?1:0,f=upper?z:-z
    const end=sat((abs(x)-95)/25),lip=sat((abs(z)-79)/16)
    const pinch=fall((f+84)/3.2)
    const hit=fall((x-118)/(upper?12:7))*fall((z-94)/(upper?10:17))
    const corner=hit+end*lip*(.5+.35*sin(x*.11-z*.05+a))
    const top=upper?
      .82*sin(3.9*u+3*v+1)+.39*sin(12*u+4*v)+lip*(.57*sin(19*u)+.43*cos(6*u))
      +1.4*end*lip-.96*pinch+.38*fall((f+89)/4):seat(x,z)-.48*pinch
    const bottom=upper?seat(ca*x-sa*z,sa*x+ca*z)+.045+.37*end*lip:0
    const raised=fall((y-32)/3),low=fall((y-2)/3)
    const dents=.46*sin(.41*x+2*v+a)+.21*sin(.88*x-.5*v)
    p.y+=.001*(bottom*(1-t)+top*t+corner*(.59*low-.86*raised)+
      lip*(.28+end)*dents*(raised-.62*low)+.19*end*sin(z*.45+4*t)*(raised+low))
    p.z+=.001*sign(z)*lip*(.32*sin(x*.11+t*3)+.19*cos(.43*x+a)-corner*(.59+.12*cos(.54*y)))
    p.x+=.001*sign(x)*end*(.21*cos(z*.33+4*t+a)+.26*sin(.14*z+.47*y)-corner*(.85+.22*sin(y)))
  }
}

// A cover and its hollow back share a coordinate system, including the return
// around the edge. Restrict foil to the four existing rules on the lower back.
const coverWear=/* glsl */`
  vec3 p=stockPoint*1000.;
  float cloth=step(.24,diffuseColor.b/diffuseColor.r);
  float fore=mix(-p.z,p.z,cloth);
  float back=1.-smoothstep(-93.,-89.,fore);
  vec2 q=vec2(p.x-.41*p.y+.26*p.z,p.z+p.y*1.27+abs(p.x)*.18);
  q.y+=cloth*76.;
  vec4 dye=texture2D(patina,q*.0053);
  vec4 tooth=texture2D(patina,q*.021+vec2(.21,.6));
  vec4 fibre=texture2D(patina,vec2(p.x+p.z*.42,p.y+p.z*.72)*vec2(.034,.074));
  float dx=120.-abs(p.x),dz=95.-abs(p.z);
  float corner=1.-smoothstep(1.,16.,length(vec2(dx,dz)));
  float height=min(p.y,34.-p.y);
  float edgeDist=min(dx,mix(dz,height,back));
  float stress=1.-smoothstep(.0,5.6,edgeDist+1.6*(dye.g-.5));
  float lip=(1.-smoothstep(.25,1.65,abs(height-.74)))*stress;
  float turn=(1.-smoothstep(.08,.58,abs(height-3.18+.36*tooth.g)))*stress;
  float hinge=1.-smoothstep(.1,2.4,abs(fore+84.+.45*dye.g));
  float hand=1.-smoothstep(4.,38.,length(vec2(p.x-86.,fore-91.)));
  float wear=.24*dye.g+.29*tooth.g+.22*tooth.a+.25*fibre.g;
  float fray=smoothstep(.69,.85,wear+.124*stress+.102*corner+.025*hand+.081*lip+.02*hinge);
  float chip=smoothstep(.80,.92,wear+.152*stress+.143*corner+.112*lip+.12*(fibre.r-.5));
  float crack=back*smoothstep(.49,.8,texture2D(patina,vec2(p.x*.027,p.y*.004)).g);
  float tint=.94+.98*(dye.g-.5)+.57*(tooth.a-.5)+.45*(fibre.r-.5);
  diffuseColor.rgb*=max(.25,tint)*(1.-.53*hinge-.42*crack-.31*turn);
  diffuseColor.rgb+=vec3(.118,.063,.029)*(stress*.33+hand*.17+tooth.b*.67+dye.b*.49+lip*.22);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.242,.132,.066)*(.54+.98*fibre.r),fray*.82);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.32,.153)*(.49+.76*tooth.r),chip*.85);
  // Shallow parallel creases where the leather turns in. Foil breaks up on the ridges.
  float rule=abs(abs(abs(p.x)-92.5)-2.5);
  float gilding=back*(1.-cloth)*(1.-smoothstep(.32,.54,rule))*smoothstep(.29,.57,wear);
  diffuseColor.rgb*=1.-.46*back*(1.-smoothstep(.42,1.08,rule));
  diffuseColor.rgb+=vec3(.068,.038,.015)*back*(fibre.g*.57+tooth.b);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.39,.148),gilding);
  metalnessFactor=.67*gilding;
  roughnessFactor=clamp(.53+.22*cloth+.27*(tooth.g-.5)+.2*chip-.19*hand-.18*stress-.26*gilding,.28,.96);
  // Under the upper book the little strips of exposed leather lose skylight.
  vec2 shadow=abs(mat2(.9856,-.1692,.1692,.9856)*p.xz)-vec2(119.,94.);
  diffuseColor.rgb*=1.-(1.-cloth)*smoothstep(27.,33.,p.y)*.71*(1.-smoothstep(-1.,8.,max(shadow.x,shadow.y)));
`

// A single filtered strip per volume. Irregular leaf thicknesses and broken
// dark seams in the pulp survive oblique views without a periodic line screen.
function endGrain(upper:boolean){
  const rnd=random(upper?4745:977),w=768,h=upper?590:486
  const pixels=new Uint8ClampedArray(w*h*4)
  for(let y=0;y<h;){
    const n=2+Math.floor(rnd()*3),t=rnd(),gap=.16+rnd()**2*.57
    const phase=rnd()*7,frequency=4+rnd()*17
    for(let i=0;i<n&&y<h;i++,y++)for(let x=0;x<w;x++){
      const grain=sin(x/w*frequency+phase)*.5+.5,age=(1-t)*.62+grain*.38
      const shade=(.73+.26*t+.23*(rnd()-.5)+.095*grain)*
        (i===0?1-gap*(.28+.72*grain):i===1?1.13:1)
      const off=4*(y*w+x)
      pixels[off]=shade*236
      pixels[off+1]=shade*(211-17*age)
      pixels[off+2]=shade*(170-35*age)
      pixels[off+3]=255
    }
  }
  const tex=new T.DataTexture(new Uint8Array(pixels.buffer),w,h)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=6;tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true
  return tex
}

const cutWear=/* glsl */`
  vec2 uv=stockUV;
  vec4 fox=texture2D(patina,uv*vec2(2.6,.33)+stockPoint.xz*4.);
  vec4 fleck=texture2D(patina,uv*vec2(4.5,.51)+.33+stockPoint.xz*5.);
  float dust=smoothstep(.604,.78,fox.g*.42+fleck.g*.27+fleck.r*.31);
  float rim=1.-smoothstep(0.,.09,distEdge.x);
  float age=clamp(.68*dust+.27*rim+.25*fox.g,0.,1.);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.51,.28,.13),age)*(.84+.32*fleck.a);
  diffuseColor.rgb*=.49+.51*smoothstep(.015,.149,distEdge.y);
  roughnessFactor=.91-.15*fox.g;
`

function textBlock(book:T.Group,upper:boolean,shape:ReturnType<typeof bend>){
  const rnd=random(upper?7355:341),compact=navigator.hardwareConcurrency<=4
  const rows=[0]
  while(rows.at(-1)!<1)rows.push(min(1,rows.at(-1)!+(.018+rnd()*.043)*(compact?1.72:1)))
  if(1-rows[rows.length-2]<.013)rows.splice(-2,1)
  const pos:number[]=[],norm:number[]=[],uv:number[]=[],rgb:number[]=[],idx:number[]=[]
  const offsets=rows.map(()=>.94*(rnd()-.5)+.58*(rnd()>.86?1:0))
  const p=V()
  // Each folded section has a shoulder, a convex edge, and a recessed seam.
  // Continuous corner offsets leave no daylight between the fore and tail cuts.
  for(const [nx,nz] of [[0,upper?1:-1],[1,0],[-1,0]]){
    // Narrow sections need vertical resolution. Along the edge the texture
    // already carries individual fibres and the bend is low frequency.
    const n=compact?12:nz?26:21
    let row=0
    for(let j=0;j<rows.length-1;j++){
      const bands=compact?[0,.48]:[0,.19,.82]
      if(j===rows.length-2)bands.push(1)
      for(const s of bands){
        const t=rows[j]+s*(rows[j+1]-rows[j]),f=offsets[j],last=s===0||s===1
        const reach=last?min(f,offsets[j-1]??f)-.15:f+(s<.9?.08:-.04)
        const ny=last?0:s<.25?-.17:.135
        const start=pos.length/3
        for(let i=0;i<=n;i++){
          const a=i/n
          let x=(nz?2*nz*(a-.5):nx)*116,z=(nx?-2*nx*(a-.5):nz)*92
          const end=abs(x/116)**4,lip=abs(z/92)**4
          const fold=sin(.063*x+.095*z+.6*j)+.54*cos(.14*x-.113*z+1.1*j)
          const wave=(.37*sin(.092*x+.066*z+6*t)+.18*cos(.162*z-.14*x+2*t)+.09*fold)
          const fore=(upper?1:-1)*z
          const swell=reach+.27*fold+.37*sin(11*t+.022*z)
          const curl=lip*end*(.41+.38*sin(23*t)+.21*cos(j*2.7))
          p.set(x+sign(x)*end*(swell-curl),3.8+26.4*t+(wave+.51*curl)*sin(t*3.14159),
            z+sign(z)*lip*(swell-curl-1.33*sin(t*3.14159)))
          p.multiplyScalar(.001);shape(p);pos.push(p.x,p.y,p.z)
          const length=1/Math.sqrt(1+ny*ny)
          norm.push(nx*length,ny*length,nz*length);uv.push(a,t)
          const ao=(.24+.76*(1-exp(-min(t,1-t)*15)))*(.23+.77*sat((fore+89)/14))*
            (last?.57:1)*(.82+f*.19+.065*fold)
          rgb.push(ao,ao,ao)
          if(row&&i){
            const d=start+i,b=d-n-1
            idx.push(b-1,b,d,d,d-1,b-1)
          }
        }
        row++
      }
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,data] of Object.entries({position:pos,normal:norm,color:rgb,uv}))
    g.setAttribute(name,new T.Float32BufferAttribute(data,name==='uv'?2:3))
  g.setIndex(idx)
  const paper=finish(mat(upper?0xe5c99c:0xd9b47d,.88,0,{map:endGrain(upper),vertexColors:true}),cutWear)
  mesh(book,g,paper)
}

export function volumes(root:T.Group,s:Surfaces){
  const stack=group(root,-.381,0,-.128)
  for(const upper of [false,true]){
    const b=group(stack,0,upper?.034:0,0)
    b.rotation.y=upper?-.08:.09
    if(!upper)grounding(s.contact(b,0,0,.226,.183,.94),.239,.189)
    const warp=bend(upper)
    const grain=upper?s.linen.normalMap.clone():s.iron.normalMap.clone()
    grain.repeat.set(upper?2.45:1.75,upper?2.1:1.4)
    const cover=finish(mat(upper?0x403629:0x562817,.65,0,{normalMap:grain}),coverWear)
    cover.normalScale.setScalar(upper?.94:.42)
    function wrap(o:ReturnType<typeof board>){
      const {x,y,z}=o.position
      o.geometry.translate(x,y,z);o.position.set(0,0,0)
      const {uv,position:p,normal:n}=o.geometry.attributes
      for(let i=0;i<uv.count;i++){
        const side=abs(n.getX(i))>.65,vertical=abs(n.getY(i))<.65
        uv.setXY(i,(side?p.getZ(i):p.getX(i))/.24+.5,(vertical?p.getY(i):-p.getZ(i))/.19+.5)
      }
    }
    for(const y of [.002,.032]){
      const exposed=upper&&y>.03
      wrap(board(b,cover,.24,.004,.19,0,y,0,.00115,exposed?42:31,1,exposed?27:18,warp))
    }
    const dir=upper?-1:1
    wrap(board(b,cover,.2404,.0339,.01,0,.017,dir*.092,.00345,upper?25:44,10,1,p=>{
      const x=p.x*1000,y=p.y*1000
      const belly=sat((dir*p.z-.089)*125)
      p.z+=dir*belly*.001*(1.55*sin(y*.0924)+.14*sin(x*.56)+.26*sin(x*.112+y*.17)
        -.86*fall((abs(x)-118)/5)-.29*fall((abs(x)-93)/3.7))
      warp(p)
    }))
    textBlock(b,upper,warp)
  }
}
