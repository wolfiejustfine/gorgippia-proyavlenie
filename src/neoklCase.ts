import anapa from './assets/neokl-anapa.jpg'
import moscow from './assets/neokl-moscow.jpg'
import study from './assets/neokl-study.jpg'
import hall from './assets/neokl-hall.jpg'
import {btn, next} from './streetCase'
import {icons} from './content'
import type {Material} from './desk'

export const order=[1,3,0,2,4,5,7]
export const prints=[1,3]
export const letters=['А','Б']
const cities=['Анапа','Москва']
// Positions are in natural image coordinates. The two real viewpoints differ.
// Matching the pendant centre and approximate collar size preserves that difference.
export const photos=[
  {file:anapa,x:1373,y:468,h:1798,portrait:682,neck:3310,caption:'Анапа · «Античный город Горгиппия»',sub:'Гипсовая копия. Анапский археологический музей.'},
  {file:moscow,x:851,y:346,h:1707,portrait:850,neck:4210,caption:'Москва · ГМИИ имени А. С. Пушкина',sub:'Мраморная статуя Неокла. Место находки — Анапа.'}
]
const people=['Т. В. Смаглюк','З. Н. Лемякина','А. Новичихин']
const facts=['Москва · ГМИИ','Гипсовая копия','Анапа · 1939']
const roles=['Где и когда нашли статую','Куда передали мрамор','В зале Анапы','Создавала экспозицию','Рассказал о надписи','Пригласила коллегу в 1992 году']
const answers=[2,0,1,1,2,0]
export const fresh=()=>({
  opened:false,done:false,book:-1,openedMat:[false,false],near:[false,false],
  sky:0,fold:false,reading:-1,prior:false,note:'',
  city:[-1,-1],year:-1,slots:[-1,-1,-1,-1,-1,-1]
})
export type Case=ReturnType<typeof fresh>
export const clamp=(n:number)=>Math.min(1,Math.max(0,n))
export const index=(n:unknown,max:number,def=-1)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=max?n:def
export const read=(data:Partial<Case>)=>{
  const s=fresh()
  for(const k of ['opened','prior','fold'] as const)s[k]=data[k]===true
  s.book=index(data.book,3)
  for(const i of [0,1]){
    s.openedMat[i]=data.openedMat?.[i]===true
    s.near[i]=!s.openedMat[i]&&data.near?.[i]===true
    s.city[i]=index(data.city?.[i],1)
  }
  s.year=index(data.year,1)
  s.reading=index(data.reading,1)
  s.prior=s.prior||s.reading===0
  s.sky=Number.isFinite(data.sky)?clamp(data.sky!):0
  s.note=typeof data.note==='string'?data.note.slice(0,480):''
  for(let i=0;i<6;i++){
    const value=index(data.slots?.[i],2)
    if(!s.slots.slice(i-i%3,i).includes(value))s.slots[i]=value
  }
  s.done=data.done===true&&s.opened&&!check(s)
  return s
}
export function place(s:Case,i:number,v:number){
  const first=i-i%3,old=s.slots.indexOf(v,first)
  if(old>=first&&old<first+3)s.slots[old]=s.slots[i]
  s.slots[i]=v
}
// Optional discoveries, tools, notes and the loose label never gate completion.
export function check(s:Case){
  const question=(text:string,back=false)=>({text,back})
  if(s.city.some(x=>x<0))return question('Под каким снимком ещё нет места съёмки?')
  if(s.city[1]===0)return question('Место находки нам известно. А где стоял фотограф?')
  if(s.city[0]===1)return question('Оба фотографа работали в Москве? Сравните музейные подписи.')
  const i=s.slots.findIndex((x,j)=>x!==answers[j])
  if(i>=0&&i<3)return question(s.slots[i]<0?'В истории статуи осталось пустое место.':[
    'Где при земляных работах нашли две части статуи?',
    'В какой музей увезли мраморную скульптуру?',
    'Из чего сделан тот Неокл, которого сегодня видят гости Анапы?'
  ][i])
  if(s.year===0)return question('О каком событии говорит биография? Есть ли у нас год съёмки?')
  if(s.year<0)return question('К какому событию относится полоска «1996»?',true)
  if(i>=3)return question(s.slots[i]<0?'На обороте остались записи без имён.':[
    'Кто вернулся в музей и работал над новой экспозицией?',
    'Чьей подписью заканчивается статья о наместнике?',
    'Кто был директором, когда Зою Лемякину пригласили вернуться?'
  ][i-3],true)
}
export function hints(s:Case){
  if(s.city[0]!==0||s.city[1]!==1)return ['Сравните то, что оказалось за плечами Неокла.','Приподнимите края обоих паспарту. Под фотографиями есть названия музеев.']
  if(s.slots.slice(0,3).some((v,i)=>v!==answers[i]))return ['У мрамора и его копии разные маршруты.','Сопоставьте подписи под полными кадрами с первым листом досье. В альбоме можно переносить полоски или выбирать карман и карточку по очереди.']
  if(s.year!==1)return ['У какого события в досье есть точная дата?','На втором листе досье описана работа над экспозицией. Переверните разворот и приложите к этому событию полоску с годом.']
  if(!s.done)return ['В одном тексте встречаются две сотрудницы музея. У другого есть автор.','Сопоставьте второй и третий листы досье с записями на обороте.']
  return ['Попробуйте отыскать двух Медведиц на потолке зала.']
}

const article='https://museumanapa.ru/статуя-правителя/'
const sky='https://museumanapa.ru/небо-горгиппии/'
const bio='https://felicina.ru/news/segodnya-otmechaet-jubilej-zasluzhennyj-rabotnik-kultury-kubani-zoya-nikolaevna-lemyakina/'
const link=(url:string,name:string)=>`<a href="${encodeURI(url)}" target="_blank" rel="noopener noreferrer">${name}</a>`
export const sources=`<h2 id="dialogTitle">Два Неокла</h2>
  <p>${link(article,'А. Новичихин. «Статуя правителя Горгиппии»')} · Анапский археологический музей, 21 сентября 2018 года. Две фотографии статуи, крупный план, материал, история находки и чтение имени.</p>
  <p>${link(sky,'«Небо Горгиппии»')} · Анапский археологический музей, 14 апреля 2021 года. Общий вид зала и пункт 5 о двух созвездиях.</p>
  <p>${link(bio,'Зоя Николаевна Лемякина')} · Музей Фелицына, 11 ноября 2019 года. Возвращение в музей и работа над экспозицией.</p>
  <p>Письмо, выписки, карточки и паспарту созданы для игры. Фотографии взяты из публикаций Анапского музея. Даты публикаций не определяют время съёмки. Для перехода по ссылкам нужен интернет.</p><button data-close>Вернуться</button>`
export const intro=`<h2 id="dialogTitle">Одна подпись на двоих</h2>
  <p>Для второй страницы юбилейного альбома прислали две фотографии. На обеих — Неокл, наместник боспорского царя в Горгиппии. В папке нашлась одна этикетка. К какому отпечатку её приложить?</p>
  <p>Нам нужен кадр, снятый в анапском зале. Имена тех, кто работал с экспозицией и надписью, оставим на обороте.</p>
  <p><small>Редакционное письмо для игры · Анапский археологический музей</small></p><button data-close>Отложить письмо</button>`
const im=(src:string,alt:string)=>`<img draggable="false" alt="${alt}" src="${src}">`
const corner=(a:string,name:string)=>`<button data-case-act="${a}" aria-label="${name}" class="sCorner"></button>`
export const mount=(s:Case,i:number)=>{
  const p=photos[i],near=s.near[i]
  return `<div class="nMount" data-print="${i}" style="--lift:${+s.openedMat[i]}">
    <div class="nWhole">${im(p.file,'Общий вид экспозиции, снимок '+letters[i])}<div class="nSource"><b>${p.caption}</b><span>${p.sub}</span><small>А. Новичихин · Публикация 2018 года</small></div></div>
    <div class="nMat">
      <div class="nWindow" style="--zoom:${near?p.neck:p.portrait}px;--nx:${(p.x+(near?0:30))/25.6}%;--ny:${p.y/p.h*100}%;--neck:${near?50:26}%">${im(p.file,'Неокл, снимок '+letters[i])}</div>
      <span class="nPlate">НЕОКЛ &nbsp; / &nbsp; ${letters[i]}</span>
    </div>
    <button class="nPull" aria-label="Паспарту, снимок ${letters[i]}" aria-pressed="${s.openedMat[i]}" data-n-handle="mat${i}" data-case-act="mat${i}"><i></i></button>
  </div>`
}
const records=[
  ['Путь статуи','В 1939 году в Анапе при земляных работах обнаружили мраморную статую. Она была расколота надвое. Находку передали в московский ГМИИ имени А. С. Пушкина.','Позже для Анапского музея изготовили гипсовую копию.','По статье А. Новичихина · 2018'],
  ['Новый зал','В 1992 году директор Т. В. Смаглюк пригласила Зою Николаевну Лемякину вернуться в Анапский музей. Зоя Николаевна изучала античную скульптуру.','В 1996 году З. Н. Лемякина участвовала в создании экспозиции «Античный город Горгиппия».','Музей Фелицына · Биография'],
  ['Имя на камне','Вместе со статуей нашли плиту от постамента. На ней сохранилось имя Неокла. В начале имени его отца — утрата. Сравнение с другими надписями изменило чтение.','Как это выяснилось, рассказал Андрей Новичихин. В сгибе папки остались две выписки.','«Статуя правителя Горгиппии» · 2018']
]
export const record=(n:number)=>{
  if(n<0)return `<div class="nDossier nClosed sPaper">
    <div class="nBinding"><span>АНАПСКИЙ<br>АРХЕОЛОГИЧЕСКИЙ МУЗЕЙ</span>
      <button data-case-act="openBook" aria-label="Открыть досье"><svg viewBox="0 0 90 76" aria-hidden="true"><path d="M3 25 45 4l42 21H3ZM7 30h76M8 62h74M4 68h82M1 73h88M15 34v23m5-23v23m10-23v23m5-23v23m10-23v23m5-23v23m10-23v23m5-23v23m10-23v23M42 17h6"/></svg>
      <b>НЕОКЛ</b><em>Материалы к экспозиции</em></button>
      <span>1987 &nbsp; — &nbsp; 1996</span></div>
      ${corner('openBook','Открыть папку')}</div>`
  const r=records[n]
  const text=n<3?`<h3>${r[0]}</h3><div>${r[1]}</div><em>${r[2]}</em><small>${r[3]}</small>`:
    `<h3>Гривна</h3><div class="nStudy">${im(study,'Неокл. Деталь скульптуры из публикации музея')}</div>
    <div>На концах шейного обруча — змеиные головы. Между ними подвеска в виде головы быка.</div><small>Деталь · Анапский музей</small>`
  return `<div class="nDossier"><div class="sPaper nRecord">
    <div class="sRuling">Анапа · Досье<span>0${n+1} / 04</span></div>${text}
    ${corner('turnPage','Следующий лист')}
    </div><button class="nRibbon" data-case-act="fold" aria-label="Две выписки из сгиба папки">ИМЯ</button></div>`
}
const fold=(s:Case)=>`<div class="nDossier"><div class="sPaper nRecord nSlip">
    <div class="sRuling">Сгиб папки <span>Две выписки</span></div><h3>Чей сын Неокл?</h3>
    <p>Начало имени отца утрачено. Какое чтение оставить на этикетке?</p>
    ${['Геродор','Мойродор'].map((name,i)=>`<button aria-pressed="${s.reading===i}" data-case-act="read${i}"><strong>${name}</strong>${i?'После сверки с другими надписями':'Первое восстановление имени'}</button>`).join('')}
    <small>${s.reading===1?(s.prior?'В истории правок осталось раннее чтение «Геродор».':'Выбрано уточнённое чтение.'):s.reading===0?'В черновике — раннее чтение.':'Редакторские выписки · А. Новичихин'}</small>
    </div><button class="nRibbon" data-case-act="fold">ДЕЛО</button></div>`
export const file=(s:Case)=>s.fold?fold(s):record(s.book)
export const vista=(s:Case,big=false)=>`<div class="nHall sPaper ${big?'nLarge':''}">
  <div class="sRuling">«Античный город Горгиппия» <span>Анапа</span></div>
  <button class="nSky" data-n-handle="sky" data-case-act="pan" aria-label="Поднять или опустить взгляд" style="--look:${s.sky}">${im(hall,'Зал Анапского археологического музея со звёздным потолком')}</button>
  <div class="nCredit">«Небо Горгиппии» · Публикация 2021 года</div></div>`
export const sheets=(s:Case):Material[]=>[
  {name:'Этикетка',x:853,y:685,width:394,height:97,angle:-3,body:()=>`<div class="nLabel sPaper"><span>Неокл. Мрамор. Анапа</span><small>КАРТОЧКА &nbsp; · &nbsp; II</small></div>`},
  {name:'Снимок А',x:654,y:347,width:364,height:482,angle:-3,body:()=>mount(s,0)},
  {name:'Досье',x:233,y:556,width:364,height:470,angle:-5,body:()=>file(s)},
  {name:'Снимок Б',x:1054,y:344,width:364,height:482,angle:2.5,body:()=>mount(s,1)},
  {name:'Зал',x:1462,y:236,width:385,height:297,angle:5,body:()=>vista(s)},
  {name:'Калька',x:1460,y:683,width:364,height:482,angle:-3,body:()=>`<div class="sTrace nTrace"><i></i><i></i><i></i><i></i><span>Калька &nbsp; / &nbsp; Лист II</span></div>`}
]

export const notebook=(persistent:boolean)=>`<div class="sJournal"><div class="sNotebook sPaper">
  <div class="sRuling">Два Неокла <span>Коробка II</span></div><h3>Полевой блокнот</h3>
  <textarea aria-label="Личные заметки" maxlength="480" placeholder="Чем отличаются фотографии?"></textarea>
  <small>${persistent?'Записи сохраняются в этом браузере.':'Записи доступны до закрытия страницы.'}</small></div>
  <div class="sControls">${btn('sources','Источники','mLink')+btn('reset','Начать заново','mLink')+next('paper','Лист пометок')}</div></div>`
export const hallView=(s:Case)=>`<div class="nVisit">${vista(s,true)}
  <div class="nVisitText">Над статуей Неокла и витриной монет — Большая и Малая Медведицы.</div>
  <div class="sControls">${btn('lower','К статуе')+btn('raise','К потолку')+btn('panorama','Весь зал')+btn('sources','Источники','mLink')}</div></div>`

function pair(s:Case,done:boolean){
  return `<div class="nPair">${photos.map((p,i)=>`<figure>
    <div class="nPrint" style="--nx:${(p.x+28)/25.6}%;--ny:${i?4.5:7.3}%;--w:${i?400:318}%">${im(p.file,'Снимок '+letters[i])}<i></i><i></i></div>
    <figcaption>${letters[i]} &nbsp;·&nbsp; ${done?cities[i]:'Место съёмки'}</figcaption>
    ${done?`<span>${i?'Мрамор · ГМИИ':'Гипсовая копия'}</span>`:
    `<div class="nCities">${cities.map((city,j)=>`<button data-case-act="city${i}${j}" aria-label="Снимок ${letters[i]}, ${city}" aria-pressed="${s.city[i]===j}">${city}</button>`).join('')}</div>`}
    </figure>`).join('')}</div>`
}
const year=(s:Case,back:boolean)=>`<div class="nDate">
  <button class="nYearSlot" data-case-act="stampYear">${back?'Год создания экспозиции':'Год съёмки'}<b>${s.year===+back?'1996':'· · ·'}</b></button>
  <button class="sToken nYear" data-case-act="year" data-used="${s.year===+back}" aria-pressed="${s.year===+back}">1996</button></div>`
export function album(s:Case,back:boolean,active:number,done=false){
  const first=back?3:0
  const tokens=back?people:facts
  const slots=tokens.map((_,j)=>{
    const i=first+j
    return `<button class="sSlot" data-case-act="slot${i}" aria-pressed="${i===active}"><span>${roles[i]}</span><b>${tokens[s.slots[i]]??'· · ·'}</b></button>`
  }).join('')
  const bank=tokens.map((name,j)=>`<button data-case-act="token${j}" class="sToken" data-used="${s.slots.slice(first,first+3).includes(j)}">${name}</button>`).join('')
  const left=back?`<div class="nBack">${btn('hall',im(hall,'Анапа. Вид экспозиции'),'nHallLink')}
    <em>Что изменилось в зале музея?</em><small>Современный вид · Из публикации «Небо Горгиппии»</small></div>`:pair(s,done)
  const detail=s.reading===1&&s.prior?'В архиве правок — прежнее чтение «Геродор».':s.reading===0?'Ваша запись «Геродор» совпала с ранним чтением. В других надписях — Мойродор.':''
  const story=`<div class="sStory"><h3>Неокл, сын Мойродора</h3>
    <div>Мраморную статую нашли в Анапе в 1939 году и передали в московский ГМИИ имени А. С. Пушкина. В Анапском музее можно увидеть гипсовую копию.</div>
    <div>В 1992 году директор Т. В. Смаглюк пригласила Зою Лемякину вернуться в музей. Лемякина участвовала в создании экспозиции «Античный город Горгиппия» в 1996 году.</div>
    <div>Андрей Новичихин рассказал, как надписи помогли уточнить имя отца Неокла. ${detail}</div>
    <em>В зале найдите подвеску на шее Неокла. Поднимите голову. Видите двух Медведиц?</em></div>`
  return `<div class="sSpread nSpread"><div class="sBook">
    <section class="sLeft sPaper">
      <div class="sRuling">Горгиппия <span>Анапа &nbsp; / &nbsp; 1977 — 2027</span></div>
      ${left}${done?`<div class="sByline">Два Неокла<small>Фотографии из статьи А. Новичихина · 2018</small></div>`:year(s,back)}
    </section>
    <section class="sRight sPaper">
      <div class="sRuling">${done?'Юбилейный альбом':back?'Оборот · Сотрудники музея':'Лицевая сторона · Черновик'} <span>II</span></div>
      ${done?story:`<h3>${back?'За кадром':'Два Неокла'}</h3>
        <div class="sPockets">${slots}</div><div class="sTokens">${bank}</div>
        ${btn('side',icons.flip+(back?' Лицевая сторона':' На оборот'),'sFlip')}`}
    </section></div>
    <div class="sResponse" role="status">${done?'<button class="jOpen" data-jubilee>Второй разворот готов · В альбом</button>':''}</div>
    <div class="sControls">${done?
      btn('edit','Изменить подпись','mLink')+btn('sources','Источники','mLink')+next('hall','Посмотреть зал'):
      btn('undoChoice','Отменить','mLink')+btn('hint','Подсказка','mLink')+next('check','Сверить разворот')}</div>
    </div>`
}
