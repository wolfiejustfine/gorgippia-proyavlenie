import plate from './assets/seam-study.webp'
import press from './assets/seam-press.jpg'
import {btn,next} from './streetCase'
import {icons} from './content'
import type {Material} from './desk'

// Only the field card reproduces a press photograph. The other plates are
// registered views of one teaching illustration, never a map of old joins.
export const order=[3,1,2,0,4,5,6,7]
export const hints=['Поищите одну и ту же деталь на двух рисунках.','Сопоставьте головной убор или руки. Положите этап работы между видом фрагментов и видом витрины.']
export const clamp=(n:number,min=0,max=1)=>Math.min(max,Math.max(min,n))
export const fresh=()=>({
  opened:false,done:false,note:'',sleeve:false,verso:false,photo:false,
  folds:false,openFlap:false,angle:3,dx:13,dy:-12,
  frames:[-1,-1,-1],labels:[-1,-1,-1,-1],claim:-1
})
export type Case=ReturnType<typeof fresh>
const sequence=[2,0,1] // tray order: workbench, display, separate details
const captions=['Хутор Воскресенский','Анапский музей','Раскоп Горгиппии','Полина Шляхова','Лаборатория музея','Алексей Иванов']
const questions=['Нашли в 2019 году','Сохранили и показали','Кто соединил фрагменты?','Кто написал статью?']
const key=[0,1,4,3]
const claims=['Сохранилась целиком','Вставка видна по цвету','О вставках знаем из статьи']
const titles=['Работа мастеров','В витрине','Фрагменты']
const positions=['До работы','В лаборатории','После работы']
const index=(n:unknown,max:number)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=max?n:-1
export const place=(s:Case,i:number,n:number)=>{
  const old=s.frames.indexOf(n)
  if(old>=0)s.frames[old]=s.frames[i]
  s.frames[i]=n
}
export function check(s:Case){
  const issue=(text:string,slot=0,back=false,pair=false)=>({text,slot,back,pair})
  for(const i of [0,2,1]){
    if(s.frames[i]===sequence[i]||i===1&&s.frames[i]<0)continue
    return issue(s.frames[i]<0?'Что увидит читатель до работы мастеров и после неё?':
      ['В каком виде протома поступила в лабораторию?','Какая работа поместилась между двумя видами?','Какой вид мог увидеть посетитель выставки?'][i],i)
  }
  if(s.claim<0)return issue('Как подписать состояние протомы?')
  if(s.claim===0)return issue('Какая работа поместилась между этими двумя видами?',0,false,true)
  if(s.claim===1)return issue('Есть ли фотография этого места до сборки? Достаточно ли одного оттенка?',0,false,true)
  const k=s.labels.findIndex((v,i)=>v!==key[i])
  if(k>=0)return issue(s.labels[k]<0?'Осталась пустая строка «'+questions[k]+'».':[
    'Где проходили спасательные раскопки? Загляните на оборот карточки с фотографией.',
    'Куда передали находку? Название есть на вырезке.',
    'Кто выполнял работу? Можно ли приписать всю реставрацию автору рассказа?',
    'Чьё имя стоит под рассказом о лаборатории?'
  ][k],k,true)
}
export function read(raw:Partial<Case>){
  const s=fresh()
  for(const k of ['opened','sleeve','verso','photo','folds','openFlap'] as const)s[k]=raw[k]===true
  s.note=typeof raw.note==='string'?raw.note.slice(0,480):''
  s.claim=index(raw.claim,2)
  s.dx=Number.isFinite(raw.dx)?clamp(raw.dx!,-60,60):s.dx
  s.dy=Number.isFinite(raw.dy)?clamp(raw.dy!,-60,60):s.dy
  if(index(raw.angle,3)>=0)s.angle=raw.angle!
  for(let i=0;i<3;i++){
    const v=index(raw.frames?.[i],2)
    if(!s.frames.includes(v))s.frames[i]=v
  }
  s.labels=s.labels.map((_,i)=>index(raw.labels?.[i],captions.length-1))
  s.done=raw.done===true&&s.opened&&!check(s)
  return s
}
const folio=(label:string,n:string)=>`<div class="sRuling">${label}<span>${n}</span></div>`
const img=()=>`<img draggable="false" alt="Учебный рисунок по описанию протомы" src="${plate}">`
const details=()=>`<div class="vParts">${[0,1,2].map(n=>`<div class="vStrip strip${n}">${img()}</div>`).join('')}</div>`
const instruments=()=>`<svg viewBox="0 0 280 118" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <g transform="translate(2 2)"><path fill="#d5aa68" d="M22 84 26 96 233 20Q243 14 233 12Z"/><path fill="#a08159" d="M20 85l41-15 4 12-40 16z"/><path d="m52 74 4 11M57 72l4 11M21 88l4 9"/>
  <path fill="#7f4930" d="M23 86Q6 87 1 101q13 6 25-4z"/><path d="m4 99 16-9m-10 11 10-7"/></g>
  <g transform="rotate(13 146 67)"><path d="M50 54l70 3 6 10-83-5q-10-6 7-8z" fill="#82472e"/><path fill="#c1bba4" d="M122 59h84l20-4 18 2 24 6-27 4-17-2-17-3-82 3z"/></g>
  <ellipse cx="187" cy="89" rx="43" ry="18"/><ellipse cx="187" cy="89" rx="37" ry="13" fill="#ffefca"/>
  <path d="m163 92 14-9 10 5 5-6 18 12-26 3z" fill="#e1cfaa"/></svg>`
export const proof=(i:number)=>`<div class="vImage vImage${i}">${i===0?instruments():i===1?img():details()}</div>`

function record(s:Case){
  return `<div class="vOrigin sPaper">${folio('Находка','2019')}
    ${s.photo?`<h3>Хутор Воскресенский</h3><div>В 2019 году у хутора исследовали античную усадьбу. Спасательными раскопками руководил Алексей Иванов.</div>
      <div>В Анапский музей поступили две похожие протомы. У одной на голове платок, у другой — фригийский колпак.</div>`:
      `<img draggable="false" src="${press}" alt="Одна из двух находок у хутора Воскресенского">
       <div>Одна из двух протом с раскопок усадьбы.</div><small>Фото пресс-службы Анапского археологического музея · Опубликовано в 2023 году</small>`}
    ${btn('origin',icons.flip+(s.photo?' К фотографии':' На обороте'),'vInk')}</div>`
}
const finished=(s:Case)=>`<div class="vPrint sPaper">
  ${s.verso?`<div class="vVerso">${folio('Протома','Терракота')}<h3>Что было видно ещё до сборки?</h3>
    <div>Протома изображает верхнюю часть фигуры. Богиня скрестила руки на груди. Пальцы придерживают накидку.</div>
    <div>Из-под фригийского колпака выбиваются пряди волос.</div>
    <em>24 см × 17 см</em><small>Размеры предмета по публикации П. Шляховой</small></div>`:`${proof(1)}<small>Учебный рисунок · Вид целиком</small>
    <div class="vCover" style="--lift:${+s.sleeve}">
      <button class="vPull" data-v-handle="cover" data-case-act="sleeve" aria-label="${s.sleeve?'Вернуть конверт':'Сдвинуть конверт'}">${s.sleeve?'<span>Учебный рисунок</span>':'<i></i>'}</button>
      <strong>Анапа</strong><span>Из мастерской в зал</span><em>Протома богини</em><small>По описанию · 24 × 17 см</small>
    </div>`}
  </div>`
const parts=()=>`<div class="vPrint vBefore sPaper">${folio('Терракота','Детали') }${proof(2)}
  <small>Учебный рисунок · Фрагменты изображения</small></div>`
const lab=()=>`<div class="vLab sPaper">${folio('Анапский музей','Из статьи')}
  <h3>Между двумя видами</h3>${instruments()}
  <div>С торцов удалили старый клей и соединили фрагменты. Стали видны места небольших утрат.</div>
  <div>Для восполнений мастера взяли гипс. Затем подобрали тон вставок.</div>
  <small>По рассказу Полины Шляховой</small></div>`
const clipping=()=>`<div class="vClip sPaper">${folio('Анапский музей','11.12.2025')}
  <h3>Спасение Великой Матери богов</h3><b>История реставрации античной терракоты</b>
  <div>В лабораторию Анапского археологического музея протома поступила по частям. Мастера обследовали и очистили каждую из них.</div>
  <div>К декабрю 2025 года изображение богини заняло место в экспозиции музея.</div>
  <em>Полина Шляхова</em><small>Художник-реставратор · Пересказ статьи</small></div>`
const draft=()=>`<div class="vDraft sPaper">${folio('Для альбома','Черновик')}
  <em>Светлее — значит, здесь вставка?</em>
  <div>Кто сделал эту работу?</div></div>`

export const sheets=(s:Case):Material[]=>[
  {name:'Поступление',x:233,y:494,width:373,height:359,angle:-5,body:()=>record(s)},
  {name:'Детали',x:975,y:278,width:320,height:422,angle:3,body:parts},
  {name:'Мастерская',x:1085,y:325,width:351,height:412,angle:-4,body:lab},
  {name:'Протома',x:601,y:289,width:320,height:422,angle:-4,body:()=>finished(s)},
  {name:'Публикация',x:1492,y:304,width:380,height:419,angle:4,body:clipping},
  {name:'Калька',x:1049,y:764,width:320,height:422,angle:3,body:()=>`<div class="sTrace vTrace"><i></i><i></i><i></i><i></i><span>Калька &nbsp; / &nbsp; Лист V</span></div>`},
  {name:'Черновик',x:650,y:701,width:420,height:195,angle:2,body:draft}
]
// The exposed edge of the work card can be lifted even if the contact print covers it.
export const stack=[0,2,4,6,1,5,3]

export const intro=`<h2 id="dialogTitle">Письмо из редакции</h2>
  <p>Откроем альбом на последнем десятилетии. Хочется показать одну работу, которую в музее легко пропустить.</p>
  <p>Перед вами изображение богини. Как показать труд человека, если он сделал всё, чтобы его почти не было видно?</p>
  <p>В папке — рисунки по описанию протомы, газетная фотография одной из двух находок и материалы из статьи Полины Шляховой.</p>
  <p>Редактор юбилейного альбома · Игровое письмо</p><button data-close>Закрыть письмо</button>`
export const sources=`<h2 id="dialogTitle">Источники пятого дела</h2>
  <p>Полина Шляхова, художник-реставратор Анапского археологического музея. <a target="_blank" rel="noopener noreferrer" href="https://museumanapa.ru/спасение-великой-матери-богов-истори/">«Спасение Великой Матери богов»</a>, 11 декабря 2025 года. В статье есть фотографии до реставрации, в ходе работы и в экспозиции.</p>
  <p>Снимок на карточке поступления принадлежит пресс-службе Анапского археологического музея. <a target="_blank" rel="noopener noreferrer" href="https://bloknotanapa.ru/news/v-arkheologicheskiy-muzey-anapy-peredany-unikalnye-1572724">«Блокнот Анапа», 17 февраля 2023 года</a>. Фотография относится к публикации о двух протомах. Какую из них сняли с этого ракурса, по подписи установить нельзя.</p>
  <p>Для игры по описанию сделана условная иллюстрация. Рамки на рисунке показывают детали. Границы древних обломков и места восполнений на них не обозначены. Тексты на карточках изложены в пересказе.</p>
  <p>Внешние публикации открываются при подключении к сети.</p><button data-close>Назад</button>`

export const notebook=(persistent:boolean)=>`<div class="sJournal"><div class="sNotebook sPaper">
  ${folio('Почти невидимый шов','Коробка V')}<h3>Полевой блокнот</h3>
  <textarea aria-label="Личные заметки" maxlength="480" placeholder="Что я вижу и что мне известно из рассказа?"></textarea>
  <small>${persistent?'Записи сохраняются в этом браузере.':'Записи доступны до закрытия страницы.'}</small></div>
  <div class="sControls">${btn('sources','Источники','mLink')+btn('letter','Письмо','mLink')+btn('reset','Начать заново','mLink')+next('paper','Лист пометок')}</div></div>`

export const compare=(s:Case,marked:boolean)=>`<div class="vLit">
  <div class="vLampBoard">
    <div class="vModel">${img()}<div class="vMount" tabindex="0" role="group" aria-label="Подвижный лист. Стрелки перемещают, R поворачивает" data-v-handle="mount" style="--dx:${s.dx}%;--dy:${s.dy}%;--turn:${s.angle*90}deg">${details()}</div>${marked?'<canvas hidden class="vGraphite" width="960" height="1266"></canvas>':''}</div>
  </div>
  <div class="vLitText"><small class="mTag">Анапский музей · V</small>
    <h2>Примерка</h2><p>Как продолжается складка за краем рамки?</p>
    <div class="vAdjust">${btn('twist',icons.flip+' Повернуть')+btn('apart','Развести')+btn('register','Совместить')}</div>
    <label>Плотность кальки<input type="range" min="0" max="100" value="82" aria-label="Плотность кальки"></label>
    <small>Детали одного учебного рисунка. Края рамок условны.</small>
    <div class="vAdjust">${marked?btn('marks','Мои штрихи','mLink'):btn('return','К столу','mLink')}${next('trace3','Взять кальку')}</div>
  </div></div>`

const options=(s:Case,back:boolean,slot:number)=>{
  const choices=back?captions:titles,used=back?s.labels:s.frames
  return `<div class="vPieces ${back?'vPeople':''}">${choices.map((title,i)=>`<button class="sToken" data-case-act="token${i}" data-v-handle="token" aria-pressed="${used[slot]===i}" data-used="${used.includes(i)}">${back?'':proof(i)}<span>${title}</span></button>`).join('')}</div>`
}
const slots=(s:Case,back:boolean,slot:number)=>`<div class="vSlots">${(back?questions:positions).map((text,i)=>{
  const n=back?s.labels[i]:s.frames[i]
  return `<button class="sSlot" data-case-act="slot${i}" aria-pressed="${slot===i}">
    <span>${text}</span><b>${back?captions[n]??'· · ·':n<0?'· · ·':proof(n)+titles[n]}</b></button>`
}).join('')}</div>`
const radio=(prefix:string,arr:string[],current:number)=>arr.map((text,i)=>`<button data-case-act="${prefix}${i}" aria-pressed="${current===i}">${text}</button>`).join('')
const toggle=(folds:boolean)=>`<div class="vToggle">${radio('fold',['Рядом','Под клапаном'],+folds)}</div>`
const draftAlbum=(s:Case,slot:number)=>`<section class="sLeft sPaper">
    ${folio('Горгиппия','2017 — 2026')}<h3>История протомы</h3>
    ${options(s,false,slot)}
    <div class="vSubtitle">Пробная подпись</div>
    <div class="vClaims">${radio('claim',claims,s.claim)}</div>
  </section>
  <section class="sRight sPaper">${folio('Черновик альбома','V')}
    <h3>Два вида и работа</h3>${slots(s,false,slot)}
    <div class="vFormat"><span>Ранний вид</span>${toggle(s.folds)}</div>
    ${btn('side',icons.flip+' Места и имена','sFlip')}</section>`
const deskAlbum=(s:Case,slot:number)=>`<section class="sLeft sPaper">
  ${folio('За кадром','Анапа')}<h3>Где и кто?</h3>
  ${options(s,true,slot)}
  <div class="vProof"><span>Черновик · Мои штрихи</span>${draft()}<canvas width="1260" height="585"></canvas></div>
  </section><section class="sRight sPaper">${folio('Подписи к развороту','V')}
  <h3>Место и люди</h3>${slots(s,true,slot)}
  ${btn('side',icons.flip+' К иллюстрациям','sFlip')}</section>`

export function album(s:Case,back:boolean,slot:number,pair=false){
  return `<div class="sSpread vSpread"><div class="sBook">
    ${back?deskAlbum(s,slot):draftAlbum(s,slot)}</div>
    ${pair?`<div class="vDoubt">${proof(2)}${proof(1)}</div>`:''}
    <div role="status" class="sResponse"></div>
    <div class="sControls">${btn('undoChoice','Отменить','mLink')+btn('hint','Подсказка','mLink')+next('check','Сверить разворот')}</div>
    </div>`
}

function finishedLayout(s:Case){
  const before=proof(2),after=proof(1)
  return `<div class="vPortfolio ${s.folds?'vClosed':''}">${s.folds?s.openFlap?before:after:before+after}</div>
    <div class="vLegend">${s.folds?btn('flap',icons.flip+(s.openFlap?' Закрыть клапан':' Поднять клапан'),'sFlip'):'До и после работы'}<small>Учебная иллюстрация</small></div>`
}
export function result(s:Case){
  return `<div class="sSpread vSpread vResult"><div class="sBook">
    <section class="sLeft sPaper">${folio('Горгиппия','Анапа &nbsp; / &nbsp; 1977 — 2027')}
      <h3>Протома богини</h3>
      ${finishedLayout(s)}
      <div class="vByline">Терракота · 24 × 17 см · III–II вв. до н. э.</div>
    </section>
    <section class="sRight sPaper">${folio('Юбилейный альбом','V')}
      <h3>Почти невидимый шов</h3>
      <div class="vStory"><b>2019 &nbsp; · &nbsp; Хутор Воскресенский</b>На месте античной усадьбы нашли изображение богини. Она придерживает накидку скрещёнными на груди руками.</div>
      <div class="vStory vStoryLab">${s.frames[1]===0?instruments():''}В лаборатории Анапского археологического музея фрагменты соединили. Утраты восполнили гипсом и подобрали тон вставок.</div>
      <div class="vStory"><b>11 декабря 2025 года</b>Художник-реставратор Полина Шляхова рассказала о работе лаборатории. Именно из её статьи мы знаем о восполнениях. Одного оттенка для их определения мало.</div>
      ${btn('portrait','Общий снимок '+icons.next,'vFlag')}
    </section></div>
    <div class="sResponse" role="status"><button class="jOpen" data-jubilee>Пятый разворот готов · В альбом</button></div>
    <div class="sControls">${btn('edit','Править','mLink')+btn('sources','Источники','mLink')+btn('voice','Диктофон','mLink')+next('hall','В зал')}</div>
    </div>`
}
export const hallView=()=>`<div class="vVisit">
    <figure class="sPaper">${folio('Протома богини','Анапа') }<div class="vHands">${img()}</div>
    <figcaption>Жест рук · Учебный рисунок по описанию</figcaption></figure>
    <p>Если протома в экспозиции, присмотритесь к рукам богини. Как она держит накидку? Что вы узнали о работе мастеров только из статьи?</p>
    <div class="sControls">${btn('sources','Источники','mLink')+next('return','К альбому')}</div></div>`

export const voice=`<h2 id="dialogTitle">Вопросы для записи</h2>
  <p>Согласованных записей пока нет. В блокноте можно оставить свой вопрос.</p>
  <details><summary>Художнику-реставратору</summary><p>Покажете место, над которым работали дольше всего?</p></details>
  <details><summary>Коллеге Зои Лемякиной</summary><p>Что она замечала, когда входила в зал перед открытием?</p></details>
  <p><a target="_blank" rel="noopener noreferrer" href="https://museumanapa.ru/спасение-великой-матери-богов-истори/">Читать публикацию Полины Шляховой</a></p><button data-close>Назад</button>`
export const portrait=()=>`<div class="vLast">
  <div class="vPacket sPaper"><div class="vStamp">АНАПА<br><b>50</b><br>1977 — 2027</div><h3>Общий снимок</h3><span>Анапский археологический музей</span></div>
  <div class="vLastText"><h2>Кто сделал эту работу?</h2>
  <p>В каждой коробке остались имена. А кто окажется по ту сторону объектива, когда все соберутся во дворе?</p>
  <small>Пробная съёмка в кабинете · Постановочные кадры</small></div>
  <div class="sControls">${btn('return','К развороту','mLink')}<button data-jubilee class="mNext">Юбилейный альбом ${icons.arrow}</button>${btn('rehearse','Архивная репетиция','mLink')}</div></div>`
