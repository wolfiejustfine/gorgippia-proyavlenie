import './research.css'
import {saveVisit} from './visit'
import {art,photos} from './media'
import {icons,photoCard} from './content'
import type {makeWorld} from './world'
import type {Foley} from './sound'
import {roman,decade,stories,events,historyURL} from './stories'

type World=Awaited<ReturnType<typeof makeWorld>>
type Page='envelope'|'letter'|'shelf'|'folder'|'key'|'chest'|'film'|'bath'|'glass'|'time'|'light'|'pot'|'result'|'album'|'camera'|'count'|'final'
type Host={refresh:()=>void,modal:(html:string)=>void,home:()=>void,sound:()=>Foley|undefined}
const el=(id:string)=>document.getElementById(id)!
const root=el('research'),stage=el('stage'),launch=el('investigate')
const storageKey='gorgippia.album.v1'
const tasks:Page[]=['key','glass','time','light','pot']
const photosOnFilm=['Мостовая между стенами','Двор с раскопом','Два сосуда','Стеклянная витрина']
const tools=[
  ['Маленький кувшин над стеклянной полкой',54,18,16,24],
  ['Широкая низкая чаша без ручек',57,83,22,22],
  ['Высокая чашка с ручкой справа',81,80,16,20]
] as const
const btn=(a:string,l:string,c='')=>`<button data-do="${a}" class="${c}">${l}</button>`
const primary=(a:string,l:string)=>btn(a,l+icons.arrow,'rNext')
const eyebrow=(s:string)=>`<div class="overline">${s}</div>`
const credit=(i:number)=>btn('credit',`Фото · ${photos[i].author} · ${photos[i].date}`,'rSource')
const plate=(i:number)=>i===3?`<div class="catalogue">${eyebrow('Анапа · 2015')}<strong>Золото<br>Горгиппии</strong><small>Альбом-каталог<br>А. Новичихин · О. Галут</small></div>`:
  `<img draggable="false" alt="${photos[stories[i].photo].title}" src="${photos[stories[i].photo].url}">`
const desk=(visual:string,body:string)=>`<div class="rDesk"><div class="rArt">${visual}</div><div class="rText">${body}</div></div>`
const note=(s='')=>`<div id="rNote" role="status">${s}</div>`
const hint=btn('hint','Подсказка','rHint')
const headline=(s:string)=>`<h2>${s}</h2>`
const lead=(s:string)=>`<p>${s}</p>`
const stamp=(i:number)=>eyebrow(`Папка ${roman[i]} &nbsp; / &nbsp; ${stories[i].year}`)
const foot=(s:string)=>`<div class="rFoot">${s}</div>`
const row=(s:string)=>`<div class="rRow">${s}</div>`

export class Research {
  page?:Page
  private index=0
  private done=new Set<number>()
  private ended=false
  private persistent=true
  private opened=false
  private turn=0
  private target=0
  private age=0
  private frame=-1
  private selected=-1
  private tiles:number[]=[]
  private showing=false
  private found=new Set<number>()
  private drag?:{id:number,x:number,y:number,n:number}
  private reduced=false
  private completed=false
  private fromAlbum=false
  develop=0

  get active(){return !!this.page}
  get usesProp(){return ['envelope','key','chest','film'].includes(this.page!)}
  get bath(){return this.page==='bath'}
  get time(){return this.age}
  get animated(){return this.bath||this.world.archive.moving||this.usesProp}
  get pausedScene(){return this.active&&!this.animated}
  private get story(){return stories[this.index]}
  private get audio(){return this.host.sound()}
  constructor(private world:World,private host:Host){
    try{
      const data=JSON.parse(localStorage.getItem(storageKey)||'{}')
      if(Array.isArray(data.album))for(const i of data.album)if(Number.isInteger(i)&&stories[i])this.done.add(i)
      this.ended=this.done.size===5&&data.final===true
      this.opened=!!data.opened
    }catch{this.persistent=false}
    this.setLabel()
    launch.onclick=()=>{this.audio?.unlock();this.go(this.opened?'shelf':'envelope')}
    root.onclick=e=>{
      const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-do]')
      // Pointer gestures commit on pointerup. Touch Chrome also emits a click
      // on the newly rendered tile. Keep zero-detail clicks for the keyboard.
      if(b?.dataset.do?.startsWith('tile')&&e.detail!==0)return
      if(b&&!b.disabled)this.act(b.dataset.do!)
      else if(this.page==='glass'&&!this.completed&&(e.target as HTMLElement).closest('.rGlass'))this.say('Посмотрите ещё раз. '+tools[this.found.size][0]+'.')
    }
    root.onpointerdown=e=>this.down(e)
    root.onpointermove=e=>this.move(e)
    root.onpointerup=e=>this.up(e)
    root.onlostpointercapture=root.onpointercancel=()=>this.stopDrag()
  }
  private setLabel(){
    launch.innerHTML=icons.gallery+'Пять историй'+(this.opened?' · '+this.done.size+'/5':'')
    launch.title='Пять расследований в кабинете археолога'
    launch.removeAttribute('disabled')
  }
  private save(){
    try{
      localStorage.setItem(storageKey,JSON.stringify({album:[...this.done],final:this.ended,opened:this.opened}))
    }catch{this.persistent=false}
    this.setLabel()
  }
  enter(i:number){
    this.audio?.unlock()
    this.opened=true;this.save();this.pick(i)
  }
  reset(){
    this.done.clear();this.ended=this.opened=false;this.save();this.go('envelope')
  }
  close(){
    this.world.archive.reset();this.page=undefined;this.drag=undefined
    delete stage.dataset.research;root.hidden=true;root.innerHTML=''
  }
  openLetter(){if(this.page==='envelope')this.go('letter')}
  private go(next:Page){
    const was=this.page
    this.age=0;this.completed=false;this.frame=-1;this.drag=undefined
    this.page=next;stage.dataset.research=next;root.hidden=false
    const {inspect,archive}=this.world
    if(next!=='chest')inspect.clear()
    if(next==='shelf'||next==='folder'){
      archive.show(next==='folder'?this.index:-1)
      if(next==='shelf'){this.opened=true;this.save()}
      if(next==='folder')this.audio?.page()
    }else archive.reset()
    if(next==='envelope')inspect.take('letter')
    if(next==='key')inspect.take('key')
    if(next==='chest')inspect.use()
    if(next==='film'){inspect.take('loupe');inspect.centerFrame(1);inspect.use()}
    if(next==='bath'){
      this.turn=this.develop=this.target=0
      this.world.selectPhoto(1)
    }
    if(next==='pot'){
      this.tiles=[4,2,8,0,1,7,3,5,6];this.selected=-1;this.showing=false
    }
    if(next==='glass'||next==='light'||next==='time')this.found.clear()
    if(next==='result'){
      this.fromAlbum=was==='album'
      this.done.add(this.index);this.save()
    }
    if(next==='final'){
      this.ended=true;this.save();this.audio?.shutter()
    }else if(!this.usesProp&&next!=='count'&&next!=='folder')this.audio?.page()
    this.render()
    this.host.refresh()
  }
  private render(){
    const p=this.page!,album=p==='album',shelf=p==='shelf'
    const left=shelf||p==='envelope'?'exit':p==='letter'?'envelope':'shelf'
    const top=`<div class="rBar">${btn(left,icons.prev+(left==='exit'?'К началу':left==='envelope'?'Конверт':'К коробкам'))}${album?'':btn('album',icons.gallery+`Альбом · ${this.done.size}/5`)}</div>`
    const scene=['envelope','shelf','folder','key','chest','film','bath'].includes(p)
    root.className=scene?'rScene':'rShade'
    root.innerHTML=top+`<div class="rPage" tabindex="-1">${this.body(p)}</div>`
    root.querySelector<HTMLElement>('.rPage')!.focus({preventScroll:true})
    if(p==='chest')root.querySelector<HTMLButtonElement>('[data-do="film"]')!.disabled=true
    if(p==='pot')this.layoutTiles()
    if(p==='time')this.chronology()
  }
  private body(p:Page):string{
    const i=this.index,s=this.story
    switch(p){
      case 'envelope':return foot(eyebrow('Кабинет археолога  /  пять расследований')+headline('Кто остался после экспедиции?')+primary('unseal','Распечатать письмо'))
      case 'letter':return desk(`<figure class="rPrint fragment"><div></div><figcaption>Анапа · Фрагмент снимка</figcaption></figure>`,
        eyebrow('Письмо к юбилею · Игровая история')+headline('Найдите эту улицу')+
        lead('В конверте остался уголок фотографии. Где целый кадр? Начните с коробки за 1977 год, когда в Анапе создали заповедник.')+
        lead('В каждой из пяти коробок — история одного десятилетия. Соберите их в альбом и сделайте общий снимок.')+primary('shelf','К архивным коробкам')+credit(1))
      case 'shelf':return `<div class="rHit" data-surface="shelf"></div>`+foot(
        headline(this.done.size===5?'Пять историй в альбоме':!this.done.size?'В какой коробке 1977 год?':'Какую папку откроем теперь?')+
        `<div class="rShelf">${stories.map((_,j)=>btn('box'+j,`<b>${roman[j]}${this.done.has(j)?'<em>✓</em>':''}</b><span>${decade(j)}</span>`)).join('')}</div>`+
        (this.done.size===5?primary('camera','Общий снимок'):btn('letter','Перечитать письмо','rSource')))
      case 'folder':return `<div class="rHit" data-surface="folder"></div>`+foot(stamp(i)+headline(s.title)+lead(s.work)+
        row(primary('task',this.done.has(i)?'Пройти ещё раз':'Достать папку')+(this.done.has(i)?btn('result','Читать запись','rHint'):'')))
      case 'key':return foot(stamp(i)+headline('К чему подойдёт ключ?')+lead('На столе осталась запертая шкатулка.')+primary('chest','Открыть шкатулку'))
      case 'chest':return foot(headline('Сравните мостовую с фрагментом')+
        row(btn('film','Взять лупу и найти негатив'+icons.arrow,'rNext')+btn('credit','Снимок крупно','rHint')))
      case 'film':return foot(headline('На каком кадре та же улица?')+
        lead('Ведите лупу по плёнке или выберите номер.')+
        row(photosOnFilm.map((_,j)=>btn('frame'+j,'0'+(j+1),'rFrame')).join('')+primary('print','Проверить кадр')+hint)+note())
      case 'bath':return `<div class="rHit" data-surface="bath"></div>`+foot(headline('Проявите мостовую')+lead('Проведите по кювете трижды или покачайте её кнопкой.')+row(btn('rock','Покачать · 0/3','rNext'))+note())
      case 'glass':return desk(`<div class="rGlass">${plate(i)}${tools.map(([name,x,y,w,h],j)=>`<button aria-label="${name}" data-do="find${j}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></button>`).join('')}</div>`,
        stamp(i)+headline(s.title)+lead('Коснитесь нужного предмета на снимке витрины 2021 года.')+note('1 / 3 · '+tools[0][0])+hint+credit(2))
      case 'time':return desk(`<div class="rTimeline"></div>`,stamp(i)+headline(s.title)+lead('Как всё происходило? Выберите запись для выделенного года.')+note()+hint)
      case 'light':return desk(`<div class="rIndex" data-surface="light">${eyebrow('Анапа  /  2015')}<h3>Золото Горгиппии</h3><span>Альбом-каталог · Издание второе</span><div class="rNames"><b>Андрей Новичихин</b><b>Ольга Галут</b></div><small>Библиографическая карточка · Макет</small></div>`,
        stamp(i)+headline(s.title)+lead('Кто подготовил каталог? Проведите пятном света по двум строкам на карточке. Остановитесь в середине каждой строки.')+
        note('Прочитано имён · 0/2')+btn('beam','Сдвинуть свет','rHint'))
      case 'pot':return desk(`<div class="rPuzzle" data-surface="pot"></div>`,stamp(i)+headline(s.title)+lead('Поменяйте два фрагмента фотографии местами. Нажмите на них по очереди или перетащите один на другой.')+
        note()+row(btn('sample','Свериться с фото','rHint')+hint)+credit(3))
      case 'result':return desk(`<figure class="rPrint">${plate(i)}<figcaption>${i===3?'Библиографическая карточка · Макет':credit(s.photo)}</figcaption></figure>`,
        stamp(i)+headline(s.discovery)+lead(s.fact)+`<p class="rLook">${s.look}</p>`+
        row(primary(this.fromAlbum?'album':this.done.size===5?'camera':'shelf',this.fromAlbum?'К альбому':this.done.size===5?'Общий снимок':'К коробкам')+btn('source','Источник','rHint')))
      case 'album':return `<div class="rCollection">${eyebrow('Анапа  /  1977 — 2027')+headline('Мой альбом · '+this.done.size+'/5')}
        <div class="rLeaves">${stories.map((story,j)=>btn('leaf'+j,`<span>${this.done.has(j)?plate(j):roman[j]}</span><strong>${this.done.has(j)?story.discovery:story.title}</strong><small>${decade(j)}</small>`,this.done.has(j)?'saved':'blankPage')).join('')}</div>
        ${lead(this.done.size===5?'Возьмите в музей пять заданий в том порядке, в котором вы открыли истории.':this.persistent?'Записи сохраняются в этом браузере.':'В этом браузере альбом хранится до закрытия страницы.')}
        ${row(primary(this.done.size===5?'camera':'shelf',this.done.size===5?this.ended?'Повторить снимок':'Общий снимок':'К коробкам')+(this.done.size===5?btn('visit','Скачать маршрут','rHint'):'')+btn('reset','Новый посетитель','rHint'))}</div>`
      case 'camera':case 'count':case 'final':return desk(`<figure class="rPrint rPortrait"><img src="${p==='final'?art.portrait:art.gather}" alt="Постановочный групповой снимок"><figcaption>Репетиция финала · Персонажи вымышлены</figcaption><b id="rCount"></b></figure>`,
        eyebrow('Анапа · 50 лет Горгиппии')+headline(p==='final'?'Теперь все в кадре':'Кого не хватает?')+
        (p==='final'?lead('Фотограф успел встать рядом с коллегами. У каждой музейной вещи тоже есть люди за кадром. Кто-то сохраняет каменную кладку, собирает сосуд по фрагментам, описывает коллекцию или готовит витрину.')+
        `<p class="rLook">Тем, кто оставался после экспедиции. И тем, кто открывает музей сегодня.</p>`+row(primary('album','Мой альбом')+btn('visit','Скачать маршрут','rHint')):
        p==='count'?lead('Фотограф спешит занять своё место…'):lead('Пять историй собраны. Осталась одна фотография. Как снять всю команду, если один из нас держит камеру?')+
        row(btn('snap','Снять сейчас','rHint')+primary('count','Автоспуск'))+note()))
    }
  }

  private say(message:string){el('rNote').textContent=message}
  private pick(i:number,read=false){
    this.index=i;this.go(read&&this.done.has(i)?'result':'folder')
  }
  private act(a:string){
    const j=Number(a.slice(-1))
    if(a.startsWith('box')||a.startsWith('leaf'))return this.pick(j,a.startsWith('leaf'))
    if(a.startsWith('frame')){
      this.world.inspect.centerFrame(j);this.audio?.step();this.say('');return
    }
    if(a.startsWith('find'))return this.find(j)
    if(a.startsWith('event'))return this.date(j)
    if(a.startsWith('tile'))return this.swap(j)
    switch(a){
      case 'exit':this.host.home();return
      case 'unseal':this.world.inspect.use();return
      case 'task':this.go(tasks[this.index]);return
      case 'print':
        if(this.world.inspect.frame===0)this.go('bath')
        else this.say(photosOnFilm[this.world.inspect.frame]+'. Ищите светлую дорожку между низкими стенами.')
        return
      case 'rock':this.rock();return
      case 'beam':this.reveal(this.found.has(0)?1:0);return
      case 'sample':
        this.showing=!this.showing;this.selected=-1
        this.layoutTiles();return
      case 'hint':this.help();return
      case 'credit':this.host.modal(photoCard(this.page==='letter'?1:this.story.photo).replace('Вернуться к альбому','Вернуться в кабинет'));return
      case 'source':{
        const s=this.story
        this.host.modal(`<h2 id="dialogTitle">${s.discovery}</h2><p>${s.fact}</p><p><a target="_blank" rel="noopener noreferrer" href="${s.url}">${s.source}</a></p>${this.index===0?'<p><a target="_blank" rel="noopener noreferrer" href="'+historyURL+'">Анапский музей · 1977 год</a></p>':''}<p>Для перехода на сайт нужен интернет. Папки, письмо и задания созданы для игры. Современные фотографии служат иллюстрациями.</p><button id="return" data-close>К записи</button>`)
        return
      }
      case 'visit':if(this.done.size===5)saveVisit(this.done);return
      case 'reset':this.host.modal(`<h2 id="dialogTitle">Начать заново?</h2><p>Стереть записи этого альбома на устройстве и вернуть письмо в конверт?</p><button id="return" data-erase>Да, очистить альбом</button><button class="rCancel" data-close>Отмена</button>`);return
      case 'snap':this.audio?.shutter();this.flash();this.say('Фотограф остался за кадром. Дайте ему три секунды, чтобы присоединиться.');return
      case 'count':this.turn=3;this.go('count');this.audio?.beep();el('rCount').textContent='3';return
      default:this.go(a as Page)
    }
  }
  private help(){
    switch(this.page){
      case 'film':this.say('Посмотрите через лупу на крайний левый кадр.');break
      case 'glass':root.querySelector('[data-do="find'+this.found.size+'"]')?.classList.add('clue');break
      case 'time':this.say(['Ещё до основания заповедника привезли камень.','Заповедник создали к концу 1970-х.','Воспоминания напечатали через четверть века после перевозки камня.'][this.found.size]);break
      case 'pot':{
        const next=this.tiles.findIndex((v,i)=>i!==v)
        if(next<0)return
        this.showing=false;this.selected=this.tiles.indexOf(next)
        this.layoutTiles()
        root.querySelector('[data-do="tile'+next+'"]')!.classList.add('clue')
        this.say('Переместите выделенный фрагмент на место с пунктиром.');break
      }
    }
  }
  private rock(){
    if(this.turn>=3)return
    this.world.rock(this.turn%2?-.9:.9);this.audio?.liquid()
    this.turn++
    this.target=this.turn/3
    root.querySelector('[data-do="rock"]')!.textContent=this.turn===3?'Проявление…':'Покачать · '+this.turn+'/3'
  }
  private finish(message:string){
    if(this.completed)return
    this.completed=true
    const instruction=root.querySelector<HTMLElement>('.rFoot p,.rText p')
    if(instruction)instruction.hidden=true
    if(this.bath)root.querySelector('h2')!.textContent='Античная улица'
    for(const b of root.querySelectorAll<HTMLButtonElement>('.rHint,[data-do="beam"]'))b.hidden=true
    el('rNote').innerHTML=`<span>${message}</span>`+primary('result','Вклеить в альбом')
    this.audio?.page()
  }
  private find(j:number){
    if(this.completed)return
    if(j!==this.found.size){this.say('Сравните форму ещё раз. '+tools[this.found.size][0]+'.');return}
    const b=root.querySelector<HTMLButtonElement>('[data-do="find'+j+'"]')!
    b.className='found';b.textContent=String(j+1);b.disabled=true
    this.audio?.step();this.found.add(j)
    if(j===2)this.finish('Все три предмета найдены.')
    else this.say((j+2)+' / 3 · '+tools[j+1][0])
  }
  private chronology(){
    const n=this.found.size
    const order=[0,1,2].slice(0,n).concat([2,0,1].filter(j=>j>=n))
    root.querySelector('.rTimeline')!.innerHTML='<div class="rYears">'+events.map(([y],j)=>'<strong class="'+(j===n?'current':j<n?'fixed':'')+'">'+y+'</strong>').join('')+'</div>'+order.map((j,i)=>{
      const fixed=i<n
      return `<div class="${i===n?'current':fixed?'fixed':''}"><b>${fixed?events[i][0]:'·'}</b>${fixed?'':btn('event'+j,events[j][1])}${fixed?'<span>'+events[i][1]+'</span>':''}</div>`
    }).join('')
    if(n===3)this.finish('От перевозки камня до публикации прошло 25 лет.')
    else this.say('Какая запись относится к '+events[n][0]+' году?')
  }
  private date(j:number){
    const n=this.found.size
    if(j!==n){this.say(j===2?'Воспоминания вышли последними. Что случилось в '+events[n][0]+' году?':'В тот год заповедника ещё не было. Выберите более раннее событие.');return}
    this.found.add(j);this.audio?.step();this.chronology()
  }
  private reveal(j:number){
    if(this.found.has(j))return
    const name=root.querySelectorAll<HTMLElement>('.rNames b')[j]
    this.beam(name.offsetLeft+name.offsetWidth*.5,name.offsetTop+name.offsetHeight*.5)
    name.classList.add('read')
    this.found.add(j);this.audio?.step()
    if(this.found.size===2)this.finish('Обе строки прочитаны.')
    else this.say('Прочитано имён · 1/2')
  }
  private beam(x:number,y:number){
    const card=root.querySelector<HTMLElement>('.rIndex')!
    card.style.setProperty('--x',x+'px');card.style.setProperty('--y',y+'px')
  }
  private light(e:PointerEvent){
    const card=root.querySelector<HTMLElement>('.rIndex')!,rect=card.getBoundingClientRect()
    this.beam(e.clientX-rect.x,e.clientY-rect.y)
    root.querySelectorAll('.rNames b').forEach((b,j)=>{
      const r=b.getBoundingClientRect()
      if(Math.abs(e.clientX-r.left-r.width/2)<r.width*.31&&e.clientY>r.top&&e.clientY<r.bottom)this.reveal(j)
    })
  }
  private swap(j:number){
    if(this.completed||this.showing)return
    if(this.selected<0)this.selected=j
    else{
      const k=this.selected
      ;[this.tiles[k],this.tiles[j]]=[this.tiles[j],this.tiles[k]]
      this.selected=-1
    }
    this.audio?.step();this.layoutTiles()
  }
  private layoutTiles(){
    const box=root.querySelector<HTMLElement>('.rPuzzle')!
    const count=this.tiles.filter((v,j)=>v===j).length
    box.classList.toggle('whole',this.showing||count===9)
    box.innerHTML=this.tiles.map((v,j)=>{
      const k=this.showing?j:v
      return `<button data-do="tile${j}" aria-label="Фрагмент ${v+1}, место ${j+1}" aria-pressed="${this.selected===j}" style="background-position:${(65+370/3*(k%3))/(500-370/3)*100}% ${(205+370/3*Math.floor(k/3))/(666-370/3)*100}%"></button>`
    }).join('')
    root.querySelector('[data-do="sample"]')!.textContent=this.showing?'К фрагментам':'Свериться с фото'
    if(count===9)this.finish('Фотография собрана. Посмотрите на швы у горлышка.')
    else this.say(this.showing?'Запомните, как сходятся линии.':'На своих местах · '+count+'/9')
  }
  private stopDrag(){
    this.drag=undefined
    const tile=root.querySelector<HTMLElement>('.carrying')
    if(tile){tile.classList.remove('carrying');tile.style.removeProperty('transform')}
  }
  private down(e:PointerEvent){
    if(!e.isPrimary||e.button!==0)return
    const t=e.target as HTMLElement,parent=t.closest<HTMLElement>('[data-surface]')
    if(!parent)return
    this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,n:t.dataset.do?.startsWith('tile')?Number(t.dataset.do.slice(-1)):-1}
    parent.setPointerCapture(e.pointerId)
    if(this.page==='light')this.light(e)
  }
  private move(e:PointerEvent){
    if(this.page==='shelf'){
      const hit=this.world.archive.hit(e.clientX,e.clientY)
      root.querySelectorAll('.rShelf button').forEach((b,i)=>b.classList.toggle('aim',hit===i))
      root.querySelector<HTMLElement>('.rHit')!.style.cursor=hit>=0?'pointer':'default'
    }
    const d=this.drag
    if(!d||d.id!==e.pointerId)return
    if(this.page==='light')this.light(e)
    if(this.page==='pot'&&d.n>=0&&!this.completed&&!this.showing&&Math.hypot(d.x-e.clientX,d.y-e.clientY)>6){
      const tile=root.querySelector<HTMLElement>('[data-do="tile'+d.n+'"]')!
      tile.style.transform='translate('+(e.clientX-d.x)+'px,'+(e.clientY-d.y)+'px) scale(1.05)'
      tile.classList.add('carrying')
    }
    if(this.bath&&Math.abs(d.x-e.clientX)>Math.min(innerWidth*.16,125)){
      this.rock();d.x=e.clientX
    }
  }
  private up(e:PointerEvent){
    const d=this.drag
    this.drag=undefined
    if(!d||d.id!==e.pointerId)return
    if(this.page==='pot'&&d.n!==-1){
      this.stopDrag()
      const t=document.elementFromPoint(e.clientX,e.clientY) as HTMLElement
      if(t?.dataset.do?.startsWith('tile')){
        const j=Number(t.dataset.do.slice(-1))
        if(d.n!==j)this.selected=d.n
        this.swap(j)
      }
    }else if(this.page==='shelf'||this.page==='folder'){
      const i=this.world.archive.hit(e.clientX,e.clientY)
      if(i>=0&&this.page==='shelf')this.pick(i)
      else if(this.page==='folder'&&this.index===i)this.act('task')
    }
  }
  keyboard(e:KeyboardEvent){
    if(e.altKey||e.metaKey||e.ctrlKey)return
    if(e.key==='Escape'){
      if(this.page==='shelf'||this.page==='envelope')this.host.home()
      else this.go('shelf')
    }else if(this.page==='shelf'&&/^[1-5]$/.test(e.key))this.pick(Number(e.key)-1)
    else if(this.page==='film'&&/^[1-4]$/.test(e.key))this.act('frame'+(Number(e.key)-1))
    else if(this.usesProp&&/^(Arrow.+|[+=-]|r)$/i.test(e.key))this.world.inspect.keyboard(e)
    else if(e.key==='Enter'&&!(e.target as HTMLElement).closest('button'))root.querySelector<HTMLButtonElement>('.rNext:not(:disabled)')?.click()
    else if(e.code==='KeyM')el('sound').click()
    else return
    e.preventDefault()
  }
  private flash(){
    if(!this.reduced)el('flash').animate([{opacity:1},{opacity:0}],{duration:380})
  }
  tick(dt:number,reduced:boolean){
    this.reduced=reduced;this.age+=dt
    if(this.page==='chest'){
      const b=root.querySelector<HTMLButtonElement>('[data-do="film"]')!
      b.disabled=!this.world.inspect.unlocked
    }
    if(this.page==='film'&&this.frame!==this.world.inspect.frame){
      if(this.frame>=0)this.say('')
      this.frame=this.world.inspect.frame
      root.querySelectorAll('.rFrame').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===this.frame)))
    }
    if(this.bath&&!this.completed){
      this.develop=Math.min(this.target,this.develop+(reduced?1:dt*.66))
      if(this.develop===1){
        root.querySelector<HTMLElement>('[data-do="rock"]')!.hidden=true
        this.finish('Отпечаток готов.')
      }
    }
    if(this.page==='count'){
      const t=3-Math.floor(this.age)
      if(t<=0){this.go('final');this.flash()}
      else if(this.turn!==t){this.turn=t;this.audio?.beep();el('rCount').textContent=String(t)}
    }
  }
}
