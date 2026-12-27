import './instruments.css'
import type {Desk} from './desk'
import type {LightPose} from './lampLight'
import {Glass} from './glass'
import {Graphite,writable} from './graphite'
import {mm,lines,ruleLength,ruleWidth,startX,scale} from './survey'
import type {Foil} from './foil'

export type Point={x:number,y:number}
type Position=Point & {angle:number}
type Tool='loupe'|'ruler'|'pencil'
type Item=Tool|'lamp'
type Motion={id:number,kind:Item,mode:'slide'|'turn'|'write'|'aim'|'switch',origin:Point,start:Position,light:LightPose,moved:boolean,anchor?:Point}
const rad=Math.PI/180
const clamp=(x:number,l:number,h:number)=>Math.min(h,Math.max(l,x))
const tools:Tool[]=['loupe','ruler','pencil']
const at=(p:Position,x:number,y:number)=>{
  const c=Math.cos(p.angle*rad),s=Math.sin(p.angle*rad)
  return {x:p.x+x*c-y*s,y:p.y+x*s+y*c}
}
const inverse=(p:Position,q:Point)=>at({x:0,y:0,angle:-p.angle},q.x-p.x,q.y-p.y)
const distance=(p:Point,q:Point)=>Math.hypot(p.x-q.x,p.y-q.y)
const button=(id:string,label:string)=>`<button data-case-act="kit-${id}">${label}</button>`
const labels={loupe:'Лупа',ruler:'Линейка',pencil:'Карандаш',lamp:'Лампа',notes:'Мои пометки'}
const defaults=()=>({
  loupe:{x:119,y:352,angle:0},ruler:{x:905,y:945,angle:-1.6},pencil:{x:1320,y:932,angle:-9}
})
export const kitMarkup=()=>`
  <div data-tool="ruler" class="tRuler tObject" title="Линейка · 15 см">${scale()}</div>
  <div data-tool="pencil" class="tPencil tObject" title="Карандаш с ластиком"><canvas></canvas></div>
  <div data-tool="loupe" class="tLoupe tObject" title="Латунная лупа">
    <div class="tGlass" aria-hidden="true"></div><canvas></canvas><i></i>
  </div>`
const icons={
  loupe:'M15.8 15.8 21 21M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M6 10a4 4 0 0 1 4-4',
  ruler:'M2 16 16 2l6 6L8 22zM6 12l2 2m1-5 3 3m0-6 2 2',
  pencil:'M3 21l1-5 13-13 4 4-13 13zM4 16l4 4M14 6l4 4M6 18l10-10',
  notes:'M6 3h14v18H6zM4 7h4M4 12h4M4 17h4M11 8h6m-6 4h6m-6 4h3',
  lamp:'M2 21h10M7 21l-4-9 5-7 4 3M9 10l5-4 5 1 2 6-12-3zM14 12l-.5 3m4-2 1 3'
}
export const toolNav=()=>`
  <div class="tLamp"><canvas></canvas>
    <div class="tAim" data-tool="lamp" title="Наклон плафона"></div>
    <div class="tSwitch" data-tool="lamp" title="Выключатель"></div>
  </div>
  <div class="tDock">${(['lamp',...tools,'notes'] as const).map(t=>`<button data-case-act="kit-${t}" title="${labels[t]}" aria-label="${labels[t]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[t]}"/></svg></button>`).join('')}</div>
  <div class="tActions" hidden></div>`

export class Instruments{
  positions=defaults()
  glass?:Glass
  ink:Graphite
  private active?:Item
  private motion?:Motion
  private writing=false
  private erase=false
  private started=false
  private rubAt=0
  private pendingLight=false
  tick(){
    if(!this.pendingLight)return
    this.pendingLight=false;this.relight()
  }
  private objects={} as Record<Tool,HTMLElement>
  private rest(){
    const poses=defaults()
    if(this.desk.hooks.materials)poses.loupe={x:296,y:158,angle:0}
    return poses
  }
  private get world(){return this.desk.hooks.world()}
  private get light(){return this.world.light}
  private get sound(){return this.desk.hooks.sound()}
  private get ui(){return this.desk.plane!.closest<HTMLElement>('.mDesk')!}
  private el(name:string){return this.ui.querySelector<HTMLElement>(name)!}
  get busy(){return !!this.motion}
  constructor(private desk:Desk){this.ink=new Graphite(desk)}
  reset(){
    this.positions=this.rest()
    this.started=false;this.erase=false;this.ink.restore([])
    this.light.set({on:true,tilt:0,yaw:0},false)
  }
  restore(data:ReturnType<Instruments['save']>|undefined){
    if(!data)return
    for(const id of tools){
      const o=data.positions?.[id]
      if(o&&[o.x,o.y,o.angle].every(Number.isFinite)){
        this.positions[id]={x:clamp(o.x,-190,1930),y:clamp(o.y,-190,1190),angle:o.angle%360}
      }
    }
    this.light.set(data.lamp,false)
    this.started=!!data.started;this.ink.restore(data.marks)
  }
  save(){
    return {positions:this.positions,marks:this.ink.marks,lamp:this.light.pose,started:this.started}
  }
  mount(){
    const d=this.desk,p=d.piece(d.selected)
    if(!this.started&&d.hooks.materials){this.positions=this.rest();this.started=true}
    if(!this.started){
      this.started=true
      const w=d.item(p.id).offsetWidth,h=d.item(p.id).offsetHeight
      this.positions.loupe={...at(p,p.id===0?-14:-w/2+88,p.id===0?-109:-h/2+28),angle:0}
      if(d.pieces.length<=2){
        this.positions.ruler={...at(p,0,h/2+53),angle:p.angle+3}
        this.positions.pencil={...at(p,w/2+64,-35),angle:p.angle-78}
      }
    }
    for(const id of tools){
      const el=this.objects[id]=this.el('[data-tool="'+id+'"]')
      if(id!=='ruler'){
        const source=this.world.models.stock(id),canvas=el.querySelector('canvas')!
        canvas.width=source.width;canvas.height=source.height
        canvas.getContext('2d')!.drawImage(source,0,0)
      }
      this.place(id)
    }
    this.ink.mount()
    this.glass=new Glass(d.plane!,this.el('.tGlass'))
    this.glass.track(this.positions.loupe)
    this.world.onWood(()=>this.glass?.background(this.world.wood,d.offset,d.size))
    this.relight()
    this.view()
    d.hooks.save()
  }
  close(){
    if(!this.glass)return
    this.world.onWood();this.glass.close();this.glass=undefined
    this.active=undefined;this.writing=false;this.pendingLight=false
    this.ink.close()
  }
  illumination(p:Point){
    const light=this.light.pose,t=(light.tilt+.25)/.87,b=(.22-light.yaw)/.9
    const spot={x:156+1360*t,y:78+868*b}
    const dx=p.x-spot.x,dy=p.y-spot.y
    const strength=light.on?.16+.84*Math.exp(-((dx/816)**2+(dy/642)**2)):0
    const source={x:60+220*t,y:30+510*b}
    return {spot,strength,source,dx:light.on?(p.x-source.x)/925:-.52,dy:light.on?(p.y-source.y)/705:.35}
  }
  foil(foil:Foil){
    const p=this.desk.piece(0),{strength,source}=this.illumination(p)
    const {tilt,on}=this.light.pose
    foil.illuminate(source.x-p.x,source.y-p.y,on?570-tilt*685:340,strength,tilt,p.angle)
  }
  private relight(){
    const root=this.ui,pose=this.light.pose
    root.classList.toggle('tCold',!pose.on)
    this.el('.tSwitch').classList.toggle('off',!pose.on)
    this.world.models.image(this.el('.tLamp canvas') as HTMLCanvasElement)
    for(const p of this.desk.pieces)this.desk.shade(p)
    for(const k of tools)this.place(k)
    const glass=this.objects.loupe
    glass.style.setProperty('--shine',(28+49*pose.tilt)+'%')
    glass.style.setProperty('--reflection',String(+pose.on))
    this.buttons()
  }
  view(){
    if(!this.desk.plane)return
    this.ui.style.setProperty('--touch-pad',clamp(16/this.desk.size,4,36)+'px')
  }
  track(){this.glass?.check()}
  private place(id:Tool){
    const el=this.objects[id],p=this.positions[id]
    el.dataset.x=String(p.x);el.dataset.y=String(p.y)
    el.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-50%) rotate(${p.angle}deg)`
    const {dx,dy,strength}=this.illumination(p)
    const a=rad*p.angle
    el.style.setProperty('--tx',String(dx*Math.cos(a)+dy*Math.sin(a)))
    el.style.setProperty('--ty',String(dy*Math.cos(a)-dx*Math.sin(a)))
    el.style.setProperty('--lum',String(this.light.pose.on?.83+.21*strength:.71))
    if(id==='loupe')this.glass?.track(p,el.classList.contains('held'))
    else this.track()
  }
  refreshLight(){this.relight()}
  guide(id:Tool,x:number,y:number,angle=0){
    const p=this.positions[id]
    if(p.x===x&&p.y===y&&p.angle===angle)return
    Object.assign(p,{x,y,angle});this.place(id)
  }
  rulerTarget(index:number){return this.align(index)}
  directLight(tilt:number,yaw:number){
    const light=this.light.pose
    if(light.tilt===tilt&&light.yaw===yaw&&light.on)return
    this.light.set({tilt,yaw,on:true},false)
    for(const p of this.desk.pieces)this.desk.shade(p)
    for(const tool of tools)this.place(tool)
  }
  private commit(){this.desk.hooks.save()}
  private select(id?:Item){
    this.active=id
    this.writing=false
    this.buttons()
  }
  private buttons(){
    const id=this.active,a=this.el('.tActions')
    this.ui.classList.toggle('tWriting',this.writing)
    this.ui.classList.toggle('tErasing',this.writing&&this.erase)
    this.el('.tLamp').classList.toggle('awake',id==='lamp')
    this.ui.querySelectorAll<HTMLButtonElement>('.tDock button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.caseAct==='kit-'+id)))
    a.hidden=!id
    if(!id)return
    const c=id==='lamp'?button('power',this.light.pose.on?'Выключить':'Включить')+button('low','Боковой')+button('normal','Прямой'):
      id==='pencil'?button('draw','Грифель')+button('erase','Ластик')+button('undo','Отменить штрих'):
      id==='ruler'?button('left','− 1°')+button('right','+ 1°')+
        (this.survey?button('a','К А')+button('b','К Б'):''):
      button('scan','К предмету')
    const html=c+button('park','Отложить')
    if(a.dataset.items!==html){a.innerHTML=html;a.dataset.items=html}
    if(id==='pencil'){
      for(const q of ['draw','erase'])this.el('[data-case-act="kit-'+q+'"]').setAttribute('aria-pressed',String(this.writing&&this.erase===(q==='erase')))
      ;(this.el('[data-case-act="kit-undo"]') as HTMLButtonElement).disabled=!this.ink.marks.length
    }
  }
  private pickup(id:Tool){
    const d=this.desk,p=d.piece(d.selected),q=this.positions[id]
    const center=d.local({x:d.box.left+d.box.width/2,y:d.box.top+d.box.height/2})
    const near=distance(p,center)*d.size<Math.min(d.box.width,d.box.height)*.52?p:{...center,angle:0}
    const h=Math.min((d.box.height/2-42)/d.size,d.item(p.id).offsetHeight/2)
    if(id==='ruler'){Object.assign(q,at(near,0,h-34),{angle:near.angle})}
    if(id==='pencil')Object.assign(q,at(near,0,h-24),{angle:near.angle-12})
    if(id==='loupe')Object.assign(q,at(near,0,0))
    this.select(id);this.place(id)
    if(!d.hooks.materials&&id==='ruler'&&d.selected!==6)d.notice(d.selected===3||d.selected===5?'Схема без масштаба · можно сравнить пропорции':d.selected===0?'Условная модель · размер оригинала по ней не определить':'Шкала в миллиметрах бумажной копии',2600)
    this.sound?.tool(id,false)
    this.commit()
  }
  // Sheet 6 in the original puzzle has scale marks. Other cases use plain writing paper.
  private get survey(){return !this.desk.hooks.materials&&this.desk.has(6)}
  private align(i:number){
    const p=this.desk.piece(6)
    return {...at(p,startX-206+ruleLength/2,lines[i].y-194+ruleWidth/2),angle:p.angle}
  }
  private snap(){
    if(!this.survey)return
    const p=this.positions.ruler
    for(const i of [0,1]){
      const aim=this.align(i)
      if(distance(p,aim)<14&&Math.cos((aim.angle-p.angle)*rad)>.997){
        Object.assign(p,aim);this.place('ruler');return
      }
    }
  }
  private penPoint(){return at(this.positions.pencil,this.erase?-159:159,0)}
  private penTo(point:Point){
    const q=this.positions.pencil
    q.angle=this.erase?-38:142
    const offset=at({...q,x:0,y:0},this.erase?-159:159,0)
    q.x=point.x-offset.x;q.y=point.y-offset.y
    this.place('pencil')
  }
  private edge(p:Point){
    if(this.erase)return p
    const r=this.positions.ruler,v=inverse(r,p)
    if(Math.abs(v.x)>ruleLength/2+16)return p
    const y=v.y<0?-ruleWidth/2:ruleWidth/2
    return Math.abs(v.y-y)<clamp(11/this.desk.size,6,16)?at(r,v.x,y):p
  }
  private pen(erase:boolean){
    this.select('pencil');this.erase=erase;this.writing=true
    const p=this.desk.piece(this.desk.selected)
    this.penTo(at(p,-35,16))
    this.buttons();this.commit()
  }
  private adjust(p:Partial<LightPose>,commit=true){
    this.light.set(p,commit)
    if(!commit)this.pendingLight=true
    else this.relight()
    if(p.on!==undefined)this.sound?.tool('lamp')
    else this.rub('pivot')
  }
  private rub(kind:'draw'|'rubber'|'pivot'){
    if(performance.now()-this.rubAt>(kind==='pivot'?125:51)){
      this.rubAt=performance.now();this.sound?.tool(kind)
    }
  }
  action(name:string){
    if(!name.startsWith('kit-')){
      if(!['flip','tilt','focus','overview','hint','deskHelp'].includes(name))this.select()
      return false
    }
    const a=name.substring(4),d=this.desk
    if(tools.includes(a as Tool)){
      this.pickup(a as Tool)
      if(a==='pencil')this.pen(false)
      return true
    }
    switch(a){
      case 'lamp':this.select('lamp');break
      case 'park':
        if(this.active&&this.active!=='lamp'){
          const id=this.active
          Object.assign(this.positions[id],this.rest()[id])
          this.place(id);this.sound?.tool(id,true)
        }
        this.select();break
      case 'notes':
        this.select()
        d.insert(7)
        d.choose(7,true);d.action('focus');break
      case 'scan':this.pickup('loupe');break
      case 'power':this.adjust({on:!this.light.pose.on});break
      case 'low':this.adjust({tilt:.59,yaw:-.38,on:true});break
      case 'normal':this.adjust({tilt:0,yaw:0,on:true});break
      case 'left':case 'right':this.turn(a==='left'?-1:1);break
      case 'a':case 'b':
        if(!this.survey)break
        d.choose(6);d.frame([d.piece(6)],60)
        Object.assign(this.positions.ruler,this.align(a==='a'?0:1))
        this.place('ruler');this.sound?.tool('ruler',true,true);break
      case 'erase':case 'draw':this.pen(a==='erase');break
      case 'undo':if(this.ink.undo()!==undefined)this.sound?.tool('rubber');this.buttons();break
    }
    this.commit();return true
  }
  private turn(deg:number){
    if(!this.active||this.active==='lamp')return
    const p=this.positions[this.active],pin=this.active==='ruler'?at(p,-ruleLength/2,-ruleWidth/2):{...p}
    Object.assign(p,at({...pin,angle:p.angle+deg},this.active==='ruler'?ruleLength/2:0,this.active==='ruler'?ruleWidth/2:0))
    p.angle=(p.angle+deg)%360;this.place(this.active)
  }
  down(e:PointerEvent){
    const hit=e.target as HTMLElement,d=this.desk
    const el=hit.closest<HTMLElement>('[data-tool]')
    const pos=d.local({x:e.clientX,y:e.clientY})
    const id=el?.dataset.tool as Item|undefined
    if(this.writing&&id==='ruler'){
      const v=inverse(this.positions.ruler,pos)
      if(Math.abs(v.y)>=ruleWidth/2-12)return this.startLine(e,pos)
    }
    if(!id&&this.writing&&!hit.closest('.dGrip,.dSpin')&&d.at(pos)>=0){
      return this.startLine(e,pos)
    }
    if(!id){if(this.active!==undefined)this.select();return false}
    const start=id==='lamp'?{x:0,y:0,angle:0}:{...this.positions[id]}
    const m:Motion=this.motion={id:e.pointerId,kind:id,mode:'slide',origin:pos,start,light:this.light.pose,moved:false}
    this.select(id)
    if(id==='lamp'){
      this.world.inspect.lampHeld=true
      m.mode=el!.classList.contains('tSwitch')?'switch':'aim'
      el!.setPointerCapture(e.pointerId)
      m.origin={x:e.clientX,y:e.clientY}
      return true
    }
    const v=inverse(start,pos)
    if(id==='pencil'&&e.shiftKey){
      m.mode='turn';m.anchor=at(start,v.x>0?-140:140,0)
    }
    if(id==='ruler'&&Math.abs(v.x)>ruleLength*.37){
      m.mode='turn';m.anchor=at(start,v.x>0?-ruleLength/2:ruleLength/2,-ruleWidth/2)
    }
    if(id==='pencil'&&!e.shiftKey&&Math.abs(v.x)>124){
      this.erase=v.x<0
      const point=this.penPoint()
      if(writable.includes(d.at(point)))return this.startLine(e,point)
    }
    el!.classList.add('held')
    this.place(id);this.sound?.tool(id,false)
    return true
  }
  private startLine(e:PointerEvent,point:Point){
    const pos=this.edge(point),sheet=this.desk.at(pos)
    this.writing=true;this.buttons()
    if(!writable.includes(sheet)||!this.ink.begin(sheet,pos,this.erase)){
      this.desk.notice(this.desk.hooks.materials?(this.desk.has(6)?'Писать можно на черновике, кальке и листе пометок.':'Карандаш оставляет след на кальке и листе пометок.'):'Для пометок есть калька, обмерный лист и бумага в блокноте.')
      this.motion=undefined
      return true
    }
    this.motion={id:e.pointerId,kind:'pencil',mode:'write',start:{...this.positions.pencil},origin:pos,light:this.light.pose,moved:false}
    this.penTo(pos);this.rub(this.erase?'rubber':'draw')
    return true
  }
  move(e:PointerEvent){
    const m=this.motion
    if(!m||m.id!==e.pointerId)return false
    const k=m.kind,s=m.start,o=m.origin
    const page={x:e.clientX,y:e.clientY}
    const pt=k==='lamp'?page:this.desk.local(page)
    if(!m.moved&&distance(pt,o)*(k==='lamp'?1:this.desk.size)<2)return true
    m.moved=true
    if(k==='lamp'){
      if(m.mode==='aim'){
        const w=Math.max(110,this.el('.tLamp').offsetWidth)
        this.adjust({tilt:m.light.tilt+((pt.x-o.x)-(pt.y-o.y)*.45)/w,yaw:m.light.yaw-(pt.y-o.y)/w},false)
      }
      return true
    }
    const p=this.positions[k]
    if(m.mode==='write'){
      const point=this.edge(pt);this.penTo(point);this.ink.to(point)
      this.rub(this.erase?'rubber':'draw')
    }else if(m.mode==='turn'){
      const a=m.anchor!,arg=(p:Point)=>Math.atan2(p.y-a.y,p.x-a.x)
      let deg=s.angle+(arg(pt)-arg(o))/rad
      for(const angle of [Math.round(deg/90)*90,...this.desk.pieces.map(p=>p.angle)]){
        const diff=((angle-deg+5400+90)%180)-90
        if(Math.abs(diff)<1.9){deg+=diff;break}
      }
      Object.assign(p,at({...a,angle:deg-s.angle},s.x-a.x,s.y-a.y),{angle:deg%360})
      this.place(k)
    }else{
      const lift=e.pointerType==='touch'&&k==='loupe'?Math.max(0,51/this.desk.size-(o.y-s.y)):0
      p.x=clamp(s.x+pt.x-o.x,18,1722);p.y=clamp(s.y+pt.y-o.y-lift,18,982)
      this.place(k)
    }
    return true
  }
  up(e:PointerEvent){
    const m=this.motion
    if(!m||m.id!==e.pointerId)return false
    this.motion=undefined
    if(m.kind==='lamp'){
      this.world.inspect.lampHeld=false
      if(!m.moved)this.adjust({on:!m.light.on})
      else this.light.set({})
    }else{
      const k=m.kind
      this.objects[k].classList.remove('held')
      if(m.mode==='write')this.ink.finish(false)
      else{
        if(k==='pencil'&&!m.moved)this.pen(inverse(m.start,m.origin).x< -120)
        if(k==='ruler')this.snap()
        this.sound?.tool(k,true,this.desk.at(this.positions[k])>=0)
      }
      this.place(k)
    }
    this.buttons();this.commit();return true
  }
  cancel(){
    const m=this.motion
    if(!m)return
    this.motion=undefined
    if(m.kind==='lamp'){this.world.inspect.lampHeld=false;this.light.set(m.light,false);this.relight()}
    else{
      this.ink.finish(true)
      this.positions[m.kind]=m.start;this.objects[m.kind].classList.remove('held')
      this.place(m.kind)
    }
  }
  keyboard(e:KeyboardEvent){
    if(this.busy){if(e.key==='Escape')this.cancel();return true}
    if(e.ctrlKey&&e.code==='KeyZ'){this.action('kit-undo');return true}
    if(e.ctrlKey||e.altKey||e.metaKey||(e.target as HTMLElement).closest('input,textarea'))return false
    const command=({KeyG:'loupe',KeyP:'pencil',KeyE:'erase',KeyT:'ruler',KeyL:'lamp',KeyN:'notes'} as Record<string,string>)[e.code]
    if(command)return this.action('kit-'+command)
    const k=this.active
    if(!k)return false
    if(e.key==='Escape')return this.action('kit-park')
    if(e.code==='KeyR'&&k!=='lamp'){this.turn(e.shiftKey?-1:1);this.commit();return true}
    if(k==='pencil'&&this.writing&&e.code==='Space'&&!(e.target as HTMLElement).closest('button')){
      const q=this.edge(this.penPoint())
      this.ink.begin(this.desk.at(q),q,this.erase);this.ink.finish(false);this.buttons();this.commit();return true
    }
    if(!e.key.startsWith('Arrow'))return false
    const x=+(e.key==='ArrowRight')-+(e.key==='ArrowLeft'),y=+(e.key==='ArrowDown')-+(e.key==='ArrowUp')
    if(k==='lamp')this.adjust({tilt:this.light.pose.tilt+x*.06,yaw:this.light.pose.yaw-y*.06})
    else{
      const p=this.positions[k],step=e.shiftKey?mm/2:8
      const prev=this.edge(this.penPoint())
      p.x=clamp(p.x+step*x,-150,1890);p.y=clamp(p.y+step*y,-150,1150)
      if(k==='pencil'&&this.writing&&e.shiftKey&&this.ink.begin(this.desk.at(prev),prev,this.erase)){
        this.ink.to(this.edge(this.penPoint()));this.ink.finish(false);this.buttons()
      }
      this.place(k);this.commit()
    }
    return true
  }
}
