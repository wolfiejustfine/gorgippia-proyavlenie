import {art,article,photos} from './media'
import {icons} from './content'
import type {Material} from './desk'

// Coordinates are normalised on a single, uncropped photograph. A wider
// window exposes the original pixels under the tracing without moving them.
export const views=[
  {x:.785,y:.465,span:.36,alt:'Камни кладки справа'},
  {x:.37,y:.833,span:.29,alt:'Светлое мощение крупным планом'},
  {x:.5,y:.5,span:1,alt:'Мощёный проход и примыкающие стены домов'}
]
export const captions=['Кладка стены','Деталь мощения','Улица между постройками']
export const facts=['2017','«Магнолия»','1977']
export const people=['Е. М. Алексеева','З. Н. Лемякина','И. Т. Кругликова']
export const labels=['Название проекта','Создание заповедника','Год съёмки','Обосновала границы заповедной зоны','Руководила раскопками в первом десятилетии','Участвовала в создании лапидария']
export const answers=[1,2,0,2,0,1]
export const fresh=()=>({
  opened:false,flap:false,film:false,key:false,book:0,negative:0,print:-1,back:false,aperture:0,
  caption:-1,detail:-1,assign:[-1,-1,-1,-1,-1,-1],note:'',done:false
})
export type Investigation=ReturnType<typeof fresh>
export const clamp=(n:number)=>Math.min(1,Math.max(0,n))
// Both the paving and the bordering buildings must enter the opening.
export function chosen(s:Investigation){
  if(s.print<0)return -1
  const [x,y,w]=exposure(s)
  return x-w/2<=.27&&x+w/2>=.76&&y-w/2<=.32&&y+w/2>=.75?2:s.print
}
export const exposure=(s:Investigation)=>{
  const {x,y,span}=views[Math.max(0,s.print)],k=s.aperture
  return [x+(.5-x)*k,y+(.5-y)*k,span+(1-span)*k]
}
export function loadState(input:Partial<Investigation>){
  const s=fresh()
  for(const name of ['opened','flap','film','key','back'] as const)s[name]=input[name]===true
  const index=(n:unknown,d=-1)=>(n===0||n===1||n===2)?n:d
  s.book=index(input.book,0);s.negative=index(input.negative,0)
  s.print=index(input.print);s.detail=index(input.detail)
  if(s.detail===2)s.detail=-1
  s.caption=input.caption===3?3:index(input.caption)
  s.aperture=Number.isFinite(input.aperture)?clamp(input.aperture!):0
  if(s.print>=0||s.flap)s.film=true
  s.note=typeof input.note==='string'?input.note.slice(0,480):''
  s.assign.forEach((_,i)=>{
    const value=index(input.assign?.[i])
    if(!s.assign.slice(i-i%3,i).includes(value))s.assign[i]=value
  })
  s.done=input.done===true&&!conflict(s)
  return s
}
export function assign(s:Investigation,slot:number,token:number){
  const start=slot-slot%3
  const previous=s.assign.indexOf(token,start)
  if(previous>=start&&previous<start+3)s.assign[previous]=s.assign[slot]
  s.assign[slot]=token
  s.done=false
}
// Only the explicit editorial check evaluates a guess. No scoring by gesture,
// number of hints, time, order, which documents were visited or drawing quality.
export function conflict(s:Investigation){
  if(s.print<0)return 'На странице пока нет отпечатка.'
  if(s.caption===3)return '«Магнолия» — гостиница. Была ли она здесь построена?'
  if(s.caption===-1)return 'Под отпечатком осталось место для подписи.'
  if(s.caption!==chosen(s))return 'Что видно внутри рамки? Подпись и выбранный кадр говорят о разном.'
  if(chosen(s)!==2)return 'Хорошая деталь для полей. А где поместим общий вид улицы?'
  const i=answers.findIndex((a,i)=>s.assign[i]!==a)
  if(i<0)return ''
  if(s.assign[i]<0)return i<3?'На лицевой стороне есть пустой карман.':'На обороте ещё остались неподписанные записи.'
  if(i===0)return 'Какое название встречается в воспоминаниях о строительстве?'
  if(i<=2)return 'Когда создали заповедник? Когда фотограф нажал на затвор?'
  return ['Кто определил границы будущего заповедника?','Кто руководил экспедицией именно в эти годы?','Кто занимался выставкой каменных памятников?'][i-3]
}
export const btn=(id:string,label:string,cls='')=>`<button data-case-act="${id}" class="${cls}">${label}</button>`
export const next=(id:string,label:string)=>btn(id,label+' '+icons.arrow,'mNext')
export const img=(alt:string)=>`<img draggable="false" alt="${alt}" src="${art.street}">`
export const sample=(i:number,negative=false)=>{
  const v=views[i]
  return `<span class="sSample ${negative?'sNegative':''}" style="--s-w:${100/v.span}%;--s-x:${50-v.x*100/v.span}%;--s-y:${50-v.y*100/v.span}%">${img(v.alt)}</span>`
}
const stamp=(t:string)=>`<span class="sStamp">${t}</span>`
const record=(n:number)=>[
  ['Заповедная зона','До открытия заповедника археолог И. Т. Кругликова изучила, где под современной Анапой лежат кварталы древнего города. Её работа позволила обосновать границы охраняемого участка.','В 1977 году создали археологический заповедник «Горгиппия».','З. Н. Лемякина · Воспоминания, с. 6'],
  ['Экспедиция','С 1973 по 2000 год раскопками Горгиппии руководила Е. М. Алексеева. На открытом участке можно различить стены построек и мостовые трёх древних улиц.','После раскопок предстояло укрепить края дорог и отвести воду.','Анапский музей · История раскопа'],
  ['Под открытым небом','С 1979 года З. Н. Лемякина исполняла обязанности заведующей отделом археологии. Она участвовала в создании лапидария.','Так называют выставку каменных памятников. В Анапе её устроили под открытым небом.','Музей Фелицына · Биография']
][n]
export function journal(n:number){
  const [title,first,second,ref]=record(n)
  return `<div class="sRecord sPaper"><div class="sRuling">Анапа · Выписки <span>0${n+1} / 03</span></div>
    <h3>${title}</h3><div>${first}</div><em>${second}</em>
    <small>${ref}</small><button class="sCorner" aria-label="Следующий лист" data-case-act="turnPage"></button></div>`
}
export function mail(open:boolean){
  return `<div class="sMail ${open?'sOpened':''}">
    <div class="sSlip sPaper"><div class="sRuling">З. Н. Лемякина <span>Анапа · 2000</span></div>
    <h3>На месте раскопа</h3>
    В самом центре Анапы, во дворе горисполкома, на месте первого раскопа собирались строить гостиницу «Магнолия». Проект уже был готов. Музей вместе с защитниками памятника добился отмены строительства.
    <small>Пересказ · «Горгиппийский сборник», с. 6</small></div>
    <div class="sPocket"></div>
    <button class="sFlap" data-street-grip="flap" data-case-act="flap" aria-label="${open?'Сложить выписку':'Поднять клапан'}"><i></i></button>
    <div class="sAddress">${stamp('Анапа')}<small>Гостиница</small><em>«Магнолия»</em></div>
  </div>`
}
export function film(n:number){
  return `<div class="sFilm">${views.map((v,i)=>`<button data-case-act="frame${i}" aria-label="Негатив ${i+1} · ${v.alt}" aria-pressed="${i===n}">${sample(i,true)}<i>◀ &nbsp; ${12+i}А</i></button>`).join('')}</div>`
}
export function print(s:Investigation){
  if(s.back)return `<div class="sVerso sPaper"><div class="sRuling">Авторский снимок <span>Анапа</span></div>
    ${stamp('28 авг 2017')}<h3>Александр Байдуков</h3>
    <em>28 августа 2017 года</em><div>Горгиппия · Археологический заповедник</div>
    <small>Wikimedia Commons · CC BY-SA 4.0<br>Редакционная карточка к снимку</small></div>`
  return `<div class="sPrint"><div class="sPhoto">${img(views[chosen(s)].alt)}${s.print===2?'':`<button data-street-grip="mask" data-case-act="mask" aria-label="Сдвинуть край рамки" class="sMask mCut${s.print}"><i></i></button>`}</div>
    <span>АНАПА &nbsp;·&nbsp; ПРОБА ${s.print+1}</span><b>Кто сохранил эту улицу?</b></div>`
}
export function mask(el:HTMLElement,s:Investigation){
  const [x,y,w]=exposure(s)
  const cut=[y-w/2,1-x-w/2,1-y-w/2,x-w/2].map(n=>Math.max(0,n)*100+'%').join(' ')
  el.style.setProperty('--cut',cut)
  el.style.setProperty('--start-x',(x-w/2)*100+'%')
  el.style.setProperty('--start-y',(y-w/2)*100+'%')
  const im=el.querySelector('img')
  if(im)im.alt=views[chosen(s)].alt
}
export function materials(s:Investigation):Material[]{
  return [
    {name:'Ключ',x:296,y:346,angle:-11,width:286,height:146,body:()=>`<button data-case-act="key" class="sKey" aria-label="Рассмотреть ключ"><canvas width="792" height="330"></canvas></button>`},
    {name:'Конверт',x:730,y:290,angle:-4,width:516,height:336,body:()=>mail(s.flap)},
    {name:'Хроника',x:1314,y:293,angle:4,width:418,height:394,body:()=>journal(s.book)},
    {name:'Отпечаток',x:896,y:709,angle:-2,width:468,height:346,body:()=>print(s)},
    {name:'Негативы',x:345,y:714,angle:4,width:510,height:162,body:()=>film(s.negative)},
    {name:'Калька',x:1424,y:708,angle:2,width:468,height:346,body:()=>`<div class="sTrace"><i></i><i></i><i></i><i></i><span>Калька &nbsp; / &nbsp; Лист I</span></div>`}
  ]
}
export const intro=`<h2 id="dialogTitle">Письмо к открытию</h2>
  <p>Завтра в Анапском археологическом музее открывается юбилейная выставка. Для первой страницы альбома нужен снимок древней улицы.</p>
  <p>Из папки с историей раскопа выпал конверт «Гостиница „Магнолия“». Как он попал в это дело?</p>
  <p>Выберите, что увидят гости. Проверьте даты и вспомните тех, кто сохранил для нас эту улицу. На обороте страницы есть место для их имён.</p>
  <p><small>Игровое письмо · 50 лет заповеднику «Горгиппия»</small></p><button data-close>Отложить письмо</button>`
export const help=`<h2 id="dialogTitle">Рабочий стол</h2>
  <p>Тяните бумаги за ярлыки. Круглый уголок поворачивает лист. Кнопки с номерами достают материалы из стопки. Два нажатия на ярлык приближают его. Можно использовать колесо мыши или щипок.</p>
  <p>«Рядом» позволяет выбрать пару материалов. «На просвет» делает лист полупрозрачным. Для карандаша есть калька и лист пометок. Линейка показывает расстояние на бумаге. У фотографии нет масштаба местности.</p>
  <p>G — лупа, T — линейка, L — лампа, P — грифель, E — ластик, N — пометки. Стрелки перемещают предмет. Shift со стрелками позволяет провести линию. Ctrl+Z отменяет штрих. R поворачивает, 0 показывает весь стол. Esc откладывает инструмент или возвращает назад.</p><button data-close>К столу</button>`
const ref=(url:string,text:string)=>`<a href="${encodeURI(url)}" target="_blank" rel="noopener noreferrer">${text}</a>`
export const sources=`<h2 id="dialogTitle">Откуда мы это знаем</h2>
  <p>${ref(article.replace('page=9','page=5'),'З. Н. Лемякина. «О чем не писали в отчетах…»')} «Горгиппийский сборник», Анапа, 2000. О проекте гостиницы и границах участка читайте на печатной с. 6, об отводе воды на с. 9.</p>
  <p>${ref('https://museumanapa.ru/символы-музея-раскоп-на-территории-ар/','Анапский археологический музей о раскопе')} · ${ref('https://felicina.ru/news/segodnya-otmechaet-jubilej-zasluzhennyj-rabotnik-kultury-kubani-zoya-nikolaevna-lemyakina/','Музей Фелицына о Зое Лемякиной')}.</p>
  <p>${ref('https://commons.wikimedia.org/wiki/File:'+photos[1].file,'Фотография Александра Байдукова')}, 28 августа 2017 года. Wikimedia Commons, ${ref('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')}. Кадрирование, тон и формат изменены. Условия лицензии сохранены.</p>
  <p>Конверт, выписки, фотопробы и надписи на обороте сделаны для игры. Для перехода по ссылкам нужен интернет.</p><button data-close>Вернуться</button>`
export const clues=(s:Investigation)=>{
  if(s.print<0&&!s.film)return ['Почему у гостиницы нет адреса?','Поднимите клапан конверта. В нём лежат выписка и плёнка.']
  if(s.print<0)return ['Какой кадр показал бы дорогу человеку, который здесь впервые?','Выберите негатив, откройте фотолабораторию и покачайте кювету.']
  if(chosen(s)!==2)return ['В какую сторону вы пошли бы?','У отпечатка раздвиньте рамку, пока не увидите мощение и соседние стены.']
  if(s.caption===3)return ['Есть ли у гостиницы адрес?','Загляните под клапан конверта. Что стало с проектом?']
  if(s.caption!==2)return ['Что видно по обе стороны дороги?','Выберите в альбоме подпись, которая описывает весь кадр.']
  if(s.assign.slice(0,3).some((n,i)=>n!==answers[i]))return ['Год открытия и год снимка могут различаться.','Сопоставьте оборот отпечатка, первую страницу хроники и выписку из конверта.']
  if(!s.done)return ['Чьи имена встречаются в хронике?','Переверните страницу альбома. Для каждой записи найдите автора работы на одном из трёх листов хроники.']
  return ['В альбоме есть вопрос для прогулки по раскопу.']
}

function plate(s:Investigation){
  const cut=exposure(s)
  const crop=[cut[1]-cut[2]/2,1-cut[0]-cut[2]/2,1-cut[1]-cut[2]/2,cut[0]-cut[2]/2].map(n=>Math.max(0,n)*100+'%').join(' ')
  return `<div class="sPlate">${s.print<0?btn('desk','Место для фотографии','sEmpty'):`<div class="sMount">
    <div style="--cut:${crop}">${img(views[chosen(s)].alt)}</div><i></i><i></i><i></i><i></i></div>`}</div>`
}
const strip=(i:number,label:string,selected:boolean)=>`<button data-case-act="caption${i}" aria-pressed="${selected}" class="sCaption">${label}</button>`
export function album(s:Investigation,verso:boolean,active:number,result:boolean){
  const start=verso?3:0
  const tokens=verso?people:facts
  const slots=tokens.map((_,j)=>{
    const i=start+j
    return `<button class="sSlot" data-case-act="slot${i}" aria-pressed="${i===active}"><span>${labels[i]}</span><b>${tokens[s.assign[i]]??'· · ·'}</b></button>`
  }).join('')
  const bank=tokens.map((t,j)=>`<button data-case-act="token${j}" class="sToken" data-used="${s.assign.slice(start,start+3).includes(j)||!verso&&j===1&&s.caption===3}">${t}</button>`).join('')
  const hotel=s.caption===3?btn('unpin','«Магнолия» &nbsp; ×','sPhotoTag'):''
  const framed=`${plate(s)}${hotel}${s.detail<0?'':`<div class="sExtra">${sample(s.detail)}<span>${captions[s.detail]}</span></div>`}`
  const beneath=result?`<div class="sByline">Античная улица на раскопе заповедника «Горгиппия»<small>Анапа · Александр Байдуков · 28 августа 2017 года</small></div>`:`<div class="sStrips">${captions.map((item,k)=>strip(k,item,s.caption===k)).join('')}</div>`
  const back=`<div class="sMemory">${stamp('1977 — 1986')}<h3>Кто сохранил улицу?</h3>
    <div>Когда гость идёт вдоль раскопа, ему видны стены и край древней дороги. Попробуйте представить первый ливень после раскопок.</div>
    <em>Кому пришлось думать о том, куда уйдёт вода?</em><small>По воспоминаниям Зои Николаевны Лемякиной</small></div>`
  const complete=`<div class="sStory"><h3>Как сохранили первый раскоп</h3>
    <div>На месте первого раскопа хотели построить «Магнолию». Музей вместе с защитниками памятника добился отмены строительства. В 1977 году этот участок вошёл в заповедник.</div>
    <div>Ирина Кругликова обосновала границы заповедной зоны. Екатерина Алексеева руководила раскопками. Зоя Лемякина участвовала в создании лапидария.</div>
    <em>Взгляните на раскоп с дорожки во дворе музея. Где заканчивается улица и начинается дом?</em></div>`
  return `<div class="sSpread">
    <div class="sBook">
      <section class="sLeft sPaper">
        <div class="sRuling">Горгиппия <span>Анапа &nbsp; / &nbsp; 1977 — 2027</span></div>
        ${!result&&verso?back:`<div class="sPicture">${framed}</div>${beneath}`}
      </section>
      <section class="sRight sPaper">
        <div class="sRuling">${result?'Юбилейный альбом':verso?'Оборот · Сотрудники и археологи':'Лицевая сторона · Черновик'} <span>I</span></div>
        ${result?complete:`<h3>${verso?'За кадром':'Улица под ногами'}</h3>
        <div class="sPockets">${slots}</div><div class="sTokens">${bank}</div>
        ${btn('side',icons.flip+(verso?' Лицевая сторона':' На оборот'),'sFlip')}`}
      </section>
    </div>
    <div class="sResponse" role="status">${result?'<button class="jOpen" data-jubilee>Первый разворот готов · В альбом</button>':''}</div>
    <div class="sControls">${result?
      btn('edit','Изменить подпись','mLink')+btn('sources','Источники','mLink')+next('home','В кабинет'):
      btn('undoChoice','Отменить','mLink')+btn('hint','Подсказка','mLink')+next('check','Сверить разворот')}</div>
  </div>`
}
export function notebook(persistent:boolean){
  return `<div class="sJournal"><div class="sNotebook sPaper">
    <div class="sRuling">Улица под ногами <span>Коробка I</span></div>
    <h3>Полевой блокнот</h3>
    <textarea maxlength="480" aria-label="Личные заметки" placeholder="Что изменило моё мнение?"></textarea>
    <small>${persistent?'Записи сохраняются в этом браузере.':'Записи доступны до закрытия страницы.'}</small></div>
    <div class="sControls">${btn('sources','Источники','mLink')+btn('reset','Начать заново','mLink')+next('paper','Лист пометок')}</div></div>`
}
