import './mystery.css'
import * as chapter from './goldCase'
import type {LightPose} from './lampLight'
import {Desk,folderOf} from './desk'
import {icons} from './content'
import {roman} from './stories'
import {Foil} from './foil'
import {study,titles,prompt,hints,observations,trail,fields,leafIcon,templates,sheet,record} from './evidence'
import type {makeWorld} from './world'
import type {Foley} from './sound'
import {random} from './workshop'

type Host={refresh:()=>void,modal:(body:string)=>void,home:()=>void,sound:()=>Foley|undefined}
type World=Awaited<ReturnType<typeof makeWorld>>
type View='seal'|'brief'|'shelf'|'folder'|'evidence'|'notebook'|'label'|'solved'
type Gesture={id:number,kind:string,x:number,y:number,px:number,py:number,start:number}
const root=document.querySelector<HTMLElement>('#mystery')!
const stage=document.getElementById('stage')!
const get=<E extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<E>(s)!
const button=(id:string,label:string,kind='')=>`<button data-case-act="${id}" class="${kind}">${label}</button>`
const next=(id:string,s:string)=>button(id,s+icons.arrow,'mNext')
const title=(s:string)=>`<h2>${s}</h2>`
const tag=(s:string)=>`<small class="mTag">${s}</small>`
const pair=(art:string,text:string)=>`<div class="mPair"><div class="mArt">${art}</div><div class="mCopy">${text}</div></div>`
const row=(s:string)=>`<div class="mRow">${s}</div>`
const surface=(id:string)=>`<div class="mSurface" data-grip="${id}"></div>`
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi))
const status='<div class="mStatus" role="status"></div>'
const head=['Образец','Опись','Обмеры','Калька','Версии']
const controls=[
  button('flip',icons.flip+' Перевернуть')+button('tilt','Вращать')+button('zoom','Лупа'),
  button('brush','Провести кистью'),
  button('prev',icons.prev+' Назад')+button('next','Перелистнуть '+icons.next),
  button('rotate',icons.flip+' Повернуть')+button('center','Совместить центры'),
  button('bands','На ленты')+button('fabric','На полотно')
]

export class Mystery {
  private view?:View
  private launch:HTMLButtonElement
  private prior?:{lamp:LightPose,changed?:()=>void}
  private light?:LightPose
  private pins=[-1,-1]
  private ribbon=0
  private plate=0
  private back=false
  private undo?:{solved:boolean,answers:number[],pins:number[],field:number,ribbon:number,back:boolean}
  private get key(){return this.gold?'gorgippia.gold.v1':'gorgippia.leaf.v1'}
  private get marks(){return this.gold?chapter.marks:roman}
  private index=0
  private seen=new Set<number>()
  private hintStep=0
  private contour=-1
  private readBook=false
  private reflection=''
  private draft=[-1,-1,-1,-1]
  private solved=false
  private persistent=true
  private began=false
  private field=0
  private gesture?:Gesture
  private foil?:Foil
  private opened=false
  private reduced=false
  private page=0
  private tilt=false
  private foilPose?:number[]
  private rubs:number[][]=[]
  private desk=new Desk({
    world:()=>this.world,
    choose:i=>this.selectDesk(i),save:()=>this.save(),drop:id=>this.dropped(id),
    sound:()=>this.sound,cancelWork:()=>this.cancelWork(),frame:(z,x,y)=>this.world.frameTable(z,x,y)
  })
  private ends=0
  private split=9
  private fabric=false
  private dust?:CanvasRenderingContext2D
  private brushLine=0
  private cue=0
  private selected=-1
  private cleaned=false
  private matched=false
  private lens=false
  private get archive(){return this.world.archive}
  private get sound(){return this.host.sound()}
  get albumPage(){return {done:this.solved,opened:this.began,note:this.reflection,plate:this.plate}}
  get active(){return !!this.view}
  get envelope(){return this.view==='seal'}
  get moving(){return this.active&&(this.envelope||this.archive.moving||this.world.settling)}
  constructor(private world:World,private host:Host,private gold=false,private sample=false){
    const original=world.light.pose
    this.launch=document.querySelector<HTMLButtonElement>(gold?'#goldStart':'#caseStart')!
    if(gold)this.desk.hooks.symbols=chapter.marks
    if(!this.sample){
      try{
        const data=JSON.parse(localStorage.getItem(this.key)||'{}')
        if(Array.isArray(data.seen))for(const i of data.seen)if(Number.isInteger(i)&&i>=0&&i<5)this.seen.add(i)
        this.draft=fields.map((f,i)=>Number.isInteger(data.answers?.[i])&&f.options[data.answers[i]]?data.answers[i]:-1)
        this.began=data.began===true
        this.desk.restore(data.pieces,this.seen)
        this.desk.kit.restore(data.kit)
        this.contour=[0,1].includes(data.contour)?data.contour:-1
        this.readBook=this.seen.has(2)||data.readBook===true
        this.reflection=typeof data.reflection==='string'?data.reflection.slice(0,480):''
        if(Array.isArray(data.foil)&&data.foil.length===2&&data.foil.every(Number.isFinite))this.foilPose=data.foil
        this.cleaned=this.seen.has(1)||data.cleaned===true
        this.page=[1,2].includes(data.page)?data.page:0
        this.split=Number.isInteger(data.split)?clamp(data.split,0,26):9
        this.fabric=data.fabric===true
        this.ends=Number.isInteger(data.ends)?data.ends&3:0
        if(Array.isArray(data.rubs))this.rubs=data.rubs.slice(-2400).filter((r:unknown)=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite))
        if(gold){
          if(this.desk.has(data.selected))this.desk.selected=data.selected
          this.pins=this.pins.map((_,i)=>[0,1].includes(data.pins?.[i])?data.pins[i]:-1)
          this.plate=Number(data.plate===1)
        }
        this.solved=data.solved===true&&(gold?this.pins.every((v,i)=>v===i)&&this.contour!==0:this.seen.size===5)&&this.draft.every((a,i)=>a===fields[i].key)
      }catch{this.persistent=false}
      if(gold){this.light=world.light.pose;world.light.set(original,false)}
      else world.light.changed=()=>this.save()
      this.launch.disabled=this.launch.hidden=false;this.cover()
      this.launch.onclick=()=>this.start()
    }
    root.addEventListener('click',e=>{
      if(!this.active)return
      const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-case-act]')
      if(b&&!b.disabled&&root.contains(b)){
        if(b.dataset.grip&&e.detail!==0)return
        this.action(b.dataset.caseAct!)
      }
    })
    root.addEventListener('pointerdown',e=>{if(this.active)this.down(e)})
    root.addEventListener('pointermove',e=>{if(this.active)this.move(e)})
    root.addEventListener('pointerup',e=>{if(this.active)this.up(e)})
    root.addEventListener('pointercancel',()=>{if(this.active)this.cancel()})
    root.addEventListener('lostpointercapture',e=>{if(this.active&&(this.gesture?.id===e.pointerId||this.desk.kit.busy||this.desk.held(e.pointerId)))this.cancel()})
    root.addEventListener('input',e=>{
      if(!this.active)return
      if(e.target instanceof HTMLTextAreaElement){this.reflection=e.target.value;this.save();return}
      if(this.view==='evidence'&&e.target instanceof HTMLInputElement){
        if(this.index!==4)this.desk.choose(4)
        this.arrange(+e.target.value)
      }
    })
    window.addEventListener('blur',()=>{if(this.active)this.cancel()})
  }
  private cover(){
    if(this.sample)return
    if(this.gold){
      this.launch.title=this.solved?'Юбилейный альбом · Тайна золотого листа':this.began?'Продолжить расследование':'Коробка IV · 2007–2016'
    }else{
      this.launch.innerHTML=leafIcon+'Архивная версия'
      this.launch.title='Тайна золотого листа · Исходная версия с пятью коробками'
    }
  }
  rehearsal(folder=false){
    if(!this.sample)throw Error('Use an isolated demonstration case')
    this.close()
    this.prior={lamp:this.world.light.pose,changed:this.world.light.changed}
    this.world.light.changed=undefined
    this.desk.reset();this.foilPose=undefined;this.page=this.ends=0;this.split=9
    this.fabric=false;this.cleaned=true;this.rubs=[];this.seen.clear()
    this.solved=false;this.began=true;this.reflection='';this.contour=-1;this.readBook=false
    this.draft.fill(-1);this.pins.fill(-1);this.undo=undefined;this.plate=0;this.back=false
    if(!folder){
      for(const id of [1,2,3,4,0])this.desk.add(id)
      this.desk.selected=0
    }
    this.go(folder?'folder':'evidence')
    return {desk:this.desk,foil:this.foil,align:()=>this.syncPlan(),
      arrange:(n:number,fabric=false)=>this.arrange(n,fabric)}
  }
  private save(){
    if(this.sample)return
    try{localStorage.setItem(this.key,JSON.stringify({...(this.gold?{pins:this.pins,plate:this.plate,selected:this.desk.selected}:{}),began:this.began,seen:[...this.seen],answers:this.draft,solved:this.solved,pieces:this.desk.pieces,kit:this.desk.kit.save(),contour:this.contour,reflection:this.reflection,readBook:this.readBook,foil:this.foilPose,cleaned:this.cleaned,rubs:this.rubs,page:this.page,split:this.split,fabric:this.fabric,ends:this.ends}))}
    catch{this.persistent=false}
    this.cover()
  }
  start(){
    if(this.active)return
    this.sound?.unlock()
    if(this.gold){
      this.prior={lamp:this.world.light.pose,changed:this.world.light.changed}
      if(this.light)this.world.light.set(this.light,false)
      this.world.light.changed=()=>this.save()
    }
    this.go(this.solved?'solved':this.desk.pieces.length?'evidence':this.began?'shelf':this.gold?'folder':'seal')
  }
  reset(){
    this.cancel();this.foil?.detach();this.foilPose=undefined;this.desk.reset();this.page=this.ends=0;this.split=9;this.cleaned=this.fabric=false;this.rubs=[]
    this.contour=-1;this.readBook=false;this.reflection=''
    this.pins.fill(-1);this.plate=this.ribbon=0;this.back=false;this.undo=undefined
    this.solved=this.began=false;this.seen.clear();this.draft.fill(-1);this.save();this.go(this.gold?'folder':'seal')
  }
  close(){
    if(!this.active)return
    this.cancel();this.desk.unmount();this.world.desktop(false);this.foil?.detach();this.archive.reset();this.view=undefined
    if(this.gold){
      this.light=this.world.light.pose
      this.world.light.changed=this.prior?.changed
      if(this.prior)this.world.light.set(this.prior.lamp,false)
      delete stage.dataset.gold
    }
    this.dust=undefined;root.className='';root.hidden=true;root.innerHTML='';delete stage.dataset.mystery
  }
  openLetter(){if(this.envelope)this.go('brief')}
  private go(view:View){
    this.cancel();this.desk.unmount();this.world.desktop(false);this.foil?.detach();this.dust=undefined;this.opened=false
    this.matched=this.lens=this.tilt=false
    this.selected=-1;this.brushLine=0
    this.view=view;stage.dataset.mystery=view;root.hidden=false
    this.world.inspect.clear()
    if(this.gold)stage.dataset.gold=view
    if(view==='folder')this.archive.show(this.gold?3:this.index,true)
    else if(view==='shelf'&&!this.gold)this.archive.show()
    else this.archive.reset()
    if(view==='evidence')this.world.desktop(true)
    if(view==='seal')this.world.inspect.take('letter')
    if(view==='shelf'){this.began = true;this.save()}
    if(view==='label'){
      this.hintStep=0;this.undo=undefined
      this.field=Math.max(0,this.draft.indexOf(-1))
      this.ribbon=Math.max(0,this.pins.indexOf(-1))
    }
    if(view==='solved'){this.solved=true;this.save()}
    const scene=view==='seal'||view==='shelf'&&!this.gold||view==='folder'
    root.className=(this.gold?'sCase gCase ':'')+(scene?'mRoom':view==='evidence'?'mDesk':'mTable')
    const home=view==='seal'||view==='shelf'
    const back=home?'home':'shelf'
    const nav=this.gold?this.goldNav(view):`${button(back,icons.prev+(home?'К началу':'Коробки'))}${this.desk.pieces.length&&view!=='evidence'&&view!=='seal'?button('evidence','На стол'):''}${view==='evidence'?button('label','Этикетка'):''}${view==='notebook'||view==='seal'?'':button('notebook',icons.gallery+' Блокнот<span class="mCount" hidden></span>')}`
    root.innerHTML=`<div class="mNav">${nav}</div>
      <div class="mView" tabindex="-1">${this.body(view)}</div>`
    get('.mView').focus({preventScroll:true})
    if(view==='brief'||view==='solved'||(view==='evidence'&&this.desk.has(0))){
      const sample=get('.specimen')
      try{
        this.foil??=new Foil()
        if(view==='evidence')this.foil.mount(sample,()=>this.finish(0),this.foilPose,pose=>{
          if(pose[0]!==this.foilPose?.[0]||pose[1]!==this.foilPose?.[1]){this.foilPose=pose;this.save()}
        })
        else this.foil.mount(sample)
      }catch{
        sample.innerHTML=leafIcon
        sample.classList.add('mFlat')
      }
    }
    if(view==='evidence'){
      this.desk.mount(this.desk.selected)
      if(this.foil)this.foil.updated=()=>this.desk.glassChange(0)
      if(this.desk.has(1)){
        this.prepareDust()
        if(this.cleaned)this.reveal()
        else for(const [x,y,a,b] of this.rubs)this.wipe(x,y,a,b,true)
      }
      if(this.desk.has(2))this.paginate(this.page)
      if(this.desk.has(3))this.syncPlan()
      if(this.desk.has(4))this.arrange(this.split,this.fabric)
      this.desk.kit.track()
    }
    if(view==='notebook')get<HTMLTextAreaElement>('.mReflection').value=this.reflection
    if(view==='label')this.label()
    if(view==='brief'||view==='evidence'||view==='notebook'||view==='label'||view==='solved')this.sound?.page()
    this.host.refresh()
  }
  private goldNav(v:View){
    const desk=v==='evidence',shelf=v==='shelf',book=v==='solved'||v==='label'
    const home=button('home',icons.prev+'В кабинет')
    if(v==='folder')return home+button('letter','Письмо')
    const back=shelf||desk?home:button('shelf',icons.prev+'Папка')
    const table=this.desk.pieces.length&&!desk?button('evidence','На стол'):''
    const album=book?'':button(this.solved?'solved':'label',icons.gallery+' Альбом')
    const other=book?button('toThird','III<span> · Последний камень</span>','chapterNav')+button('toFifth','V<span> · Почти невидимый шов</span>','chapterNav'):''
    return back+(desk?button('shelf','Папка'):table)+(shelf?button('letter','Письмо','sLetterLink'):'')+
      (v==='notebook'?'':button('notebook','Блокнот<span class="mCount" hidden></span>'))+album+other
  }
  private body(v:View):string{
    if(this.gold){
      if(v==='folder')return surface('folder')+'<div class="mFoot">'+tag('Анапский археологический музей · IV · 2007 — 2016')+title('Тайна золотого листа')+'<p class="mGesture"></p>'+row(next('pull','Поднять крышку'))+'</div>'
      if(v==='shelf')return chapter.folder(j=>this.desk.has(j))
      if(v==='solved')return chapter.result(this.plate)
      if(v==='label')return ''
    }
    const i=this.index,n=this.seen.size
    const footer=(body:string)=>`<div class="mFoot">${body}</div>`
    switch(v){
      case 'seal':return surface('seal')+footer(tag('Горгиппия · Музейное расследование')+title('Тайна золотого листа')+next('unseal','Распечатать письмо'))
      case 'brief':return pair(templates[0](),tag('Анапа · Некрополь Горгиппии')+title('Лист без этикетки')+
        '<p>Завтра открывается выставка. На вашем столе — модель находки из раскопок 1975 года. Этикетка пуста. В пяти коробках осталось всё, что удалось собрать об этом предмете.</p><p>Где нашли оригинал? Что он украшал? Восстановите этикетку, которую можно поставить в витрину.</p>'+
        row(next('shelf','К коробкам'))+'<small>Игровая история · Образец и документы воссозданы по научному описанию.</small>')
      case 'shelf':return surface('box')+footer(title(n===5?'Что напишем на этикетке?':'Тайна золотого листа')+
        `<div class="mShelf">${titles.map((t,j)=>button('box'+j,`<em>${roman[j]}${this.desk.has(j)?' ·':''}</em><span>${head[j]}</span>`)).join('')}</div>`+
        row(n===5?next(this.solved?'solved':'label',this.solved?'Этикетка':'Составить этикетку'):button('brief','Письмо')+button('label','Черновик этикетки '+icons.arrow)))
      case 'folder':return surface('folder')+footer(tag('Папка '+roman[i])+title(titles[i])+'<p class="mGesture"></p>'+row(next('pull','Поднять крышку')))
      case 'evidence':return this.desk.markup()+
        '<div class="dFoot"><div class="dText"><strong></strong><div class="mQuestion"></div>'+status+'</div>'+
        '<div class="mTools"></div><div class="mEnd"></div></div>'
      case 'notebook':return `<div class="mNotebook"><div>${tag('Некрополь Горгиппии · 1975')+title('Полевой блокнот')}<p>Моя версия</p>
        <textarea class="mReflection" aria-label="Моя версия и основания" maxlength="480" placeholder="Какое свидетельство изменило моё мнение?"></textarea>
        <div class="mVersions">${this.gold?button('letter','Письмо','mLink')+button('source','Источники','mLink'):''}${this.contour<0?'':button('survey','Обмер · ящик '+(this.contour?'Б':'А'),'mLink')}${this.draft[2]<0?'':button('note3','Место · '+fields[2].options[this.draft[2]],'mLink')}${this.desk.pieces.length?button('paper','Лист для записей','mLink'):''}</div>
        ${row(next(this.solved?'solved':'label',this.gold?'К развороту':this.solved?'К этикетке':'Составить этикетку')+button('reset','Начать заново','mLink'))}
        <small>${this.persistent?'Дело сохраняется в этом браузере.':'Записи доступны до закрытия страницы.'}</small></div>
        <div class="mNotes mPaper">${titles.map((t,j)=>button('note'+j,this.seen.has(j)?record(j,this.marks[j]):`<b>${this.marks[j]} · ${t}</b>${icons.arrow}`)).join('')}</div></div>`
      case 'label':return `<div class="mWork"><div class="mEvidence"></div><div class="mBuild"></div></div>`
      case 'solved':return pair(templates[0](),tag('Горгиппия · Некрополь · 1975')+
        title('Золотые трилистники')+
        '<p class="mId">Склеп II-75 · Саркофаг № 1 · Полевая опись № 8</p>'+
        '<p>В западном саркофаге скального склепа нашли 26 листьев из золотой фольги. Их узор выдавлен штампом. Совсем рядом располагался расписной склеп Геракла.</p>'+
        '<p>Листья могли украшать два погребальных венка или покрывало. При расчистке вещи сдвинулись. Мы знаем место находки, но их первоначальное расположение остаётся загадкой.</p>'+
        row(next('source','Открыть исследование')+button('reset','Новое дело','mLink'))+'<small>Этикетка по материалам Е. М. Алексеевой · Модель условная</small>')
    }
  }
  private say(s:string){get('.mStatus').textContent=s}
  private selectDesk(id:number){
    const i=folderOf(id)
    this.hintStep=0
    if(id===7){
      this.index=7
      get('.dText strong').textContent='Лист для записей'
      get('.mTools').hidden=true
      get('.mEnd').innerHTML=button('kit-pencil','Карандаш')
      const question=get('.mQuestion');question.hidden=false;question.textContent='Что изменило вашу версию?'
      this.say('');return
    }
    this.index=i
    if(i!==0){this.lens=this.tilt=false;this.foil?.magnify(false);get('.specimen')?.classList.remove('dExamine')}
    get('.dText strong').textContent=this.marks[i]+' · '+(id===5?'Калька':id===3?'План склепов':titles[i])
    get('.mTools').innerHTML=controls[i]
    get('.mTools').hidden=i===1&&this.cleaned||i===3&&this.desk.joined
    if(i===2){
      get<HTMLButtonElement>('[data-case-act=prev]').disabled=!this.page
      get<HTMLButtonElement>('[data-case-act=next]').disabled=this.page===2
    }
    if(id===6){
      get('.mTools').innerHTML=button('measureA','Ящик А')+button('measureB','Ящик Б')
      ;['measureA','measureB'].forEach((a,i)=>get('[data-case-act="'+a+'"]').setAttribute('aria-pressed',String(i===this.contour)))
      get('.dText strong').textContent=this.marks[2]+'⁺ · Обмерный лист'
    }
    if(i===4)this.fabricTools()
    if(i===0)this.leafTools()
    get('.mStatus').classList.remove('mNoted')
    const question=get('.mQuestion')
    question.hidden=false
    question.textContent=id===6?'Какой контур соответствует ящику?':prompt[i]
    this.say('')
    get('.mEnd').innerHTML=button('hint','Подсказка','mLink')+
      (!this.gold&&this.seen.size===5?next(this.solved?'solved':'label','К этикетке'):'')
  }
  private leafTools(){
    get('[data-case-act=zoom]').setAttribute('aria-pressed',String(this.lens))
    get('[data-case-act=tilt]').setAttribute('aria-pressed',String(this.tilt))
    get('.specimen').classList.toggle('dExamine',this.lens||this.tilt)
  }
  private finish(i=this.index){
    if(this.seen.has(i)||this.view!=='evidence')return
    this.seen.add(i);this.save();this.sound?.step()
    get('.mCount').textContent=''
    this.selectDesk(this.desk.selected)
    if(this.gold||i!==this.index)return
    get('.mQuestion').hidden=true
    this.say([
      'Что видно на месте выступающих жилок?',
      'Какой признак оказался решающим?',
      'Как соотносятся обмер и подпись на плане?',
      'Ваша версия записана. Что её подтверждает?',
      'Что сохранилось после расчистки?'
    ][i])
    get('.mStatus').classList.add('mNoted')
  }
  private dropped(id:number){
    if(this.desk.has(3))this.syncPlan()
    if(id===0&&this.desk.has(1)&&this.cleaned&&(this.gold||!this.seen.has(1))){
      const j=this.desk.overRow()
      if(j>=0){
        this.match(j)
        if(!this.gold&&this.seen.has(1))this.desk.notice('Оттиск совпал · запись добавлена в блокнот')
      }
    }
  }
  private syncPlan(){
    const m=this.desk.joined
    if(this.matched===m)return
    this.matched=m
    const plan=get('[data-item="5"] .mPlan')
    plan.classList.toggle('aligned',m)
    plan.querySelectorAll('.mPin').forEach(el=>el.remove())
    if(m){
      plan.insertAdjacentHTML('beforeend',[0,1,2].map(j=>button('pin'+j,['№ 1','I-75','№ 2'][j],'mPin')).join(''))
      plan.querySelectorAll('.mPin').forEach((b,k)=>b.setAttribute('aria-pressed',String(this.draft[2]===k)))
      this.sound?.step()
    }
    if(this.index===3)this.selectDesk(this.desk.selected)
    this.desk.kit.track()
  }
  private action(a:string){
    if(this.view==='evidence'&&(this.desk.busy||this.gesture||this.desk.action(a)))return
    const j=Number(a.slice(-1))
    if(/^(box|note)[0-4]$/.test(a)){
      this.index=j
      if(!this.desk.has(j)&&this.gold){this.desk.add(j);this.go('evidence')}
      else if(this.desk.has(j)){this.desk.selected=j===3?5:j;this.go('evidence');this.desk.action('focus')}
      else this.go('folder')
      return
    }
    if(a.startsWith('line')){if(this.index!==1)this.desk.choose(1);this.match(j);return}
    if(a.startsWith('pin')){if(this.index!==3)this.desk.choose(5);this.mark(j);return}
    if(a.startsWith('field')){this.field=j;this.label();this.refocus(a);return}
    if(this.gold){
      if(a.startsWith('plate')){
        this.plate=j;this.save();this.sound?.page()
        get('.gStudies').innerHTML=chapter.studies(this.solved?3:this.ends,this.plate);this.refocus(a);return
      }
      if(a.startsWith('ribbon')){this.ribbon=j;this.label();this.refocus(a);return}
      if(a.startsWith('volume')){this.place(this.ribbon,j);return}
      switch(a){
        case 'letter':this.host.modal(chapter.letter);return
        case 'source':this.host.modal(chapter.reference);return
        case 'hall':this.host.modal(chapter.hall);return
        case 'reset':this.host.modal('<h2 id="dialogTitle">Расследовать заново?</h2><p>Освободить стол и удалить записи и разворот «Тайна золотого листа»? Остальные дела сохранятся.</p><button data-new-gold>Начать заново</button><button data-close>Отмена</button>');return
        case 'toFifth':this.host.home();document.getElementById('seamStart')!.click();return
        case 'toThird':this.host.home();document.getElementById('stoneStart')!.click();return
        case 'edit':this.back=false;this.go('label');return
        case 'side':this.back=!this.back;this.hintStep=0;this.label();this.sound?.page();this.refocus(a);return
        case 'undoChoice':
          if(this.undo){
            const u=this.undo
            this.solved=u.solved;this.draft=u.answers;this.field=u.field;this.pins=u.pins;this.ribbon=u.ribbon;this.back=u.back
            this.undo=undefined;this.save();this.label();this.sound?.page()
          }else this.say('На этом развороте пока нечего отменять.')
          return
        case 'hint':if(this.view==='label'){
          const i=this.hintStep++%2
          this.say(chapter.questions[Number(this.back)][i])
          get('[data-case-act=hint]').textContent=i?'Подсказка':'Ещё одна подсказка'
          return
        }
      }
    }
    if(a.startsWith('option')){this.choose(j);return}
    switch(a){
      case 'home':this.host.home();return
      case 'unseal':this.world.inspect.use();return
      case 'pull':this.archive.pull(this.opened?'file':'cap',1,true);this.sound?.step();return
      case 'paper':this.go('evidence');this.desk.action('kit-notes');return
      case 'survey':if(this.desk.has(6)){this.desk.selected=6;this.go('evidence');this.desk.action('focus')}return
      case 'measureA':case 'measureB':
        this.contour=a==='measureA'?0:1
        if(!this.contour)this.solved=false
        this.selectDesk(6)
        if(this.readBook)this.finish(2)
        get('.mQuestion').hidden=true
        this.say('Ваша версия · ящик '+(this.contour?'Б':'А')+'.')
        this.sound?.step();this.save();return
      case 'flip':
        if(get('.specimen').classList.contains('mFlat'))this.finish()
        else this.foil?.flip()
        this.sound?.step();return
      case 'deskHelp':
        this.host.modal(`<h2 id="dialogTitle">За рабочим столом</h2>
          <p>Потяните за ярлык, поверните за круглый уголок. Ярлык сбоку достаёт лист из стопки. Два нажатия на ярлык приближают его. Колесо и щипок меняют масштаб, дерево под рукой сдвигает стол.</p>
          <p>«Рядом» ждёт второго предмета. «На просвет» делает верхнюю бумагу полупрозрачной. Калька уже пропускает свет.</p>
          <p>Значки возвращают инструменты к выбранному листу. Возьмите лупу за обод. Потяните край плафона или нажмите выключатель на подставке.</p>
          <p>Середина линейки служит для переноса, конец для поворота. Кнопки «К А» и «К Б» помогают приложить ноль к обмеру. Масштаб дан только на обмерном листе.</p>
          <p>Тяните карандаш за корпус. Коснитесь его, чтобы писать. Ведите по бумаге, в том числе вдоль линейки. Обратный конец стирает. Писать можно на ${this.marks[2]}⁺, ${this.marks[3]}⁺ и в своих пометках.</p>
          <p>G — лупа, T — линейка, P — грифель, E — ластик, N — пометки. L выбирает лампу. Стрелки передвигают предмет или направляют свет. С Shift шаг меньше, карандаш проводит линию. R поворачивает, Ctrl+Z отменяет штрих. Esc откладывает инструмент, 0 показывает весь стол.</p><button data-close>К столу</button>`)
        return
      case 'zoom':this.desk.action('focus');this.desk.kit.action('kit-loupe');return
      case 'tilt':
        this.tilt=!this.tilt;this.leafTools()
        if(this.tilt)this.desk.action('focus')
        return
      case 'brush':this.sweep();return
      case 'prev':this.paginate(this.page-1);return
      case 'next':this.paginate(this.page+1);return
      case 'bands':this.arrange(this.split);return
      case 'fabric':this.arrange(this.split,true);return
      case 'hint':{
        const level=this.hintStep++%2
        get('.mQuestion').hidden=true
        const options=this.index===3&&this.matched?['Сопоставьте цифры на двух листах.','Сравните с длиной ящика в книжке. Коснитесь выбранного обозначения на кальке.']:hints[this.index]
        this.say(this.gold?options[level].replace('III⁺','В⁺'):options[level])
        get('[data-case-act=hint]').textContent=level?'Подсказка':'Как это сделать?'
        return
      }
      case 'check':this.check();return
      case 'reset':this.host.modal('<h2 id="dialogTitle">Расследовать заново?</h2><p>Освободить стол, очистить заметки и этикетку по делу золотого листа? Альбом пяти историй останется на месте.</p><button id="return" data-new-case>Да, начать заново</button><button data-close>Отмена</button>');return
      case 'source':this.host.modal(`<h2 id="dialogTitle">Откуда мы это знаем</h2><p>Екатерина Михайловна Алексеева. «Некрополь античного города Горгиппии. Комплекс гробниц рубежа II–III вв. н. э.». Институт археологии РАН, 2021.</p><p>На с. 182–183 описаны соседство склепов, обмеры, расчистка и содержимое саркофагов. На с. 183 даны полевая опись № 8 и обе версии назначения. См. также рис. 104–106.</p><p>Модель листа, письмо, калька и страницы книжки созданы для игры. В книге можно увидеть сами находки.</p><p><a target="_blank" rel="noopener noreferrer" href="${study}#page=186">Научная публикация на сайте Анапского музея</a></p><p>Для чтения PDF нужен интернет. Ориентируйтесь по печатным номерам страниц.</p><button data-close>Вернуться к этикетке</button>`);return
      default:this.go(a as View)
    }
  }

  private refocus(action:string){
    if(this.gold)get('[data-case-act="'+action+'"]')?.focus({preventScroll:true})
  }
  private remember(){
    this.undo={solved:this.solved,answers:[...this.draft],pins:[...this.pins],field:this.field,ribbon:this.ribbon,back:this.back}
  }
  private place(ribbon:number,book:number){
    this.remember()
    this.pins[ribbon]=book
    if(ribbon!==book)this.solved=false
    const next=this.pins.indexOf(-1)
    this.ribbon=next<0?ribbon:next
    this.save();this.sound?.step();this.label()
    this.refocus(next<0?'check':'ribbon'+next)
  }
  private label(){
    if(this.gold){
      const view=get('.mView'),top=view.scrollTop
      view.innerHTML=chapter.spread(this.back?chapter.library(this.pins,this.ribbon):chapter.editor(this.draft,this.field,this.solved?3:this.ends,this.plate))
      view.scrollTop=top
      return
    }
    const f=fields[this.field]
    get('.mEvidence').innerHTML=tag('Сверка · '+(this.field+1)+' из 4')+title('Ваша этикетка')+
      '<p>Выберите строку и перенесите в неё подпись. Можно нажать на подпись. Если сомневаетесь, раскройте записи ниже.</p>'+
      '<div class="mRefs">'+f.refs.map(j=>this.seen.has(j)?'<details><summary>'+roman[j]+' · '+trail[j]+'</summary><p>'+observations[j]+'</p></details>':button('box'+j,'Заглянуть в папку '+roman[j]+icons.arrow)).join('')+'</div>'
    get('.mBuild').innerHTML=`<div class="mLabel mPaper"><div class="foliohead">Горгиппия · 1975 <span>Черновик</span></div>
      ${fields.map((item,k)=>button('field'+k,`<span>${item.name}</span><b>${item.options[this.draft[k]]||'·······'}</b>`,this.field===k?'focus':'')).join('')}</div>
      <div class="mOptions">${f.options.map((s,k)=>`<button data-grip="option" data-case-act="option${k}" aria-pressed="${k===this.draft[this.field]}">${s}</button>`).join('')}</div>
      ${status}${row(next('check','Сверить этикетку'))}`
  }
  private choose(j:number){
    if(this.gold)this.remember()
    this.draft[this.field]=j
    if(j!==fields[this.field].key)this.solved=false
    this.sound?.step();this.save()
    const blank=this.draft.indexOf(-1)
    if(blank>=0)this.field=blank
    this.label()
    get<HTMLButtonElement>(blank<0?'[data-case-act="check"]':'[data-case-act="option0"]').focus({preventScroll:true})
  }
  private checkGold(blank:number,bad:number){
    // A defensible caption and two sources count. A particular gesture doesn't.
    const uncertain=blank<0&&bad<0&&this.contour===0
    const missing=this.pins.indexOf(-1)
    const wrong=this.pins.findIndex((v,i)=>v!==i)
    if(blank>=0||bad>=0||uncertain){
      this.back=false
      this.field=uncertain?2:blank>=0?blank:bad
      this.label()
      this.say(uncertain?'Какая деталь выступала за края другой? Сравните выбранный контур с записью о ящике.':
        blank>=0?'В этикетке остались пустые строки.':chapter.errors[bad])
      if(uncertain)get('.mStatus').insertAdjacentHTML('beforeend',button('survey','К обмеру','mLink'))
      this.refocus('field'+this.field)
    }else if(wrong>=0){
      this.back=true;this.ribbon=missing>=0?missing:wrong
      this.label()
      this.say(missing>=0?'К какой книге относится эта закладка?':wrong===1?'Где вы нашли размеры ящика?':'Кто составил музейный альбом-каталог?')
      this.refocus('ribbon'+this.ribbon)
    }else{
      this.back=false;this.go('solved');return
    }
    get('.mStatus').scrollIntoView({block:'nearest'})
  }
  private check(){
    const blank=this.draft.indexOf(-1),bad=fields.findIndex((f,i)=>this.draft[i]!==f.key)
    if(this.gold){this.checkGold(blank,bad);return}
    if(this.seen.size<5){
      const missing=titles.findIndex((_,i)=>!this.seen.has(i))
      this.field=fields.findIndex(f=>f.refs.includes(missing));this.label()
      this.say(missing===2?'Не хватает сопоставления книжки с обмерным листом.':'Для проверки не хватает наблюдений. Посмотрите папку '+roman[missing]+'.');return
    }
    if(this.contour===0){
      this.say('У размера есть противоречие. Какой детали соответствует длина в книжке?')
      get('.mStatus').insertAdjacentHTML('beforeend',button('survey','К обмеру','mLink'));return
    }
    if(blank>=0||bad>=0){
      this.field=blank>=0?blank:bad;this.label()
      this.say(blank>=0?'В этикетке остались пустые строки.':'Есть нестыковка. Сопоставьте '+fields[bad].compare.toLowerCase()+'.')
      return
    }
    this.go('solved')
  }
  private prepareDust(){
    const c=this.dust=get<HTMLCanvasElement>('.mDust canvas').getContext('2d',{willReadFrequently:true})!
    const rng=random(675)
    const gradient=c.createLinearGradient(0,0,810,540)
    gradient.addColorStop(0,'#c7af84');gradient.addColorStop(.52,'#ae8b63');gradient.addColorStop(1,'#886544')
    c.fillStyle=gradient;c.fillRect(0,0,840,600)
    for(let i=0;i<32000;i++){
      const s=1+3*rng()**4
      c.fillStyle=rng()>.48?'#64442736':'#ffe6b933'
      c.fillRect(840*rng(),600*rng(),s,s)
    }
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<65;i++){
      const x=rng()*840,y=i<37?rng()*118:555+rng()*45
      const g=c.createRadialGradient(x,y,0,x,y,100)
      g.addColorStop(0,'#000');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(x-100,y-100,200,200)
    }
    c.fillStyle='#000';c.lineCap='round'
  }
  private wipe(x:number,y:number,xx:number,yy:number,replay=false){
    if(!replay&&this.rubs.length<2400)this.rubs.push([x,y,xx,yy].map(Math.round))
    const c=this.dust!
    for(const [w,a] of [[134,.17],[109,.5],[85,1]]){
      c.strokeStyle='rgba(0,0,0,'+a+')';c.lineWidth=w
      c.beginPath();c.moveTo(x,y);c.lineTo(xx+.001,yy);c.stroke()
    }
    if(replay)return
    const brush=get('.mBrush')
    brush.style.left=xx/8.4+'%';brush.style.top=yy/6+'%'
    this.desk.glassChange(1)
    this.foley()
  }
  private readDust(){
    if(this.cleaned)return
    const c=this.dust!
    const data=c.getImageData(45,161,750,350).data
    let visible=0
    for(let y=0;y<350;y+=10)for(let x=0;x<750;x+=10)if(data[(y*750+x)*4+3]<64)visible++
    if(visible>2160){
      this.cleaned=true;this.rubs=[];this.reveal()
      this.selectDesk(1);this.sound?.page()
    }
    this.save()
  }
  private reveal(){
    this.dust!.clearRect(0,0,840,600)
    get('.mBrush').style.display='none'
    get('.mDust').dataset.grip='clean'
    get('.mDust').classList.add('clean')
    root.querySelectorAll<HTMLButtonElement>('.mList button').forEach(b=>b.disabled=false)
    if(this.gold)this.lineChoice()
    else if(this.seen.has(1))this.tickLine()
  }
  private tickLine(){
    const line=get('[data-case-act=line2]')
    line.classList.add('match')
    get('[data-case-act=line2] em').insertAdjacentHTML('beforeend',leafIcon)
  }
  private lineChoice(){
    root.querySelectorAll('.mList button').forEach((el,k)=>el.setAttribute('aria-pressed',String([2,0,1][k]===this.draft[0])))
  }
  private match(j:number){
    if(this.gold&&this.cleaned){
      // The visitor may change the proposed match without receiving a verdict.
      this.draft[0]=[2,0,1][j]
      if(j!==2)this.solved=false
      this.lineChoice()
      if(this.seen.has(1)){this.save();this.sound?.step()}
      else this.finish(1)
      return
    }
    if(!this.cleaned||this.seen.has(1))return
    if(j!==2){get('.mQuestion').hidden=true;this.say(j===0?'У образца нет прорези для глаза. Какая деталь повторяется на его поверхности?':'У этой записи в центре круга точка. Сравните с прожилками листа.');return}
    this.draft[0]=1
    this.tickLine();this.finish(1)
  }
  private mark(j:number){
    if(!this.matched)return
    this.draft[2]=j
    if(j!==fields[2].key)this.solved=false
    root.querySelectorAll('.mPin').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===j)))
    if(this.seen.has(3)){this.save();this.sound?.step()}
    else this.finish()
  }
  private sweep(){
    const y=[188,278,368,458,518][this.brushLine++%5]
    this.wipe(0,y,840,y);this.readDust()
  }
  private paginate(n:number){
    const old=this.page
    this.page=clamp(n,0,2)
    const f=get('.mFront')
    f.innerHTML=sheet(this.page);f.style.transform=''
    get('.mUnder').innerHTML=sheet(Math.min(2,this.page+1))
    if(this.index===2&&this.desk.selected===2){
      get<HTMLButtonElement>('[data-case-act=prev]').disabled=!this.page
      get<HTMLButtonElement>('[data-case-act=next]').disabled=this.page===2
    }
    get('.mCorner').hidden=this.page===2
    if(old!==this.page){
      this.sound?.page()
      if(!this.reduced)f.animate([{transform:'rotateY(-34deg)',opacity:.78},{transform:'rotateY(0)',opacity:1}],{duration:270,easing:'ease-out'})
    }
    if(this.page===2)this.readBook=true
    if(this.readBook&&this.contour!==-1)this.finish(2)
    this.save()
  }
  private fabricTools(){
    get('[data-case-act=bands]').setAttribute('aria-pressed',String(!this.fabric))
    get('[data-case-act=fabric]').setAttribute('aria-pressed',String(this.fabric))
  }
  private arrange(n:number,fabric=false){
    this.split=n=clamp(n,0,26);this.fabric=fabric
    get<HTMLInputElement>('.mRail input').value=String(n)
    get('.mRail').hidden=fabric
    get('.mArrangement').style.setProperty('--spread',String(Number(fabric)))
    get('.mArrangement').classList.toggle('fabric',fabric)
    get('.mBalance').textContent=String(n);get('.mBalance.right').textContent=String(26-n)
    if(this.index===4)this.fabricTools()
    root.querySelectorAll<HTMLElement>('.mArrangement i').forEach((leaf,j)=>{
      const left=j<n,count=left?n:26-n
      const a=(left?j:j-n)*2*Math.PI/count
      const x=(left?26:74)+Math.sin(a)*18,y=43-Math.cos(a)*25
      const X=13+(j%7)*12.4+(j>=21?12:0),Y=14+Math.floor(j/7)*19
      leaf.style.left=(fabric?X:x)+'%';leaf.style.top=(fabric?Y:y)+'%'
      leaf.style.rotate=(fabric?Math.sin(j)*23:a*180/Math.PI)+'deg'
      leaf.style.width=(fabric?8:Math.min(8.7,117/count))+'%'
    })
    if(fabric){this.ends|=2;if(this.index===4)this.plate=1}
    else if(n===13){this.ends|=1;if(this.index===4)this.plate=0}
    get('.mCaption').textContent=fabric?'Одно покрывало · 26 листьев':n===13?'Две равные группы · по 13 листьев':'Ленты · пробная раскладка'
    if(this.ends===3)this.finish(4)
    this.save();if(this.index===4)this.foley()
  }
  private foley(){
    if(performance.now()-this.cue>225){this.sound?.step();this.cue=performance.now()}
  }
  private down(e:PointerEvent){
    const target=(e.target as HTMLElement).closest<HTMLElement>('[data-grip]')
    if(this.view==='evidence'){
      const hit=e.target as HTMLElement
      const grip=target?.dataset.grip
      const work=grip==='dust'||grip==='leaf'&&(this.lens||this.tilt)||
        grip==='page'&&Math.abs(this.desk.relative(2,e.clientX,e.clientY).x)>92||
        grip==='arrange'&&!!hit.closest('i')&&!this.fabric
      if(this.desk.down(e,work))return
    }
    if(!target||!e.isPrimary||e.button!==0||this.gesture)return
    let kind=target.dataset.grip!
    if(kind==='clean'||kind==='trace')return
    const x=e.clientX,y=e.clientY
    if(kind==='arrange'){
      if(this.fabric||!(e.target as HTMLElement).closest('.mArrangement i'))return
      const leaf=(e.target as HTMLElement).closest<HTMLElement>('.mArrangement i')!
      leaf.classList.add('carrying')
    }
    if(kind==='folder'){
      if(!this.archive.grab(x,y))return
      kind=this.archive.handle
    }
    this.gesture={id:e.pointerId,x,y,px:x,py:y,kind,start:this.archive.progress}
    target.setPointerCapture(e.pointerId)
    if(kind==='option'||kind==='ribbon')this.selected=Number(target.dataset.caseAct!.slice(-1))
    if(kind==='leaf'&&this.lens)this.lensAt(x,y)
    if(kind==='dust')this.brush(x,y,x,y)
    if(kind==='page')get('.mBook').classList.add('turning')
  }
  private lensAt(x:number,y:number){
    const p=this.desk.relative(0,x,y),r=get('.specimen')
    this.foil?.lensAt(p.x/r.clientWidth+.5,p.y/r.clientHeight+.5)
  }
  private brush(x:number,y:number,xx:number,yy:number){
    const el=get('.mDust')
    const a=this.desk.relative(1,x,y),b=this.desk.relative(1,xx,yy)
    const X=(x:number)=>420+x*840/el.clientWidth,Y=(y:number)=>300+y*600/el.clientHeight
    this.wipe(X(a.x),Y(a.y),X(b.x),Y(b.y))
  }
  private amount(d:Gesture,y:number){
    return clamp(d.start+(d.y-y)/Math.max(92,Math.min(innerHeight*.225,innerWidth*.35)))
  }
  private move(e:PointerEvent){
    const d=this.gesture,x=e.clientX,y=e.clientY
    if(this.view==='evidence'&&this.desk.move(e,!!d))return
    if(!d){
      if(this.view==='shelf'&&!this.gold){
        const hit=this.archive.hit(x,y)
        get('.mSurface').style.cursor=hit>=0?'pointer':'default'
        root.querySelectorAll('.mShelf button').forEach((b,j)=>b.classList.toggle('aim',j===hit))
      }
      return
    }
    if(e.pointerId!==d.id)return
    switch(d.kind){
      case 'arrange':{
        const leaf=get('.mArrangement .carrying')
        const a=this.desk.relative(4,d.x,d.y),b=this.desk.relative(4,x,y)
        leaf.style.translate='calc(-50% + '+(b.x-a.x)+'px) calc(-50% + '+(b.y-a.y)+'px)'
        break
      }
      case 'leaf':
        if(this.lens)this.lensAt(x,y)
        else this.foil?.turn(x-d.px,y-d.py)
        break
      case 'cap':case 'file':this.archive.pull(d.kind,this.amount(d,y));break
      case 'dust':this.brush(d.px,d.py,x,y);break
      case 'page':{
        const t=clamp((this.desk.relative(2,d.x,d.y).x-this.desk.relative(2,x,y).x)/get('.mBook').offsetWidth,-1,1)
        if(t>0&&this.page<2)get('.mFront').style.transform='rotateY('+(-t*140)+'deg)'
        break
      }
      case 'ribbon':case 'option':{
        const b=get('[data-case-act="'+d.kind+this.selected+'"]')
        b.classList.add('moving')
        b.style.transform=`translate(${x-d.x}px,${y-d.y}px) rotate(-4deg)`
        break
      }
    }
    d.px=x;d.py=y
  }
  private up(e:PointerEvent){
    if(this.view==='evidence'&&this.desk.up(e))return
    const d=this.gesture
    if(!d||d.id!==e.pointerId)return
    this.gesture=undefined
    const x=e.clientX,y=e.clientY,tap=Math.hypot(d.x-x,d.y-y)<9
    switch(d.kind){
      case 'arrange':{
        this.releaseLeaf()
        const a=this.desk.relative(4,d.x,d.y),b=this.desk.relative(4,x,y)
        if(tap||a.x*b.x<0)this.arrange(this.split+(a.x<0?-1:1))
        break
      }
      case 'seal':if(tap||Math.hypot(d.x-x,d.y-y)>55)this.action('unseal');break
      case 'box':{
        const j=this.archive.hit(x,y)
        if(j>=0&&tap)this.action('box'+j)
        break
      }
      case 'leaf':this.foil?.release();if(tap&&!this.lens)this.action('flip');break
      case 'cap':case 'file':this.archive.pull(d.kind,tap?1:this.amount(d,y),true);this.sound?.step();break
      case 'dust':this.readDust();break
      case 'page':
        get('.mBook').classList.remove('turning')
        const start=this.desk.relative(2,d.x,d.y).x,dx=start-this.desk.relative(2,x,y).x
        this.paginate(this.page+(tap?(start>0?1:-1):dx>24?1:dx< -24?-1:0));break
      case 'ribbon':{
        const volume=document.elementFromPoint(x,y)?.closest<HTMLElement>('.gVolume')
        this.releaseTag()
        if(volume)this.place(this.selected,Number(volume.dataset.caseAct!.slice(-1)))
        else if(tap)this.action('ribbon'+this.selected)
        break
      }
      case 'option':{
        const at=document.elementFromPoint(x,y)
        const ok=tap||at?.closest('.mLabel')
        this.releaseTag()
        if(ok)this.choose(this.selected)
        break
      }
    }
  }
  private releaseLeaf(){
    const leaf=get('.mArrangement .carrying')
    if(leaf){leaf.classList.remove('carrying');leaf.style.translate=''}
  }
  private releaseTag(){
    const b=get('.mOptions .moving,.gRibbons .moving')
    if(b){b.style.transform='';b.classList.remove('moving')}
  }
  cancel(){this.desk.cancel();this.cancelWork()}
  private cancelWork(){
    const d=this.gesture
    if(!d)return
    this.gesture=undefined
    if(d.kind==='cap'||d.kind==='file')this.archive.pull(d.kind,d.start,true)
    if(d.kind==='option'||d.kind==='ribbon')this.releaseTag()
    if(d.kind==='arrange')this.releaseLeaf()
    if(d.kind==='page'){get('.mFront').style.transform='';get('.mBook').classList.remove('turning')}
    this.foil?.release()
  }
  keyboard(e:KeyboardEvent){
    if((e.target as HTMLElement).closest('textarea')&&e.key!=='Escape')return
    if(this.view==='evidence'&&this.desk.kit.keyboard(e)){e.preventDefault();return}
    if(e.altKey||e.metaKey||e.ctrlKey)return
    const k=e.key
    if(k==='Escape'){
      if(this.view==='evidence'&&this.desk.comparing)this.desk.action('beside')
      else if(this.envelope||this.view==='shelf'||this.gold&&this.view==='folder')this.host.home()
      else this.go('shelf')
    }else if(this.view==='shelf'&&/^[1-5]$/.test(k))this.action('box'+(Number(k)-1))
    else if(k==='Enter'&&!(e.target as HTMLElement).closest('button,input'))get<HTMLButtonElement>('.mNext')?.click()
    else if(e.code==='KeyM')document.getElementById('sound')!.click()
    else if(this.view==='evidence'&&k.startsWith('Arrow')&&!(e.target as HTMLElement).closest('input')){
      const dx=Number(k==='ArrowRight')-Number(k==='ArrowLeft'),dy=Number(k==='ArrowDown')-Number(k==='ArrowUp')
      this.desk.nudge(dx,dy)
    }else if(this.view==='evidence'&&['+','=','-','0','r','R'].includes(k)){
      this.desk.action(k==='0'||k==='-'?'overview':k.toLowerCase()==='r'?'turn':'focus')
    }else return
    e.preventDefault()
  }
  tick(dt:number,reduced:boolean){
    this.reduced=reduced
    if(this.view==='evidence'){
      this.desk.kit.tick()
      if(this.foil&&this.desk.has(0))this.desk.kit.foil(this.foil)
      root.classList.toggle('still',reduced)
    }
    this.foil?.draw(Math.min(.08,dt),reduced)
    if(this.view!=='folder')return
    if(this.gesture)return
    if(this.archive.raised&&!this.opened){
      this.opened=true
      get('.mGesture').textContent=''
      get('[data-case-act=pull]').innerHTML='Вынуть папку '+icons.arrow
    }
    if(this.archive.taken){
      if(this.gold)this.go('shelf')
      else{this.desk.add(this.index);this.go('evidence')}
    }
  }
}
