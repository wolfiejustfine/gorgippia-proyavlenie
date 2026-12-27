import './stone.css'
import {Desk,W,H} from './desk'
import type {makeWorld} from './world'
import type {Foley} from './sound'
import type {LightPose} from './lampLight'
import {icons} from './content'
import {btn,help,next} from './streetCase'
import {album,check,clamp,comparison,fresh,hallView,hints,intro,notebook,order,pages,place,read,sheets,sources} from './stoneCase'

type World=Awaited<ReturnType<typeof makeWorld>>
type Host={refresh:()=>void,modal:(html:string)=>void,home:()=>void,sound:()=>Foley|undefined}
type View='folder'|'desk'|'album'|'result'|'notes'|'hall'
type Gesture={id:number,x:number,y:number,kind:string,start:number,target:HTMLElement}
const root=document.querySelector<HTMLElement>('#mystery')!
const stage=document.getElementById('stage')!
const launch=document.querySelector<HTMLButtonElement>('#stoneStart')!
const get=<E extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<E>(s)!
const storage='gorgippia.stone.v1'
const available=new Set(order.slice(0,-1))
const last=(a:string)=>Number(a.slice(-1))
const act=(id:string)=>get<HTMLButtonElement>('[data-case-act="'+id+'"]')

export class Stone {
  private view?:View
  private s=fresh()
  private desk=new Desk({
    world:()=>this.world,choose:id=>this.controls(id),save:()=>this.save(),
    drop:()=>this.controls(this.desk.selected),sound:()=>this.audio,
    cancelWork:()=>this.cancelGesture(),frame:(z,x,y)=>this.world.frameTable(z,x,y),
    materials:sheets(this.s),order,traceTargets:[1,3]
  })
  private persistent=true
  private lid=false
  private prior?:{lamp:LightPose,changed?:()=>void}
  private light?:LightPose
  private drag?:Gesture
  private previous:View='desk'
  private side=false
  private slot=0
  private tip=''
  private before?:ReturnType<Stone['snapshot']>
  get albumPage(){return {done:this.s.done,opened:this.s.opened,note:this.s.note}}
  get active(){return !!this.view}
  get moving(){return this.active&&(this.world.archive.moving||this.world.settling)}
  private get audio(){return this.host.sound()}
  constructor(private world:World,private host:Host,private sample=false){
    const original=world.light.pose
    if(!this.sample){
      try{
        const data=JSON.parse(localStorage.getItem(storage)||'{}')??{}
        Object.assign(this.s,read(data.state??{}))
        if(this.s.opened){
          const pieces=Array.isArray(data.pieces)?data.pieces.filter((p?:{id:number})=>p&&(available.has(p.id)||p.id===7)):undefined
          this.desk.restore(pieces,available)
          this.desk.kit.restore(data.kit)
          if(this.desk.has(data.selected))this.desk.selected=data.selected
          this.light=world.light.pose
          this.side=!!data.side
        }
      }catch{this.persistent=false}
      world.light.set(original,false)
      this.cover()
      launch.onclick=()=>this.start()
      launch.disabled=launch.hidden=false
    }
    root.addEventListener('click',e=>{
      if(!this.active)return
      const b=(e.target as Element).closest<HTMLButtonElement>('[data-case-act]')
      if(!b||b.disabled||!root.contains(b))return
      const a=b.dataset.caseAct!
      if(e.detail&&(b.dataset.kHandle||b.classList.contains('sToken')))return
      this.action(a)
    })
    root.addEventListener('pointerdown',e=>{if(this.active)this.down(e)})
    root.addEventListener('pointermove',e=>{if(this.active)this.move(e)})
    root.addEventListener('pointerup',e=>{if(this.active)this.up(e)})
    root.addEventListener('pointercancel',()=>{if(this.active)this.cancel()})
    root.addEventListener('lostpointercapture',e=>{
      if(this.active&&(this.drag?.id===e.pointerId||this.desk.held(e.pointerId)||this.desk.kit.busy))this.cancel()
    })
    root.addEventListener('input',e=>{
      if(this.view==='notes'&&e.target instanceof HTMLTextAreaElement){this.s.note=e.target.value;this.save()}
    })
    window.addEventListener('blur',()=>{if(this.active)this.cancel()})
  }
  private cover(){
    if(this.sample)return
    launch.title=this.s.done?'Юбилейный альбом · Последний камень':this.s.opened?'Продолжить расследование':'Коробка III · 1997–2006'
  }
  rehearsal(folder=false){
    if(!this.sample)throw Error('Use an isolated demonstration case')
    this.close()
    this.prior={lamp:this.world.light.pose,changed:this.world.light.changed}
    this.world.light.changed=undefined
    this.desk.reset();this.before=undefined;this.side=false;this.slot=0
    Object.assign(this.s,fresh())
    this.go(folder?'folder':'desk')
    return {desk:this.desk,state:this.s}
  }
  private save(){
    if(this.sample)return
    if(!this.active)return
    try{localStorage.setItem(storage,JSON.stringify({
      state:this.s,pieces:this.desk.pieces,kit:this.desk.kit.save(),selected:this.desk.selected,side:this.side
    }))}catch{this.persistent=false}
  }
  start(){
    if(this.active)return
    this.audio?.unlock()
    this.prior={lamp:this.world.light.pose,changed:this.world.light.changed}
    if(this.light)this.world.light.set(this.light,false)
    this.world.light.changed=()=>this.save()
    this.go(this.s.done?'result':this.s.opened?'desk':'folder')
  }
  close(){
    if(!this.active)return
    this.cancel();this.desk.unmount();this.world.desktop(false)
    this.world.archive.reset();this.world.inspect.clear()
    this.light=this.world.light.pose
    this.world.light.changed=this.prior?.changed
    if(this.prior)this.world.light.set(this.prior.lamp,false)
    root.hidden=true;root.innerHTML='';root.className=''
    root.setAttribute('aria-label','Тайна золотого листа')
    this.view=undefined;delete stage.dataset.mystery;delete stage.dataset.stone
    this.cover()
  }
  reset(){
    this.cancel();this.desk.unmount();this.desk.reset()
    Object.assign(this.s,fresh())
    this.side=false;this.slot=0;this.before=undefined;this.tip=''
    this.go('folder');this.save()
  }
  private go(v:View){
    const old=this.view
    this.cancel()
    if(old==='desk')this.desk.unmount()
    const {archive,inspect}=this.world
    this.view=v;stage.dataset.stone=v;stage.dataset.mystery='stone'
    this.world.desktop(false);inspect.clear()
    if(v==='folder'){archive.show(2,true);this.lid=false}
    else archive.reset()
    const here=v==='desk',entrance=v==='folder',book=v==='album'||v==='result'
    const extra=v==='notes'||v==='hall'
    if(extra)this.previous=old??'desk'
    if(here){
      if(!this.s.opened){
        this.s.opened=true
        for(const id of available)this.desk.add(id)
        this.desk.selected=1
      }
      this.world.desktop(true,true)
    }
    if(v==='album')this.slot=this.firstBlank()
    root.className='sCase kCase '+(here?'mDesk':entrance?'mRoom':'mTable')
    root.setAttribute('aria-label','Последний камень · Анапский археологический музей')
    root.hidden=false
    const exit=here||entrance?'home':extra?'return':'desk'
    const left=btn(exit,icons.prev+(here||entrance?'В кабинет':extra?'Назад':'На стол'))
    const items=entrance?btn('letter','Письмо'):here?
      btn('letter','Письмо','sLetterLink')+btn('notes','Блокнот')+btn('album',icons.gallery+' Альбом'):
      book?btn('notes','Блокнот')+btn('toSecond','II<span> · Два Неокла</span>','chapterNav')+btn('toFourth','IV<span> · Тайна золотого листа</span>','chapterNav'):''
    root.innerHTML=`<div class="mNav">${left+items}</div><div class="mView" tabindex="-1">${this.body(v)}</div>`
    get('.mView').focus({preventScroll:true})
    if(here)this.desk.mount(this.desk.selected)
    if(v==='notes')get<HTMLTextAreaElement>('textarea').value=this.s.note
    if(v==='album')this.updateBook()
    if(!entrance)this.audio?.page()
    this.host.refresh()
  }
  private body(v:View){
    switch(v){
      case 'folder':return `<div class="mSurface" data-k-handle="folder"></div><div class="mFoot">
        <small class="mTag">Анапский археологический музей  ·  III  ·  1997 — 2006</small><h2>Последний камень</h2>
        <div class="mRow">${next('pull','Поднять крышку')}</div></div>`
      case 'desk':return this.desk.markup()+`<div class="dFoot"><div class="dText"><strong></strong><div class="mQuestion"></div></div><div class="mTools"></div><div class="mEnd">${btn('hint','Подсказка','mLink')}</div></div>`
      case 'album':return album(this.s,this.side,this.slot)
      case 'result':return album(this.s,false,0,true)
      case 'notes':return notebook(this.persistent)
      case 'hall':return hallView()
    }
  }
  private controls(id:number){
    const s=this.s,d=this.desk
    get('.dText strong').textContent='III · '+(id===7?'Лист для пометок':d.hooks.materials![id].name)
    get('.mQuestion').textContent=[
      'Даты юбилейного альбома',s.verso?'Оборот отпечатка':'Анапа · Горгиппия',pages[s.page],
      s.envelope?'Снимок с выставки':'Материалы к альбому','Музей им. Е. Д. Фелицына',
      d.joined?'На снимке':'Лист для зарисовок','Редакторская правка','',''
    ][id]
    const tools=get('.mTools')
    switch(id){
      case 0:
        tools.innerHTML=btn('pin2','К книге')+btn('pin1','К фото')+btn('collect','Собрать','mLink')+btn('albumDates','Даты','mLink');break
      case 1:
        tools.innerHTML=btn('verso',s.verso?'Лицо':'Оборот')+btn('attach',s.mark===2?'Снять дату':'Закладка')+btn('draft','Подпись','mLink')+btn('trace1','Калька','mLink');break
      case 2:
        tools.innerHTML=(s.page===0?btn('openBook','Открыть книгу'):
          btn('priorPage',icons.prev)+btn('turnPage',icons.next))+
          (s.page===4?btn('mark',s.mark?'Вложить':'Вынуть'):btn('tab','Закладка'))+
          btn('bio','Справка','mLink')+btn('sources','Источники','mLink')
        if(s.page){
          act('priorPage').setAttribute('aria-label','Предыдущий лист')
          tools.querySelector('[data-case-act=turnPage]')!.setAttribute('aria-label',s.page===4?'Закрыть книгу':'Следующий лист')
        }
        break
      case 3:
        tools.innerHTML=btn('sleeve',s.envelope?'В конверт':'Открыть')+
          (s.envelope?btn('hall','Роспись')+btn('trace3','Калька','mLink')+btn('compare','С книгой','mLink'):'')
        break
      case 4:tools.innerHTML=btn('byline','С очерком')+btn('sources','Источники','mLink');break
      case 5:
        tools.innerHTML=btn('trace1','Двор')+btn('trace3','Роспись')+(d.joined?btn('remove','Снять'):'')+btn('pencil','Карандаш','mLink');break
      case 6:tools.innerHTML=btn('pencil','Карандаш')+btn('draft','Со снимком')+btn('letter','Письмо','mLink');break
      case 7:tools.innerHTML=btn('pencil','Карандаш');break
    }
  }
  private refresh(...ids:number[]){
    const d=this.desk,focus=(document.activeElement as HTMLElement)?.dataset.caseAct
    // Keep the graphite canvases on the draft, tracing paper and notes intact.
    for(const i of ids){
      if(i>3)continue
      d.item(i).querySelector<HTMLElement>('.dBody')!.innerHTML=d.hooks.materials![i].body()
      d.glassChange(i)
    }
    this.controls(d.selected);d.kit.track();this.audio?.page();this.save()
    if(focus)act(focus)?.focus({preventScroll:true})
  }
  private leaf(page:number,focus=false){
    this.s.page=page
    this.refresh(2)
    if(focus)this.desk.action('focus')
  }
  private mark(value:number){
    this.s.mark=value
    this.refresh(1,2)
  }
  private pin(i:number,id:number){
    this.s.band=i
    this.s.pins[i]=id
    this.refresh(0,1,2,3)
    const d=this.desk
    d.choose(id,true)
    if(innerWidth<660||d.size>Math.min(d.box.width/W,d.box.height/H)*1.1)d.action('focus')
  }
  private cycle(i:number){
    this.remember()
    const s=this.s
    s.band=i
    place(s,i,s.slots[i]===3?-1:s.slots[i]+1)
    s.done=false
    this.refresh(0,1,2,3)
  }
  private firstBlank(){return Math.max(0,this.s.slots.indexOf(-1))}
  private snapshot(){
    const {slots,picks,photo,done}=this.s
    return {slots:[...slots],picks:[...picks],photo,done,side:this.side,slot:this.slot}
  }
  private remember(){this.before=this.snapshot()}
  private updateBook(){
    act('undoChoice').disabled=!this.before
    if(!this.side)this.desk.kit.ink.replay(6,get<HTMLCanvasElement>('.kProof canvas'))
  }
  private redraw(msg='',focus?:string){
    const view=get('.mView')
    view.innerHTML=this.body('album')
    this.updateBook()
    get('.sResponse').textContent=msg
    if(focus)act(focus)?.focus({preventScroll:true})
  }
  private changed(focus:string){
    this.s.done=false;this.redraw('',focus);this.save();this.audio?.step()
  }
  private place(i:number,slot=this.slot){
    this.remember();place(this.s,slot,i);this.slot=this.firstBlank()
    this.changed('slot'+this.slot)
  }
  private check(){
    const issue=check(this.s)
    if(issue){
      this.side=issue.back;this.slot=issue.slot
      const rejected=issue.returnPhoto?this.s.photo:-1
      if(issue.returnPhoto){this.remember();this.s.photo=-1;this.s.done=false}
      this.redraw(issue.text,'check')
      if(rejected>=0){
        // The rejected photograph goes back beside the source, without losing the other entries.
        get('.kFrame').innerHTML=comparison(rejected)
      }
      this.save()
      get('.sResponse').scrollIntoView({block:'nearest'});return
    }
    this.s.done=true;this.before=undefined;this.save();this.go('result')
  }
  private ask(){
    this.tip=this.tip===hints[0]?hints[1]:hints[0]
    if(this.view==='desk')this.desk.notice(this.tip,8400)
    else {get('.sResponse').textContent=this.tip;get('.sResponse').scrollIntoView({block:'nearest'})}
  }
  private action(a:string){
    const d=this.desk,s=this.s
    if(this.view==='desk'&&(d.busy||this.drag||d.action(a)))return
    const n=last(a)
    if(a.startsWith('trace')){
      if(n===3&&!s.envelope){s.envelope=true;this.refresh(3)}
      if(n===1&&s.verso){s.verso=false;this.refresh(1)}
      d.action('overlay',n);return
    }
    if(a.startsWith('band')){this.cycle(n);return}
    if(a.startsWith('unpin')){this.pin(n,0);return}
    if(a.startsWith('pin')){this.pin(s.band,n);return}
    if(a.startsWith('token')){this.place(n);return}
    if(a.startsWith('slot')){
      this.slot=n
      root.querySelectorAll<HTMLElement>('.sSlot').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.caseAct===a)))
      return
    }
    if(a.startsWith('photo')||a.startsWith('pickRole')){
      this.remember()
      if(a.startsWith('photo'))s.photo=s.photo===n?-1:n
      else {const i=Number(a.at(-2));s.picks[i]=s.picks[i]===n?-1:n}
      this.changed(a);return
    }
    switch(a){
      case 'home':this.host.home();return
      case 'toSecond':this.host.home();document.getElementById('neoklStart')!.click();return
      case 'toFourth':case 'nextCase':this.host.home();document.getElementById('goldStart')!.click();return
      case 'letter':this.host.modal(intro);return
      case 'deskHelp':this.host.modal(help.replace('есть калька','есть черновик, калька').replace('<p>G —','<p>Нажатие на полоску меняет дату. Её можно перенести на книгу или снимок. В альбоме выберите поле и дату либо перетащите дату. Любую подпись можно изменить.</p><p>G —'));return
      case 'sources':this.host.modal(sources);return
      case 'hint':this.ask();return
      case 'reset':this.host.modal('<h2 id="dialogTitle">Начать заново?</h2><p>Убрать со стола материалы, заметки и страницу «Последний камень»? Остальные расследования сохранятся.</p><button data-new-stone>Начать заново</button><button data-close>Отмена</button>');return
      case 'return':this.go(this.previous);return
      case 'paper':this.go('desk');d.action('kit-notes');return
      case 'pull':this.world.archive.pull(this.lid?'file':'cap',1,true);this.audio?.step();return
      case 'verso':s.verso=!s.verso;this.refresh(1);return
      case 'openBook':this.leaf(1,true);return
      case 'turnPage':case 'priorPage':this.leaf((s.page+(a==='turnPage'?1:4))%5);return
      case 'tab':this.leaf(4,true);return
      case 'mark':this.mark(s.mark?0:1);return
      case 'attach':this.mark(s.mark===2?1:2);return
      case 'sleeve':s.envelope=!s.envelope;this.refresh(3);return
      case 'draft':d.beside(1,6);return
      case 'bio':d.beside(2,4);return
      case 'byline':this.leaf(2);d.beside(4,2);return
      case 'compare':this.leaf(4);d.beside(3,2);return
      case 'collect':s.pins.fill(0);this.refresh(0,1,2,3);return
      case 'remove':{
        const id=d.traceBase
        if(id>=0){d.action('separate');d.choose(id,true);d.action('focus')}
        return
      }
      case 'pencil':d.action('kit-pencil');return
      case 'edit':case 'albumDates':this.side=false;this.go('album');return
      case 'album':this.go(s.done?'result':'album');return
      case 'side':this.side=!this.side;this.slot=this.firstBlank();this.redraw('','side');this.audio?.page();this.save();get('.mView').scrollTop=0;return
      case 'check':this.check();return
      case 'undoChoice':
        if(this.before){
          const {slots,picks,photo,done,side,slot}=this.before
          Object.assign(this.s,{slots,picks,photo,done})
          this.before=undefined;this.slot=slot;this.side=side
          this.redraw();this.save()
        }return
      case 'desk':case 'notes':case 'hall':this.go(a);return
    }
  }
  private down(e:PointerEvent){
    if(this.drag)return
    if(this.view==='desk'&&this.desk.down(e,false))return
    if(!e.isPrimary||e.button!==0)return
    const target=(e.target as Element).closest<HTMLElement>('[data-k-handle],.sToken')
    if(!target)return
    const {clientX:x,clientY:y}=e,archive=this.world.archive
    let kind=target.dataset.kHandle||target.dataset.caseAct!
    if(kind==='folder'){
      if(!archive.grab(x,y))return
      kind=archive.handle
    }
    const start=kind==='mark'?+!!this.s.mark:kind==='sleeve'?+this.s.envelope:archive.progress
    this.drag={id:e.pointerId,x,y,kind,start,target}
    target.setPointerCapture(e.pointerId)
  }
  private amount(g:Gesture,x:number,y:number){
    const d=this.desk
    if(g.kind==='mark'){
      const to=d.relative(2,x,y),from=d.relative(2,g.x,g.y)
      const dx=to.x-from.x,dy=to.y-from.y
      return clamp(g.start+(Math.abs(dy)>Math.abs(dx)?dy:dx)/216)
    }
    if(g.kind==='sleeve')return clamp(g.start+(d.relative(3,x,y).y-d.relative(3,g.x,g.y).y)/200)
    return clamp(g.start+(g.y-y)/Math.max(92,Math.min(innerHeight*.225,innerWidth*.35)))
  }
  private raise(g:Gesture,t:number,moving:boolean){
    const el=g.kind==='mark'?g.target:get('.kPacket')
    el.classList.toggle('kHeld',moving);el.style.setProperty('--lift',String(t))
  }
  private move(e:PointerEvent){
    if(this.view==='desk'&&this.desk.move(e,false))return
    const g=this.drag
    if(!g||g.id!==e.pointerId)return
    const {clientX:x,clientY:y}=e
    const {kind,target}=g,t=this.amount(g,x,y)
    if(kind==='cap'||kind==='file')this.world.archive.pull(kind,t)
    else if(kind==='mark'||kind==='sleeve')this.raise(g,t,true)
    else if(kind.startsWith('band')){
      const d=this.desk,id=d.selected,from=d.relative(id,g.x,g.y),to=d.relative(id,x,y)
      target.classList.add('kHeld')
      target.style.transform=`translate(${to.x-from.x}px,${to.y-from.y}px)`
    }else{
      target.classList.add('sCarry')
      target.style.transform=`translate(${x-g.x}px,${y-g.y}px) rotate(-5deg)`
      root.querySelectorAll<HTMLElement>('.sSlot').forEach(el=>{
        const r=el.getBoundingClientRect()
        el.classList.toggle('sAim',x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)
      })
    }
  }
  private up(e:PointerEvent){
    if(this.view==='desk'&&this.desk.up(e))return
    const g=this.drag
    if(!g||g.id!==e.pointerId)return
    this.drag=undefined
    const {kind}=g,x=e.clientX,y=e.clientY
    const tap=Math.hypot(x-g.x,y-g.y)<9
    const t=this.amount(g,x,y)
    if(kind==='cap'||kind==='file'){
      this.world.archive.pull(kind,tap?1:t,true);this.audio?.step()
    }else if(kind==='mark'){
      const over=this.desk.at(this.desk.local({x,y}))
      this.mark(tap?+!g.start:over===1?2:+(t>.5))
    }else if(kind==='sleeve'){
      this.s.envelope=tap?!g.start:t>.5;this.refresh(3)
    }else if(kind.startsWith('band')){
      const id=this.desk.at(this.desk.local({x,y}))
      if(tap)this.cycle(last(kind))
      else if(id>=0&&id<=3)this.pin(last(kind),id)
      else {g.target.classList.remove('kHeld');g.target.style.transform=''}
    }else{
      const to=get('.sSlot.sAim')
      if(tap||to)this.place(last(kind),tap?this.slot:last(to.dataset.caseAct!))
      else this.redraw()
    }
  }
  private cancelGesture(){
    const g=this.drag;this.drag=undefined
    if(!g)return
    const {kind,target}=g
    if(kind==='cap'||kind==='file')this.world.archive.pull(kind,g.start,true)
    else if(kind==='mark'||kind==='sleeve')this.raise(g,g.start,false)
    else if(kind.startsWith('band')){target.classList.remove('kHeld');target.style.transform=''}
    else this.redraw()
  }
  private cancel(){this.desk.cancel();this.cancelGesture()}
  keyboard(e:KeyboardEvent){
    const key=e.key,el=e.target as HTMLElement
    if(el.closest('textarea,input')&&key!=='Escape')return
    if(this.drag){if(key==='Escape')this.cancelGesture();e.preventDefault();return}
    if(this.view==='desk'&&this.desk.kit.keyboard(e)){e.preventDefault();return}
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(key==='Escape'){
      if(this.view==='desk'&&this.desk.comparing)this.desk.action('beside')
      else if(this.view==='folder'||this.view==='desk')this.host.home()
      else this.go(this.view==='notes'||this.view==='hall'?this.previous:'desk')
    }else if(e.code==='KeyM')document.getElementById('sound')!.click()
    else if(key==='Enter'&&!el.closest('button'))get<HTMLButtonElement>('.mNext')?.click()
    else if(this.view==='desk'&&key.startsWith('Arrow'))this.desk.nudge(Number(key==='ArrowRight')-Number(key==='ArrowLeft'),Number(key==='ArrowDown')-Number(key==='ArrowUp'))
    else if(this.view==='desk'&&/^[1-8]$/.test(key)&&this.desk.has(order[Number(key)-1]))this.action('pick'+order[Number(key)-1])
    else if(this.view==='desk'&&['+','=','-','0','r','R'].includes(key))this.action(key==='0'||key==='-'?'overview':key.toLowerCase()==='r'?'turn':'focus')
    else if(this.view==='desk'&&this.desk.selected===2&&(key==='PageUp'||key==='PageDown'))this.action(key==='PageUp'?'priorPage':'turnPage')
    else if(this.view==='album'&&!this.side&&/^[1-4]$/.test(key))this.place(Number(key)-1)
    else return
    e.preventDefault()
  }
  tick(reduced:boolean){
    root.classList.toggle('still',reduced)
    const a=this.world.archive
    if(this.view==='folder'&&!this.drag){
      if(a.raised&&!this.lid){this.lid=true;act('pull').innerHTML='Вынуть папку '+icons.arrow}
      if(a.taken)this.go('desk')
    }else if(this.view==='desk')this.desk.kit.tick()
  }
}
