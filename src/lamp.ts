import {mouth,angle,target,focus,normal,exitPoint,optics,neutral,type LightPose} from './lampLight'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {V,mat,mesh,group,place,pi,type Surfaces} from './workshop'
import {grounding} from './contact'
import {emitter} from './lighting'
import {reflector} from './reflector'
import {stoveEnamel} from './lampFinish'

// Shop dimensions are millimetres. Each assembly is batched once, retaining
// the normals of each rounded edge and a separate occlusion value per ring.
const Y=V(0,1,0),Z=V(0,0,1)
const paint=0,brass=1,steel=2,rubber=3
function batch(parent:T.Group,name:string){
  const pos:number[]=[],norm:number[]=[],uv:number[]=[],faces:number[]=[]
  function append(g:T.BufferGeometry,kind:number,shade:(i:number)=>number=()=>1){
    const from=pos.length/3,{position:p,normal:n}=g.attributes
    for(let i=0;i<p.count;i++){
      pos.push(.001*p.getX(i),.001*p.getY(i),.001*p.getZ(i))
      norm.push(n.getX(i),n.getY(i),n.getZ(i))
      uv.push(kind,shade(i))
    }
    const idx=g.index
    for(let i=0;i<(idx?.count??p.count);i++)faces.push(from+(idx?idx.getX(i):i))
  }
  function spin(profile:number[][],kind=paint,origin=V(),axis=Y,count=36,foot=false){
    const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),count)
    const p=g.attributes.position,n=g.attributes.normal
    for(let i=0;i<p.count;i++){
      const j=i%profile.length
      const tangent=(k:number)=>V(profile[k+1][0]-profile[k][0],profile[k+1][1]-profile[k][1]).normalize()
      const d=tangent(Math.max(0,j-1)).add(tangent(Math.min(j,profile.length-2))).normalize()
      const a=2*pi*Math.floor(i/profile.length)/count
      const v=V(Math.sin(a)*d.y,-d.x,Math.cos(a)*d.y)
      // The rear of the casting has a short flat to clear the book.
      if(foot&&p.getZ(i)<-51){
        const t=(-51-p.getZ(i))/5
        p.setZ(i,-51-5*Math.tanh(t))
        v.z*=Math.cosh(Math.min(t,4))**2;v.normalize()
      }
      n.setXYZ(i,v.x,v.y,v.z)
    }
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y,axis)).translate(...origin.toArray())
    append(g,kind,i=>profile[i%profile.length][2]??1)
  }
  function close(){
    const geo=new T.BufferGeometry()
    geo.setIndex(faces)
    for(const [k,a,size] of [['position',pos,3],['normal',norm,3],['uv',uv,2]] as const)
      geo.setAttribute(k,new T.Float32BufferAttribute(a,size))
    const material=stoveEnamel(name==='lamp-shell',parent.quaternion)
    const m=mesh(parent,geo,material)
    m.name=name
    return m
  }
  return {append,spin,close}
}
type Batch=ReturnType<typeof batch>

// A continuous recessed slot: each half has a chamfer, two flanks and a
// shadowed floor. The front cap rises gently towards the middle.
function fastener(b:Batch,p:T.Vector3,axis:T.Vector3,angle:number){
  const q=new T.Quaternion().setFromUnitVectors(Z,axis)
    .multiply(new T.Quaternion().setFromAxisAngle(Z,angle))
  const rows=[-4.11,-4.04,-3.87,-3.57,-3.1,-2.5,-1.7,-.85,-.59,-.48,-.41,-.36,.36,.41,.48,.59,.85,1.7,2.5,3.1,3.57,3.87,4.04,4.11]
  const g=new T.PlaneGeometry(1,1,22,rows.length-1)
  const v=g.attributes.position
  for(let i=0;i<v.count;i++){
    const y=-rows[Math.floor(i/23)],a=Math.abs(y)
    const x=(i%23/11-1)*Math.sqrt(4.12**2-y*y)
    const f=Math.max(0,1-(x*x+y*y)/4.12**2)
    const drop=a<.38?1.13:a<.45?.86:a<.52?.12:0
    v.setXYZ(i,x,y,.28+.56*f+.34*Math.sqrt(f)-drop)
  }
  g.computeVertexNormals()
  g.applyQuaternion(q).translate(...p.toArray())
  b.append(g,brass,i=>Math.abs(rows[Math.floor(i/23)])<.45?.12:1)
}
function frame(b:Batch,head:T.Group,link:Batch){
  const joints=[V(0,61,0),V(-43,156,9),V(81,240,36)]
  const [a,e,t]=joints
  const axis=e.clone().sub(a).cross(t.clone().sub(e)).normalize().negate()
  for(let j=0;j<2;j++){
    const start=joints[j],end=joints[j+1],dir=end.clone().sub(start).normalize()
    const basis=new T.Matrix4().makeBasis(dir.clone().cross(axis),dir,axis)
    for(const side of [-1,1]){
      const len=start.distanceTo(end)-18
      const arm=new RoundedBoxGeometry(11,len,4.8,2,1.05)
      // Upper pair nests inside the lower forks at the elbow.
      const v=arm.attributes.position
      for(let i=0;i<v.count;i++){
        const reach=T.MathUtils.smoothstep(v.getY(i)/len,-.39,.39)
        v.setZ(i,v.getZ(i)+side*(j?3.6+5.9*reach:9.5))
      }
      arm.applyMatrix4(basis).translate(...start.clone().lerp(end,.5).toArray())
      b.append(arm,paint)
    }
  }
  for(const [j,p] of joints.entries()){
    b.spin([[0,-12],[5,-12],[5,12],[0,12]],steel,p,axis)
    if(j===1)b.spin([[5,-1.2],[10.6,-1.2,.36],[10.6,1.2,.36],[5,1.2]],steel,p,axis)
    if(j!==1)b.spin([[0,-6.5],[10.9,-6.5,.4],[11.8,-5.7],[12,5.7],[11,6.5,.5],[0,6.5]],paint,p,axis)
    for(const sign of [-1,1]){
      const d=axis.clone().multiplyScalar(sign)
      if(j===1)b.spin([[4.9,1.2],[11.1,1.2,.6],[11.8,1.9],[11.8,5.4],[11.2,6,.6],[4.9,6]],paint,p,d)
      b.spin([[4.8,j===1?6:6.5,.4],[10.8,j===1?6:6.5,.55],[11.45,6.8,.85],[11.25,7.1,.55],[4.8,7.1,.4]],steel,p,d)
      b.spin([[5,7.1,.5],[11.7,7.1,.6],[12.35,7.4],[12.7,8],[12.7,11.3],[12.4,11.95],[11.9,12.35],
        [10.5,12.6],[9.6,12.53],[9.3,12.33,.68],[8.95,12.33,.5],[8.65,12.52],[7.35,12.6,.65],[6.85,12.42,.28],[4.9,12.42,.29]],paint,p,d,44)
      b.spin([[4,12.4,.28],[7.3,12.46,.41],[7.52,12.73],[7.45,13.39],[7.13,13.63],[5.3,13.66,.84],[4.85,13.56,.43],[3.95,13.57,.4]],steel,p,d)
      if(sign===-1){
        b.spin([[0,13.4],[4.7,13.4,.45],[4.8,14.4],[4.4,15.2],[2,15.56],[0,15.6]],steel,p,d)
      }else{
        b.spin([[0,13.42,.44],[4.25,13.46,.53],[4.53,13.74],[4.54,14.9],[4.39,15.18],[4.12,15.4],[3.95,15.46,.75],[3.94,14.27,.08],[0,14.27,.08]],brass,p,d,48)
        fastener(b,p.clone().addScaledVector(d,15.12),d,[.56,-.92,.17][j])
      }
    }
  }
  // The old straight rod ended inside a hollow neck. Seat the short
  // trunnion on the collar normal, with a stepped ferrule on the outside.
  const hub=V(0,79,0).applyQuaternion(head.quaternion).addScaledVector(head.position,1000).sub(V(-346,0,30))
  const d=hub.clone().sub(t).normalize(),L=t.distanceTo(hub)
  link.spin([[0,8],[5.3,8,.35],[5.6,11.5,.6],[5.7,13],[5.75,L-25],[0,L-25]],paint,t,d)
  link.spin([[4.8,12.3,.55],[5.98,12.3,.6],[6.24,12.7],[6.18,13.58],[5.65,13.9,.7]],brass,t,d)
  link.spin([[5,15,.36],[7,15,.55],[7.58,15.55],[7.75,16],[7.8,L-24,.35],[0,L-24]],steel,t,d)
  return {axis,pin:t.clone().multiplyScalar(.001)}
}

function pedestal(b:Batch){
  b.spin([[0,0],[56.9,0,.33],[57.8,.56,.52],[58,1.9,.54],[0,1.9]],rubber,V(),Y,76,true)
  b.spin([[0,1.8],[58,1.8,.38],[58.7,2.2,.58],[59,3.95,.49],[68,4.18,.45],[70.1,4.55,.65],[70.8,5],[71,5.6],
    [70.94,6.1],[70.52,6.63],[69.5,6.94,.72],[69.3,7.36,.5],[69.1,7.74],[68.5,8.05],[67.9,8.53],
    [65.15,16.3],[64.2,18.05],[62.9,19.58],[60.4,21.32],[57,22.53],[51,23.39],[39,24.28],[27,24.68,.74],
    [24.6,24.78,.42],[24,25.25,.67],[23.36,26.36],[22.75,38.52],[22.25,40.3],[21.05,41.45],[18.8,42],
    [12.4,42.23,.54],[10.9,42,.35],[10.7,43],[0,43]],paint,V(),Y,96,true)
  b.spin([[69,6.86,.42],[69.7,6.91],[69.9,7.13],[69.72,7.43],[69.1,7.49,.42]],brass,V(),Y,96,true)
  b.spin([[0,42],[11,42.25,.35],[11.67,42.74],[11.68,44.1],[11.32,44.44],[8.5,44.47,.65],[7.25,45.1],[6,47],[5.92,54,.5],[0,54]],steel)
}

function lead(root:T.Group,b:Batch){
  const exit=V(-62,12,8),dir=V(-1,-.16,.128).normalize()
  b.spin([[0,-6],[5.2,-6,.36],[5.4,4,.65],[5.3,5.7],[4.85,6.4],[4.22,6.56,.56],
    [4.1,7.4],[3.62,13],[3.3,13.45],[2.5,13.52,.47]],rubber,exit,dir,28)
  const cord=new T.CatmullRomCurve3([
    [-418,10.4,39.3],[-430,8.45,41],[-450,4.12,44],[-471,2.84,44.8],[-491,2.81,43],
    [-536,2.81,24],[-548,2.81,-19],[-550,2.81,-147],[-555,2.81,-275],[-556,2.81,-300],
    [-556.4,2.81,-306],[-557,1.8,-313],[-558,-2.6,-320],[-559,-16,-325],[-558,-63,-327],[-555,-244,-320]
  ].map(p=>V(...p).multiplyScalar(.001)))
  const insulation=mat(0x282320,.69)
  const wire=mesh(root,new T.TubeGeometry(cord,192,.0027,12),insulation)
  // Narrow penumbra on the walnut, falling away where the cable lifts.
  const strip=new T.PlaneGeometry(1,1,6,104),v=strip.attributes.position
  const colors=[]
  for(let i=0;i<v.count;i++){
    const t=.69*Math.floor(i/7)/104
    const p=cord.getPoint(t),d=cord.getTangent(t)
    const w=i%7-3,delta=w*.0021
    v.setXYZ(i,p.x+d.z*delta,.00013,p.z-d.x*delta)
    colors.push(1,1,1,.62*Math.exp(-w*w*.57)*Math.min(1,.0029/p.y)**3)
  }
  strip.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  strip.computeVertexNormals()
  const shadow=mesh(root,strip,new T.MeshBasicMaterial({color:0x100805,side:T.DoubleSide,
    vertexColors:true,transparent:true,depthWrite:false,forceSinglePass:true}))
  shadow.castShadow=shadow.receiveShadow=false
  wire.name='lamp-lead'
}

// Meridional section of the pressing. Offset along the surface normal
// so the gauge does not collapse near the shoulder.
function hood(head:T.Group){
  const b=batch(head,'lamp-shell')
  const path=new T.CurvePath<T.Vector2>()
  let p=new T.Vector2(72.5,1.8)
  function curve(x:number,y:number,u:number,v:number,r:number,h:number){
    const end=new T.Vector2(r,h)
    path.add(new T.CubicBezierCurve(p,new T.Vector2(x,y),new T.Vector2(u,v),end))
    p=end
  }
  curve(71.37,10.6,69.74,20.54,64.9,31)
  curve(57.64,46.69,46.1,57.96,34.34,62.12)
  curve(31.3,63.2,31.9,65.55,29.3,66.84)
  const shell=path.getPoints(12)
  const inside=shell.map((p,i)=>{
    const d=shell[Math.min(i+1,shell.length-1)].clone().sub(shell[Math.max(0,i-1)]).normalize()
    return p.clone().add(new T.Vector2(-d.y,d.x).multiplyScalar(1.05)).multiplyScalar(.001)
  }).reverse()
  b.spin([...shell.map(p=>p.toArray()),[28,67.1,.6],[26.5,67.23,.42],[26.1,67.6,.68],[26.1,68],[26.7,68.3],
    [26.9,69.2],[26.84,92.9],[26.62,94.37],[26.1,95.54],[25.13,96.62],[23.25,97.42],[19,97.97],[11,98.33],[0,98.4]],paint,V(),Y,112)
  b.spin([[71.8,3.55,.56],[72.34,3.57,.51],[72.66,3.15],[72.74,2.52],[72.94,1.94],[73,.87],[72.82,.16],
    [72.34,-.42],[71.7,-.66],[70.98,-.61],[70.38,-.24],[70.02,.37],[69.94,1.38,.8],[70.2,2.24,.46],[71.68,2.28,.45]].reverse(),brass,V(),Y,112)
  b.close()
  reflector(head,inside)
}

export function lamp(root:T.Group,s:Surfaces){
  const origin=V(-.346,0,.03)
  const base=group(root,...origin.toArray()),standard=group(base),shade=group(root,...mouth.toArray())
  base.name='lamp-mount'
  shade.rotation.copy(angle)
  const swivel=group(standard),joint=group(swivel)
  const b=batch(base,'lamp-pedestal'),arms=batch(standard,'lamp-frame'),link=batch(joint,'lamp-collar')
  pedestal(b);lead(root,b);b.close()
  const {pin,axis}=frame(arms,shade,link)
  arms.close();link.close()
  swivel.position.copy(pin)
  joint.position.copy(pin).negate()
  joint.add(shade)
  shade.position.sub(origin)
  shade.name='lamp-shade'
  const toggle=group(base,.031,.023,.031)
  toggle.name='lamp-switch'
  mesh(toggle,new T.CylinderGeometry(.010,.011,.003,32),s.brass)
  const key=mesh(toggle,new T.CylinderGeometry(.007,.0078,.008,32),mat(0x39271a,.34,.36),0,.004,0)
  mesh(key,new T.CylinderGeometry(.0048,.0048,.0006,32),s.brass,0,.0041,0)
  const contact=s.contact(root,-.346,.03,.149,.149,.78,true)
  grounding(contact,.135,.135,true)
  hood(shade)
  const glow=place(root,new T.Sprite(new T.SpriteMaterial({map:s.halo,color:0xff8c32,opacity:.18,blending:T.AdditiveBlending,depthWrite:false})), -.201,.19,.102)
  // Place the haze behind the entire housing along the viewing ray.
  // Never cut a billboard through the metal. Fade towards a closed aperture.
  glow.name='lamp-haze'
  const view=V()
  function update(camera:T.PerspectiveCamera){
    view.subVectors(camera.position,opening)
    const length=view.length()
    view.normalize()
    glow.position.copy(opening).addScaledVector(view,-.118)
    const scale=1+.118/length
    glow.scale.set(.28*scale,.235*scale,1)
    glow.material.opacity=.145*T.MathUtils.smoothstep(view.dot(optics.lampAxis.value),.012,.42)*optics.lampOn.value
  }
  const warm=emitter(root,new T.SpotLight(0xffbb69,.56,0,1.13,.91,2))
  warm.position.copy(focus)
  warm.target.position.copy(target)
  const fill=place(root,new T.PointLight(0xffe6c6,.032,.85),-.018,.183,.29)
  const globePosition=mouth.clone().addScaledVector(normal,-.033)
  const opening=mouth.clone(),pivot=origin.clone().add(pin)
  const worldPoint=(p:T.Vector3)=>p.clone().sub(pivot).applyQuaternion(swivel.quaternion)
    .add(pin).applyQuaternion(standard.quaternion).add(origin)
  let pose=neutral()
  function set(p:LightPose,overhead:boolean){
    pose=p
    base.visible=contact.visible=!overhead
    glow.visible=!overhead
    standard.rotation.y=p.yaw
    swivel.quaternion.setFromAxisAngle(axis,p.tilt)
    key.position.y=p.on?.002:.006
    opening.copy(worldPoint(mouth))
    optics.lampPupil.value.copy(worldPoint(exitPoint))
    optics.lampAxis.value.copy(normal).applyQuaternion(swivel.quaternion).applyQuaternion(standard.quaternion)
    optics.lampOn.value=+p.on
    optics.glassCenter.value.copy(worldPoint(globePosition))
    warm.position.copy(worldPoint(focus))
    optics.beamOrigin.value.copy(warm.position)
    // Project the changed beam onto the table for the broad varnish return.
    const delta=worldPoint(target).sub(warm.position)
    const land=warm.position.clone().addScaledVector(delta,-warm.position.y/Math.min(-.03,delta.y))
    optics.beamShift.value.set(land.x-target.x,land.z-target.z)
    warm.target.position.copy(worldPoint(target))
    fill.intensity=p.on?.032:0
    base.updateWorldMatrix(true,true)
  }
  return {warm,fill,update,set,base,shade,toggle,get pose(){return pose}}
}
