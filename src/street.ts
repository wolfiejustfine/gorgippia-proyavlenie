import './street.css'
import {Desk} from './desk'
import type {makeWorld} from './world'
import type {Foley} from './sound'
import type {LightPose} from './lampLight'
import {icons,photoCard} from './content'
import {
  album,answers,assign,btn,chosen,clamp,clues,conflict,fresh,help,intro,
  journal,loadState,mask,materials,next,notebook,print,sources,views
} from './streetCase'

type World=Awaited<ReturnType<typeof makeWorld>>
type Host={refresh:()=>void,modal:(html:string)=>void,home:()=>void,sound:()=>Foley|undefined}
type View='folder'|'desk'|'key'|'chest'|'bath'|'album'|'result'|'notes'
type Drag={pointer:number,kind:string,start:number,x:number,y:number,px:number,token?:number}
const order=[0,1,2,4,3,5,7]
const storage='gorgippia.street.v1'
const root=document.querySelector<HTMLElement>('#mystery')!
const stage=document.getElementById('stage')!
const start=document.querySelector<HTMLButtonElement>('#streetStart')!
const get=<E extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<E>(s)!
const footer=(label:string,title:string,actions:string)=>`<div class="mFoot">
    <small class="mTag">${label}</small><h2>${title}</h2><div class="mRow">${actions}</div></div>`
const surface=(kind:string)=>`<div class="mSurface" data-street-grip="${kind}"></div>`
const activeOn=(el:HTMLElement,on:boolean)=>el.setAttribute('aria-pressed',String(on))

export class Street {
  private view?:View
  private s=fresh()
  private desk=new Desk({
    world:()=>this.world,choose:id=>this.controls(id),save:()=>this.save(),
    drop:()=>this.controls(this.desk.selected),sound:()=>this.audio,
    cancelWork:()=>this.cancelGesture(),frame:(z,x,y)=>this.world.frameTable(z,x,y),
    materials:materials(this.s),order
  })
  private persistent=true
  private lid=false
  private prior?:{lamp:LightPose,changed?:()=>void}
  private light?:LightPose
  private drag?:Drag
  private hint=0
  private hintTopic=''
  private side=false
  private slot=0
  private previous:'desk'|'album'|'result'='desk'
  private before?:{caption:number,detail:number,assign:number[],side:boolean,slot:number,done:boolean}
  private wet=false
  private wetStart=0
  private pulse=0
  time=0
  exposure=0
  transfer=0
  get albumPage(){return {done:this.s.done,opened:this.s.opened,note:this.s.note,detail:this.s.detail,print:this.s.print,aperture:this.s.aperture}}
  get active(){return !!this.view}
  get usesKey(){return this.view==='key'||this.view==='chest'}
  get bath(){return this.view==='bath'}
  get moving(){return this.active&&(this.usesKey||this.bath||this.world.archive.moving||this.world.settling)}
  private get audio(){return this.host.sound()}
  constructor(private world:World,private host:Host,private sample=false){
    const original=world.light.pose
    if(!this.sample){
      try{
        const data=JSON.parse(localStorage.getItem(storage)||'{}')??{}
        Object.assign(this.s,loadState(data.state??{}))
        if(this.s.opened){
          const ids=this.available()
          const pieces=Array.isArray(data.pieces)?data.pieces.filter((p?:{id:number})=>p&&(ids.has(p.id)||p.id===7)):undefined
          this.desk.restore(pieces,ids)
          this.desk.kit.restore(data.kit)
          if(this.desk.has(data.selected))this.desk.selected=data.selected
          this.light=world.light.pose
          this.side=!!data.side
        }
      }catch{this.persistent=false}
      world.light.set(original,false)
      this.cover()
      start.onclick=()=>this.start()
      start.disabled=false
    }
    // The existing evidence and the street share a single desk viewport.
    // Each controller accepts events only while its own scene is mounted.
    root.addEventListener('click',e=>{
      if(!this.active)return
      const b=(e.target as Element).closest<HTMLButtonElement>('[data-case-act]')
      if(!b||b.disabled)return
      const a=b.dataset.caseAct!
      if(e.detail&&(a.startsWith('token')||b.dataset.streetGrip))return
      this.act(a)
    })
    root.addEventListener('pointerdown',e=>{if(this.active)this.down(e)})
    root.addEventListener('pointermove',e=>{if(this.active)this.move(e)})
    root.addEventListener('pointerup',e=>{if(this.active)this.up(e)})
    root.addEventListener('pointercancel',()=>{if(this.active)this.cancel()})
    root.addEventListener('lostpointercapture',e=>{
      if(this.active&&(this.drag?.pointer===e.pointerId||this.desk.held(e.pointerId)||this.desk.kit.busy))this.cancel()
    })
    root.addEventListener('input',e=>{
      if(!this.active)return
      if(e.target instanceof HTMLTextAreaElement){this.s.note=e.target.value;this.save()}
      if(e.target instanceof HTMLInputElement&&e.target.classList.contains('sWidth'))this.aperture(+e.target.value/100)
    })
    window.addEventListener('blur',()=>{if(this.active)this.cancel()})
  }
  private available(){
    const ids=new Set([0,2,1])
    if(this.s.film||this.s.print>=0)ids.add(4)
    if(this.s.print>=0){ids.add(3);ids.add(5)}
    return ids
  }
  private cover(){
    if(this.sample)return
    start.innerHTML='<b>I</b> Улица под ногами'
    start.title=this.s.done?'Юбилейный альбом · Улица под ногами':this.s.opened?'Продолжить расследование':'Коробка I · 1977–1986'
  }
  rehearsal(folder=false){
    if(!this.sample)throw Error('Use an isolated demonstration case')
    this.close()
    this.prior={lamp:this.world.light.pose,changed:this.world.light.changed}
    this.world.light.changed=undefined
    this.desk.reset();this.before=undefined;this.side=false;this.slot=0
    Object.assign(this.s,fresh())
    if(!folder)Object.assign(this.s,{film:true,negative:1,print:1,detail:1})
    this.go(folder?'folder':'desk')
    return {desk:this.desk,state:this.s}
  }
  rehearsalBath(exposure:number){
    if(!this.sample)return
    this.go('bath');this.wet=exposure>0;this.time=4.7*exposure
    this.wetStart=0;this.exposure=exposure
  }
  private save(){
    if(this.sample)return
    if(!this.active)return
    try{
      localStorage.setItem(storage,JSON.stringify({
        state:this.s,pieces:this.desk.pieces,kit:this.desk.kit.save(),selected:this.desk.selected,side:this.side
      }))
    }catch{this.persistent=false}
  }
  start(){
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
    this.world.selectPhoto(0)
    root.hidden=true;root.innerHTML='';root.className=''
    root.setAttribute('aria-label','Тайна золотого листа')
    this.view=undefined;delete stage.dataset.mystery;delete stage.dataset.street
    this.cover()
  }
  reset(){
    this.cancel();this.desk.unmount();this.desk.reset()
    Object.assign(this.s,fresh())
    this.side=false;this.slot=this.hint=0;this.before=undefined
    this.go('folder');this.save()
  }
  private go(v:View,focus?:number){
    const old=this.view
    this.cancel()
    if(old==='desk')this.desk.unmount()
    if(old==='bath')this.world.selectPhoto(0)
    const {archive,inspect}=this.world
    this.view=v
    stage.dataset.street=v
    stage.dataset.mystery='street'
    this.world.desktop(false)
    if(v!=='chest')inspect.clear()
    if(v==='folder'){archive.show(0,true);this.lid=false}
    else archive.reset()
    if(v==='desk'){
      if(!this.s.opened){
        this.s.opened=true
        for(const id of this.available())this.desk.add(id)
        this.desk.selected=1
      }
      this.world.desktop(true,true)
    }
    if(v==='key')inspect.take('key')
    if(v==='chest')inspect.use()
    if(v==='bath'){
      this.wet=false;this.time=this.exposure=this.pulse=this.transfer=0
      const c=views[this.s.negative]
      this.world.selectPhoto(1,[c.x,c.y,c.span])
    }
    if(v==='notes')this.previous=old==='album'||old==='result'?old:'desk'
    if(v==='album')this.slot=this.firstBlank()
    root.className='sCase '+(v==='desk'?'mDesk':v==='album'||v==='notes'||v==='result'?'mTable':'mRoom')
    root.setAttribute('aria-label','Улица под ногами · Анапский археологический музей')
    root.hidden=false
    const here=v==='desk',entrance=v==='folder'
    const exit=here||entrance?'home':v==='notes'?'return':'desk'
    const left=btn(exit,icons.prev+(here||entrance?'В кабинет':v==='notes'?'Назад':'На стол'))
    const items=entrance?btn('letter','Письмо'):here?
      btn('letter','Письмо','sLetterLink')+btn('notes','Блокнот')+btn('album',icons.gallery+' Альбом'):
      v==='album'||v==='result'?btn('notes','Блокнот')+btn('toSecond','II · Два Неокла '+icons.next):''
    root.innerHTML=`<div class="mNav">${left+items}</div><div class="mView" tabindex="-1">${this.body(v)}</div>`
    get('.mView').focus({preventScroll:true})
    if(here){
      const desk=this.desk
      const key=get<HTMLCanvasElement>('.sKey canvas')
      key.getContext('2d')!.drawImage(this.world.models.stock('key'),0,0)
      if(this.s.key)this.addPhoto()
      if(this.s.print>=0)this.paintMask()
      desk.mount(focus??desk.selected)
      if(focus!==undefined)desk.action('focus')
      this.audio?.page()
    }
    if(v==='notes')get<HTMLTextAreaElement>('textarea').value=this.s.note
    if(v==='album'){this.showChoices();this.audio?.page()}
    if(v==='result')this.audio?.page()
    if(v==='chest')get<HTMLButtonElement>('[data-case-act=takePhoto]').disabled=true
    this.host.refresh()
  }
  private body(v:View):string{
    switch(v){
      case 'folder':return surface('folder')+footer('Анапский археологический музей  ·  I  ·  1977 — 1986','Улица под ногами',next('pull','Поднять крышку'))
      case 'desk':return this.desk.markup()+`<div class="dFoot"><div class="dText"><strong></strong><div class="mQuestion"></div></div><div class="mTools"></div><div class="mEnd">${btn('hint','Подсказка','mLink')}</div></div>`
      case 'key':return footer('Анапа · Коробка I','Старинный ключ',next('chest','Открыть шкатулку'))
      case 'chest':return footer('Горгиппия · Фотография','«…улица»',btn('photo','Рассмотреть','mLink')+next('takePhoto','Взять снимок'))
      case 'bath':return surface('bath')+footer('Фотолаборатория · Проба 0'+(this.s.negative+1),'',btn('develop','Покачать кювету')+'<button class="mNext" data-case-act="take" hidden disabled>Взять отпечаток '+icons.arrow+'</button>')
      case 'album':return album(this.s,this.side,this.slot,false)
      case 'result':return album(this.s,false,0,true)
      case 'notes':return notebook(this.persistent)
    }
  }
  photo(){this.host.modal(photoCard(1).replace('Вернуться к альбому','К шкатулке'))}
  private addPhoto(){
    const body=get('[data-item="0"] .dBody')
    body.insertAdjacentHTML('beforeend',btn('photo','<span>…улица</span>','sCornerPhoto'))
  }
  private paintMask(){
    const plate=get('.sPrint')
    if(plate)mask(plate,this.s)
  }
  private change(id:number,html:string){
    const body=this.desk.item(id).querySelector<HTMLElement>('.dBody')!
    body.innerHTML=html
    this.desk.kit.track()
  }
  private controls(id:number){
    const s=this.s,d=this.desk
    const title=get('.dText strong'),q=get('.mQuestion'),actions=get('.mTools')
    title.textContent='I · '+(id===7?'Лист пометок':d.hooks.materials![id].name)
    q.textContent=[
      s.key?'Снимок из шкатулки':'Шкатулка у окна',
      s.flap?'Воспоминания Зои Лемякиной':'При чём здесь гостиница «Магнолия»?',
      'Анапский археологический музей · Выписки',
      s.back?'Авторская карточка':'Проба 0'+(s.print+1)+' · Анапа',
      'Три фрагмента одного снимка',
      'Лист для зарисовок',
      '','Личные записи'
    ][id]
    const b=btn
    const align=b('align','Наложить кальку')
    const width=s.print!==2?`<label class="sSlide">Рамка <input class="sWidth" aria-label="Ширина рамки" type="range" min="0" max="100" value="${Math.round(100*s.aperture)}"></label>`:''
    switch(id){
      case 0:actions.innerHTML=(s.key?b('photo','Снимок'):'')+b('key','К шкатулке');break
      case 1:actions.innerHTML=b('flap',s.flap?'Сложить выписку':'Поднять клапан')+(s.opened&&d.has(4)?b('negatives','Плёнка'):'');break
      case 2:actions.innerHTML=b('priorPage',icons.prev)+`<span>${s.book+1} / 3</span>`+b('turnPage',icons.next)+b('sources','Источники','mLink')
        get('[data-case-act=priorPage]').setAttribute('aria-label','Предыдущий лист')
        actions.querySelector('[data-case-act=turnPage]')!.setAttribute('aria-label','Следующий лист')
        break
      case 3:actions.innerHTML=b('flip',icons.flip+' Оборот')+(s.back?'':width+(!d.joined?align:b('remove','Снять кальку')))
        if(s.back)actions.innerHTML=b('flip',icons.flip+' Снимок')
        break
      case 4:actions.innerHTML=b('prevFrame',icons.prev)+`<span>${s.negative+1} / 3</span>`+b('nextFrame',icons.next)+b('lab','Проявить')
        get('[data-case-act=prevFrame]').setAttribute('aria-label','Предыдущий кадр')
        get('[data-case-act=nextFrame]').setAttribute('aria-label','Следующий кадр');break
      case 5:actions.innerHTML=(d.joined?width+b('remove','Снять кальку'):align)+b('pick3','Отпечаток');break
      case 7:actions.innerHTML=b('kit-pencil','Карандаш');break
    }
  }
  private flap(){
    const d=this.desk
    this.s.flap=!this.s.flap
    const env=get('.sMail')
    env.classList.toggle('sOpened',this.s.flap)
    get('.sFlap').setAttribute('aria-label',this.s.flap?'Сложить выписку':'Поднять клапан')
    if(this.s.flap&&!d.has(4)){
      this.s.film=true;d.insert(4);d.choose(1)
      if(!root.classList.contains('still')){
        const from=d.piece(1),to=d.piece(4)
        d.item(4).animate([{translate:`${from.x-to.x}px ${from.y-to.y}px`,opacity:.1},{translate:'0px 0px',opacity:1}],{duration:480,easing:'ease-out'})
      }
    }
    this.controls(1);this.save();this.audio?.page()
  }
  private aperture(n:number,commit=true){
    this.s.aperture=clamp(n)
    this.paintMask()
    const slider=get<HTMLInputElement>('.sWidth')
    if(slider)slider.value=String(Math.round(n*100))
    if(commit){this.before=undefined;this.s.done=false;this.save()}
  }
  private develop(){
    if(!this.wet){this.wet=true;this.wetStart=this.time;this.audio?.liquid()}
    this.world.rock(.92)
  }
  private take(){
    if(this.exposure!==1||this.transfer)return
    if(root.classList.contains('still')){this.print();return}
    this.transfer=.0001
    this.world.rock(.16)
    this.audio?.liquid()
  }
  private print(){
    const s=this.s
    s.print=s.negative;s.back=false;s.aperture=0;s.done=false;s.caption=-1
    this.before=undefined
    if(!this.desk.has(3))this.desk.add(3)
    this.desk.selected=3
    this.go('desk',3)
    this.save()
  }
  private firstBlank(){
    const start=this.side?3:0
    const i=this.s.assign.slice(start,start+3).indexOf(-1)
    return start+Math.max(0,i)
  }
  private showChoices(){
    get<HTMLButtonElement>('[data-case-act=undoChoice]').disabled=!this.before
  }
  private refreshAlbum(message='',focus?:string){
    const view=get('.mView')
    view.innerHTML=this.body('album')
    this.showChoices()
    get('.sResponse').textContent=message
    if(focus)get('[data-case-act="'+focus+'"]')?.focus({preventScroll:true})
  }
  private remember(){
    const {assign,caption,detail,done}=this.s
    this.before={assign:[...assign],caption,detail,side:this.side,slot:this.slot,done}
  }
  private place(n:number,slot=this.slot){
    this.remember()
    if(slot<3&&n===1&&this.s.caption===3)this.s.caption=-1
    assign(this.s,slot,n)
    this.slot=this.firstBlank()
    this.refreshAlbum('','slot'+this.slot);this.audio?.step();this.save()
  }
  private caption(n:number){
    this.remember()
    const s=this.s
    s.caption=n;s.done=false
    if(n===3){
      const slot=s.assign.indexOf(1)
      if(slot>=0&&slot<3){s.assign[slot]=-1;this.slot=slot}
    }else if(n>=0&&n===chosen(s)&&n!==2)s.detail=n
    this.refreshAlbum('',n===3?'unpin':n<0?'token1':'caption'+n)
    this.audio?.step();this.save()
  }
  private check(){
    const issue=conflict(this.s)
    if(issue){
      const front=chosen(this.s)!==2||this.s.caption!==2||this.s.assign.slice(0,3).some((n,i)=>n!==answers[i])
      this.side=!front;this.slot=this.firstBlank()
      this.refreshAlbum(issue,'check');return
    }
    this.s.done=true;this.before=undefined;this.save();this.go('result')
  }
  private ask(){
    const options=clues(this.s)
    if(this.hintTopic!==options[0]){this.hintTopic=options[0];this.hint=0}
    const msg=options[this.hint++%options.length]
    if(this.view==='desk')this.desk.notice(msg,7500)
    else get('.sResponse').textContent=msg
  }

  private act(a:string){
    const d=this.desk,s=this.s
    if(this.view==='desk'&&(d.busy||this.drag||d.action(a)))return
    const n=Number(a.slice(-1))
    if(a.startsWith('slot')){
      this.slot=n
      root.querySelectorAll<HTMLElement>('.sSlot').forEach(el=>activeOn(el,el.dataset.caseAct===a))
      return
    }
    if(a.startsWith('token')){this.place(n);return}
    if(a.startsWith('caption')){this.caption(n);return}
    if(a.startsWith('frame')||a==='nextFrame'||a==='prevFrame'){
      s.negative=a.startsWith('frame')?n:(s.negative+(a==='nextFrame'?1:2))%3
      d.choose(4);this.controls(4)
      root.querySelectorAll<HTMLElement>('.sFilm button').forEach((el,i)=>activeOn(el,i===s.negative))
      this.audio?.step();this.save();return
    }
    switch(a){
      case 'unpin':this.caption(-1);return
      case 'toSecond':this.host.home();document.getElementById('neoklStart')!.click();return
      case 'home':this.host.home();return
      case 'letter':this.host.modal(intro);return
      case 'deskHelp':this.host.modal(help);return
      case 'sources':this.host.modal(sources);return
      case 'hint':this.ask();return
      case 'reset':this.host.modal('<h2 id="dialogTitle">Начать заново?</h2><p>Убрать со стола материалы, заметки и страницу «Улица под ногами»? Сохранения остальных расследований останутся на месте.</p><button data-new-street>Начать заново</button><button data-close>Отмена</button>');return
      case 'return':this.go(this.previous);return
      case 'paper':this.go('desk');d.action('kit-notes');return
      case 'pull':this.world.archive.pull(this.lid?'file':'cap',1,true);this.audio?.step();return
      case 'photo':this.photo();return
      case 'takePhoto':
        if(!this.world.inspect.unlocked)return
        s.key=true;this.go('desk');this.save();return
      case 'mask':this.aperture(s.aperture>.5?0:1);return
      case 'flap':d.choose(1);this.flap();return
      case 'negatives':d.choose(4);d.action('focus');return
      case 'turnPage':case 'priorPage':
        s.book=(s.book+(a==='turnPage'?1:2))%3
        d.choose(2);this.change(2,journal(s.book))
        this.controls(2);this.audio?.page();this.save();return
      case 'flip':
        s.back=!s.back
        if(d.joined)d.action('separate')
        this.change(3,print(s));this.paintMask()
        d.choose(3,true);this.audio?.page();this.save();return
      case 'remove':d.action('separate');d.choose(3,true);d.action('focus');return
      case 'align':
        if(s.back){s.back=false;this.change(3,print(s));this.paintMask()}
        d.action('overlay');this.controls(5);return
      case 'lab':this.go('bath');return
      case 'develop':this.develop();return
      case 'take':this.take();return
      case 'edit':this.side=false;this.go('album');return
      case 'album':this.go(s.done?'result':'album');return
      case 'side':this.side=!this.side;this.slot=this.firstBlank();this.refreshAlbum('','side');this.audio?.page();this.save();return
      case 'check':this.check();return
      case 'undoChoice':
        if(this.before){
          const {assign,detail,caption,done,side,slot}=this.before
          Object.assign(this.s,{assign,detail,caption,done})
          this.before=undefined;this.slot=slot;this.side=side
          this.refreshAlbum();this.save()
        }return
      case 'key':case 'chest':case 'desk':case 'notes':this.go(a);return
    }
  }
  private down(e:PointerEvent){
    if(this.drag)return
    const target=e.target as HTMLElement
    if(this.view==='desk'&&this.desk.down(e,false))return
    if(!e.isPrimary||e.button!==0)return
    const el=target.closest<HTMLElement>('[data-street-grip],.sToken')
    if(!el)return
    const {clientX:x,clientY:y}=e,archive=this.world.archive
    let kind=el.dataset.streetGrip||'token'
    if(kind==='folder'){
      if(!archive.grab(x,y))return
      kind=archive.handle
    }
    const start=kind==='mask'?this.s.aperture:kind==='flap'?+this.s.flap:archive.progress
    this.drag={pointer:e.pointerId,x,y,px:x,kind,start,token:kind==='token'?Number(el.dataset.caseAct!.slice(-1)):undefined}
    el.setPointerCapture(e.pointerId)
  }
  private amount(d:Drag,y:number){
    return clamp(d.start+(d.y-y)/Math.max(92,Math.min(innerHeight*.225,innerWidth*.35)))
  }
  private offset(d:Drag,x:number,y:number){
    const id=d.kind==='flap'?1:3
    const a=this.desk.relative(id,d.x,d.y),b=this.desk.relative(id,x,y)
    return clamp(d.start+(id===1?(a.y-b.y)/133:this.s.print===0?(a.x-b.x)/265:(a.y-b.y)/193))
  }
  private move(e:PointerEvent){
    if(this.view==='desk'&&this.desk.move(e,false))return
    const d=this.drag
    if(!d||d.pointer!==e.pointerId)return
    const x=e.clientX,y=e.clientY
    if(d.kind==='cap'||d.kind==='file')this.world.archive.pull(d.kind,this.amount(d,y))
    if(d.kind==='flap'){
      const flap=get('.sFlap')
      flap.style.transition='none'
      flap.style.transform='rotateX('+108*this.offset(d,x,y)+'deg)'
    }
    if(d.kind==='mask')this.aperture(this.offset(d,x,y),false)
    if(d.kind==='bath'&&Math.abs(d.x-x)>6){
      if(this.transfer)return
      if(!this.wet)this.develop()
      this.world.rock(Math.max(-.27,Math.min(.27,(x-d.px)*6/innerWidth)))
      this.audio?.liquid()
    }
    if(d.kind==='token'){
      const b=get('[data-case-act="token'+d.token+'"]')
      b.classList.add('sCarry')
      b.style.transform=`translate(${x-d.x}px,${y-d.y}px) rotate(-5deg)`
      const targets=!this.side&&d.token===1&&this.s.print>=0?'.sSlot,.sPicture':'.sSlot'
      root.querySelectorAll<HTMLElement>(targets).forEach(el=>{
        const r=el.getBoundingClientRect()
        el.classList.toggle('sAim',x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)
      })
    }
    d.px=x
  }
  private up(e:PointerEvent){
    if(this.view==='desk'&&this.desk.up(e))return
    const d=this.drag
    if(!d||d.pointer!==e.pointerId)return
    this.drag=undefined
    const tap=Math.hypot(e.clientX-d.x,e.clientY-d.y)<9
    if(d.kind==='cap'||d.kind==='file'){
      this.world.archive.pull(d.kind,tap?1:this.amount(d,e.clientY),true)
      this.audio?.step()
    }
    if(d.kind==='flap'){
      get('.sFlap').removeAttribute('style')
      if(tap||(this.offset(d,e.clientX,e.clientY)>.5)!==this.s.flap)this.flap()
    }
    if(d.kind==='mask')this.aperture(tap?(d.start>.5?0:1):this.offset(d,e.clientX,e.clientY))
    if(d.kind==='bath'){
      if(!this.wet)this.develop()
      else if(tap)this.take()
    }
    if(d.kind==='token'){
      const at=get('.sSlot.sAim')
      if(!tap&&get('.sPicture.sAim'))this.caption(3)
      else if(tap||at)this.place(d.token!,tap?this.slot:Number(at.dataset.caseAct!.slice(-1)))
      else this.refreshAlbum()
    }
  }
  private cancelGesture(){
    const d=this.drag;this.drag=undefined
    if(d?.kind==='cap'||d?.kind==='file')this.world.archive.pull(d.kind,d.start,true)
    if(d?.kind==='flap')get('.sFlap')?.removeAttribute('style')
    if(d?.kind==='mask')this.aperture(d.start,false)
    if(d?.kind==='token')this.refreshAlbum()
  }
  private cancel(){this.desk.cancel();this.cancelGesture()}
  keyboard(e:KeyboardEvent){
    const key=e.key,el=e.target as HTMLElement
    if(el.closest('textarea,input')&&key!=='Escape')return
    if(this.view==='desk'&&this.desk.kit.keyboard(e)){e.preventDefault();return}
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(key==='Escape'){
      if(this.drag)this.cancelGesture()
      else if(this.view==='desk'&&this.desk.comparing)this.desk.action('beside')
      else if(this.view==='folder'||this.view==='desk')this.host.home()
      else this.go(this.view==='notes'?this.previous:'desk')
    }else if(e.code==='KeyM')document.getElementById('sound')!.click()
    else if(key==='Enter'&&!el.closest('button')){
      if(this.bath&&this.exposure<1)this.develop()
      else get<HTMLButtonElement>('.mNext')?.click()
    }else if(this.usesKey&&this.world.inspect.keyboard(e)){}
    else if(this.view==='desk'&&key.startsWith('Arrow'))this.desk.nudge(Number(key==='ArrowRight')-Number(key==='ArrowLeft'),Number(key==='ArrowDown')-Number(key==='ArrowUp'))
    else if(this.view==='desk'&&/^[1-7]$/.test(key)&&this.desk.has(order[Number(key)-1]))this.act('pick'+order[Number(key)-1])
    else if(this.view==='desk'&&['+','=','-','0','r','R'].includes(key))this.act(key==='0'||key==='-'?'overview':key.toLowerCase()==='r'?'turn':'focus')
    else return
    e.preventDefault()
  }
  tick(dt:number,reduced:boolean){
    root.classList.toggle('still',reduced)
    const a=this.world.archive
    if(this.view==='folder'&&!this.drag){
      if(a.raised&&!this.lid){
        this.lid=true
        get('[data-case-act=pull]').innerHTML='Вынуть папку '+icons.arrow
      }
      if(a.taken)this.go('desk')
    }else if(this.view==='desk')this.desk.kit.tick()
    else if(this.view==='chest'&&this.world.inspect.unlocked){
      get<HTMLButtonElement>('[data-case-act=takePhoto]').disabled=false
    }else if(this.bath){
      if(this.transfer){
        this.transfer=clamp(this.transfer+Math.min(.075,dt)/1.08)
        if(this.transfer===1||reduced){this.print();return}
      }
      this.time+=dt
      this.exposure=this.wet?clamp((this.time-this.wetStart)/(reduced?.35:4.7)):0
      if(this.exposure>0&&this.exposure<1&&!reduced&&this.time-this.pulse>1.3){this.audio?.liquid();this.pulse=this.time}
      const take=get<HTMLButtonElement>('[data-case-act=take]')
      take.hidden=take.disabled=this.exposure!==1||this.transfer>0
      get('[data-case-act=develop]').hidden=this.exposure===1
    }
  }
}
