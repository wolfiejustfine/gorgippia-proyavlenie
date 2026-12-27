import {holder} from './holders'
import {grounding} from './contact'
import * as T from 'three'
import {finish,clothWear,pulp} from './patina'
import {board,binding,lidShape,wrappedBoard,planWarp} from './boards'
import {drawingPencil} from './pencil'
import {fieldKit} from './fieldKit'
import {volumes} from './volumes'
import {detail,flaxHandling,flaxRelief,wrapFlax,walnutRelief} from './relief'
import {lamp} from './lamp'
import {glazing} from './window'
import {canopy} from './foliage'
import {bounce,localReflections} from './indirect'
import {emitter} from './lighting'
import {box,group,mat,mesh,paint,pi,place,random,V,studioLight,type Surfaces} from './workshop'

// A strip re-adhered across the left turn of IV. The return is a rolled
// continuation, not a flat decal. The last fractions of a millimetre taper
// down into the original weave. Irregularities follow the torn weft.
function repair(g:T.Group,h:number,m:T.MeshStandardMaterial,shape:ReturnType<typeof wrappedBoard>){
  const grid=new T.PlaneGeometry(1,1,29,25)
  const {position,uv}=grid.attributes
  grid.addGroup(0,grid.index!.count,0)
  const rand=random(1042)
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    const s=u*14.9-.11*Math.sin(16*v)-.09*rand(),a=Math.min(pi/2,s/1.7)
    const x=-34.65-1.7*Math.cos(a)+Math.max(0,s-1.7*pi/2)
    const y=h*1000-38+6.4*u+v*(35-6.4*u)+.32*Math.sin(8*u)+.23*rand()
    const pressed=Math.min(1,Math.min(1-u,v)*35)
    const thickness=.04+.39*pressed+.09*Math.sin(17*u+7*v)
    const z=-.7+Math.sin(a)*(1.7+thickness)
    const p=V((x-thickness*Math.cos(a))*.001,y*.001,z*.001)
    shape(p);position.setXYZ(i,p.x,p.y,p.z)
  }
  grid.computeVertexNormals()
  const flap=mesh(g,grid,m)
  flap.name='repair'
  wrapFlax(flap,.0149,.031,0,3,h)
}

// Bent loose ends at worn points, each rooted on the deformed cloth.
// A single batch of line segments per file, with translucent tapered tips.
function fray(g:T.Group,h:number,i:number,shape:ReturnType<typeof wrappedBoard>){
  const rand=random(i*5741+733),points:number[]=[],colours:number[]=[]
  const count=[145,77,64,76,109][i]
  for(let j=0;j<count;j++){
    const t=rand(),r=rand(),left=i===0||i===3,sign=left?-1:1
    let x=sign*(.0339+rand()*.0012),y=h*t,z=.001
    if(i===0)y=.051+.084*r
    if(i===1){x=.02+.015*r;y=h-.007-.016*t}
    if(i===2){x=.008+.024*r;y=x*1.14-.004+.005*(t-.5)}
    if(i===3){x=-.034+.011*r;y=h-.038+.006*r+.0018*(t-.5);z=.00133}
    if(i===4){x=.022+.013*t;y=.001+.012*r*r}
    if(j%4===0){x=.067*(r-.5);y=h-.0065-.001*t}
    const l=rand()**3*.0017+.00022,dx=(rand()-.46)*l,dy=(rand()-.57)*l
    const a=V(x,y,z),b=V(x+dx*.53,y+dy*.43,z+l*.22),c=V(x+dx,y+dy,z+l*.14)
    const shade=.14+rand()*.33
    for(const p of [a,b,b,c]){
      shape(p);points.push(p.x,p.y,p.z)
      colours.push(shade,shade*.66,shade*.371,p===c?0:p===a?.082:.21)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,4))
  g.add(new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})))
}

function archives(root:T.Group,s:Surfaces){
  const rand=random(121)

  for(let i=0;i<5;i++){
    const x=(i-2)*.076+.035,z=rand()*.004,h=.195+rand()*.004
    const g=group(root,x,0,z)
    g.rotation.y=(rand()-.5)*.043
    grounding(s.contact(g,0,-.08,.089,.192,.84),.073,.162)
    // Each face uses one fifth of the unlit cloth atlas. The label is a separate inset.
    const texture=s.cloth.clone()
    texture.repeat.set(.196,.998)
    texture.offset.set(i*.2+.002,.001)
    const front=mat([0xeeeef1,0xfffcfa,0xd6e8fe,0xfff8f6,0xf7f8fa][i],.93,0,{...s.linen,map:texture})
    finish(front,clothWear)
    front.normalScale.setScalar(1.32)
    const shape=wrappedBoard(i,h,g.rotation.y)
    const lid=lidShape(i,h,shape)
    const bodyH=h-.00215
    const shell=board(g,front,.0722,bodyH,.158,0,bodyH/2,-.083,.00165,7,17,13,shape)
    const spine=board(g,front,.0727,bodyH,.006,0,bodyH/2,-.002,binding[i][4]*.001,26,i===1?92:i===4?65:41,1,shape)
    const cap=board(g,front,.07355,.004,.164,0,h-.00021,-.07945,.00105,23,2,24,lid)
    shell.name='case';spine.name='spine';cap.name='cap';g.name='archive-'+(i+1)
    wrapFlax(shell,.0722,bodyH,.158,i,h)
    wrapFlax(spine,.0727,bodyH,.006,i,h)
    wrapFlax(cap,.07355,.004,.164,i,h)
    flaxHandling(front)
    if(navigator.hardwareConcurrency>4)detail(front,flaxRelief(),'flax')
    if(i===3)repair(g,h,front,shape)
    fray(g,h,i,shape)
    holder(g,s,h,i,shape,[rand()*pi,rand()*pi])
  }
}

function tools(root:T.Group,s:Surfaces){
  fieldKit(root,s)
  // Preserve the approved survey drawing independently of bristle count.
  const rand=random(320999737)
  volumes(root,s)
  const plan=paint(1024,1024,c=>{
    c.drawImage(s.fiber.image,0,0);c.lineWidth=1;c.strokeStyle='#8959387d'
    for(let i=40;i<1024;i+=60){
      c.strokeRect(i,0,.1,1024);c.strokeRect(0,i,1024,.1)
    }
    c.strokeStyle='#342d27df';c.lineWidth=1.4
    for(const [x,y,w,h] of [[98,215,34,2],[617,217,2,29],[226,535,25,2],[93,220,2,31],[95,740,35,2],[414,220,2,13],[880,682,2,14],[609,740,19,2]]){
      for(let i=0;i<w;i++)for(let j=0;j<h;j++){
        const a=x+i*15,b=y+j*17
        c.beginPath();c.moveTo(a+rand()*5,b+rand()*4);c.lineTo(a+14,b+rand()*5)
        c.lineTo(a+11+rand()*4,b+15);c.lineTo(a+rand()*4,b+16);c.closePath();c.stroke()
      }
    }
    c.strokeStyle='#49382b9e'
    for(const [x,y] of [[774,143],[934,143],[773,403],[934,403],[773,596],[934,596]]){
      c.beginPath();c.moveTo(x-9,y);c.lineTo(x+9,y);c.moveTo(x,y-9);c.lineTo(x,y+9);c.stroke()
    }
    for(let n=0;n<17;n++){
      for(let k=0;k<2;k++){
        if(rand()<.14)continue
        const x=761+k*12+rand()*3,y=234+12*n
        c.beginPath();c.moveTo(x,y+3);c.lineTo(x+9,y)
        c.lineTo(x+11,y+10);c.lineTo(x+1,y+11);c.closePath();c.stroke()
      }
    }
    for(let i=0;i<4;i++){c.beginPath();c.arc(327,736,56+i*8,pi,2*pi);c.stroke()}
    c.fillStyle='#48301e';c.font='italic 16px Georgia';c.fillText('Сектор  III',640,192)
  })
  const page=group(root,-.408,.00047,.263)
  const sheet=board(page,finish(mat(0xbfaa97,.9,0,{map:plan,bumpMap:s.fiber,bumpScale:.00046}),pulp),.36,.0006,.36,0,0,0,.00022,60,1,52,planWarp)
  sheet.renderOrder=2
  sheet.material.userData.penumbra=true
  // The lifted drawing slips beneath the cast lip. The flat desk shadow
  // cannot reach its curved surface, so evaluate the short penumbra here.
  const coat=sheet.material.onBeforeCompile,key=sheet.material.customProgramCacheKey()
  sheet.material.customProgramCacheKey=()=>key+'-lamp-foot'
  sheet.material.onBeforeCompile=(shader,renderer)=>{
    coat.call(sheet.material,shader,renderer)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 surveyPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      float clearance=length(surveyPoint.xz-vec2(-.346,.03))-.071;
      float softness=max(.0006,.0048-surveyPoint.y);
      outgoingLight*=mix(.18,1.,smoothstep(-softness,softness*2.35,clearance));
      #include <opaque_fragment>
    `)
  }
  page.rotation.y=-.18
  drawingPencil(root,s,sheet)
}

export function cabinet(scene:T.Scene,s:Surfaces,backdrop:T.Scene,exterior:T.Scene,landscape?:T.Texture){
  scene.environment=studioLight();scene.environmentIntensity=.215
  const root=group(scene)
  if(landscape)detail(s.table,walnutRelief(s.table.map!),'wood')
  localReflections(s.table,true)
  localReflections(s.brass)
  s.table.userData.penumbra=true
  const desktop=board(root,s.table,1.79,.048,.848,0,-.024,.118,.007,84,2,52,p=>{
    // Long shallow depressions following the boards, below the contact planes.
    p.y-=.000049*(1+Math.sin(79*p.z+8*p.x)+.33*Math.sin(161*p.z-5*p.x))
  })
  // Let opaque props fill depth before shading the broad visible desk.
  desktop.renderOrder=3
  const uv=desktop.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*1.84+.12,uv.getY(i)*1.91)
  for(const x of [-.675,.675])for(const z of [-.23,.465])box(root,s.darkWood,.079,.74,.079,x,-.4,z,.009)
  box(root,s.darkWood,1.44,.13,.06,0,-.11,.454,.004)
  const rear=group(backdrop)
  backdrop.background=new T.Color(0x181615)
  backdrop.add(new T.HemisphereLight(0xffdfc1,0x52311f,.16))
  place(rear,new T.DirectionalLight(0xb4cdf9,.86),.91,.54,-.42)
  place(rear,new T.PointLight(0xa6c8ff,.048,.8),.54,.21,-.35)
  const wall=mat(0x524033,.89,0,{bumpMap:s.grain.map,bumpScale:.0015})
  box(rear,wall,3,.99,.14,-.02,-.582,-.62)
  box(rear,wall,1.4,2,.095,-.73,.79,-.62)
  box(rear,wall,.7,2,.095,1.44,.79,-.62)
  for(const x of [-1.4,1.4])box(rear,wall,.09,3,2,x,0,.45)
  box(root,s.darkWood,3,.07,3,0,-.81,0)
  for(const x of [-.035,.407,.835,1.08]){
    box(rear,s.darkWood,.036,1.9,.065,x,.89,-.563,.004)
    box(rear,s.wood,.018,1.8,.014,x,.89,-.524,.004)
  }
  box(rear,s.darkWood,1.2,.056,.087,.52,-.058,-.559,.004)
  box(rear,s.wood,1.25,.04,.173,.52,-.10,-.516,.006)
  for(const x of [-.035,.407,.835,1.08])box(rear,s.wood,.046,1.96,.084,x,.888,-.558,.003)
  box(rear,s.wood,1.23,.019,.092,.52,-.042,-.518,.005)
  box(rear,s.darkWood,1.23,.023,.085,.52,.396,-.562,.005)
  box(rear,wall,3,1.14,.1,0,1.19,-.61)
  const bead=mat(0xbdac92,.52,0,{...s.grain,emissive:0x18202d,emissiveMap:s.iron.roughnessMap})
  for(const x of [-.035,.407,.835,1.08]){
    for(const sign of [-1,1])box(rear,bead,.008,.422,.024,x+sign*.024,.177,-.535,.002)
  }
  box(rear,bead,1.14,.01,.042,.525,-.029,-.528,.003)
  box(rear,bead,1.14,.008,.023,.525,-.057,-.469,.002)
  if(landscape)glazing(rear,landscape)
  const garden=group(exterior)
  s.dawn.wrapS=T.MirroredRepeatWrapping
  s.dawn.wrapT=T.ClampToEdgeWrapping
  s.dawn.repeat.set(-2.66,2.16)
  s.dawn.offset.set(1.83,-.58)
  const sky=place(garden,new T.Mesh(new T.PlaneGeometry(5.46,1.48),new T.MeshBasicMaterial({map:s.dawn,color:0xf7fbff,toneMapped:false})),1.349,-.214,-2.16)
  sky.material.color.multiplyScalar(1.34)
  sky.renderOrder=-2
  canopy(garden)
  const drape=mat(0x776b5b,.91,0,s.linen)
  const curtains=new T.PlaneGeometry(.88,1.6,136,18),v=curtains.attributes.position
  for(let i=0;i<v.count;i++)v.setZ(i,.027*Math.sin(v.getX(i)*92+v.getY(i)*.45)+.008*Math.cos(v.getX(i)*167))
  curtains.computeVertexNormals()
  mesh(rear,curtains,drape,-.519,.33,-.486)
  archives(root,s);tools(root,s)
  const lights=lamp(root,s)
  let halo:T.Mesh|undefined
  if(!landscape){
    // Compact approximation for the four-thread WebGL profile.
    const gleam=place(root,new T.Mesh(new T.PlaneGeometry(.395,.38),new T.MeshBasicMaterial({
      map:s.halo,color:0xff9f14,blending:T.AdditiveBlending,opacity:.34,transparent:true,depthWrite:false
    })),-.115,.00011,.079)
    gleam.rotation.x=-pi/2;halo=gleam
  }
  const windowLight=emitter(root,new T.SpotLight(0xb9ceeb,.215,0,1.015,1,2),true)
  windowLight.position.set(.585,.397,-.46)
  windowLight.target.position.set(.12,0,.17)

  scene.add(new T.HemisphereLight(0xffebdc,0xd18d56,.28))
  const bounceLight=place(root,new T.PointLight(0xffba70,.054,.51),-.324,.071,.138)
  place(root,new T.PointLight(0xbedaff,.091,.82),.019,.41,-.184)
  const deskFill=place(root,new T.PointLight(0xffdeb6,.024,.52),.313,.156,.222)
  const rnd=random()
  const motes=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(
    Array.from({length:330},()=>[-.27+rnd()*.181,rnd()*.141+.053,.064+rnd()*.106]).flat(),3))
  const dust=place(root,new T.Points(motes,new T.PointsMaterial({map:s.halo,size:.0046,color:0xffcf90,transparent:true,opacity:.85,depthWrite:false,blending:T.AdditiveBlending})))
  const direction=new T.Euler()
  const paper=bounce(root,lights.warm,windowLight,new Set([s.brass,s.metal,s.darkWood,s.wood,s.paper,s.ink]))
  const update=(time:number,camera:T.PerspectiveCamera,sheetOnTable:boolean)=>{
    paper.value=sheetOnTable?1:0
    // Keep a distant horizontal shoreline level through the window during lateral moves.
    sky.rotation.y=direction.setFromQuaternion(camera.quaternion,'YXZ').y
    lights.update(camera)
    const on=+lights.pose.on
    lights.warm.intensity=(.508+.002*Math.cos(time*2.7))*on
    bounceLight.intensity=.054*on;deskFill.intensity=.024*on
    dust.visible=!!on
    if(halo){
      halo.visible=!!on
      halo.position.x=lights.warm.target.position.x-.046
      halo.position.z=lights.warm.target.position.z-.055
    }
    dust.position.x=.011*Math.sin(time*.49);dust.position.y=.007*Math.cos(time*.33)
  }
  return Object.assign(update,{lights})
}
