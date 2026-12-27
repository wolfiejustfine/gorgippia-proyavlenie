import * as T from 'three'
import {art,photos,type Phase} from './media'
import {tray} from './tray'
import {surfaces} from './workshop'
import {cabinet} from './cabinet'
import {props} from './props'
import {roomOptics} from './optics'
import {soften} from './lighting'
import {Archive} from './archive'
import {Inspect} from './inspect'
import {toolOptics} from './toolOptics'
import {limitLight,neutral,type LightPose} from './lampLight'

export const sat=(x:number)=>Math.min(1,Math.max(0,x))
export const smooth=(t:number)=>sat(t)*sat(t)*(3-2*sat(t))

export async function makeWorld(canvas:HTMLCanvasElement,hooks:ConstructorParameters<typeof Inspect>[3]){
  const r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  r.setClearColor(0x100b08)
  r.shadowMap.enabled=true
  r.shadowMap.type=T.PCFSoftShadowMap
  r.shadowMap.autoUpdate=false
  r.toneMapping=T.ACESFilmicToneMapping
  r.toneMappingExposure=.98
  const scene=new T.Scene(),lab=new T.Scene()
  const camera=new T.PerspectiveCamera(26,1,.005,9)
  const overhead=new T.PerspectiveCamera(42,1,10,3400)
  overhead.position.z=1450
  const loader=new T.TextureLoader()
  const [s,[room,...pics]]=await Promise.all([surfaces(),Promise.all([art.room,...photos.map(p=>p.url)].map(async url=>{
    const tex=await loader.loadAsync(url)
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=4
    return tex
  }))])
  const wall=new T.Scene(),exterior=new T.Scene()
  const weak=navigator.hardwareConcurrency<=4
  const lens=roomOptics(r,camera,scene,wall,exterior,weak)
  const atmosphere=cabinet(scene,s,wall,weak?wall:exterior,weak?undefined:lens.landscape)
  const set=await props(scene,s,pics)
  soften(scene)
  const fixture=atmosphere.lights
  const models=toolOptics(r,scene,fixture,set.bodies.loupe,set.bodies.key)
  const propsOnTable:T.Object3D[]=[set.bodies.loupe,set.shadows.loupe]
  scene.traverse(o=>{if(o.name==='pencil-shadow'||o.name==='desk-pencil')propsOnTable.push(o)})
  const archive=new Archive(scene,camera)
  const inspect=new Inspect(canvas,camera,set,hooks)
  // Absolute poses share the same camera, optics, shadow casters and props.
  let shot:number[]|undefined
  const framed=()=>desk||inspect.mode==='room'||!!shot
  function aim([x,y,z,pitch,yaw,span,width]=shot!){
    const visible=Math.max(span,(width??.51)/camera.aspect)
    camera.quaternion.setFromEuler(new T.Euler(-pitch,yaw,0,'YXZ'))
    camera.position.set(0,0,visible/(2*Math.tan(13*Math.PI/180))).applyQuaternion(camera.quaternion)
    camera.position.add(centre.set(x,y,z))
    camera.fov=26;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  }
  let current=neutral(),mounted=false
  const light={
    get pose(){return current},
    get fixture(){return fixture},
    changed:undefined as (()=>void)|undefined,
    set(p:Partial<LightPose>,commit=true){
      current=limitLight({...current,...p})
      illuminate()
      if(commit)light.changed?.()
    }
  }
  inspect.lamp=light
  function illuminate(){
    mounted=framed()
    fixture.set(mounted?current:neutral(),desk)
    cached=false;r.shadowMap.needsUpdate=true
    if(desk)reframe=true
    inspect.dirty=true
  }
  const bath=tray(room,pics[0])
  lab.add(bath.set)
  let target=new T.FramebufferTexture(1,1)
  const backdrop=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const defocus=new T.ShaderMaterial({
    uniforms:{image:{value:target},radius:{value:new T.Vector2()},amount:{value:0}},
    depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
    varying vec2 v;
    uniform sampler2D image;
    uniform vec2 radius;
    uniform float amount;
    void main(){
      vec3 c=texture2D(image,v).rgb;
      for(int i=1;i<=16;i++){
        float a=float(i)*2.39996;
        vec2 delta=radius*sqrt(float(i)/16.)*vec2(cos(a),sin(a));
        c+=texture2D(image,v+delta).rgb;
      }
      gl_FragColor=vec4(c*(1.-amount*.38)/17.,1.);
    }`
  })
  backdrop.add(new T.Mesh(new T.PlaneGeometry(2,2),defocus))
  scene.traverse(o=>{if(o instanceof T.Light){o.layers.enable(1)}})
  // Share the same light layout in both passes. A change in the light count
  // would synchronously compile new programs on the first pick of every object.
  const handLight=new T.DirectionalLight(0xffe6c6,0)
  handLight.layers.enable(1)
  handLight.position.set(-.6,.65,.82);scene.add(handLight)
  let clock=0,shadowState='',cached=false
  const pose=new T.Matrix4(),lidPose=new T.Quaternion()
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    const a=w/Math.max(1,h)
    r.setPixelRatio(Math.min(window.devicePixelRatio,1.8,Math.sqrt((weak?1050000:3100000)/(w*h))))
    r.setSize(w,h,false)
    lens.resize(canvas.width,canvas.height)
    target.dispose();target=new T.FramebufferTexture(canvas.width,canvas.height)
    target.magFilter=target.minFilter=T.LinearFilter
    defocus.uniforms.image.value=target
    cached=false
    camera.aspect=overhead.aspect=a
    overhead.fov=360/Math.PI*Math.atan(Math.max(941,1640/a)/2900)
    overhead.updateProjectionMatrix()
  }
  resize()
  await Promise.all([r.compileAsync(scene,camera),r.compileAsync(backdrop,ortho)])
  const size=r.getSize(new T.Vector2())
  if(canvas.clientWidth!==size.x||canvas.clientHeight!==size.y)resize()
  window.addEventListener('resize',resize)
  // Look down at the same walnut surface. Park the introductory props
  // with their contact shadows while the opened files occupy the centre.
  const from=camera.clone(),down=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0))
  const centre=new T.Vector3(),park=new Map<T.Object3D,number>([
    [set.bodies.letter,-.55],[set.shadows.letter,-.55],
    [set.bodies.key,.122],[set.shadows.key,.122],
    [set.film,.23]
  ])
  let desk=false,settle=1,reframe=false
  const crop={scale:1,x:0,y:0}
  function frameTable(scale:number,x:number,y:number){
    Object.assign(crop,{scale,x,y});reframe=true
  }
  function desktop(show:boolean,usesKey=false){
    if(desk===show)return
    desk=show;settle=show?0:1;from.copy(camera);reframe=false
    for(const o of propsOnTable)o.visible=!show
    // The evidentiary copy of the key has a free pose on the reading plane.
    for(const key of [set.bodies.key,set.shadows.key])key.visible=!(show&&usesKey)
    illuminate()
    for(const [prop,x] of park)prop.position.x+=show?x:-x
    r.shadowMap.needsUpdate=true
  }
  // A single frozen wood plate per resting camera pose. No capture during
  // document gestures, lens movement or writing.
  const wood=document.createElement('canvas')
  let backgroundChanged:(()=>void)|undefined
  return {inspect,archive,desktop,frameTable,light,models,wood,
    frame(pose?:number[]){shot=pose},
    settled(){settle=1},
    onWood(fn? :()=>void){backgroundChanged=fn},get settling(){return settle<1||reframe},
    selectPhoto(i:number,crop?:number[]){bath.select(pics[i],crop)},
    rock(amount:number){bath.kick(amount)},
    draw(phase:Phase,t:number,dt:number,develop:number,reduced:boolean,transfer=0){
      clock+=dt
      const time=reduced?0:clock
      if(phase==='bath'){
        lens.restore()
        bath.update(dt,time,develop,reduced,t,transfer);r.render(lab,overhead)
        return
      }
      if(mounted!==framed())illuminate()
      inspect.update(dt,reduced,phase!=='home')
      if(archive.update(dt,reduced,!!shot)){r.shadowMap.needsUpdate=true;cached=false}
      if(shot)aim()
      if(desk){
        settle=Math.min(1,settle+(reduced?1:dt*1.95))
        const f=smooth(settle)
        const span=Math.min(.558,.874/camera.aspect)
        // A CSS pixel on the desk has the same world-space footprint as
        // a pixel on a document. Move the lens laterally and refocus.
        const unit=span/(canvas.clientHeight*crop.scale)
        const offsetX=canvas.clientWidth*(1-crop.scale)/2-crop.x
        const offsetY=canvas.clientHeight*(1-crop.scale)/2-crop.y
        const tan=Math.tan(13*Math.PI/180)
        centre.set(.066+offsetX*unit,span/(2*tan),.263+offsetY*unit)
        reframe=false
        camera.position.lerpVectors(from.position,centre,f)
        camera.quaternion.slerpQuaternions(from.quaternion,down,f)
        camera.fov=T.MathUtils.lerp(from.fov,360/Math.PI*Math.atan(tan/crop.scale),f);camera.updateProjectionMatrix()
        camera.projectionMatrix.elements[9]=from.projectionMatrix.elements[9]*(1-f)
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      }
      atmosphere(time,camera,inspect.current!=='letter'||inspect.blur<=.001)
      const held=inspect.holding,blur=inspect.blur
      set.background(target,inspect.current==='loupe'&&!weak?blur:0)
      const state=String(inspect.current)+'-'+(blur>.001?'up':inspect.mode)
      // During a scan or an unlock, refresh both shadow maps only as long
      // as the prop or the lid moves. A stationary lens has a fixed penumbra.
      const moving=inspect.mode==='film'||inspect.mode==='case'
      if(moving&&held)held.updateMatrix()
      if(state!==shadowState||(moving&&held&&(!pose.equals(held.matrix)||!lidPose.equals(set.chest.lid.quaternion)))){
        r.shadowMap.needsUpdate=true
        if(held)pose.copy(held.matrix)
        lidPose.copy(set.chest.lid.quaternion)
        shadowState=state;cached=false
      }
      if(held&&blur>.001&&!weak){
        held.visible=false
        if(!cached){
          lens.render();r.copyFramebufferToTexture(target)
          cached=!!inspect.current&&!moving&&!inspect.travelling&&!set.shadows[inspect.current].visible
        }
        defocus.uniforms.amount.value=blur
        defocus.uniforms.radius.value.set(blur*10/innerWidth,blur*10/innerHeight)
        r.render(backdrop,ortho)
        held.visible=true
        held.traverse(o=>o.layers.set(1))
        camera.layers.set(1)
        handLight.intensity=2.1
        r.autoClear=false;r.clearDepth();r.render(scene,camera);r.autoClear=true
        handLight.intensity=0
        camera.layers.set(0);held.traverse(o=>o.layers.set(0))
      }else{
        cached=false
        lens.render(phase==='home'&&!held&&!reduced&&inspect.mode==='room'?dt:0)
      }
      if(phase==='home')lens.finish()
      if(desk&&settle===1&&backgroundChanged&&!inspect.lampHeld){
        // Keep only a reduced backdrop. Text, graphite and foil are independent.
        wood.width=Math.min(1280,canvas.width);wood.height=Math.round(wood.width/camera.aspect)
        wood.getContext('2d')!.drawImage(canvas,0,0,wood.width,wood.height)
        backgroundChanged()
      }
    }
  }
}
