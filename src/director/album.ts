import {chapters,illustration,dedication,routeSheet,type Entry} from '../jubileePages'
import {art} from '../media'
import {ease,mix} from './script'

// Same negatives, credits and route as the free album. These five samples
// exist only in this projection. No visitor notes are requested.
const front:Entry[]=[{detail:1},{reading:1},{},{plate:1},{folds:false}].map(s=>({...s,done:true,opened:true,note:''}))
const root=()=>document.getElementById('dmAlbum')!
const prints=[
  'Античная улица · Александр Байдуков, 2017',
  'Гипс в Анапе · Мрамор в Москве',
  'Двор заповедника · Alexxx1979, 2 мая 2021',
  'Одна из двух версий · Примерка на ткани',
  'Учебный рисунок по описанию'
]
// Brief labels for the four-second turns. The full attributions remain
// available in Jubilee.preview if the host offers the album to a visitor.
const roles=[
  ['Границы заповедной зоны','Руководство раскопками','Лапидарий под открытым небом'],
  ['Приглашение вернуться в музей','Экспозиция 1996 года','Рассказ о надписи'],
  ['Воспоминания о последнем камне','Издание сборника в 2000 году'],
  ['«Золото Горгиппии»','«Золото Горгиппии»','Обмеры и две версии'],
  ['Сборка, гипс, подбор тона','Рассказ о работе лаборатории']
]
const picture=(i:number)=>illustration(i,front[i])
const photoCredit='Двор Горгиппии · 2 мая 2021 года · Alexxx1979'
const trialCredit='Постановочная репетиция · Люди вымышлены'
export class Album{
  private count=0
  private inAt=[70,120,170,235,285]
  private index=-1
  private negative=''
  open(n:number){
    this.count=n;this.index=-1
    root().innerHTML=`<div class="dmBook sPaper"><div class="dmSpine"></div>
      <span class="dmBookHead">Горгиппия &nbsp; / &nbsp; 1977 — 2027</span><b>Юбилейный альбом</b>
      <div class="dmMain"></div>
      <div class="dmGrid">${chapters.map((c,i)=>`<div class="dmSlot">
        <em>${c.index}</em>${i<n?`<div class="dmCard"><div class="dmFace">${picture(i)}</div>
        <div class="dmBack">${c.people.map(([name])=>`<strong>${name}</strong>`).join('')}</div></div>`:''}
        <span>${c.era}</span></div>`).join('')}
        <div class="dmSlot"><em>2027</em><span>Общий снимок</span></div>
      </div>
      <div class="dmWalk sPaper">${routeSheet([0,1])}</div></div>`
  }
  draw(t:number,reduced:boolean){
    const cards=root().querySelectorAll<HTMLElement>('.dmCard')
    const p=reduced?1:ease((t-this.inAt[this.count-1]-.1)/1.8)
    const n=t<290?this.count-1:Math.min(4,Math.floor((t-290)/4))
    const turn=(i:number)=>reduced?Number(t>=291.8+i*4):ease((t-291-i*4)/1.25)
    const main=root().querySelector<HTMLElement>('.dmMain')!
    if(n!==this.index){
      this.index=n
      const c=chapters[n]
      main.innerHTML=`<h3>${c.title}</h3>
        <div class="dmCard">
          <div class="dmFace">${picture(n)}</div>
          <div class="dmBack">${c.people.map(([name],j)=>`<div><strong>${name}</strong><small>${roles[n][j]}</small></div>`).join('')}</div>
        </div><span>${prints[n]}</span>`
    }
    const phase=t-290-n*4
    main.style.opacity=t>=290&&!reduced?String(ease(phase/.37)*(n===4?1:ease((4-phase)/.35))):'1'
    const hero=main.querySelector<HTMLElement>('.dmCard')!
    hero.style.transform=`translate(${(1-p)*42}%,${(p-1)*108}%) rotate(${-12*(1-p)}deg) rotateY(${180*turn(n)}deg) scale(${1+.26*(1-p)})`
    hero.style.opacity=String(Math.min(1,p*6))
    cards.forEach((card,i)=>{
      card.style.transform='rotateY('+180*turn(i)+'deg)'
      card.style.opacity=i===this.count-1?String(ease((p-.6)/.4)):'1'
    })
    const walk=root().querySelector<HTMLElement>('.dmWalk')!
    const slide=reduced?Number(t>=312):ease((t-312)/1.46)
    walk.hidden=slide===0
    walk.style.transform=`translate(-50%,${80-130*slide}%) rotate(${10-12*slide}deg)`
  }
  courtyard(t:number,staged:boolean,reduced:boolean){
    const trial=staged&&t>=330,portrait=trial&&t>=339
    const name=portrait?'portrait':trial?'gather':'dig'
    if(name!==this.negative){
      this.negative=name
      root().innerHTML=`<div class="dmCourt"><div class="dmOut">
        <figure><img alt="${trial?trialCredit:photoCredit}" src="${art[name]}"><figcaption>${trial?trialCredit:photoCredit}</figcaption></figure>
        <div class="dmFinder"><i></i><i></i><i></i><i></i><b></b></div></div>
        <div class="dmEnd"><small>ПРОЯВЛЕНИЕ &nbsp; / &nbsp; 1977 — 2027</small>
        <p>${dedication.replace('. И','. <br>И')}</p>
        <strong>Анапский археологический музей «Горгиппия»</strong>
        <span>${trial?'Репетиция автоспуска · Вымышленные персонажи':'В альбоме осталось место для портрета коллектива.'}</span></div>
        <div class="dmLight"></div></div>`
    }
    const get=(s:string)=>root().querySelector<HTMLElement>(s)!
    const end=reduced?Number(t>=343):ease((t-343)/2.2)
    const appear=ease((t-339)/3)
    const wide=innerWidth>innerHeight*1.08
    const image=get('.dmOut')
    image.style.width=mix(Math.min(96,innerHeight/innerWidth*139),wide?48:76,end)+'vw'
    image.style.left=(wide?50-20*end:50)+'%'
    image.style.top=(wide?46+2*end:44-11*end)+'%'
    image.style.transform=`translate(-50%,-50%) rotate(${-2*end}deg)`
    const frame=get('figure')
    const developed=t<339||reduced?1:appear
    frame.style.setProperty('--reveal',String(developed))
    frame.style.setProperty('--mount',String(end))
    get('img').style.transform='scale('+(reduced?1:1+.063*ease((t-321)/16)-.063*end)+')'
    get('.dmLight').style.opacity=reduced?'0':String(t>=339?(1-ease((t-339)/.45))*.73:0)
    get('.dmFinder').style.opacity=String(ease((t-330)/1.3)*(1-ease((t-339)/.15)))
    get('.dmFinder b').textContent=t>=336&&t<339?String(339-Math.floor(t)):''
    get('.dmEnd').style.opacity=String(end)
  }
  close(){root().replaceChildren();this.negative=''}
}
