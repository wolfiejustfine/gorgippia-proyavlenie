import './seam.css'
import {Desk} from './desk'
import type {makeWorld} from './world'
import type {Foley} from './sound'
import type {LightPose} from './lampLight'
import {icons} from './content'
import {btn,help,next} from './streetCase'
import {album,check,clamp,compare,fresh,hallView,hints,intro,notebook,order,place,portrait,read,result,sheets,sources,stack,voice} from './seamCase'

type World=Awaited<ReturnType<typeof makeWorld>>
type Host={refresh:()=>void,modal:(html:string)=>void,home:()=>void,sound:()=>Foley|undefined}
type View='folder'|'desk'|'album'|'result'|'notes'|'hall'|'compare'|'portrait'
type Gesture={id:number,x:number,y:number,kind:string,start:number,target:HTMLElement,dx:number,dy:number}
const root=document.querySelector<HTMLElement>('#mystery')!
const stage=document.getElementById('stage')!
const launch=document.querySelector<HTMLButtonElement>('#seamStart')!
const get=<E extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<E>(s)!
const storage='gorgippia.seam.v1'
const available=new Set(stack)
const last=(a:string)=>Number(a.slice(-1))
const act=(id:string)=>get<HTMLButtonElement>('[data-case-act="'+id+'"]')

export class Seam {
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
  private before?:ReturnType<Seam['snapshot']>
  get albumPage(){return {done:this.s.done,opened:this.s.opened,note:this.s.note,folds:this.s.folds,openFlap:this.s.openFlap,work:this.s.frames[1]===0}}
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
      if(e.detail&&(b.dataset.vHandle||b.classList.contains('sToken')))return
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
      if(this.view==='compare'&&e.target instanceof HTMLInputElement)get('.vMount').style.opacity=String(+e.target.value/100)
      if(this.view==='notes'&&e.target instanceof HTMLTextAreaElement){this.s.note=e.target.value;this.save()}
    })
    window.addEventListener('blur',()=>{if(this.active)this.cancel()})
  }
  private cover(){
    if(this.sample)return
    launch.title=this.s.done?'Юбилейный альбом · Почти невидимый шов':this.s.opened?'Продолжить расследование':'Коробка V · 2017–2026'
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
    this.view=undefined;delete stage.dataset.mystery;delete stage.dataset.seam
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
    this.view=v;stage.dataset.seam=v;stage.dataset.mystery='seam'
    this.world.desktop(false);inspect.clear()
    if(v==='folder'){archive.show(4,true);this.lid=false}
    else archive.reset()
    const here=v==='desk',entrance=v==='folder',book=v==='album'||v==='result'
    const extra=v==='notes'||v==='hall'||v==='compare'||v==='portrait'
    if(extra)this.previous=old??'desk'
    if(v==='compare')this.previous='desk'
    if(here){
      if(!this.s.opened){
        this.s.opened=true
        for(const id of available)this.desk.add(id)
        this.desk.selected=3
      }
      this.world.desktop(true,true)
    }
    if(v==='album')this.slot=this.firstBlank()
    root.className='sCase vCase '+(here?'mDesk':entrance?'mRoom':'mTable')
    root.setAttribute('aria-label','Почти невидимый шов · Анапский археологический музей')
    root.hidden=false
    const exit=here||entrance?'home':extra?'return':'desk'
    const left=btn(exit,icons.prev+(here||entrance?'В кабинет':extra?'Назад':'На стол'))
    const items=entrance?btn('letter','Письмо'):here?
      btn('letter','Письмо','sLetterLink')+btn('notes','Блокнот')+btn('album',icons.gallery+' Альбом'):
      book?btn('notes','Блокнот')+btn('toFourth','IV<span> · Тайна золотого листа</span>','chapterNav'):''
    root.innerHTML=`<div class="mNav">${left+items}</div><div class="mView" tabindex="-1">${this.body(v)}</div>`
    get('.mView').focus({preventScroll:true})
    if(here)this.desk.mount(this.desk.selected)
    if(v==='notes')get<HTMLTextAreaElement>('textarea').value=this.s.note
    if(v==='album')this.updateBook()
    if(v==='compare')get('.vMount').focus({preventScroll:true})
    if(!entrance)this.audio?.page()
    this.host.refresh()
  }
  private body(v:View){
    switch(v){
      case 'folder':return `<div class="mSurface" data-v-handle="folder"></div><div class="mFoot">
        <small class="mTag">Анапский археологический музей  ·  V  ·  2017 — 2026</small><h2>Почти невидимый шов</h2>
        <div class="mRow">${next('pull','Поднять крышку')}</div></div>`
      case 'desk':return this.desk.markup()+`<div class="dFoot"><div class="dText"><strong></strong><div class="mQuestion"></div></div><div class="mTools"></div><div class="mEnd">${btn('hint','Подсказка','mLink')}</div></div>`
      case 'album':return album(this.s,this.side,this.slot)
      case 'result':return result(this.s)
      case 'compare':return compare(this.s,this.desk.kit.ink.marks.some(line=>line.sheet===5))
      case 'portrait':return portrait()
      case 'notes':return notebook(this.persistent)
      case 'hall':return hallView()
    }
  }
  private controls(id:number){
    const s=this.s,d=this.desk
    get('.dText strong').textContent='V · '+(id===7?'Лист для пометок':d.hooks.materials![id].name)
    get('.mQuestion').textContent=[
      s.photo?'Спасательные раскопки':'Фотография из публикации 2023 года','Учебный рисунок','По рассказу П. Шляховой',
      s.verso?'Оборот листа':'Учебный рисунок','Анапский музей · 2025',d.joined?'На рисунке':'Рабочий лист','Вариант подписи',''
    ][id]
    const tools=get('.mTools')
    switch(id){
      case 0:tools.innerHTML=btn('origin',s.photo?'Фото':'Оборот')+btn('byline','Со статьёй')+btn('sources','Источники','mLink');break
      case 1:tools.innerHTML=btn('pair','Два вида')+btn('compare','Примерка')+btn('trace1','Калька','mLink')+btn('work','Под листом','mLink');break
      case 2:tools.innerHTML=btn('lab','Со статьёй')+btn('pair','Два вида')+btn('sources','Источники','mLink');break
      case 3:tools.innerHTML=btn('verso',s.verso?'Лицо':'Оборот')+
        (s.verso?'':btn('sleeve',s.sleeve?'Вложить':'Вынуть'))+btn('compare','Примерка')+btn('trace3','Калька','mLink');break
      case 4:tools.innerHTML=btn('lab','Мастерская')+btn('byline','С карточкой')+btn('sources','Источники','mLink');break
      case 5:tools.innerHTML=btn('trace1','Детали')+btn('trace3','Целиком')+(d.joined?btn('remove','Снять'):'')+btn('pencil','Карандаш','mLink');break
      case 6:tools.innerHTML=btn('pencil','Карандаш')+btn('annotate','Со статьёй')+btn('voice','Диктофон','mLink');break
      case 7:tools.innerHTML=btn('pencil','Карандаш');break
    }
  }
  private refresh(id:0|3){
    const d=this.desk,focus=(document.activeElement as HTMLElement)?.dataset.caseAct
    d.item(id).querySelector<HTMLElement>('.dBody')!.innerHTML=d.hooks.materials![id].body()
    d.glassChange(id)
    this.controls(d.selected);d.kit.track();this.audio?.page();this.save()
    if(focus)act(focus)?.focus({preventScroll:true})
  }
  private reveal(){
    if(!this.s.sleeve||this.s.verso){
      this.s.sleeve=true;this.s.verso=false;this.refresh(3)
    }
  }
  private firstBlank(){
    if(!this.side)return Math.max(0,this.s.frames.indexOf(-1))
    return Math.max(0,this.s.labels.indexOf(-1))
  }
  private snapshot(){
    const {frames,labels,claim,folds,openFlap,done}=this.s
    return {frames:[...frames],labels:[...labels],claim,folds,openFlap,done}
  }
  private remember(){this.before=this.snapshot()}
  private updateBook(){
    act('undoChoice').disabled=!this.before
    if(this.side)this.desk.kit.ink.replay(6,get<HTMLCanvasElement>('.vProof canvas'))
  }
  private redraw(msg='',focus?:string,pair=false){
    const view=get('.mView'),top=view.scrollTop
    view.innerHTML=album(this.s,this.side,this.slot,pair)
    this.updateBook()
    get('.sResponse').textContent=msg
    view.scrollTop=top
    if(focus)act(focus)?.focus({preventScroll:true})
  }
  private changed(focus:string){
    this.s.done=false;this.redraw('',focus);this.save();this.audio?.step()
  }
  private put(n:number,slot=this.slot){
    this.remember()
    const s=this.s
    if(this.side)s.labels[slot]=s.labels[slot]===n?-1:n
    else place(s,slot,s.frames[slot]===n?-1:n)
    this.slot=this.firstBlank()
    this.changed('slot'+this.slot)
  }
  private check(){
    const issue=check(this.s)
    if(issue){
      this.side=issue.back;this.slot=issue.slot
      this.redraw(issue.text,'check',issue.pair);this.save()
      get('.sResponse').scrollIntoView({block:'nearest'});return
    }
    this.s.done=true;this.before=undefined;this.save();this.go('result')
  }
  private ask(){
    this.tip=this.tip===hints[0]?hints[1]:hints[0]
    if(this.view==='desk')this.desk.notice(this.tip,9400)
    else {get('.sResponse').textContent=this.tip;get('.sResponse').scrollIntoView({block:'nearest'})}
  }
  private shift(x:number,y:number,a:number,commit=true){
    this.s.dx=clamp(x,-60,60);this.s.dy=clamp(y,-60,60);this.s.angle=a%4
    const style=get('.vMount').style
    style.setProperty('--dx',this.s.dx+'%');style.setProperty('--dy',this.s.dy+'%')
    style.setProperty('--turn',this.s.angle*90+'deg')
    if(commit){this.audio?.page();this.save()}
  }
  private action(a:string){
    const s=this.s,d=this.desk
    if(this.view==='desk'&&(d.busy||this.drag||d.action(a)))return
    const n=last(a)
    if(a.startsWith('trace')){
      if(this.view!=='desk')this.go('desk')
      if(n===3)this.reveal()
      d.action('overlay',n);return
    }
    if(a.startsWith('token')){this.put(n);return}
    if(a.startsWith('slot')){this.slot=n;this.redraw('','slot'+n);return}
    if(a.startsWith('fold')||a.startsWith('claim')){
      this.remember()
      if(a.startsWith('fold')){s.folds=!!n;s.openFlap=false}
      else s.claim=n
      this.changed(a);return
    }
    switch(a){
      case 'home':this.host.home();return
      case 'toFourth':this.host.home();document.getElementById('goldStart')!.click();return
      case 'letter':this.host.modal(intro);return
      case 'deskHelp':this.host.modal(help.replace('есть калька','есть черновик, калька').replace('У фотографии нет масштаба местности.','Размеры предмета приведены на обороте учебного рисунка.').replace('<p>G —','<p>Конверт сдвигается за нижний край. На световом столе можно перемещать прозрачный лист поверх рисунка, клавиша R поворачивает его. В альбоме выберите строку и карточку или перенесите её прямо на нужную строку.</p><p>G —'));return
      case 'sources':this.host.modal(sources);return
      case 'voice':this.host.modal(voice);return
      case 'rehearse':this.host.modal('<h2 id="dialogTitle">Общий снимок</h2><p>Это пробная сцена из юбилейного фильма. Вернуться к пятому развороту можно из оглавления.</p><button data-goto="8">К видоискателю</button><button data-close>Назад</button>');return
      case 'hint':this.ask();return
      case 'reset':this.host.modal('<h2 id="dialogTitle">Начать заново?</h2><p>Убрать со стола материалы, заметки и разворот «Почти невидимый шов»? Остальные расследования сохранятся.</p><button data-new-seam>Начать заново</button><button data-close>Отмена</button>');return
      case 'return':this.go(this.previous);return
      case 'paper':this.go('desk');d.action('kit-notes');return
      case 'pull':this.world.archive.pull(this.lid?'file':'cap',1,true);this.audio?.step();return
      case 'verso':s.verso=!s.verso;this.refresh(3);return
      case 'sleeve':s.sleeve=!s.sleeve;this.refresh(3);return
      case 'origin':s.photo=!s.photo;this.refresh(0);return
      case 'byline':d.beside(0,4);return
      case 'pair':this.reveal();d.beside(1,3);return
      case 'work':d.choose(2,true);d.action('focus');return
      case 'lab':d.beside(2,4);return
      case 'annotate':d.beside(4,6);return
      case 'remove':{
        const id=d.traceBase
        if(id>=0){d.action('separate');d.choose(id,true);d.action('focus')}
        return
      }
      case 'pencil':d.action('kit-pencil');return
      case 'marks':{
        const canvas=get<HTMLCanvasElement>('.vGraphite')
        canvas.hidden=!canvas.hidden
        if(!canvas.hidden)this.desk.kit.ink.replay(5,canvas)
        act('marks').textContent=canvas.hidden?'Мои штрихи':'Скрыть штрихи'
        act('marks').setAttribute('aria-pressed',String(!canvas.hidden))
        return
      }
      case 'twist':this.shift(s.dx,s.dy,s.angle+1);return
      case 'apart':this.shift(13,-12,3);return
      case 'register':this.shift(0,0,0);return
      case 'edit':this.side=false;this.go('album');return
      case 'album':this.go(s.done?'result':'album');return
      case 'side':this.side=!this.side;this.slot=this.firstBlank();this.redraw('','side');this.audio?.page();this.save();get('.mView').scrollTop=0;return
      case 'check':this.check();return
      case 'flap':{
        s.openFlap=!s.openFlap
        const pane=get('.mView'),y=pane.scrollTop
        pane.innerHTML=result(s);pane.scrollTop=y;act('flap').focus({preventScroll:true})
        this.audio?.page();this.save();return
      }
      case 'undoChoice':
        if(this.before){
          Object.assign(this.s,this.before);this.before=undefined;this.slot=this.firstBlank()
          this.redraw();this.save()
        }return
      case 'desk':case 'notes':case 'hall':case 'portrait':case 'compare':this.go(a);return
    }
  }
  private down(e:PointerEvent){
    if(this.drag)return
    if(this.view==='desk'&&this.desk.down(e,false))return
    if(!e.isPrimary||e.button!==0)return
    const target=(e.target as Element).closest<HTMLElement>('[data-v-handle]')
    if(!target)return
    const {clientX:x,clientY:y}=e,archive=this.world.archive
    let kind=target.dataset.vHandle!
    if(kind==='folder'){
      if(!archive.grab(x,y))return
      kind=archive.handle
    }
    const start=kind==='cover'?+this.s.sleeve:archive.progress
    this.drag={id:e.pointerId,x,y,kind,start,target,dx:this.s.dx,dy:this.s.dy}
    target.setPointerCapture(e.pointerId)
  }
  private amount(g:Gesture,x:number,y:number){
    const d=this.desk
    if(g.kind==='cover')return clamp(g.start+(d.relative(3,x,y).y-d.relative(3,g.x,g.y).y)/229)
    return clamp(g.start+(g.y-y)/Math.max(92,Math.min(innerHeight*.225,innerWidth*.35)))
  }
  private lift(t:number,moving:boolean){
    const el=get('.vCover')
    el.classList.toggle('vHeld',moving);el.style.setProperty('--lift',String(t))
    this.desk.glassChange(3)
  }
  private move(e:PointerEvent){
    if(this.view==='desk'&&this.desk.move(e,false))return
    const g=this.drag
    if(!g||g.id!==e.pointerId)return
    const {clientX:x,clientY:y}=e
    const {kind,target}=g,t=this.amount(g,x,y)
    if(kind==='cap'||kind==='file')this.world.archive.pull(kind,t)
    else if(kind==='cover')this.lift(t,true)
    else if(kind==='mount'){
      const r=get('.vModel').getBoundingClientRect()
      this.shift(g.dx+100*(x-g.x)/r.width,g.dy+100*(y-g.y)/r.height,this.s.angle,false)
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
    }else if(kind==='cover'){
      this.s.sleeve=tap?!g.start:t>.5;this.refresh(3)
    }else if(kind==='mount'){
      const s=this.s,near=s.angle===0&&Math.hypot(s.dx,s.dy)<2.8
      this.shift(near?0:s.dx,near?0:s.dy,s.angle)
    }else{
      const to=get('.sSlot.sAim')
      if(tap||to)this.put(last(g.target.dataset.caseAct!),tap?this.slot:last(to.dataset.caseAct!))
      else this.redraw()
    }
  }
  private cancelGesture(){
    const g=this.drag;this.drag=undefined
    if(!g)return
    if(g.kind==='cap'||g.kind==='file')this.world.archive.pull(g.kind,g.start,true)
    else if(g.kind==='cover')this.lift(g.start,false)
    else if(g.kind==='mount')this.shift(g.dx,g.dy,this.s.angle,false)
    else this.redraw()
  }
  private cancel(){this.desk.cancel();this.cancelGesture()}
  keyboard(e:KeyboardEvent){
    const key=e.key,el=e.target as HTMLElement
    if(el.closest('textarea,input,details')&&key!=='Escape')return
    if(this.drag){if(key==='Escape')this.cancelGesture();e.preventDefault();return}
    if(this.view==='desk'&&this.desk.kit.keyboard(e)){e.preventDefault();return}
    if(e.ctrlKey||e.altKey||e.metaKey)return
    const x=Number(key==='ArrowRight')-Number(key==='ArrowLeft'),y=Number(key==='ArrowDown')-Number(key==='ArrowUp')
    if(key==='Escape'){
      if(this.view==='desk'&&this.desk.comparing)this.desk.action('beside')
      else if(this.view==='folder'||this.view==='desk')this.host.home()
      else this.go(this.view==='album'||this.view==='result'?'desk':this.previous)
    }else if(e.code==='KeyM')document.getElementById('sound')!.click()
    else if(key==='Enter'&&!el.closest('button'))get<HTMLButtonElement>('.mNext')?.click()
    else if(this.view==='desk'&&(x||y))this.desk.nudge(x,y)
    else if(this.view==='compare'&&(x||y))this.shift(this.s.dx+x,this.s.dy+y,this.s.angle)
    else if(this.view==='compare'&&e.code==='KeyR')this.action('twist')
    else if(this.view==='desk'&&/^[1-8]$/.test(key)&&this.desk.has(order[Number(key)-1]))this.action('pick'+order[Number(key)-1])
    else if(this.view==='desk'&&['+','=','-','0','r','R'].includes(key))this.action(key==='0'||key==='-'?'overview':key==='r'||key==='R'?'turn':'focus')
    else if(this.view==='album'&&/^[1-6]$/.test(key)&&(this.side||Number(key)<=3))this.put(Number(key)-1)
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
