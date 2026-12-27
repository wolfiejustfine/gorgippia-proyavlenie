import './film.css'
import {icons} from '../content'
import type {makeWorld} from '../world'
import type {Jubilee} from '../jubilee'
import type {Foley} from '../sound'
import {chapters as cases} from '../jubileePages'
import {SetManager} from './stage'
import {at,clock,chapters,shots,duration,voice,sounds,decodeTakes,ease} from './script'

type Host={audio?:Foley,modal:(s:string)=>void,reduced:()=>boolean,sound:()=>boolean,change:(v:boolean)=>void,home:()=>void,start:(i:number)=>void}
const stage=document.getElementById('stage')!,panel=document.querySelector('dialog')!
const el=(s:string)=>document.getElementById(s)!
const btn=(s:string)=>el(s) as HTMLButtonElement
const action=(id:string,title:string,icon:string)=>`<button id="dm${id}" title="${title}" aria-label="${title}">${icon}</button>`
const volume='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg>'
const muted=volume.replace('M16 8q4 4 0 8M19 5q7 7 0 14','M16 9l6 6m0-6-6 6')
const ui=`
<section id="director" hidden tabindex="-1" aria-label="Шесть минут, чтобы увидеть музей">
  <div id="dmIntro">
    <div class="dmLogo">${btn('home').innerHTML}</div>
    <div class="dmLead">
      <div class="dmYears">АНАПА &nbsp; / &nbsp; 1977 — 2027</div>
      <h2>Проявление</h2>
      <p>Шесть минут, чтобы увидеть музей</p>
      <div class="dmStart">
        <button id="dmGo">${icons.play}Начать показ <span>6:00</span></button>
        <button id="dmHost">С ведущим ${icons.arrow}</button>
      </div>
      <label class="dmChoice"><input id="dmStaged" type="checkbox">Репетиция финала с вымышленными людьми</label>
    </div>
    <div class="dmTail"><button id="dmCabinet">${icons.gallery} В кабинет</button><span>50 лет археологическому заповеднику «Горгиппия»</span></div>
  </div>
  <div id="dmPicture" hidden>
    <div id="dmAlbum"></div><div id="dmShade"></div><div id="dmCurtain"></div>
    <div id="dmChapter"></div><div id="dmSource"></div>
    <div id="dmCaptions"><span id="dmText"></span></div>
    <div id="dmControls">
      <div class="dmUpper"><button id="dmExit">${icons.prev} В кабинет</button>
        <div><button id="dmGive">Передать зрителю ${icons.arrow}</button>
        ${action('Sound','Звук',volume)}${action('Full','Во весь экран',icons.expand)}</div>
      </div>
      <div class="dmLower">
        ${action('Pause','Пауза',icons.pause)}${action('Prev','Предыдущая глава',icons.prev)}
        ${action('Again','Повторить эпизод',icons.flip)}${action('Next','Следующая глава',icons.next)}
        <div class="dmTrack"><input type="range" min="0" max="${duration}" value="0" step=".1" id="dmSeek" aria-label="Время показа">
        ${chapters.slice(1).map(([time])=>`<i style="left:${time/duration*100}%"></i>`).join('')}</div>
        <output id="dmTime">00:00 / 06:00</output>
        <select id="dmSelect" aria-label="Перейти к главе">${chapters.map(([a,b],n)=>`<option value="${n}">${clock(a)} · ${b}</option>`).join('')}</select>
        ${action('CC','Субтитры','CC')}
      </div>
    </div>
  </div>
  <button id="dmReturn" hidden>${icons.play}<span>Продолжить показ</span><b></b></button>
</section>
<button id="directorStart" title="Шесть минут, чтобы увидеть музей">${icons.play} Показ 6:00</button>`

export class Director{
  private set?:SetManager
  private hostMode=false
  private manual=false
  private paused=false
  private staged=false
  private cc=true
  private shownUntil=0
  private visibility=false
  private hover=false
  private frame=-1
  private line=-2
  private lastSound=-1
  private sea=-1
  private t=0
  private epoch=0
  private audioOrigin=0
  private force=true
  private recordings=new Map<number,AudioBuffer>()
  active=false
  get inspectReady(){return this.manual&&!!this.set?.inspectReady&&!panel.open}
  private get playing(){return this.active&&!this.manual&&!this.paused&&!document.hidden&&!panel.open}
  constructor(private world:Awaited<ReturnType<typeof makeWorld>>,private jubilee:Jubilee,private host:Host){
    stage.insertAdjacentHTML('beforeend',ui)
    const click=(id:string,fn:()=>void)=>btn('dm'+id).onclick=fn
    const portrait=matchMedia('(orientation:portrait)')
    const park=()=>{(portrait.matches?el('cover'):stage).append(btn('directorStart'))}
    park();portrait.addEventListener('change',park)
    btn('directorStart').onclick=()=>this.menu()
    click('Cabinet',()=>this.exit())
    click('Go',()=>this.begin(false));click('Host',()=>this.begin(true))
    click('Exit',()=>this.exit())
    click('Prev',()=>this.chapter(-1));click('Next',()=>this.chapter(1))
    click('Again',()=>this.seek(shots[at(shots,this.t)][0],true))
    click('Give',()=>this.hand())
    click('Return',()=>this.back())
    click('Pause',()=>this.pause())
    click('Full',()=>btn('full').click())
    click('Sound',()=>this.sound())
    click('CC',()=>{this.cc=!this.cc;this.line=-2;this.force=true;this.updateButtons()})
    el('dmSeek').oninput=e=>this.seek(+(e.target as HTMLInputElement).value)
    el('dmSelect').onchange=e=>this.seek(chapters[+(e.target as HTMLSelectElement).value][0])
    el('dmPicture').addEventListener('pointermove',()=>this.reveal())
    el('dmPicture').addEventListener('pointerdown',e=>{
      if((e.target as Element).closest('button,select,input')){this.reveal();return}
      if(e.pointerType==='touch'||!this.visibility){this.reveal();return}
      this.pause()
    })
    for(const bar of document.querySelectorAll<HTMLElement>('.dmUpper,.dmLower')){
      bar.onpointerenter=e=>{this.hover=e.pointerType==='mouse'}
      bar.onpointerleave=()=>{this.hover=false;this.reveal()}
    }
    el('director').addEventListener('focusin',()=>this.reveal())
    window.addEventListener('resize',()=>{this.force=true})
    document.addEventListener('fullscreenchange',()=>this.updateButtons())
    // Never let an inter-case link in a guest's trial switch to a real save.
    stage.addEventListener('click',e=>{
      if(!this.active||!this.manual)return
      const b=(e.target as Element).closest<HTMLElement>('button')
      if(!b)return
      const a=b.dataset.caseAct??'',j=b.dataset.j??''
      if(/^(home|to[A-Z]|nextCase|reset$)/.test(a)||/^(home|visit|leave|case\d|reset)$/.test(j)||b.hasAttribute('data-jubilee')){
        e.preventDefault();e.stopImmediatePropagation();this.back()
      }
    },true)
    if(location.hash!=='#cabinet')this.menu()
    if(host.audio)void decodeTakes(host.audio.ctx,(i,take)=>{
      this.recordings.set(i,take)
      if(!this.active)return
      if(this.playing)this.schedule(i,take)
      if(this.recordings.size===1)this.updateButtons()
      if(this.line===i){this.line=-2;this.force=true}
    })
  }
  private menu(){
    stage.dataset.director='menu';el('director').hidden=false
    el('dmPicture').hidden=true;el('dmReturn').hidden=true;el('dmIntro').hidden=false
    el('director').focus({preventScroll:true})
  }
  private begin(hosted:boolean){
    this.host.audio?.unlock()
    this.staged=(el('dmStaged') as HTMLInputElement).checked
    this.hostMode=hosted;this.manual=this.paused=this.hover=false
    this.cc=true;this.active=true;stage.dataset.director='play'
    el('dmPicture').hidden=false;el('dmIntro').hidden=true
    el('director').focus({preventScroll:true})
    if(!this.set){
      this.set=new SetManager(this.world,this.jubilee,{
        home:()=>this.back(),refresh:()=>{},modal:s=>this.host.modal(s.replace(/<button[^>]*data-(?:new-|erase|visitor)[^>]*>.*?<\/button>/g,'')),
        sound:()=>this.manual?this.host.audio:undefined})
    }
    this.world.models.prepare()
    this.set.start()
    this.seek(0,true)
    this.show(false)
    this.shownUntil=0
  }
  private show(v:boolean){
    this.visibility=v
    el('dmPicture').classList.toggle('dmVisible',v)
    el('dmControls').setAttribute('aria-hidden',String(!v))
  }
  private reveal(){
    this.shownUntil=performance.now()+2400
    if(!this.visibility)this.show(true)
  }
  private chapter(by:number){
    const i=at(chapters,this.t)+by
    if(chapters[i])this.seek(chapters[i][0])
  }
  private seek(t:number,play=false){
    this.t=Math.max(0,Math.min(duration-.03,t))
    if(play)this.paused=false
    this.lastSound=at(sounds,this.t-.001)
    this.host.audio?.cancelEffects()
    this.frame=-1;this.force=true;this.sync();this.reveal()
    this.tick(performance.now(),0)
  }
  private pause(){
    this.paused=!this.paused;this.reveal();this.sync()
  }
  private sound(){
    if(!this.host.audio)return
    this.host.audio.unlock();this.host.change(!this.host.sound());this.sync()
  }
  private hand(){
    if(!this.active||this.manual)return
    this.manual=true;this.hover=false;stage.dataset.director='guest'
    el('dmPicture').hidden=true;el('dmReturn').hidden=false
    el('dmReturn').querySelector('b')!.textContent=clock(this.t)
    this.sync()
    this.set!.hand(this.t,this.staged)
  }
  private back(){
    if(!this.manual)return
    this.manual=false;this.set!.clear()
    stage.dataset.director='play';el('dmPicture').hidden=false;el('dmReturn').hidden=true
    el('director').focus({preventScroll:true})
    this.seek(this.t,true)
  }
  letter(){this.set?.letter()}
  openBox(index:number){if(this.inspectReady)this.set?.openBox(index)}
  abort(){
    if(this.active)this.set?.stop()
    this.active=false;this.manual=false
    this.host.audio?.stop();this.host.audio?.seaLevel(.29)
    this.host.audio?.cancelEffects()
    el('director').hidden=true
    delete stage.dataset.director;delete stage.dataset.take
    btn('directorStart').hidden=true
  }
  private exit(){
    this.abort();btn('directorStart').hidden=false
    this.host.home()
  }
  private updateButtons(){
    const config=(id:string,label:string,icon:string)=>{
      const b=btn('dm'+id)
      if(b.title===label)return
      b.title=label;b.setAttribute('aria-label',label);b.innerHTML=icon
    }
    config('Pause',this.paused?'Продолжить':'Пауза',this.paused?icons.play:icons.pause)
    const full=!!document.fullscreenElement,sound=this.host.sound()
    config('Full',full?'Выйти из полноэкранного режима':'Во весь экран',full?icons.reduce:icons.expand)
    config('Sound',sound?'Выключить звук':'Включить звук',sound?volume:muted)
    btn('dmFull').hidden=!document.fullscreenEnabled
    btn('dmSound').hidden=!this.host.audio
    btn('dmCC').setAttribute('aria-pressed',String(!sound||this.cc))
    btn('dmCC').disabled=!this.recordings.size||!sound
    btn('dmCC').title=sound?(this.cc?'Скрыть субтитры':'Показать субтитры'):'Субтитры включены при выключенном звуке'
    btn('dmCC').hidden=!this.recordings.size
    btn('dmGive').hidden=!this.hostMode&&!this.paused
  }
  private schedule(i:number,take:AudioBuffer){
    const [start,end]=voice[i]
    this.host.audio?.narrate(take,this.audioOrigin+start,end-start)
  }
  sync(){
    if(!this.active)return
    const a=this.host.audio
    a?.stop();a?.update(this.playing||this.manual&&!document.hidden&&!panel.open,this.host.sound())
    this.line=-2;this.sea=-1
    this.epoch=performance.now()-1000*this.t
    if(a&&this.playing&&this.host.sound()){
      this.audioOrigin=a.ctx.currentTime-this.t
      this.recordings.forEach((take,i)=>this.schedule(i,take))
    }
    this.updateButtons()
    this.force=true
    if(this.manual)a?.seaLevel(.18)
  }
  keyboard(e:KeyboardEvent){
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
    const target=e.target as HTMLElement
    if(this.manual){
      if(e.key==='Escape'){this.back();e.preventDefault()}
      else if(e.code==='KeyM'&&!target.closest('textarea,input'))this.sound()
      else this.set!.keyboard(e)
      return
    }
    if(e.key==='Tab'){this.reveal();return}
    if(target.matches('select,input')&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown','Enter'].includes(e.key))return
    if(e.key==='Escape')this.exit()
    else if(e.code==='Space')this.pause()
    else if(e.code==='KeyM')this.sound()
    else if(e.code==='KeyF')btn('dmFull').click()
    else if(e.code==='KeyR')btn('dmAgain').click()
    else if(e.code==='KeyH')this.hand()
    else if(e.key==='ArrowRight')this.chapter(1)
    else if(e.key==='ArrowLeft')this.chapter(-1)
    else if(/^[0-6]$/.test(e.key))this.seek(chapters[+e.key][0])
    else return
    e.preventDefault()
  }
  private track(t:number){
    const a=this.host.audio
    const n=at(voice,t),line=n>=0&&t<voice[n][1]?n:-1
    const bed=t<2?.04:t<31?.27:t<39?.055:t>=153&&t<163?.045:t>=321&&t<335?.32:t>=335&&t<343?.02:.17
    const buffer=this.recordings.get(line),level=buffer?bed*.48:bed
    if(this.sea!==level){this.sea=level;a?.seaLevel(level)}
    if(line!==this.line){
      this.line=line
      el('dmText').textContent=line>=0&&(this.cc||!this.host.sound()||!buffer)&&!(t>=343&&t<353)?voice[line][2]:''
    }
    const next=at(sounds,t)
    if(next!==this.lastSound&&this.playing){
      this.lastSound=next
      if(a&&this.host.sound()&&next>=0&&t-sounds[next][0]<.95){
        const id=sounds[next][1]
        switch(id){
          case 'file':case 'lid':a.handle(id==='lid',true);break
          case 'page':case 'step':case 'beep':case 'liquid':case 'shutter':a[id]();break
          case 'pivot':case 'lamp':case 'loupe':case 'draw':case 'ruler':a.tool(id);break
        }
      }
    }
  }
  tick(now:number,dt:number){
    if(!this.active||document.hidden||panel.open)return
    if(this.manual){this.set!.guestTick(dt,this.host.reduced());return}
    if(!this.playing&&!this.force)return
    const t=this.playing?Math.max(this.t,(now-this.epoch)/1000):this.t
    if(t>=duration){this.exit();return}
    this.t=t
    const i=at(shots,t),ch=at(chapters,t),[start,set,id]=shots[i]
    if(this.visibility&&now>this.shownUntil&&!this.hover&&!this.paused&&!el('dmControls').matches(':has(:focus-visible)'))this.show(false)
    this.set!.draw(t,now,dt,this.host.reduced(),this.staged,this.force||i!==this.frame)
    this.track(t)
    if(this.frame!==i){
      this.frame=i
      const c=cases[ch-1]
      el('dmChapter').innerHTML=set==='box'?`<small>${c.index} &nbsp; / &nbsp; ${c.era}</small>${c.title}`:
        id==='morning'?'<small>Анапа &nbsp; / &nbsp; 1977 — 2027</small>Горгиппия':id==='invitation'?'<small>Юбилейный альбом</small>Откройте любую коробку':''
      el('dmSource').textContent=id==='dedication'?'':set==='street'?(t<47?'Александр Байдуков · 28 августа 2017':'По воспоминаниям Зои Лемякиной · 2000'):
        set==='neokl'?(t<103?'Снимки из публикации Андрея Новичихина · 2018':'Досье Неокла'):
        set==='stone'?(t<137?'Двор · Alexxx1979 · 2 мая 2021':'Зоя Лемякина · «Горгиппийский сборник» · 2000'):
        set==='gold'?(t<196?'Игровая модель · золотая фольга':t<214?'По обмерам Е. М. Алексеевой · 2021':t<228?'Условная раскладка · 26 трилистников':'Условные обложки'):
        set==='seam'?(t<267?'Учебный рисунок по описанию':'По публикации Полины Шляховой · 2025'):
        set==='courtyard'?(t>=330&&this.staged?'Постановочная репетиция · Люди вымышлены':'Двор Горгиппии · 2 мая 2021 · Alexxx1979'):''
      btn('dmPrev').disabled=!ch;btn('dmNext').disabled=ch===chapters.length-1
      ;(el('dmSelect') as HTMLSelectElement).value=String(ch)
    }
    const range=el('dmSeek') as HTMLInputElement
    if(this.visibility||this.force||now%250<40){
      range.value=String(t)
      range.style.setProperty('--at',t/duration*100+'%')
      el('dmTime').textContent=clock(t)+' / 06:00'
    }
    const end=shots[i+1]?.[0]??duration
    const cut=(x:number)=>1-ease(x/.39)
    let opacity=0
    if(shots[i-1]?.[1]!==set)opacity=cut(t-start)
    if(shots[i+1]?.[1]!==set)opacity=Math.max(opacity,cut(end-t))
    if(this.host.reduced()||this.paused||this.force&&t>0)opacity=0
    el('dmCurtain').style.opacity=String(opacity)
    el('dmChapter').style.opacity=String(ease((t-start)/.86)*ease((end-t)/.91))
    this.force=false
  }
}
