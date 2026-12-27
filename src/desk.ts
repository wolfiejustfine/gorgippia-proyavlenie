import './desk.css'
import {Instruments,kitMarkup,toolNav} from './instruments'
import type {makeWorld} from './world'
import {survey,notes} from './survey'
import {templates,tracing} from './evidence'
import type {Foley} from './sound'

type Point={x:number,y:number}
type Piece=Point & {id:number,angle:number,light:boolean}
type Lift={id:number,pointer:number,at:Point,original:Piece,spin:boolean,moved:boolean}
export type Material={name:string, width:number, height:number, x:number, y:number, angle:number, body:()=>string}
type Hooks={
  symbols?:string[],materials?:Material[],order?:number[],traceTargets?:number[],
  world:()=>Awaited<ReturnType<typeof makeWorld>>,choose:(i:number)=>void,save:()=>void,drop:(id:number)=>void,
  sound:()=>Foley|undefined,cancelWork:()=>void,frame:(scale:number,x:number,y:number)=>void
}
export const W=1740,H=1000
const sizes=[[182,182],[428,336],[338,352],[396,356.4],[432,335],[396,356.4],[412,388],[362,342]]
const names=['Образец','Опись','Книжка','План','Версии','Калька','Обмерный лист','Пометки']
const nums=['I','II','III','IV','V','IV','III','']
const symbols=['I','II','III','IV','V','IV⁺','III⁺','✎']
const homeAngles=[-6,-3,3,-2,2,-92,-2,3]
const positions=[[302,273],[685,260],[1100,252],[685,699],[241,699],[1110,693],[1512,259],[1522,697]]
const bound=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max))
const rad=(n:number)=>n*Math.PI/180
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const middle=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
const diff=(a:number,b:number)=>Math.abs((a-b+5400+180)%360-180)
const evt=(e:PointerEvent)=>({x:e.clientX,y:e.clientY})
const stroke=(d:string)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const control=(id:string,label:string,d:string)=>`<button data-case-act="${id}" title="${label}" aria-label="${label}">${stroke(d)}${id==='beside'?'<span>Рядом</span>':id==='light'?'<span>На просвет</span>':''}</button>`
const rail=[
  ['focus','Рассмотреть ближе','M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M10 7v6M7 10h6'],
  ['overview','Весь стол','M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'],
  ['beside','Положить рядом','M2 5h8v14H2zM14 5h8v14h-8z'],
  ['turn','Повернуть на четверть оборота','M19 11a8 8 0 1 0-1 6M15 8l5 4 2-6'],
  ['light','На просвет','M4 13l8-5 8 5-8 5zM3 17l9 5 9-5M12 2v3M5 5l2 2m12-2-2 2'],
  ['undo','Отменить раскладку','M9 5l-6 6 6 6M4 11h10q7 0 7 8'],
  ['deskHelp','Как работать за столом','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.85q-1 .4-1 2.15m0 3v.2'],
  ['tidy','Разложить все материалы','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z']
]
export const folderOf=(id:number)=>id===5?3:id===6?2:id
export class Desk{
  kit=new Instruments(this)
  pieces:Piece[]=[]
  selected=-1
  plane?:HTMLElement
  private lift?:Lift
  private contacts=new Map<number,Point>()
  private pairing=-1
  offset={x:0,y:0}
  private k=1
  private fit=1
  box=new DOMRect()
  private undo?:Piece[]
  private timer=0
  private lastTap={id:-1,t:0}
  constructor(public hooks:Hooks){
    window.addEventListener('resize',()=>{if(this.plane){this.cancel();this.measure();this.overview()}})
  }
  private dimensions(id:number){
    const sheet=this.hooks.materials?.[id]
    return sheet?[sheet.width,sheet.height]:sizes[id]
  }
  private home(id:number){
    const sheet=this.hooks.materials?.[id]
    return sheet?[sheet.x,sheet.y,sheet.angle]:[...positions[id],homeAngles[id]]
  }
  number(id:number){return (this.hooks.order?.indexOf(id)??id)+1}
  private name(id:number){return this.hooks.materials?.[id]?.name??names[id]}
  has(id:number){return this.pieces.some(p=>p.id===id)}
  piece(id:number){return this.pieces.find(p=>p.id===id)!}
  item(id:number){return this.plane!.querySelector<HTMLElement>('[data-item="'+id+'"]')!}
  private btn(id:string){return document.querySelector<HTMLButtonElement>('#mystery [data-case-act="'+id+'"]')!}
  private get traceTargets(){return this.hooks.traceTargets??[3]}
  get traceBase(){
    if(!this.has(5))return -1
    const sheet=this.piece(5)
    return this.traceTargets.find(i=>this.has(i)&&dist(this.piece(i),sheet)<.01&&diff(this.piece(i).angle,sheet.angle)<.01)??-1
  }
  get joined(){return this.traceBase!==-1}
  get size(){return this.k}
  get comparing(){return this.pairing>=0}
  held(id:number){return this.contacts.has(id)}
  get busy(){return this.kit.busy||!!this.lift||this.contacts.size>1}
  reset(){this.kit.reset();this.pieces=[];this.selected=-1;this.undo=undefined}
  restore(saved:Piece[]|undefined,seen:Set<number>){
    this.reset()
    if(Array.isArray(saved))for(const p of saved){
      if(!p||!Number.isInteger(p.id)||!(this.hooks.materials?this.hooks.materials[p.id]||p.id===7:sizes[p.id])||this.has(p.id))continue
      if(![p.x,p.y,p.angle].every(Number.isFinite))continue
      this.pieces.push({id:p.id,x:bound(p.x,70,W-70),y:bound(p.y,75,H-70),angle:p.angle%360,light:p.light===true})
    }
    for(const id of seen)if(!this.has(id))this.add(id)
    if(this.has(5)!==this.has(3))this.add(3)
    if(!this.hooks.materials&&this.has(6)!==this.has(2))this.add(2)
    this.selected=this.pieces.at(-1)?.id??-1
  }
  add(id:number){
    for(const j of id===3?[3,5]:id===2&&!this.hooks.materials?[2,6]:[id]){
      if(this.has(j))continue
      if(this.hooks.materials){
        const [x,y,angle]=this.home(j)
        this.pieces.push({id:j,x,y,angle,light:false});this.undo=undefined
        continue
      }
      const available=positions.map(([x,y],i)=>({x,y,score:Math.min(378,...this.pieces.map(p=>dist({x,y},p)))-(i===j?0:60)}))
      const {x,y}=available.sort((a,b)=>b.score-a.score)[0]
      this.pieces.push({id:j,x,y,angle:homeAngles[j],light:false})
      this.undo=undefined
    }
    this.selected=id===3?5:id
  }
  itemMarkup(id:number){
    const material=this.hooks.materials?.[id]
    return `<div class="dItem" data-item="${id}" style="width:${this.dimensions(id)[0]}px">
      <div class="dBody">${material?material.body():id===7?notes():id===6?survey():id===5?tracing():templates[id]()}</div>
      <div class="dGrip" title="Перетащить">${stroke('M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4')}<b>${material?this.number(id):this.hooks.symbols?.[id]??nums[id]}</b> ${this.name(id)}</div>
      <div class="dSpin" title="Повернуть за угол">${stroke(rail[3][2])}</div>
    </div>`
  }
  indexButton(i:number){
    return `<button data-case-act="pick${i}" aria-label="${this.name(i)}" title="${this.name(i)}">${this.hooks.materials?.[i]?this.number(i):this.hooks.symbols?.[i]??symbols[i]}</button>`
  }
  insert(id:number){
    if(this.has(id)||!this.plane)return
    this.add(id)
    this.plane.insertAdjacentHTML('beforeend',this.itemMarkup(id))
    const rack=this.plane.closest('.mDesk')!.querySelector('.dRack')!
    const after=Array.from(rack.children).find(b=>this.number(Number(b.getAttribute('data-case-act')!.slice(4)))>this.number(id))
    if(after)after.insertAdjacentHTML('beforebegin',this.indexButton(id))
    else rack.insertAdjacentHTML('beforeend',this.indexButton(id))
    this.kit.ink.mount()
    this.choose(id,true)
  }
  markup(){
    const items=this.pieces.map(({id})=>this.itemMarkup(id)).join('')
    const index=(this.hooks.order??[0,1,2,6,3,5,4,7]).filter(i=>this.has(i)).map(i=>this.indexButton(i)).join('')
    return `<div class="dField"><div class="dPlane">${items}${kitMarkup()}</div></div>${toolNav()}
      <div class="dRack" aria-label="На столе">${index}</div>
      <div class="dBar">${rail.map(([id,label,d])=>control(id,label,d)).join('')}</div>
      <div class="dNotice" role="status" hidden></div>`
  }
  mount(id:number){
    this.plane=document.querySelector<HTMLElement>('.dPlane')!
    this.measure()
    this.plane.parentElement!.onwheel=e=>{
      e.preventDefault()
      if(!this.busy)this.zoom({x:e.clientX,y:e.clientY},Math.exp(-bound(e.deltaY,-150,150)*.002))
    }
    this.choose(id,true)
    this.overview()
    if(innerWidth<660)this.frame([this.piece(this.selected)],this.pieces.length<3?74:36)
    else if(this.pieces.length<=2)this.frame(this.pieces,112)
    this.kit.mount()
  }
  unmount(){
    this.cancel();this.kit.close();this.plane=undefined;this.pairing=-1
    window.clearTimeout(this.timer)
  }
  private measure(){
    this.box=this.plane!.parentElement!.getBoundingClientRect()
    this.fit=Math.min(this.box.width/W,this.box.height/H)
  }
  private paint(p:Piece){
    const el=this.item(p.id)
    el.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-50%) rotate(${p.angle}deg)`
    el.dataset.x=String(p.x);el.dataset.y=String(p.y)
    this.shade(p)
    el.classList.toggle('dLight',p.light)
    el.classList.toggle('dActive',p.id===this.selected)
    el.style.zIndex=String(this.pieces.indexOf(p)+1)
    this.btn('pick'+p.id).setAttribute('aria-pressed',String(p.id===this.selected))
    this.kit.track()
  }
  shade(p:Piece){
    const el=this.item(p.id),light=this.kit.illumination(p)
    const a=rad(p.angle),dx=light.dx,dy=light.dy
    el.style.setProperty('--sx',(dx*Math.cos(a)+dy*Math.sin(a)).toFixed(3))
    el.style.setProperty('--sy',(dy*Math.cos(a)-dx*Math.sin(a)).toFixed(3))
    el.style.setProperty('--shade',String(.04+.21*(1-light.strength)))
    const v=this.onSheet(p.id,light.spot)
    el.style.setProperty('--pool-x','calc(50% + '+v.x+'px)')
    el.style.setProperty('--pool-y','calc(50% + '+v.y+'px)')
  }
  private refresh(){
    this.pieces.forEach(p=>this.paint(p))
    this.btn('undo').disabled=!this.undo
    this.btn('beside').disabled=this.pieces.length<2
    this.btn('light').setAttribute('aria-pressed',String(this.piece(this.selected).light))
    this.btn('beside').setAttribute('aria-pressed',String(this.comparing))
    this.plane!.classList.toggle('joined',this.joined)
    this.plane!.classList.toggle('pairing',this.comparing)
  }
  private front(id:number){
    const ids=id===this.traceBase?[id,5]:[id]
    for(const i of ids)this.pieces.push(...this.pieces.splice(this.pieces.findIndex(p=>p.id===i),1))
  }
  choose(id:number,force=false){
    if(this.comparing&&id!==this.pairing){
      this.beside(this.pairing,id);return
    }
    const change=id!==this.selected
    this.front(id);this.selected=id;this.refresh()
    if(change||force)this.hooks.choose(id)
    this.hooks.save()
  }
  private camera(scale:number,x:number,y:number){
    const r=this.box
    this.k=bound(scale,this.fit,Math.max(3,3.8*this.fit))
    const extra=Math.min(1,(this.k/this.fit-1)*1.5)
    const dx=Math.max(0,(W*this.k-r.width)/2)+r.width*.18*extra
    const dy=Math.max(0,(H*this.k-r.height)/2)+r.height*.09*extra
    this.offset={x:r.left+r.width/2-W*this.k/2+bound(x,-dx,dx),y:r.top+r.height/2-H*this.k/2+bound(y,-dy,dy)}
    this.kit.view()
    this.plane!.style.transform=`translate(${this.offset.x-r.x}px,${this.offset.y-r.y}px) scale(${this.k})`
    const z=this.k/this.fit
    this.hooks.frame(z,this.offset.x-z*(r.left+r.width/2-W*this.fit/2),this.offset.y-z*(r.top+r.height/2-H*this.fit/2))
  }
  // A camera move over the same sheets and the same wood plane. No tween
  // survives a pause. The visitor takes over with the normal bounded camera.
  compose(x:number,y:number,width:number,height:number){
    const k=Math.min(innerWidth*.93/width,innerHeight*.76/height)
    this.k=k;this.offset={x:innerWidth*.5-x*k,y:innerHeight*.468-y*k}
    this.plane!.style.transform=`translate(${this.offset.x}px,${this.offset.y}px) scale(${k})`
    const z=k/Math.min(innerWidth/W,innerHeight/H)
    this.hooks.frame(z,this.offset.x+(W*k-innerWidth*z)/2, this.offset.y+(H*k-innerHeight*z)/2)
  }
  position(id:number,x:number,y:number,angle:number){
    const p=this.piece(id)
    if(p.x===x&&p.y===y&&p.angle===angle)return
    Object.assign(p,{x,y,angle});this.paint(p)
    this.plane!.classList.toggle('joined',this.joined)
  }
  receive(id:number,other?:number){
    this.measure();this.choose(id,true)
    this.frame([this.piece(id),...(other===undefined?[]:[this.piece(other)])],50)
  }
  private overview(){this.camera(this.fit,0,0)}
  frame(group:Piece[],margin=32){
    const bounds=group.map(p=>{
      const [w,h]=this.dimensions(p.id),c=Math.abs(Math.cos(rad(p.angle))),s=Math.abs(Math.sin(rad(p.angle)))
      const a=(w*c+(h+28)*s)/2,b=((h+28)*c+w*s)/2
      return {x:p.x-a,y:p.y-b-16,r:p.x+a,b:p.y+b}
    })
    const l=Math.min(...bounds.map(b=>b.x)),r=Math.max(...bounds.map(b=>b.r)),t=Math.min(...bounds.map(b=>b.y)),b=Math.max(...bounds.map(b=>b.b))
    const k=Math.min(this.box.width/(r-l+margin*2),this.box.height/(b-t+margin*1.7))
    this.camera(k,(W-l-r)*k/2,(H-t-b)*k/2)
  }
  private focus(){this.frame([this.piece(this.selected)])}
  local(p:Point){return {x:(p.x-this.offset.x)/this.k,y:(p.y-this.offset.y)/this.k}}
  relative(id:number,x:number,y:number){
    return this.onSheet(id,this.local({x,y}))
  }
  onSheet(id:number,m:Point){
    const p=this.piece(id),a=rad(p.angle),dx=m.x-p.x,dy=m.y-p.y
    return {x:dx*Math.cos(a)+dy*Math.sin(a),y:dy*Math.cos(a)-dx*Math.sin(a)}
  }
  at(point:Point){
    for(let i=this.pieces.length-1;i>=0;i--){
      const id=this.pieces[i].id,{x,y}=this.onSheet(id,point)
      const [w,h]=this.dimensions(id)
      if(Math.abs(x)<w/2&&Math.abs(y)<h/2)return id
    }
    return -1
  }
  glassChange(id:number){this.kit.glass?.changed(id)}
  private zoom(at:Point,factor:number,to=at){
    const p=this.local(at),r=this.box,k=bound(this.k*factor,this.fit,Math.max(3,3.8*this.fit))
    this.camera(k,to.x-r.left-r.width/2+(W/2-p.x)*k,to.y-r.top-r.height/2+(H/2-p.y)*k)
  }
  notice(text:string,duration=3400){
    const el=document.querySelector<HTMLElement>('.dNotice')!
    el.textContent=text;el.hidden=!text
    window.clearTimeout(this.timer)
    if(duration)this.timer=window.setTimeout(()=>el.hidden=true,duration)
  }
  beside(a:number,b:number){
    this.pairing=-1;this.notice('')
    this.undo=this.pieces.map(p=>({...p}))
    const tall=this.box.width<this.box.height
    const base=this.traceBase
    const both=(a===5&&this.traceTargets.includes(b))||(b===5&&this.traceTargets.includes(a))
    const coupled=base>=0&&!both&&![a,b].every(i=>this.traceTargets.includes(i))
    const group=[a,b].map((id,i)=>{
      const p=this.piece(id)
      p.x=tall?W/2:i?1110:630;p.y=tall?(this.hooks.traceTargets?(i?770:230):(i?724:276)):H/2
      p.light=false
      if(!both)p.angle=0
      if(coupled&&(id===base||id===5)){
        const q=this.piece(id===base?5:base)
        q.x=p.x;q.y=p.y;q.angle=p.angle;this.front(base)
      }else this.front(id)
      return p
    })
    this.choose(b,true);this.frame(group);this.hooks.drop(b);this.hooks.sound()?.page()
  }
  private land(id:number){
    const p=this.piece(id)
    p.angle%=360
    if(this.has(5))for(const i of this.traceTargets){
      if((id!==5&&id!==i)||!this.has(i))continue
      const base=this.piece(i),film=this.piece(5)
      if(dist(base,film)<36&&diff(film.angle,base.angle)<9){
        film.x=base.x;film.y=base.y;film.angle=base.angle
        this.front(i);break
      }
    }
    this.refresh();this.hooks.drop(id);this.hooks.save()
  }
  moveTo(id:number,x:number,y:number,angle:number){
    this.undo=this.pieces.map(p=>({...p}))
    Object.assign(this.piece(id),{x,y,angle})
    this.choose(id,true);this.land(id)
  }
  action(a:string,target?:number){
    const id=this.selected,p=this.piece(id)
    if(this.kit.action(a))return true
    if(a.startsWith('pick')){
      const other=Number(a.slice(4)),compare=this.comparing
      this.choose(other)
      if(!compare){
        const r=this.item(other).getBoundingClientRect()
        if(innerWidth<660||r.x<this.box.left-10||r.right>this.box.right+10||r.y<this.box.top-15||r.bottom>this.box.bottom+10)this.focus()
      }
      return true
    }
    switch(a){
      case 'focus':this.focus();break
      case 'overview':this.overview();break
      case 'beside':
        this.pairing=this.comparing?-1:id
        if(this.comparing)this.overview()
        this.notice(this.comparing?'Выберите второй предмет или его номер':'',0);this.refresh();break
      case 'turn':case 'rotate':
        this.undo=this.pieces.map(p=>({...p}))
        p.angle+=90;this.land(id);this.hooks.sound()?.page();break
      case 'separate':case 'overlay':{
        const source=target??(this.joined?this.traceBase:3)
        if(!this.has(source)||!this.has(5))return false
        this.undo=this.pieces.map(p=>({...p}))
        const base=this.piece(source),film=this.piece(5)
        if(a==='overlay')Object.assign(film,{x:base.x,y:base.y,angle:base.angle,light:false})
        else if(this.hooks.traceTargets){
          const [x,y,angle]=this.home(5)
          Object.assign(film,{x,y,angle})
        }
        else Object.assign(film,{x:base.x>W/2?base.x-520:base.x+520,y:base.y,angle:base.angle+4})
        this.choose(5,true);this.land(5);this.focus();this.hooks.sound()?.page();break
      }
      case 'center':{
        this.undo=this.pieces.map(p=>({...p}))
        const base=this.piece(3),film=this.piece(5)
        film.x=base.x;film.y=base.y
        this.choose(5);this.land(5);this.focus();break
      }
      case 'light':
        this.undo=this.pieces.map(p=>({...p}))
        p.light=!p.light;this.refresh();this.hooks.save()
        this.notice(p.light?'На просвет · наложите на другой лист':'Обычный свет',1800);break
      case 'tidy':
        this.undo=this.pieces.map(p=>({...p}))
        this.pairing=-1
        for(const q of this.pieces){
          const [x,y,angle]=this.home(q.id)
          Object.assign(q,{x,y,angle,light:false})
        }
        this.overview();this.refresh();this.hooks.drop(id);this.hooks.save();this.kit.track()
        this.notice(this.hooks.materials||this.hooks.symbols?'':'Разложено по номерам · можно отменить');this.hooks.sound()?.page();break
      case 'undo':
        if(this.undo){
          this.pieces=this.undo;this.undo=undefined
          this.pairing=-1;this.refresh();this.overview();this.hooks.drop(this.selected);this.hooks.save();this.notice('')
        }break
      default:return false
    }
    return true
  }
  down(e:PointerEvent,work:boolean){
    const el=e.target as HTMLElement,field=el.closest<HTMLElement>('.dField')
    if(e.button!==0)return false
    if(this.kit.busy&&!this.contacts.size)return true
    if(!field){
      if(el.closest('.tLamp')&&this.kit.down(e))return true
      return false
    }
    const item=el.closest<HTMLElement>('.dItem'),id=item?Number(item.dataset.item):-1
    const at=evt(e)
    if(this.contacts.size){
      this.hooks.cancelWork();this.kit.cancel();this.lower(true)
      field.setPointerCapture(e.pointerId);this.contacts.set(e.pointerId,at)
      return true
    }
    if(this.comparing){
      if(id<0||id===this.pairing)this.action('beside')
      else this.choose(id)
      field.setPointerCapture(e.pointerId);return true
    }
    if(this.kit.down(e)){
      this.contacts.set(e.pointerId,at);field.setPointerCapture(e.pointerId);return true
    }
    if(id>=0){this.notice('');this.choose(id)}
    if(el.closest('button:not(:disabled),input'))return false
    this.contacts.set(e.pointerId,at)
    if(work&&e.isPrimary)return false
    field.setPointerCapture(e.pointerId)
    if(id>=0)this.lift={id,pointer:e.pointerId,at,original:{...this.piece(id)},spin:!!el.closest('.dSpin'),moved:false}
    return true
  }
  move(e:PointerEvent,working:boolean){
    if(this.kit.move(e))return true
    const prev=this.contacts.get(e.pointerId)
    if(!prev)return false
    const at=evt(e)
    this.contacts.set(e.pointerId,at)
    if(this.contacts.size===2){
      const other=Array.from(this.contacts).find(([id])=>id!==e.pointerId)![1]
      this.zoom(middle(prev,other),dist(at,other)/Math.max(1,dist(prev,other)),middle(at,other))
      return true
    }
    const l=this.lift
    if(!l){
      if(working)return false
      this.zoom(prev,1,at);return true
    }
    if(e.pointerId!==l.pointer)return true
    if(!l.moved){
      if(dist(at,l.at)<4)return true
      this.undo=this.pieces.map(p=>({...p}))
      this.item(l.id).classList.add('lifting')
      this.hooks.sound()?.handle([2,4].includes(l.id),false)
      l.moved=true
    }
    const p=this.piece(l.id),o=l.original
    if(l.spin){
      const arg=(m:Point)=>Math.atan2(m.y-o.y,m.x-o.x)
      p.angle=o.angle+(arg(this.local(at))-arg(this.local(l.at)))*180/Math.PI
      const step=90*Math.round(p.angle/90)
      if(Math.abs(p.angle-step)<3)p.angle=step
    }else{
      p.x=bound(o.x+(at.x-l.at.x)/this.k,78,W-78)
      p.y=bound(o.y+(at.y-l.at.y)/this.k,85,H-80)
    }
    this.paint(p)
    if(l.id===5||this.traceTargets.includes(l.id))this.plane!.classList.toggle('joined',this.joined)
    if(!this.hooks.materials&&l.id===0&&this.has(1))this.overRow()
    return true
  }
  overRow(){
    const sample=this.item(0).getBoundingClientRect()
    const {x,y}=this.relative(1,sample.left+sample.width/2,sample.top+sample.height/2)
    const sheet=this.item(1).querySelector<HTMLElement>('.mDust')!
    let row=-1
    sheet.querySelectorAll<HTMLButtonElement>('.mList button').forEach((el,i)=>{
      const hit=Math.abs(x)<sheet.clientWidth/2&&Math.abs(y+sheet.clientHeight/2-el.offsetTop-el.offsetHeight/2)<el.offsetHeight/2
      el.classList.toggle('aim',hit&&!!this.lift)
      if(hit)row=i
    })
    return row
  }
  up(e:PointerEvent){
    this.contacts.delete(e.pointerId)
    if(this.kit.up(e))return true
    const l=this.lift
    if(!l||l.pointer!==e.pointerId)return false
    this.lower(false)
    if(!l.moved){
      if(l.spin)this.action('turn')
      else{
        const t=performance.now()
        if(this.lastTap.id===l.id&&t-this.lastTap.t<370)this.focus()
        this.lastTap={id:l.id,t}
      }
    }
    return true
  }
  private lower(cancel:boolean){
    const l=this.lift
    this.lift=undefined
    if(!l?.moved)return
    this.item(l.id).classList.remove('lifting')
    if(cancel){Object.assign(this.piece(l.id),l.original);this.refresh()}
    else {this.land(l.id);this.hooks.sound()?.handle([2,4].includes(l.id),true)}
    if(!this.hooks.materials&&l.id===0&&this.has(1))this.overRow()
  }
  cancel(){this.kit.cancel();this.lower(true);this.contacts.clear()}
  nudge(dx:number,dy:number){
    const p=this.piece(this.selected)
    p.x=bound(p.x+dx*12,78,W-78);p.y=bound(p.y+dy*12,85,H-80);this.land(p.id)
  }
}
