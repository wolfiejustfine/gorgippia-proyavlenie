import './style.css'
import {Mystery} from './mystery'
import {Research} from './research'
import {Street} from './street'
import {Neokl} from './neokl'
import {Stone} from './stone'
import './gold.css'
import {Seam} from './seam'
import {Jubilee} from './jubilee'
import { art, captions, names, photos, phases, times } from './media'
import { objects, info, icons, menu, photoCard } from './content'
import { makeWorld, sat, smooth } from './world'
import { Foley } from './sound'
import {Director} from './director/player'
let director:Director|undefined

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const btn=(id:string)=>el<HTMLButtonElement>(id)
const stage=el('stage'), canvas=el<HTMLCanvasElement>('world'),panel=el<HTMLDialogElement>('panel')
const act=btn('act'), fill=el('fill'), content=el('content'), sub=el('sub'), obj=el('objects')
const fall=el('fallback')
const order=[3,1,0,4,2]
let world:Awaited<ReturnType<typeof makeWorld>>|undefined
let mystery:Mystery|undefined
let research:Research|undefined
let street:Street|undefined
let neokl:Neokl|undefined
let seam:Seam|undefined, jubilee:Jubilee|undefined
let stone:Stone|undefined, gold:Mystery|undefined
let audio:Foley|undefined
let sound=true,cc=true,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let idx=0,frame=2,auto=false,paused=false,finished=false,elapsed=0
let darkStart=-1,dev=0,currentTick=0,delay=0,suppressClick=false
let last=performance.now(),renderAt=0,holdAt=0
const running=()=>!!idx&&!paused&&!panel.open&&!document.hidden&&!finished
const phase=()=>phases[idx]
const tickChapters=[1,2,3,4,5,6,7,8,10]
const selected=()=>photos[order[frame]]
const timeLabel=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
let pointer:{x:number,y:number,px:number,at:number,id:number,scene:number}|null=null
const iconsFor:Record<string,string>={prev:icons.prev,next:icons.next,menu:icons.menu,close:icons.close,full:icons.expand}
for(const [id,icon] of Object.entries(iconsFor))btn(id).innerHTML=icon
tickChapters.forEach(n=>{
  const mark=document.createElement('button')
  mark.className='tick';mark.style.left=times[n]/.9+'%'
  mark.title=names[n];mark.setAttribute('aria-label',names[n]);mark.dataset.index=String(n)
  mark.onclick=()=>jump(n)
  el('track').append(mark)
})
const marks=Array.from(document.querySelectorAll<HTMLElement>('.tick'))

function sync(){
  if(director?.active){director.sync();return}
  const moving=running()
  stage.classList.toggle('muted',!sound)
  stage.classList.toggle('playing',moving&&sound)
  stage.classList.toggle('freeze',paused||panel.open)
  stage.classList.toggle('reduced',reduced)
  el('paused').hidden=!paused||panel.open
  btn('cc').setAttribute('aria-pressed',String(cc))
  btn('sound').title=sound?'Выключить звук':'Включить звук'
  btn('sound').setAttribute('aria-label',btn('sound').title)
  btn('pause').innerHTML=finished?icons.flip:paused?icons.play:icons.pause
  btn('pause').title=finished?'Повторить':paused?'Продолжить':'Пауза'
  btn('pause').setAttribute('aria-label',btn('pause').title)
  btn('mode').textContent=auto?'Авто  ·  1:30':'Вручную'
  btn('next').disabled=idx===10
  btn('prev').title=idx===1?'На главный экран':'Назад'
  btn('prev').setAttribute('aria-label',btn('prev').title)
  const looking=!idx&&!!world&&(world.inspect.mode!=='home'||!!jubilee?.active||!!seam?.active||!!gold?.active||!!stone?.active||!!neokl?.active||!!street?.active||!!research?.active||!!mystery?.active)&&!panel.open&&!document.hidden
  audio?.update(moving||looking,sound)
  if(moving&&sound)audio?.cue(idx,elapsed)
  else audio?.stop()
  last=performance.now()
  renderAt=0
}
function pick(v:number,click=false){
  frame=(v+5)%5
  const track=document.querySelector<HTMLElement>('.filmtrack')
  if(track){
    track.style.setProperty('--offset',(-10-frame*20)+'%')
    track.querySelectorAll('button').forEach((item,i)=>item.classList.toggle('active',i===frame))
    el('frameLabel').textContent=(frame+1)+' / 5   ·   '+selected().title
    if(click)audio?.step()
  }
  world?.selectPhoto(order[frame])
}
function emptyFallback(){
  if(!world)fall.style.backgroundImage='url("'+(idx===3?art.room:art.desk)+'")'
  if(idx===3&&!world){
    fall.innerHTML='<div class="paper simplePrint"><img alt="Отпечаток" src="'+selected().url+'"></div>'
  }else if(fall.children.length)fall.innerHTML=''
}
function action(text:string,icon=icons.arrow){
  const key=text+icon
  if(act.dataset.key===key)return
  act.dataset.key=key
  act.hidden=!text
  act.innerHTML=text?text+' '+icon:''
}
function controls(){
  const actions=['','Достать плёнку','Напечатать кадр','','Перевернуть снимок','Открыть сборник','В фотоальбом','Общий снимок','Включить автоспуск','','К началу']
  const allIcons=[icons.arrow,icons.arrow,icons.arrow,icons.wave,icons.flip,icons.arrow,icons.gallery,icons.camera,icons.camera,icons.camera,icons.flip]
  let text=actions[idx]
  if(idx===3)text=darkStart<0?'Проявить снимок':dev>=1?'Взять отпечаток':'Сразу к снимку'
  if(auto&&!finished)text=''
  action(text,allIcons[idx])
}
function renderObjects(prev:number){
  if(prev===4&&idx===5 || prev===5&&idx===4){
    const sheet=document.querySelector<HTMLButtonElement>('.print')
    if(sheet){
      sheet.style.animation='none'
      sheet.classList.toggle('reverse',idx===5)
      sheet.setAttribute('aria-label',idx===5?'Открыть сборник':'Перевернуть снимок')
    }
  }else if(!(idx===9&&prev===8))obj.innerHTML=objects(phase())
  if(idx===4||idx===5){
    el<HTMLImageElement>('imageFront').src=selected().url
    el('printPlace').textContent='Горгиппия   ·   '+selected().date
    el('backTitle').textContent=selected().title
    el('credit').textContent=selected().date+' г.    ·    Фото '+selected().author
  }
  if(idx===2){
    btn('leftFrame').onclick=()=>pick(frame-1,true)
    btn('rightFrame').onclick=()=>pick(frame+1,true)
  }
  if(idx===8)el('count').textContent=''
  if(idx===9)document.querySelector<HTMLButtonElement>('.viewfinder')!.disabled=true
  pick(frame)
  emptyFallback()
}
function run(n:number,carry=0){
  jubilee?.close();seam?.close();gold?.close();stone?.close();neokl?.close();street?.close();mystery?.close();research?.close();world?.inspect.clear();audio?.cancelEffects()
  const old=idx
  const wasFocused=stage.contains(document.activeElement)&&document.activeElement?.matches(':focus-visible')
  idx=Math.max(0,Math.min(n,10));elapsed=carry
  stage.dataset.scene=phase()
  pointer=null;finished=false;paused=false;darkStart=-1;dev=0;currentTick=0;holdAt=0
  delay=performance.now()+240
  if(idx===0){frame=2;auto=false}
  content.hidden=idx===0
  el('counter').textContent=String(idx===10?9:idx===9?8:idx).padStart(2,'0')+' / 09'
  el('title').textContent=names[idx]
  if(el('title').textContent==='Автоспуск')el('title').textContent='Общий снимок'
  if((idx===3||old===3||idx===8||idx===10)&&!reduced)
    el(idx===10?'flash':'curtain').animate([{opacity:1},{opacity:0}],{duration:idx===10?410:630,easing:'ease-out'})
  renderObjects(old)
  if(old===2&&idx===3&&!reduced){
    const projection=document.createElement('div')
    projection.id='projector'
    projection.innerHTML='<img alt="" src="'+selected().url+'">'
    obj.appendChild(projection)
    projection.addEventListener('animationend',()=>projection.remove(),{once:true})
  }
  controls()
  sync()
  if([1,4,5,6,7].includes(idx))audio?.page()
  if([2,3].includes(idx))audio?.step()
  if(idx===10 && old===9)audio?.shutter()
  if(wasFocused) (idx===0?btn('start'):act.hidden?btn('pause'):act).focus({preventScroll:true})
  update()
}
function jump(n:number){audio?.unlock();run(n)}
function begin(isAuto:boolean){audio?.unlock();auto=isAuto;frame=2;run(1)}
function develop(){
  if(darkStart<0){darkStart=elapsed;world?.rock(1);audio?.liquid();controls()}
}
function advance(){
  if(paused){pause();return}
  if(performance.now()<delay||idx===9)return
  if(idx===10){run(0);return}
  if(!idx){begin(false);return}
  if(idx===3&&darkStart<0){develop();return}
  jump(idx+1)
}
function pause(){
  if(!idx)return
  if(finished){begin(auto);return}
  paused=!paused;sync()
}
function toggleMode(){
  auto=!auto
  if(auto && idx===3 && darkStart>=0)elapsed=Math.min(elapsed,14)
  if(auto && !finished && elapsed>=times[idx+1]-times[idx])elapsed=times[idx+1]-times[idx]-.65
  controls();sync()
}
function update(){
  if(!idx)return
  if(idx===3){
    if(auto&&darkStart<0&&elapsed>=2.4)develop()
    if(darkStart>=0){
      const dur=reduced?.42:7.15
      let length=elapsed-darkStart
      if(auto)length=Math.max(length,elapsed-3)
      dev=sat(length/dur)
      if(!reduced&&running()&&dev<1&&length>holdAt+1.35){audio?.liquid();holdAt=length}
    }
    const label=darkStart<0?'Слегка покачайте кювету':dev>=1?'Отпечаток готов':''
    if(el('developMsg').textContent!==label)el('developMsg').textContent=label
    if(!world){const sheet=fall.querySelector('img');if(sheet)sheet.style.opacity=String(dev)}
    controls()
  }
  if(idx===9){
    const k=elapsed<.5?0:Math.min(3,Math.floor(elapsed-.5)+1)
    if(currentTick!==k){
      el('count').textContent=String(4-k)
      if(!reduced)el('count').animate([{opacity:.25,transform:'scale(1.13)'},{opacity:1,transform:'scale(1)'}],{duration:370})
      audio?.beep();currentTick=k
    }
  }
  const absolute=times[idx]+elapsed
  const c=captions.find(s=>absolute>=s[0]&&absolute<s[1])
  const text=(cc||!sound)&&c&&absolute<times[idx+1]?c[2]:''
  if(sub.textContent!==text)sub.textContent=text
  const v=finished?90:Math.min(times[idx+1]-.12,absolute)
  fill.style.width=(v/.9)+'%'
  if(auto){
    const label=timeLabel(v)+' / 1:30'
    if(btn('mode').textContent!==label)btn('mode').textContent=label
  }
  for(const m of marks)m.classList.toggle('seen',idx>=Number(m.dataset.index))
}
function frameLoop(now:number){
  const dt=Math.max(0,(now-last)/1000)
  last=now
  if(director?.active){
    director.tick(now,dt)
    requestAnimationFrame(frameLoop)
    return
  }
  if(running()){
    elapsed+=dt
    if((auto||idx>=9)&&elapsed>=times[idx+1]-times[idx]){
      if(idx>=10){finished=true;elapsed=9;sync();controls()}
      else run(idx+1,Math.max(0,elapsed-(times[idx+1]-times[idx])))
    }
    update()
  }
  if(!panel.open&&!document.hidden){
    if(jubilee?.active)jubilee.tick(dt)
    if(seam?.active)seam.tick(reduced)
    if(gold?.active)gold.tick(dt,reduced)
    if(stone?.active)stone.tick(reduced)
    if(neokl?.active)neokl.tick(reduced)
    if(street?.active)street.tick(dt,reduced)
    if(research?.active)research.tick(dt,reduced)
    if(mystery?.active)mystery.tick(dt,reduced)
  }
  const inspect=world?.inspect
  const frameTime=seam?.moving||gold?.moving||stone?.moving||neokl?.moving||street?.moving||mystery?.moving||idx===3||!idx&&inspect?.mode!=='home'?10:idx===0?30:37
  if((!idx&&inspect?.dirty&&!panel.open)||(now-renderAt>=frameTime&&(!idx||running())&&!reduced&&!panel.open)||!renderAt||!panel.open&&reduced&&(seam?.moving||gold?.moving||stone?.moving||neokl?.moving||street?.moving||research?.active&&research.animated||mystery?.moving)||idx===3&&reduced&&dev>0&&dev<=1&&!paused){
    const delta=renderAt?Math.min((now-renderAt)/1000,.065):.016
    if(!jubilee?.active&&(!seam?.active||seam.moving)&&(!gold?.active||gold.moving)&&(!stone?.active||stone.moving)&&(!neokl?.active||neokl.moving)&&(!street?.active||street.moving)&&!research?.pausedScene&&(!mystery?.active||mystery.moving)||inspect?.dirty||!renderAt){
      if(street?.bath)world?.draw('bath',street.time,delta,street.exposure,reduced,street.transfer)
      else if(research?.bath)world?.draw('bath',research.time,delta,research.develop,reduced)
      else world?.draw(phase(),elapsed,delta,dev,reduced)
    }
    renderAt=now
  }
  requestAnimationFrame(frameLoop)
}

function modal(body:string){
  world?.inspect.cancel()
  el('details').innerHTML=body
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
  sync()
  btn('close').focus({preventScroll:true})
}
function openJubilee(){
  if(director?.active)return
  const view=stage.dataset
  const i=view.street?0:view.neokl?1:view.stone?2:view.gold?3:view.seam?4:undefined
  if(panel.open)panel.close()
  if(jubilee?.active){jubilee.showAlbum();return}
  run(0);jubilee?.open(i)
}
btn('jubileeStart').onclick=openJubilee
el('mystery').addEventListener('click',event=>{
  if((event.target as Element).closest('[data-jubilee]'))openJubilee()
})
const openMenu=()=>modal(menu(reduced,!!idx,!!research))
btn('home').onclick=()=>run(0)
btn('menu').onclick=openMenu
btn('about').onclick=()=>modal(info())
btn('close').onclick=()=>panel.close()
panel.addEventListener('close',()=>{last=performance.now();sync()})
panel.addEventListener('click',e=>{
  const target=e.target as HTMLElement
  const b=target.closest('button')
  if(target===panel){
    const {left,right,top,bottom}=panel.getBoundingClientRect()
    if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)panel.close()
  }
  if(!b)return
  if(b.hasAttribute('data-jubilee')){openJubilee();return}
  if(b.hasAttribute('data-visitor')){jubilee?.nextVisitor();return}
  if(b.hasAttribute('data-seam')){panel.close();run(0);seam?.start();return}
  if(b.hasAttribute('data-new-seam')){panel.close();seam?.reset();return}
  if(b.hasAttribute('data-gold')){panel.close();run(0);gold?.start();return}
  if(b.hasAttribute('data-new-gold')){panel.close();gold?.reset();return}
  if(b.hasAttribute('data-stone')){panel.close();run(0);stone?.start();return}
  if(b.hasAttribute('data-new-stone')){panel.close();stone?.reset();return}
  if(b.hasAttribute('data-neokl')){panel.close();run(0);neokl?.start();return}
  if(b.hasAttribute('data-new-neokl')){panel.close();neokl?.reset();return}
  if(b.hasAttribute('data-street')){panel.close();run(0);btn('streetStart').click();return}
  if(b.hasAttribute('data-new-street')){panel.close();street?.reset();return}
  if(b.hasAttribute('data-case')){panel.close();run(0);btn('caseStart').click();return}
  if(b.hasAttribute('data-new-case')){panel.close();mystery?.reset();return}
  if(b.hasAttribute('data-archive')){panel.close();run(0);btn('investigate').click();return}
  if(b.hasAttribute('data-erase')){panel.close();research?.reset();return}
  if(b.hasAttribute('data-about'))modal(info())
  if(b.hasAttribute('data-close'))panel.close()
  if(b.dataset.goto!==undefined){panel.close();jump(+b.dataset.goto)}
  if(b.hasAttribute('data-simple')){location.hash=location.hash==='#lite'?'':'lite';location.reload();return}
  if(b.hasAttribute('data-auto')){panel.close();begin(true)}
})
panel.addEventListener('change',e=>{
  if((e.target as HTMLInputElement).id==='less'){reduced=(e.target as HTMLInputElement).checked;sync()}
})
btn('start').onclick=()=>begin(false)
btn('auto').onclick=()=>begin(true)
btn('sound').onclick=()=>{audio?.unlock();sound=!sound;sync();update()}
btn('cc').onclick=()=>{cc=!cc;btn('cc').setAttribute('aria-pressed',String(cc));update()}
btn('prev').onclick=()=>jump(idx===10?8:idx-1)
btn('next').onclick=()=>jump(idx+1)
btn('pause').onclick=pause
btn('mode').onclick=toggleMode
act.onclick=advance
if(!document.fullscreenEnabled)btn('full').hidden=true
btn('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{btn('full').hidden=true}
}
document.addEventListener('fullscreenchange',()=>{
  const full=!!document.fullscreenElement
  btn('full').innerHTML=full?icons.reduce:icons.expand
  btn('full').title=full?'Выйти из полноэкранного режима':'Во весь экран'
  btn('full').setAttribute('aria-label',btn('full').title)
})
function changePhoto(p:number){
  modal(photoCard(p))
}
obj.addEventListener('click',e=>{
  if(suppressClick){suppressClick=false;return}
  if(paused){pause();return}
  const b=(e.target as HTMLElement).closest('button')
  if(!b)return
  if(b.hasAttribute('data-go'))advance()
  if(b.hasAttribute('data-frame')){
    const next=Number(b.dataset.frame)
    if(next===frame)advance()
    else pick(next,true)
  }
  if(b.dataset.photo!==undefined)changePhoto(+b.dataset.photo)
  if(b.hasAttribute('data-portrait'))modal('<h2 id="dialogTitle">Репетиция финала</h2><img src="'+art.portrait+'" alt="Постановочный снимок с фотографом"><p>Эта сцена создана с помощью ImageGen. Для юбилейной версии предлагается снять настоящий коллектив музея.</p>')
})
obj.addEventListener('pointerdown',e=>{
  suppressClick=false
  if(!running()||e.button!==0||!e.isPrimary||!(e.target as HTMLElement).closest('#slosh,.negative,.print'))return
  const target=e.target as HTMLElement
  target.setPointerCapture(e.pointerId)
  pointer={x:e.clientX,px:e.clientX,y:e.clientY,id:e.pointerId,scene:idx,at:performance.now()}
})
obj.addEventListener('pointermove',e=>{
  if(!pointer||pointer.id!==e.pointerId||pointer.scene!==idx)return
  const d=e.clientX-pointer.px
  if(idx===3 && Math.abs(e.clientX-pointer.x)>8){
    develop()
    world?.rock(Math.max(-.25,Math.min(.25,d/(innerWidth*.175))))
    audio?.liquid()
  }
  pointer.px=e.clientX
})
obj.addEventListener('pointerup',e=>{
  if(!pointer||pointer.id!==e.pointerId)return
  const dist=e.clientX-pointer.x;pointer=null
  if(idx===3){develop();return}
  if(Math.abs(dist)>25){
    suppressClick=true
    if(idx===2)pick(frame+(dist<0?1:-1),true)
    if(idx===4||idx===5)advance()
  }
})
obj.addEventListener('pointercancel',()=>{pointer=null;suppressClick=false})
document.addEventListener('keydown',e=>{
  if(stage.dataset.director==='menu'){
    if(e.key==='Escape')btn('dmCabinet').click()
    if(e.key==='Enter'&&!(e.target as Element).closest('button,input'))btn('dmGo').click()
    return
  }
  if(director?.active){if(!panel.open)director.keyboard(e);return}
  if(jubilee?.active&&!panel.open){jubilee.keyboard(e);return}
  if(seam?.active&&!panel.open){seam.keyboard(e);return}
  if(gold?.active&&!panel.open){gold.keyboard(e);return}
  if(stone?.active&&!panel.open){stone.keyboard(e);return}
  if(neokl?.active&&!panel.open){neokl.keyboard(e);return}
  if(street?.active&&!panel.open){street.keyboard(e);return}
  if(mystery?.active&&!panel.open){mystery.keyboard(e);return}
  if(research?.active&&!panel.open){research.keyboard(e);return}
  if(!panel.open&&!idx&&world?.inspect.keyboard(e)){e.preventDefault();return}
  if(panel.open||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
  if(e.key==='Escape'&&idx){openMenu();return}
  if(e.code==='KeyM'){btn('sound').click();return}
  if(e.key==='ArrowRight'&&idx){e.preventDefault();if(idx<10)btn('next').click();return}
  if(e.key==='ArrowLeft'&&idx){e.preventDefault();btn('prev').click();return}
  if(e.code==='Space'&&idx){e.preventDefault();pause();return}
  if(e.key==='Enter'&&(!world||idx||world.inspect.mode==='home')&&!(e.target as HTMLElement).closest('button')&&!btn('start').disabled)advance()
})
window.addEventListener('resize',()=>{renderAt=0})
document.addEventListener('visibilitychange',()=>{pointer=null;world?.inspect.cancel();sync()})
async function setup(){
  const prepareAudio=async()=>{
    try{
      audio=new Foley()
      await audio.ready
    }catch(e){
      console.warn('Без аудио',e)
      audio=undefined;sound=false;cc=true;btn('sound').hidden=true;btn('cc').hidden=true
    }
  }
  const loading=prepareAudio()
  try{
    if(location.hash==='#lite')throw Error('Упрощённый режим')
    world=await makeWorld(canvas,{
      box:(x,y)=>world?.archive.hit(x,y)??-1,
      archive:i=>director?.active?director.openBox(i):i===0?street?.start():i===1?neokl?.start():i===2?stone?.start():i===3?gold?.start():seam?.start(),
      ready:()=>director?.active?director.inspectReady:stage.dataset.director!=='menu'&&!idx&&!jubilee?.active&&!seam?.active&&!gold?.active&&!stone?.active&&!neokl?.active&&(!street?.active||street.usesKey)&&(!mystery?.active||mystery.envelope)&&(!research?.active||research.usesProp)&&!panel.open&&!btn('start').disabled&&!!world,
      change:()=>{audio?.unlock();sync()},
      open:()=>director?.active?director.letter():mystery?.active?mystery.openLetter():research?.active?research.openLetter():begin(false),
      photo:()=>street?.usesKey?street.photo():modal(photoCard(1).replace('Вернуться к альбому','Вернуться к шкатулке')),
      sound:paper=>{if(paper)audio?.page();else audio?.step()}
    })
    world.draw('home',0,0,0,reduced)
  }catch(e){world=undefined;btn('explore').hidden=true;console.warn('2D mode',e);canvas.hidden=true;emptyFallback()}
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();director?.abort();director=undefined;jubilee?.close();jubilee=undefined;btn('jubileeStart').hidden=true;seam?.close();gold?.close();stone?.close();seam=undefined;btn('seamStart').hidden=true;gold=undefined;btn('goldStart').hidden=true;stone=undefined;btn('stoneStart').hidden=true;neokl?.close();neokl=undefined;btn('neoklStart').hidden=true;el('cover').querySelector('.start')!.insertBefore(btn('start'),btn('auto'));street?.close();street=undefined;btn('streetStart').hidden=true;mystery?.close();mystery=undefined;btn('caseStart').hidden=true;research?.close();research=undefined;btn('investigate').hidden=true;world?.inspect.clear();world=undefined;canvas.hidden=true;btn('explore').hidden=true;emptyFallback();sync()
  })
  await loading
  if(world){
    const hooks={refresh:sync,home:()=>run(0),modal,sound:()=>audio}
    research=new Research(world,hooks)
    mystery=new Mystery(world,hooks)
    street=new Street(world,hooks)
    neokl=new Neokl(world,hooks)
    stone=new Stone(world,hooks)
    gold=new Mystery(world,hooks,true)
    seam=new Seam(world,hooks)
    const cases=[street,neokl,stone,gold,seam]
    jubilee=new Jubilee({...hooks,pages:()=>cases.map(c=>c.albumPage),
      visit:i=>{run(0);cases[i].start()}})
    director=new Director(world,jubilee,{audio,modal,reduced:()=>reduced,sound:()=>sound,
      change:on=>{sound=on;stage.classList.toggle('muted',!sound)},
      home:()=>run(0),start:i=>cases[i].start()})
    btn('jubileeStart').hidden=false
    el('coverFoot').insertBefore(btn('start'),btn('about'))
  }else btn('streetStart').hidden=btn('investigate').hidden=btn('caseStart').hidden=true
  el('preparing').hidden=true
  btn('explore').hidden=!world
  btn('start').disabled=btn('auto').disabled=false
  sync()
  requestAnimationFrame(frameLoop)
}
fall.style.backgroundImage='url("'+art.desk+'")'
void setup()
