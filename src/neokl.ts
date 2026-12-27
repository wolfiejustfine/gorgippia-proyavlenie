import './neokl.css'
import {Desk} from './desk'
import type {makeWorld} from './world'
import type {Foley} from './sound'
import type {LightPose} from './lampLight'
import {icons} from './content'
import {btn,help,next} from './streetCase'
import {album,check,clamp,file,fresh,hallView,hints,intro,letters,mount,notebook,order,place,prints,read,sheets,sources} from './neoklCase'

type World=Awaited<ReturnType<typeof makeWorld>>
type Host={refresh:()=>void,modal:(html:string)=>void,home:()=>void,sound:()=>Foley|undefined}
type View='folder'|'desk'|'album'|'result'|'notes'|'hall'
type Gesture={id:number,x:number,y:number,kind:string,start:number,target:HTMLElement}
const root=document.querySelector<HTMLElement>('#mystery')!
const stage=document.getElementById('stage')!
const launch=document.querySelector<HTMLButtonElement>('#neoklStart')!
const get=<E extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<E>(s)!
const storage='gorgippia.neokl.v1'
const available=new Set([1,3,2,4,0,5])
const last=(a:string)=>Number(a.slice(-1))
const act=(id:string)=>get<HTMLButtonElement>('[data-case-act="'+id+'"]')

export class Neokl {
  private view?:View
  private s=fresh()
  private desk=new Desk({
    world:()=>this.world,choose:id=>this.controls(id),save:()=>this.save(),
    drop:()=>this.controls(this.desk.selected),sound:()=>this.audio,
    cancelWork:()=>this.cancelGesture(),frame:(z,x,y)=>this.world.frameTable(z,x,y),
    materials:sheets(this.s),order,traceTargets:prints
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
  private before?:ReturnType<Neokl['snapshot']>
  get albumPage(){return {done:this.s.done,opened:this.s.opened,note:this.s.note,reading:this.s.reading,prior:this.s.prior}}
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
      if(e.detail&&(b.dataset.nHandle||b.classList.contains('sToken')))return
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
    launch.title=this.s.done?'Юбилейный альбом · Два Неокла':this.s.opened?'Продолжить расследование':'Коробка II · 1987–1996'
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
    this.view=undefined;delete stage.dataset.mystery;delete stage.dataset.neokl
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
    this.view=v;stage.dataset.neokl=v;stage.dataset.mystery='neokl'
    this.world.desktop(false);inspect.clear()
    if(v==='folder'){archive.show(1,true);this.lid=false}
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
    root.className='sCase nCase '+(here?'mDesk':entrance?'mRoom':'mTable')
    root.setAttribute('aria-label','Два Неокла · Анапский археологический музей')
    root.hidden=false
    const exit=here||entrance?'home':extra?'return':'desk'
    const left=btn(exit,icons.prev+(here||entrance?'В кабинет':extra?'Назад':'На стол'))
    const items=entrance?btn('letter','Письмо'):here?
      btn('letter','Письмо','sLetterLink')+btn('notes','Блокнот')+btn('album',icons.gallery+' Альбом'):
      book?btn('notes','Блокнот')+btn('toFirst','I<span> · Улица под ногами</span>','chapterNav')+btn('toThird','III<span> · Последний камень</span>'+icons.next,'chapterNav'):''
    root.innerHTML=`<div class="mNav">${left+items}</div><div class="mView" tabindex="-1">${this.body(v)}</div>`
    if(book){
      act('toFirst').setAttribute('aria-label','I · Улица под ногами')
      act('toThird').setAttribute('aria-label','III · Последний камень')
    }
    get('.mView').focus({preventScroll:true})
    if(here)this.desk.mount(this.desk.selected)
    if(v==='notes')get<HTMLTextAreaElement>('textarea').value=this.s.note
    if(v==='album')this.updateBook()
    if(!entrance)this.audio?.page()
    this.host.refresh()
  }
  private body(v:View){
    switch(v){
      case 'folder':return `<div class="mSurface" data-n-handle="folder"></div><div class="mFoot">
        <small class="mTag">Анапский археологический музей  ·  II  ·  1987 — 1996</small><h2>Два Неокла</h2>
        <div class="mRow">${next('pull','Поднять крышку')}</div></div>`
      case 'desk':return this.desk.markup()+`<div class="dFoot"><div class="dText"><strong></strong><div class="mQuestion"></div></div><div class="mTools"></div><div class="mEnd">${btn('hint','Подсказка','mLink')}</div></div>`
      case 'album':return album(this.s,this.side,this.slot)
      case 'result':return album(this.s,false,0,true)
      case 'notes':return notebook(this.persistent)
      case 'hall':return hallView(this.s)
    }
  }
  private controls(id:number){
    const s=this.s,d=this.desk,i=prints.indexOf(id)
    const tools=get('.mTools')
    get('.dText strong').textContent='II · '+(id===7?'Лист пометок':d.hooks.materials![id].name)
    get('.mQuestion').textContent=[
      'К какому снимку относится подпись?',
      'Какой из двух кадров снят в Анапе?',
      s.fold?'Две выписки из сгиба папки':s.book<0?'Материалы к экспозиции':'Анапский музей · Лист '+(s.book+1)+' из 4',
      'Какой из двух кадров снят в Анапе?',
      'Античный город Горгиппия',
      d.joined?'На снимке '+letters[prints.indexOf(d.traceBase)]:'Лист для зарисовок',
      '','Личные записи'
    ][id]
    if(i>=0){
      tools.innerHTML=btn('mat'+i,s.openedMat[i]?'Закрыть':'Паспарту')+
        btn('near'+i,s.near[i]?'Фигура':'Гривна')+btn('trace'+i,'Калька')+btn('pair','Оба фото','mLink')
    }else if(id===0)tools.innerHTML=btn('label0','К снимку А')+btn('label1','К снимку Б')+btn('unbind','Снять','mLink')
    else if(id===2){
      if(s.book<0&&!s.fold){tools.innerHTML=btn('openBook','Открыть досье')+btn('sources','Источники','mLink');return}
      tools.innerHTML=(s.fold?'':btn('priorPage',icons.prev)+btn('turnPage',icons.next))+btn('fold',s.fold?'К досье':'Сгиб папки')+btn('sources','Источники','mLink')
      if(!s.fold){
        tools.querySelector('[data-case-act=priorPage]')!.setAttribute('aria-label','Предыдущий лист')
        tools.querySelector('[data-case-act=turnPage]')!.setAttribute('aria-label','Следующий лист')
      }
    }else if(id===4)tools.innerHTML=btn('raise','К потолку')+btn('lower','К статуе')+btn('hall','Весь зал','mLink')
    else if(id===5)tools.innerHTML=btn('trace0','На А')+btn('trace1','На Б')+(d.joined?btn('remove','Снять'):'')+btn('pencil','Карандаш','mLink')
    else if(id===7)tools.innerHTML=btn('pencil','Карандаш')
  }
  private refreshSheet(id:number){
    const d=this.desk,i=prints.indexOf(id)
    d.item(id).querySelector<HTMLElement>('.dBody')!.innerHTML=i>=0?mount(this.s,i):file(this.s)
    d.choose(id,true);d.kit.track();this.audio?.page();this.save()
  }
  private mat(i:number,open=!this.s.openedMat[i]){
    this.s.openedMat[i]=open
    const id=prints[i]
    if(this.s.near[i]){
      this.s.near[i]=false
      this.refreshSheet(id)
    }else{
      const frame=this.desk.item(id).querySelector<HTMLElement>('.nMount')!
      frame.classList.remove('nHeld');frame.style.setProperty('--lift',String(+open))
      frame.querySelector('.nPull')!.setAttribute('aria-pressed',String(open))
      this.desk.choose(id,true);this.audio?.page()
    }
  }
  private compare(i:number){
    const d=this.desk
    if(d.joined&&d.traceBase!==prints[i]){
      const old=prints.indexOf(d.traceBase)
      if(this.s.near[old]&&!this.s.near[i]){
        this.s.near[i]=true;this.s.openedMat[i]=false
        this.refreshSheet(prints[i])
      }
    }
    d.action('overlay',prints[i]);this.controls(5)
  }
  private applyTag(i:number){
    const d=this.desk,home=d.hooks.materials![0]
    if(i<0){d.moveTo(0,home.x,home.y,home.angle);d.action('overview');return}
    const p=d.piece(prints[i]),a=p.angle*Math.PI/180
    d.moveTo(0,p.x-242*Math.sin(a),p.y+242*Math.cos(a),p.angle)
    d.frame([p,d.piece(0)],52);this.audio?.page()
  }
  private stamp(){
    this.remember()
    const v=+this.side
    this.s.year=this.s.year===v?-1:v
    this.changed('stampYear')
  }
  private firstBlank(){
    const j=this.side?3:0
    return j+Math.max(0,this.s.slots.slice(j,j+3).indexOf(-1))
  }
  private snapshot(){
    const {slots,city,year,done}=this.s
    return {slots:[...slots],city:[...city],year,done,side:this.side,slot:this.slot}
  }
  private remember(){this.before=this.snapshot()}
  private updateBook(){
    act('undoChoice').disabled=!this.before
    if(this.side)return
    const tag=this.desk.piece(0)
    for(const [i,id] of prints.entries()){
      const p=this.desk.onSheet(id,tag)
      if(Math.abs(p.x)<186&&Math.abs(p.y)<281){
        const sheet=root.querySelectorAll('.nPair figure')[i]
        sheet?.querySelector('.nPrint')?.insertAdjacentHTML('beforeend','<small class="nPinned">Неокл. Мрамор. Анапа</small>')
        break
      }
    }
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
      this.side=issue.back;this.slot=this.firstBlank()
      this.redraw(issue.text,'check')
      get('.sResponse').scrollIntoView({block:'nearest'});return
    }
    this.s.done=true;this.before=undefined;this.save();this.go('result')
  }
  private ask(){
    const options=hints(this.s)
    this.tip=this.tip===options[0]?options[1]??options[0]:options[0]
    if(this.view==='desk')this.desk.notice(this.tip,8400)
    else get('.sResponse').textContent=this.tip
  }
  private look(n:number,save=true){
    get('.nHall').classList.remove('nAll')
    get('.nSky').style.setProperty('--look',String(clamp(n)))
    if(save){this.s.sky=clamp(n);this.save()}
  }
  private action(a:string){
    const d=this.desk,s=this.s
    if(this.view==='desk'&&(d.busy||this.drag||d.action(a)))return
    const n=last(a)
    if(a.startsWith('mat')){this.mat(n);return}
    if(a.startsWith('near')){
      s.openedMat[n]=false;s.near[n]=!s.near[n]
      this.refreshSheet(prints[n]);d.action('focus');return
    }
    if(a.startsWith('trace')){this.compare(n);return}
    if(a.startsWith('label')){this.applyTag(n);return}
    if(a.startsWith('read')){
      s.reading=n;s.prior=s.prior||n===0
      this.refreshSheet(2);return
    }
    if(a.startsWith('city')){
      const i=Number(a[4])
      this.remember();s.city[i]=s.city[i]===n?-1:n
      this.changed(a);return
    }
    if(a.startsWith('token')){this.place(n);return}
    if(a.startsWith('slot')){
      this.slot=n
      root.querySelectorAll<HTMLElement>('.sSlot').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.caseAct===a)))
      return
    }
    switch(a){
      case 'home':this.host.home();return
      case 'toThird':this.host.home();document.getElementById('stoneStart')!.click();return
      case 'toFirst':this.host.home();document.getElementById('streetStart')!.click();return
      case 'letter':this.host.modal(intro);return
      case 'deskHelp':this.host.modal(help);return
      case 'sources':this.host.modal(sources);return
      case 'hint':this.ask();return
      case 'reset':this.host.modal('<h2 id="dialogTitle">Начать заново?</h2><p>Убрать со стола материалы, заметки и страницу «Два Неокла»? Первая коробка и остальные расследования останутся на месте.</p><button data-new-neokl>Начать заново</button><button data-close>Отмена</button>');return
      case 'return':this.go(this.previous);return
      case 'paper':this.go('desk');d.action('kit-notes');return
      case 'pull':this.world.archive.pull(this.lid?'file':'cap',1,true);this.audio?.step();return
      case 'unbind':this.applyTag(-1);return
      case 'openBook':s.book=0;this.refreshSheet(2);d.action('focus');return
      case 'turnPage':case 'priorPage':
        s.book=a==='turnPage'?(s.book===3?-1:s.book+1):s.book-1
        this.refreshSheet(2);return
      case 'fold':s.fold=!s.fold;this.refreshSheet(2);d.action('focus');return
      case 'remove':{
        const id=d.traceBase
        if(id>=0){d.action('separate');d.choose(id,true);d.action('focus')}
        return
      }
      case 'pair':d.beside(1,3);return
      case 'pencil':d.action('kit-pencil');return
      case 'panorama':get('.nHall').classList.add('nAll');return
      case 'raise':case 'lower':case 'pan':
        this.look(a==='pan'?+(s.sky<.5):+(a==='raise'));this.audio?.page();return
      case 'year':case 'stampYear':this.stamp();return
      case 'edit':this.side=false;this.go('album');return
      case 'album':this.go(s.done?'result':'album');return
      case 'side':this.side=!this.side;this.slot=this.firstBlank();this.redraw('','side');this.audio?.page();this.save();return
      case 'check':this.check();return
      case 'undoChoice':
        if(this.before){
          const {slots,city,year,done,side,slot}=this.before
          Object.assign(this.s,{slots,city,year,done})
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
    const target=(e.target as Element).closest<HTMLElement>('[data-n-handle],.sToken')
    if(!target)return
    const {clientX:x,clientY:y}=e,archive=this.world.archive
    let kind=target.dataset.nHandle||target.dataset.caseAct!
    if(kind==='folder'){
      if(!archive.grab(x,y))return
      kind=archive.handle
    }
    const start=kind.startsWith('mat')?+this.s.openedMat[last(kind)]:kind==='sky'?this.s.sky:archive.progress
    this.drag={id:e.pointerId,x,y,kind,start,target}
    target.setPointerCapture(e.pointerId)
  }
  private amount(g:Gesture,x:number,y:number){
    if(g.kind.startsWith('mat')){
      const id=prints[last(g.kind)]
      return clamp(g.start+(this.desk.relative(id,g.x,g.y).y-this.desk.relative(id,x,y).y)/335)
    }
    if(g.kind==='sky'){
      if(this.view==='desk')return clamp(g.start+(this.desk.relative(4,x,y).y-this.desk.relative(4,g.x,g.y).y)/118)
      return clamp(g.start+(y-g.y)/Math.max(72,g.target.clientHeight*.5))
    }
    return clamp(g.start+(g.y-y)/Math.max(92,Math.min(innerHeight*.225,innerWidth*.35)))
  }
  private move(e:PointerEvent){
    if(this.view==='desk'&&this.desk.move(e,false))return
    const g=this.drag
    if(!g||g.id!==e.pointerId)return
    const {clientX:x,clientY:y}=e
    const {kind,target}=g,t=this.amount(g,x,y)
    if(kind==='cap'||kind==='file')this.world.archive.pull(kind,t)
    else if(kind.startsWith('mat')){
      const frame=target.parentElement!
      frame.classList.add('nHeld');frame.style.setProperty('--lift',String(t))
    }else if(kind==='sky'){
      target.classList.add('nHeld');this.look(t,false)
    }else{
      target.classList.add('sCarry')
      target.style.transform=`translate(${x-g.x}px,${y-g.y}px) rotate(-5deg)`
      root.querySelectorAll<HTMLElement>(kind==='year'?'.nYearSlot':'.sSlot').forEach(el=>{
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
    const {kind,target}=g
    const tap=Math.hypot(e.clientX-g.x,e.clientY-g.y)<9
    const t=this.amount(g,e.clientX,e.clientY)
    if(kind==='cap'||kind==='file'){
      this.world.archive.pull(kind,tap?1:t,true);this.audio?.step()
    }else if(kind.startsWith('mat')){
      this.mat(last(kind),tap?!g.start:t>.5)
    }else if(kind==='sky'){
      target.classList.remove('nHeld')
      this.look(tap?+(g.start<.5):t)
    }else if(kind==='year'){
      if(tap||get('.nYearSlot.sAim'))this.stamp()
      else this.redraw()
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
    else if(kind.startsWith('mat')){
      const frame=target.parentElement!
      frame.classList.remove('nHeld');frame.style.setProperty('--lift',String(g.start))
    }else if(kind==='sky'){target.classList.remove('nHeld');this.look(g.start,false)}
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
    else if(this.view==='desk'&&/^[1-7]$/.test(key)&&this.desk.has(order[Number(key)-1]))this.action('pick'+order[Number(key)-1])
    else if(this.view==='desk'&&['+','=','-','0','r','R'].includes(key))this.action(key==='0'||key==='-'?'overview':key.toLowerCase()==='r'?'turn':'focus')
    else if(this.view==='hall'&&['ArrowUp','ArrowDown'].includes(key))this.look(this.s.sky+(key==='ArrowUp'?.15:-.15))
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
