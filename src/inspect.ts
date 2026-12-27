import * as T from 'three'
import {type LightPose} from './lampLight'
import {chestX} from './casket'
import {V,pi} from './workshop'
import {type props,type Id,titles,ids,strip} from './props'

const clamp=T.MathUtils.clamp
const smooth=(n:number)=>n*n*(3-2*n)
const button=(id:string)=>document.getElementById(id) as HTMLButtonElement
const stage=button('stage'),tip=button('hoverTitle')
const q=(x:number,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const pose={key:q(pi/2-.16,-.06,.32),letter:q(pi/2-.08,0,.045),loupe:q(.43,-.23,-.1)}
const tmp=V()
type Set=Awaited<ReturnType<typeof props>>
type Hooks={box?:(x:number,y:number)=>number,archive?:(i:number)=>void,ready:()=>boolean,change:()=>void,open:()=>void,photo:()=>void,sound:(paper:boolean)=>void}
export class Inspect {
  mode:'home'|'room'|'held'|'film'|'case'='home'
  current?:Id
  private previous:'home'|'room'='home'
  private position={yaw:0,pitch:0,dolly:0}
  private tilt=0
  private slide=0
  private framing=innerWidth<innerHeight?.39:0
  private close=0
  private lift=0
  private lowering=false
  private rotation=q(0)
  private desired=q(0)
  private scale=1
  private zoom=1
  private scan=0
  private pendingFrame?:number
  private point=new T.Vector2(-.0249,0)
  private opening=0
  private fingers=new Map<number,T.Vector2>()
  private moved=false
  private start=new T.Vector2()
  private ray=new T.Raycaster()
  private target?:Id|number
  private caseTime=0
  private queued=false
  lamp?:{pose:LightPose,fixture:{shade:T.Object3D,toggle:T.Object3D},set:(p:Partial<LightPose>,commit?:boolean)=>void}
  lampHeld=false
  private grabbed?:'shade'|'toggle'
  private lampStart?:LightPose
  private hitLamp(p:T.Vector2){
    if(this.mode!=='room'||!this.lamp)return
    this.cast(p.x,p.y)
    if(this.ray.intersectObject(this.lamp.fixture.shade,true).length)return 'shade'
    if(this.ray.intersectObject(this.lamp.fixture.toggle,true).length)return 'toggle'
  }
  dirty=true
  constructor(private canvas:HTMLCanvasElement,private camera:T.PerspectiveCamera,private set:Set,private hooks:Hooks){
    button('explore').onclick=()=>this.room()
    button('leave').onclick=()=>this.exit()
    button('resetView').onclick=()=>this.reset()
    button('use').onclick=()=>this.use()
    button('minus').onclick=()=>this.magnify(-.18)
    button('plus').onclick=()=>this.magnify(.18)
    button('flipItem').onclick=()=>this.rotate(pi,0)
    for(const id of ids)button('take-'+id).onclick=()=>this.take(id)
    canvas.onpointerdown=e=>{
      if(!this.active()||e.button!==0)return
      canvas.setPointerCapture(e.pointerId)
      const p=new T.Vector2(e.clientX,e.clientY)
      if(!this.fingers.size){
        this.start.copy(p);this.moved=false
        this.grabbed=this.hitLamp(p)
        this.lampStart=this.lamp?.pose
        this.lampHeld=!!this.grabbed
        this.target=this.current||this.grabbed?undefined:this.hit(p,e.pointerType!=='mouse')
      }else this.moved=true
      this.fingers.set(e.pointerId,p)
      this.hover()
      if(this.mode==='film')this.moveLens(p)
    }
    canvas.onpointermove=e=>{
      if(!this.active())return
      const old=this.fingers.get(e.pointerId),p=new T.Vector2(e.clientX,e.clientY)
      if(!old){
        if(!this.current&&!this.fingers.size&&e.pointerType==='mouse'){
          const grip=this.hitLamp(p)
          this.hover(grip?undefined:this.hit(p,false),p)
          if(grip)this.canvas.style.cursor=grip==='toggle'?'pointer':'grab'
        }
        return
      }
      if(!this.moved&&this.start.distanceTo(p)<8)return
      this.moved=true
      const dx=p.x-old.x,dy=p.y-old.y
      if(this.fingers.size===2){
        const other=Array.from(this.fingers.values()).find(v=>v!==old)!
        this.magnify(Math.log(Math.max(8,other.distanceTo(p))/Math.max(8,other.distanceTo(old))))
      }else if(this.grabbed&&this.lampStart){
        this.lamp?.set({tilt:this.lampStart.tilt+((p.x-this.start.x)-(p.y-this.start.y)*.55)/250,yaw:this.lampStart.yaw-(p.y-this.start.y)/310},false)
      }else if(this.mode==='film')this.moveLens(p)
      else if(this.current)this.rotate(dx*.009,dy*.009)
      else {
        if(this.mode==='home')this.room()
        this.look(-dx*1.65/innerWidth,-dy*1.06/innerHeight)
      }
      old.copy(p)
    }
    canvas.onpointerup=e=>{
      if(!this.fingers.delete(e.pointerId))return
      const p=new T.Vector2(e.clientX,e.clientY)
      if(this.grabbed&&this.lamp){
        this.lamp.set(this.moved?{}:{on:!this.lamp.pose.on})
        this.hooks.sound(false);this.grabbed=undefined;this.lampHeld=false
        return
      }
      if(!this.moved&&this.mode==='case'&&this.caseTime===1){
        this.cast(p.x,p.y)
        if(this.ray.intersectObject(this.set.chest.pic).length)this.hooks.photo()
      }
      if(!this.moved&&this.start.distanceTo(p)<8&&this.active()&&this.target!==undefined&&this.target===this.hit(p,e.pointerType!=='mouse')){
        if(typeof this.target==='number')this.hooks.archive?.(this.target)
        else this.take(this.target)
      }
      this.target=undefined
    }
    canvas.onpointercancel=canvas.onlostpointercapture=e=>{
      if(this.lampHeld)this.cancel()
      if(this.fingers.delete(e.pointerId)){this.moved=true;this.target=undefined}
    }
    canvas.onpointerleave=()=>this.hover()
    canvas.addEventListener('wheel',e=>{
      if(!this.active())return
      e.preventDefault();this.magnify(clamp(-e.deltaY*.0017,-.34,.34))
    },{passive:false})
  }
  private active(){return this.hooks.ready()&&!this.opening&&!this.lowering}
  private hover(id?:Id|number,p?:T.Vector2){
    this.canvas.style.cursor=id!==undefined?'pointer':this.current||this.mode==='room'?'grab':'default'
    tip.hidden=id===undefined
    if(id!==undefined&&p){
      tip.textContent=typeof id==='number'?(['I · Улица под ногами','II · Два Неокла','III · Последний камень','IV · Тайна золотого листа','V · Почти невидимый шов'][id]??'Коробка '+['I','II','III','IV','V'][id]):titles[id]
      tip.style.left=clamp(p.x,92,innerWidth-92)+'px'
      tip.style.top=Math.max(70,p.y-17)+'px'
    }
  }
  private cast(x:number,y:number){
    this.ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),this.camera)
  }
  private hit(p:T.Vector2,touch:boolean){
    // Sample a fingertip footprint against the same physical triangles.
    const r=touch?22:5
    for(const [x,y] of [[0,0],[0,r],[0,-r],[r,0],[-r,0],[r*.63,r*.63],[-r*.63,-r*.63]]){
      this.cast(p.x+x,p.y+y)
      const nearest=this.ray.intersectObjects(this.set.objects,true)[0]
      if(nearest){
        let n=nearest.object
        while(n.parent&&!this.set.objects.includes(n as T.Group))n=n.parent
        return ids[this.set.objects.indexOf(n as T.Group)]
      }
    }
    const i=this.hooks.box?.(p.x,p.y)
    if(i!==undefined&&i>=0)return i
  }
  private moveLens(p:T.Vector2){
    if(this.scan<.96)return
    this.cast(p.x,p.y)
    if(this.ray.ray.intersectPlane(new T.Plane(V(0,1,0),-.001),tmp)){
      this.set.film.worldToLocal(tmp)
      this.point.set(clamp(tmp.x,-.093,.093),clamp(-tmp.z,-.016,.016));this.dirty=true
    }
  }
  private refresh(focus?:string){
    const active=this.mode!=='home',film=this.mode==='film',unlocked=this.mode==='case'
    stage.dataset.inspect=this.mode
    button('inspection').hidden=!active
    button('picks').hidden=!!this.current
    button('itemName').textContent=unlocked?'Шкатулка':film?'Плёнка':this.current?titles[this.current]:'Кабинет археолога'
    button('instructions').textContent=unlocked?'Античная улица  ·  28 августа 2017':film?'Ведите лупу по плёнке':this.current?'Потяните, чтобы повернуть предмет':'Потяните, чтобы оглядеться'
    button('leave').textContent=this.current?'Положить на место':'К началу'
    button('use').hidden=!this.current
    button('use').disabled=false
    button('inspectTools').hidden=unlocked
    button('use').textContent=unlocked?'Рассмотреть снимок':this.current==='key'?'Открыть шкатулку':film?'Поднять лупу':this.current==='letter'?'Открыть конверт':'Рассмотреть плёнку'
    button('flipItem').hidden=!this.current||film
    this.hover();this.dirty=true
    if(focus)button(focus).focus({preventScroll:true})
    this.hooks.change()
  }
  room(){
    if(!this.active()||this.current)return
    this.mode='room';this.refresh('take-key')
  }
  get unlocked(){return this.caseTime===1}
  get frame(){return Math.floor((this.point.x/strip.w+.5)*4)}
  centerFrame(index:number){
    this.pendingFrame=this.mode==='film'?undefined:index
    this.point.set(((index+.5)/4-.5)*strip.w,0);this.dirty=true
  }
  take(id:Id){
    if(!this.active()||this.current)return
    this.previous=this.mode==='home'?'home':'room'
    this.current=id;this.mode='held';this.lift=.00001
    this.rotation.copy(pose[id]);this.desired.copy(pose[id]);this.zoom=this.scale=1
    this.queued=false;this.refresh('use');this.hooks.sound(id==='letter')
  }
  use(){
    if(!this.active()||!this.current)return
    if(this.lift<1){this.queued=true;return}
    if(this.current==='key'){
      if(this.mode==='case'){if(this.caseTime===1)this.hooks.photo();return}
      this.mode='case';this.zoom=1;this.refresh('leave');this.hooks.sound(false);return
    }
    if(this.current==='letter'){
      this.desired.copy(pose.letter);this.zoom=1;this.opening=.001;this.dirty=true;this.hooks.sound(true)
    }else if(this.current==='loupe'){
      this.mode=this.mode==='film'?'held':'film'
      if(this.pendingFrame!==undefined)this.centerFrame(this.pendingFrame)
      else this.point.set(-.0249,0)
      this.zoom=1;this.refresh('use')
    }
  }
  private look(x:number,y:number){
    this.position.yaw=clamp(this.position.yaw+x,-.82,.82)
    this.position.pitch=clamp(this.position.pitch+y,-.135,.91)
    this.hover();this.dirty=true
  }
  private rotate(x:number,y:number){
    if(this.current&&this.mode==='held'&&!this.lowering&&!this.opening){
      this.desired.premultiply(q(y,x)).normalize()
      this.dirty=true
    }
  }
  private magnify(v:number){
    if(!this.active())return
    if(this.mode==='home')this.room()
    if(this.mode==='case')return
    if(this.current)this.zoom=clamp(this.zoom*Math.exp(v),.77,this.mode==='film'?1.84:1.75)
    else this.position.dolly=clamp(this.position.dolly+v,-.25,1)
    this.dirty=true
  }
  private reset(){
    if(this.mode==='film')this.point.set(-.0249,0)
    else if(this.current)this.desired.copy(pose[this.current])
    else this.position={yaw:0,pitch:0,dolly:0}
    this.zoom=1;this.dirty=true
  }
  private exit(){
    if(this.opening||this.lowering)return
    if(this.current){this.mode='held';this.queued=false;this.lowering=true;this.hooks.sound(this.current==='letter');this.refresh()}
    else {this.reset();this.mode='home';this.refresh('explore')}
  }
  cancel(){
    if(this.lampHeld&&this.lampStart)this.lamp?.set(this.lampStart,false)
    this.grabbed=undefined;this.lampHeld=false
    this.fingers.clear();this.hover()
  }
  clear(){
    this.cancel()
    this.mode='home';this.lowering=false;this.current=undefined;this.pendingFrame=undefined
    this.lift=this.scan=this.opening=this.caseTime=0;this.queued=false;this.reset();this.restore()
    button('inspection').hidden=true
    stage.dataset.inspect='home'
  }
  private restore(){
    this.set.open(0);this.set.chest.open(0,0)
    this.set.shadows.loupe.position.set(.236,.00019,.098)
    ids.forEach((id,i)=>{
      const o=this.set.bodies[id],home=this.set.home[i]
      o.position.copy(home.p);o.quaternion.copy(home.q);o.scale.setScalar(1)
      this.set.shadows[id].visible=true
      this.set.shadows[id].material.opacity=this.set.contactStrength[id]
    })
    this.set.lens(0,0,false,1)
    this.set.filmMat.emissiveIntensity=0
  }
  keyboard(e:KeyboardEvent){
    const k=e.key
    if(!this.hooks.ready()||e.metaKey||e.ctrlKey||e.altKey)return false
    if(!e.repeat&&['1','2','3'].includes(k)&&!this.current){this.take(ids[+k-1]);return true}
    if(this.mode==='home')return false
    if(this.mode==='room'&&this.lamp&&e.code==='KeyL'){
      this.lamp.set({on:!this.lamp.pose.on});this.hooks.sound(false);return true
    }
    if(k==='Escape'){this.exit();return true}
    if(k==='+'||k==='='||k==='-'){this.magnify(k==='-'?-.13:.13);return true}
    if(e.code==='KeyR'){this.reset();return true}
    const x=Number(k==='ArrowRight')-Number(k==='ArrowLeft'),y=Number(k==='ArrowDown')-Number(k==='ArrowUp')
    if(x||y){
      if(this.mode==='film'){
        this.dirty=true
        this.point.x=clamp(this.point.x+x*.006,-.093,.093)
        this.point.y=clamp(this.point.y-y*.004,-.016,.016)
      }else if(this.current)this.rotate(x*.28,y*.28)
      else this.look(x*.105,y*.103)
      this.dirty=true
      return true
    }
    if(k==='Enter'&&!(e.target as HTMLElement).closest('button')){this.use();return true}
    return false
  }
  get blur(){return smooth(this.lift)*(1-smooth(this.scan))*(1-smooth(clamp(this.caseTime/.5,0,1)))}
  get travelling(){return this.scan>0||this.caseTime>0}
  get holding(){return this.current&&this.set.bodies[this.current]}
  update(dt:number,reduced:boolean,story:boolean){
    const c=this.camera
    const lerp=reduced?1:1-Math.exp(-dt*12)
    const step=reduced?1:dt
    const tall=c.aspect<1
    const follow=(a:number,b:number)=>Math.abs(a-b)<.00015?b:T.MathUtils.lerp(a,b,lerp)
    this.dirty=false
    if(!this.current){
      this.slide=follow(this.slide,this.position.yaw)
      this.tilt=follow(this.tilt,this.position.pitch)
      this.close=follow(this.close,story?.4:this.position.dolly)
    }
    const scanTarget=this.mode==='film'?1:0
    this.scan=clamp(this.scan+step*1.36*Math.sign(scanTarget-this.scan),0,1)
    const scan=smooth(this.scan)
    const caseTarget=this.mode==='case'?1:0
    const before=this.caseTime
    this.caseTime=clamp(before+step*.52*Math.sign(caseTarget-before),0,1)
    if(before<.72&&this.caseTime>=.72)this.hooks.sound(false)
    const travel=smooth(clamp(this.caseTime/.5,0,1))
    const turn=smooth(clamp((this.caseTime-.56)/.17,0,1))
    const reveal=smooth(clamp((this.caseTime-.72)/.28,0,1))
    this.set.chest.open(reveal,travel)
    const busy=this.mode==='case'&&this.caseTime<1||!!this.opening||this.lowering
    if(button('use').disabled!==busy)button('use').disabled=busy
    const target=this.current&&!this.lowering?1:0
    if(!this.scan&&!this.caseTime)this.lift=clamp(this.lift+step*1.7*Math.sign(target-this.lift),0,1)
    const lift=smooth(this.lift)
    const cover=tall&&(this.mode==='home'||this.lowering&&this.previous==='home'&&this.lift<.6)&&!story
    const pitch=.38+this.tilt+this.close*.133
    const yaw=this.slide
    const focus=V(tall?.046:0,.009,.1413+this.close*.047)
    const orbit=V(-Math.sin(yaw)*.50*Math.cos(pitch),Math.sin(pitch)*.861,Math.cos(yaw)*.86*Math.cos(pitch))
    c.position.copy(orbit.multiplyScalar(1-.245*this.close).add(focus))
    c.position.y+=.069*(1-this.tilt)

    c.quaternion.copy(q(-pitch,-yaw*.59))
    const screenWidth=clamp(.8574*Math.max(1,c.aspect/2.06),.825,.99)
    let tan=tall?.373/c.aspect:screenWidth/(2*c.aspect)
    if(!tall&&c.aspect<1.6)tan=.425/c.aspect
    const filmWidth=Math.max(.252,.167*c.aspect)
    const filmCam=V(strip.x,filmWidth/(2*tan*c.aspect),strip.z)
    c.position.lerp(filmCam,scan)
    c.quaternion.slerp(q(-pi/2,strip.yaw),scan)
    const distance=.237/(tan*Math.min(1.21,c.aspect))
    const casePitch=.38+.39*reveal
    c.position.lerp(V(chestX,.049+distance*Math.sin(casePitch),.104+distance*Math.cos(casePitch)),travel)
    c.quaternion.slerp(q(-casePitch),travel)
    c.fov=360/pi*Math.atan(tan);c.updateProjectionMatrix()
    this.framing=follow(this.framing,cover?.39:0)
    if(tall)c.projectionMatrix.elements[9]=-this.framing
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    c.updateMatrixWorld()
    if(!this.current)return
    const id=this.current,o=this.set.bodies[id],home=this.set.home[ids.indexOf(id)]
    if(!this.lift&&this.lowering){
      this.current=undefined;this.lowering=false;this.mode=this.previous
      if(tall&&this.mode==='home')this.framing=.39
      this.restore();this.refresh(this.mode==='home'?'explore':'take-'+id)
      return
    }
    if(this.queued&&this.lift===1){this.queued=false;this.use()}
    this.rotation.slerp(this.desired,lerp)
    this.scale=follow(this.scale,this.zoom)
    const size=id==='key'?.107:id==='loupe'?.071:.264
    const portion=id==='key'?Math.min(.73*c.aspect,1.04):id==='loupe'?Math.min(.66*c.aspect,.54):Math.min(.76*c.aspect,.62)
    const depth=clamp(size/(2*tan*portion*this.scale),.094,.32)
    const center=V(0,tan*depth*(tall?.13:.058),-depth).applyQuaternion(c.quaternion).add(c.position)
    const parallax=1-(this.set.lh*2-.003)/(filmCam.y-.001)
    const goal=this.set.film.localToWorld(V(this.point.x*parallax,this.set.lh+.002,-this.point.y*parallax))
    center.lerp(goal,scan)
    center.lerp(V(chestX,.0502,.215-.031*smooth(clamp((this.caseTime-.41)/.16,0,1))),travel)
    o.position.lerpVectors(home.p,center,lift)
    o.position.y+=Math.sin(pi*lift)*.084+Math.sin(pi*scan)*.057+Math.sin(pi*travel)*.065
    o.quaternion.copy(home.q).slerp(c.quaternion.clone().multiply(this.rotation).slerp(q(0,strip.yaw),scan).slerp(q(pi/2+turn*pi*.5,-pi/2),travel),lift)
    o.scale.setScalar(T.MathUtils.lerp(1,2*depth*tan*portion*this.scale/size,lift*(1-scan)*(1-travel)))
    const shadow=this.set.shadows[id]
    const weight=Math.max(1-T.MathUtils.smoothstep(lift,0,.095),T.MathUtils.smoothstep(scan,.94,1)*.84)
    shadow.visible=weight>.001
    shadow.material.opacity=this.set.contactStrength[id]*weight
    if(id==='loupe'){
      shadow.position.set(o.position.x,scan>.9?.00162:.0002,o.position.z)
      this.set.lens(this.point.x,this.point.y,scan>.96,this.scale*2.65*parallax)
      this.set.filmMat.emissiveIntensity=scan*.48
    }
    if(this.opening){
      this.opening+=step
      this.set.open(clamp((this.opening-.2)*1.6,0,1))
      if(this.opening>.86)this.hooks.open()
    }
  }
}
