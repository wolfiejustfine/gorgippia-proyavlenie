import './jubilee.css'
import {icons} from './content'
import {art} from './media'
import {chapters,illustration,legend,dedication,routeFile,routeSheet,type Entry} from './jubileePages'
import type {Foley} from './sound'

type Host={refresh:()=>void,modal:(s:string)=>void,home:()=>void,sound:()=>Foley|undefined,pages:()=>Entry[],visit:(i:number)=>void}
type View='album'|'center'|'yard'|'camera'|'portrait'|'names'|'route'
const stage=document.getElementById('stage')!,root=document.getElementById('jubilee')!
const key='gorgippia.jubilee.v1'
const valid=(i:number)=>Number.isInteger(i)&&i>=0&&i<5
const button=(id:string,title:string,cls='')=>`<button data-j="${id}" class="${cls}">${title}</button>`
const control=(id:string)=>root.querySelector<HTMLButtonElement>('[data-j="'+id+'"]')
const home=()=>button('home',icons.prev+'В кабинет','jLink')
const mock=[{detail:1},{reading:1},{},{plate:0},{folds:false}].map(s=>({...s,done:true,opened:true,note:''}))
const tag=(s:string)=>`<small class="jOver">${s}</small>`
const get=(selector:string)=>root.querySelector<HTMLElement>(selector)!
const storageNames=chapters.map(c=>'gorgippia.'+c.id+'.v1').concat(key)

export class Jubilee{
  private view?:View
  private pages:Entry[]=[]
  private demo=false
  private selected=0
  private flipped=new Set<number>()
  private pinned=false
  private returnTo:View='album'
  private chosen=new Set<number>()
  private hint=0
  private trial=false
  private developed=false
  private saved=''
  private routeEdited=false
  private timer=-1
  private count=0
  private reverse=false
  get active(){return !!this.view}
  private get foley(){return this.host.sound()}
  private get complete(){return this.pages.filter(p=>p.done).length}
  private get current(){return this.pages[this.selected]}
  constructor(private host:Host){
    root.addEventListener('click',e=>{
      const b=(e.target as Element).closest<HTMLButtonElement>('[data-j]')
      if(this.active&&b&&!b.disabled)this.act(b.dataset.j!)
    })
  }
  open(i?:number){
    this.foley?.unlock()
    this.demo=false
    this.pages=this.host.pages()
    this.selected=this.pages.findIndex(p=>p.done)
    this.flipped.clear()
    this.chosen.clear()
    this.developed=false
    this.trial=false
    this.routeEdited=false
    try{this.saved=localStorage.getItem(key)||''}catch{}
    try{
      const data=JSON.parse(this.saved||'{}')
      if(valid(data.selected))this.selected=data.selected
      if(Array.isArray(data.flipped))for(const id of data.flipped)if(valid(id)&&this.pages[id].done)this.flipped.add(id)
      if(Array.isArray(data.route)){
        this.routeEdited=true
        for(const id of data.route)if(valid(id))this.chosen.add(id)
      }
      this.developed=data.developed===true
    }catch{}
    if(!this.routeEdited)this.defaultRoute()
    if(i!==undefined&&valid(i))this.selected=i
    if(!valid(this.selected))this.selected=0
    this.showAlbum()
    this.host.refresh()
  }
  preview(i:number,view:'album'|'route'|'yard'|'camera'|'portrait'){
    this.demo=true;this.pages=mock;this.selected=i
    this.flipped.clear();this.trial=this.developed=false;this.defaultRoute()
    this.go(view);this.returnTo='album'
  }
  private defaultRoute(){
    this.chosen=new Set(this.pages.flatMap((p,i)=>p.done?[i]:[]))
    if(!this.chosen.size)this.chosen.add(0)
  }
  private save(){
    if(this.demo)return
    this.saved=JSON.stringify({selected:this.selected,flipped:[...this.flipped],route:this.routeEdited?[...this.chosen]:undefined,developed:this.developed})
    try{localStorage.setItem(key,this.saved)}catch{}
  }
  close(){
    if(!this.active)return
    this.timer=-1;this.view=undefined;this.pinned=false;this.pages=[]
    root.replaceChildren();root.hidden=true;delete stage.dataset.jubilee
  }
  nextVisitor(){
    if(!this.active||this.demo)return
    try{
      for(const name of storageNames)localStorage.removeItem(name)
    }catch{
      // With disabled storage a new document is a fresh, memory-only visit.
      try{if(storageNames.some(name=>localStorage.getItem(name)!==null)){
        this.host.modal('<h2 id="dialogTitle">Сохранения недоступны</h2><p>Браузер не разрешил очистить записи. Проверьте настройки хранения.</p><button data-close>Назад</button>')
        return
      }}catch{}
    }
    location.reload()
  }
  showAlbum(){this.go('album')}
  private go(view:View,focus?:string){
    this.timer=-1;this.pinned=false;this.reverse=false;this.hint=0
    if(view==='route'||view==='names')this.returnTo=this.view??'album'
    this.view=view;stage.dataset.jubilee=view;root.hidden=false
    root.scrollTop=0;this.render(focus)
    this.foley?.page()
  }
  private render(focus?:string){
    const view=this.view!
    const body=view==='album'?this.album():view==='center'?this.center():view==='names'?this.names():view==='route'?this.route():view==='camera'?this.camera():this.dedication(view==='portrait')
    const left=view==='album'?home():button('back',icons.prev+(view==='camera'?'Во двор':view==='route'||view==='names'?'Назад':'В альбом'),'jLink')
    const top=this.demo?button('leave','Показ ведущего · Выйти','jDemo'):view==='album'?button('demo','Показ ведущего','jLink'):''
    root.innerHTML=`<div class="jNav">${left}${top}</div><div class="jSheet">${body}</div>`
    if(this.pinned)get('.jNote').textContent=this.current.note.trim()
    const active=focus?control(focus):null
    if(active)active.focus({preventScroll:true})
    else root.focus({preventScroll:true})
  }
  private credits(i:number){
    const c=chapters[i]
    return `<span class="jCredits">${tag('На обороте &nbsp; / &nbsp; '+c.index)}
      ${c.people.map(([name,work])=>`<span><b>${name}</b> ${work}</span>`).join('')}
      <small>${c.credit}</small></span>`
  }
  private album(){
    const i=this.selected,p=this.current,c=chapters[i],reverse=this.flipped.has(i)
    const sheet=p.done?button('flip',(reverse?this.credits(i):illustration(i,p))+`<span class="jTurn">${icons.flip} ${reverse?'К изображению':'Перевернуть'}</span>`, 'jFrame'+(reverse?' jReverse':'')):
      button('visit',`<span class="jSpine">${c.index}</span><span class="jTurn">${p.opened?'Продолжить расследование':'Открыть коробку'} ${icons.arrow}</span>`,'jFrame jMissing')
    return `<div class="jBook sBook"><section class="sPaper jLeft">
      ${tag(c.index+' &nbsp; / &nbsp; '+c.era)}<h2>${c.title}</h2>
      ${sheet}
      <div class="jLegend">${p.done?legend(i,p):'Место для вашего разворота'}</div>
      <div class="jRow">${p.done?button('visit',this.demo?'К своему делу':'Открыть разворот','jInk'):''}
      ${p.done&&p.note.trim()?button('pin',this.pinned?'Убрать запись':'Из блокнота','jInk'):''}</div>
      ${this.pinned?'<div class="jNote"></div>':''}
    </section>
    <section class="sPaper jRight">
      ${tag('Проявление &nbsp; / &nbsp; 1977 — 2027')}
      <h2>Пять десятилетий</h2>
      <div class="jIndex">${this.pages.map((s,n)=>`<button data-j="pick${n}" aria-pressed="${i===n}" aria-label="${chapters[n].title} · ${s.done?'Разворот готов':s.opened?'В работе':'Открыть вкладку'}">
        <span class="jMini">${s.done?illustration(n,s):`<span class="jRoman">${chapters[n].index}</span>`}${this.flipped.has(n)?'<i></i>':''}</span>
        <span>${chapters[n].era}</span></button>`).join('')}
        <button data-j="yard" class="jWindow"><span class="jMini">2027</span><span>Общий снимок</span></button>
      </div>
      <div class="jRow"><span class="jTotal">${this.demo?'Показ ведущего':'Готово '+this.complete+' из 5'}</span>${button('yard','Во двор '+icons.arrow,'jSeal')}</div>
    </section></div>
    <div class="jFoot">${button('names','Узнать имена','jLink')+button('route','Мой маршрут','jLink')+(this.demo?'':button('reset','Новый посетитель','jLink'))}</div>`
  }
  private center(){
    return `<div class="jLast sPaper">${tag('Пять историй &nbsp; / &nbsp; '+chapters[this.selected].era)}
    <h2>${chapters[this.selected].title}</h2>
    ${this.credits(this.selected)}
    ${this.pinned?'<div class="jNote"></div>':''}
    <div class="jRow">${this.current.note.trim()?button('pin',this.pinned?'Убрать запись':'Из блокнота','jInk'):''}
    ${button('yard','Общий снимок '+icons.arrow,'jSeal')}</div></div>`
  }
  private names(){
    const list=new Map<string,number[]>()
    this.pages.forEach((s,i)=>{if(s.done)for(const [name] of chapters[i].people)list.set(name,[...list.get(name)??[],i])})
    return `<div class="sPaper jNames">${tag('Анапский археологический музей &nbsp; / &nbsp; 1977 — 2027')}
      <h2>Кто остался за кадром?</h2>
      ${list.size?`<div class="jRoster">${Array.from(list,([name,items])=>`<div><b>${name}</b>${items.map(i=>button('case'+i,chapters[i].index+' · '+chapters[i].title,'jInk')).join('')}</div>`).join('')}</div>`:
        '<p>Здесь появятся имена с оборотов ваших отпечатков.</p>'}
      <div class="jLegend">Имена из материалов расследований. Состав коллектива для юбилейной съёмки ещё не указан.</div>
      <div class="jRow">${button('album','Вернуться к альбому','jSeal')}</div></div>`
  }
  private route(){
    const nums=this.stops()
    return `<div class="jRoute sBook"><section class="sPaper jLeft">${tag('Прогулка &nbsp; / &nbsp; Анапа')}
      <h2>Куда заглянуть?</h2>
      ${chapters.map((c,i)=>`<button class="jStop" data-j="stop${i}" aria-pressed="${this.chosen.has(i)}"><i>${this.chosen.has(i)?'✓':''}</i>${c.place}</button>`).join('')}
      <div class="jRow">${button('all','Все пять','jInk')+button('one','Только '+chapters[this.selected].index,'jInk')}</div>
      </section><section class="sPaper jRight">${routeSheet(nums)}</section></div>
      <div class="jFoot">${nums.length?button('download','Сохранить маршрут','jLink')+button('print','Печать','jPrimary'):'Выберите хотя бы одно место'}</div>`
  }
  private stops(){return chapters.flatMap((_,i)=>this.chosen.has(i)?[i]:[])}
  private download(){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([routeFile(this.stops())],{type:'text/html;charset=utf-8'}))
    a.download='Горгиппия — мой маршрут.html'
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  private dedication(staged:boolean){
    const src=staged?art.portrait:art.dig
    const caption=staged?'Постановочная репетиция · Вымышленные персонажи':'Двор заповедника · 2 мая 2021 года · Фото Alexxx1979'
    const title=staged?'Общий снимок':'Двор Горгиппии'
    return `<div class="jFinal">
      <div class="sPaper jPrint">
        <button data-j="reverse" class="jYard">
          ${this.reverse?`<span class="jYardBack">${tag('На обороте &nbsp; / &nbsp; Анапа')}<span>${staged?'На первом кадре кто-то оставался у камеры. На этом он уже рядом.':'Вспомните, кто сохранил эту улицу. Кого хочется позвать на общий снимок?'}</span>
          <small>${staged?'Оба изображения созданы для репетиции с помощью ImageGen.':'Для юбилейного портрета 2027 года в альбоме оставлено место.'}</small></span>`:
            `<img draggable="false" alt="${caption}" src="${src}">`}
          <span class="jTurn">${icons.flip} ${this.reverse?'К снимку':'Оборот'}</span>
        </button>
        <div class="jLegend">${caption}</div>
      </div>
      <div class="jDedication">
        ${tag(staged?'Репетиция финала &nbsp; / &nbsp; 2027':'Проявление &nbsp; / &nbsp; 1977 — 2027')}
        <h2>${title}</h2><p>${dedication}</p>
        <b>Анапский археологический музей</b>
        <div class="jRow">${button('names','Узнать имена','jLink')+button('route','Мой маршрут','jLink')}</div>
        <div class="jRow">${button('camera',staged?'Снять ещё раз':'Репетиция съёмки',staged?'jLink':'jPrimary')}
        ${!staged&&this.developed?button('portrait','К пробному портрету','jLink'):''}
        ${button('home','Вернуться к столу','jLink')}</div>
      </div></div>`
  }
  private camera(){
    return `<div class="jStudio"><div class="jFinder">
      <img src="${art.gather}" alt="Постановочный кадр. Группа во дворе, справа свободное место." draggable="false">
      <i></i><i></i><i></i><i></i><b role="status" aria-live="polite"></b>
      <small>1/125 &nbsp; · &nbsp; f/5.6 &nbsp; · &nbsp; 50 мм</small></div>
      <section>${tag('Репетиция &nbsp; / &nbsp; 2027')}<h2>Все здесь?</h2>
      <div class="jRig">
        <button data-j="direct"><span class="jRound"></span>Спуск</button>
        <button data-j="delay"><span class="jDial"><i></i></span>С задержкой</button>
      </div>
      ${this.trial?`<button data-j="proof" class="jTrial sPaper"><img src="${art.gather}" alt="Пробный снимок"><span>Пробный отпечаток</span></button>`:''}
      <div class="jRow">${button('hint','Подсказка','jLink')+button('cancel','Отменить','jLink')}</div>
      <div class="jTip" role="status"></div>
      <small class="jWarning">Постановочные кадры. Люди на них вымышлены.</small>
      </section></div>`
  }
  private flash(){
    if(!stage.classList.contains('reduced'))get('.jFinder').animate([{opacity:.12},{opacity:1}],{duration:270})
    this.foley?.shutter()
  }
  private startTimer(){
    this.timer=0;this.count=0
    get('.jStudio').classList.add('jTaking')
    for(const id of ['direct','delay','hint','proof']){const el=control(id);if(el)el.disabled=true}
    get('.jTip').textContent=''
    control('cancel')!.focus({preventScroll:true})
    this.tick(0)
  }
  tick(dt:number){
    if(this.view!=='camera'||this.timer<0)return
    this.timer+=Math.min(.25,dt)
    if(this.count<3&&this.timer>=this.count){
      get('.jFinder b').textContent=String(3-this.count++)
      this.foley?.beep()
    }
    if(this.count===3&&this.timer>=3){
      this.count++;get('.jFinder b').textContent=''
      const photo=root.querySelector<HTMLImageElement>('.jFinder img')!
      photo.src=art.portrait;photo.alt='Постановочный портрет с фотографом'
      control('cancel')!.textContent='К отпечатку'
      this.flash();this.developed=true;this.save()
    }
    if(this.timer>=4)this.go('portrait')
  }
  private act(a:string){
    const n=Number(a.slice(-1))
    if(a.startsWith('case')&&valid(n)){this.host.visit(n);return}
    if(a.startsWith('pick')&&valid(n)){
      this.pinned=false;this.selected=n;this.save();this.render(a);this.foley?.step();root.scrollTop=0;return
    }
    if(a.startsWith('stop')&&valid(n)){
      this.routeEdited=true
      if(this.chosen.has(n))this.chosen.delete(n);else this.chosen.add(n)
      this.save();this.render(a);return
    }
    switch(a){
      case 'home':this.host.home();return
      case 'visit':this.host.visit(this.selected);return
      case 'album':this.showAlbum();return
      case 'back':{
        if(this.view==='album')this.host.home()
        else if(this.view==='names'||this.view==='route')this.go(this.returnTo)
        else this.go(this.view==='camera'?'yard':'album')
        return
      }
      case 'demo':
        this.demo=true;this.pages=mock;this.selected=0;this.flipped.clear()
        this.trial=this.developed=false;this.defaultRoute();this.showAlbum();return
      case 'leave':this.open();return
      case 'flip':{
        const was=this.flipped.delete(this.selected)
        if(!was)this.flipped.add(this.selected)
        this.save();this.pinned=false
        if(!was&&this.flipped.size===5){this.go('center');return}
        this.render('flip');this.foley?.page();return
      }
      case 'pin':this.pinned=!this.pinned;this.render(a);this.foley?.step();return
      case 'names':case 'route':case 'yard':case 'camera':case 'portrait':this.go(a);return
      case 'reverse':this.reverse=!this.reverse;this.render(a);this.foley?.page();return
      case 'all':case 'one':
        this.routeEdited=true
        this.chosen=new Set(a==='one'?[this.selected]:chapters.map((_,i)=>i))
        this.save();this.render(a);return
      case 'print':window.print();return
      case 'download':this.download();return
      case 'direct':
        if(this.timer>=0)return
        this.trial=true;this.render(a);this.flash();return
      case 'proof':this.host.modal(`<h2 id="dialogTitle">Пробный отпечаток</h2><img src="${art.gather}" alt="Проба без фотографа"><p>Группа во дворе · Постановочный кадр</p><p>Кадр из репетиции автоспуска.</p><button data-close>К камере</button>`);return
      case 'delay':if(this.timer<0)this.startTimer();return
      case 'cancel':if(this.count===4)this.go('portrait');else {this.timer=-1;this.render('delay')}return
      case 'hint':get('.jTip').textContent=++this.hint%2?'Кто сделал этот снимок?':'Включите автоспуск. Тогда фотограф успеет вернуться в ряд.';return
      case 'reset':this.host.modal('<h2 id="dialogTitle">Начать новый сеанс?</h2><p>Удалить пять разворотов, записи, рисунки и раскладки дел I–V в этом браузере? Архивные режимы сохранятся.</p><button data-close>Оставить всё</button><button data-visitor>Очистить пять дел</button>');return
    }
  }
  keyboard(e:KeyboardEvent){
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
    if(e.key==='Escape')this.act(this.timer>=0?'cancel':'back')
    else if(e.code==='KeyM')document.getElementById('sound')!.click()
    else if(this.view==='album'&&['ArrowLeft','ArrowRight'].includes(e.key))this.act('pick'+((this.selected+(e.key==='ArrowRight'?1:4))%5))
    else if(this.view==='album'&&/^[1-5]$/.test(e.key))this.act('pick'+(Number(e.key)-1))
    else return
    e.preventDefault()
  }
}
