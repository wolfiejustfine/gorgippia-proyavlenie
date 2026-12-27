import {icons} from './content'
import {btn,next} from './streetCase'
import {fields,leafIcon,templates,shape} from './evidence'

export const marks=['А','Б','В','Г','Д','Г⁺','В⁺','✎']
const names=['Образец','Опись','Обмеры','Калька','Версии']
const details=['Золотая фольга','Из полевой тетради','Книжка и чертёж','Два склепа на плане','Бумажные силуэты']
const folio=(label:string,no:string)=>`<div class="sRuling">${label}<span>${no}</span></div>`
const rough=`<div class="gDraft"><small>Версия редактора</small><em>Лист <span>от венка</span> <span>из склепа Геракла</span></em></div>`
const insignia=`<div class="gSeal">${leafIcon}</div>`
const opening=`<span>На обложке написано «Золото Горгиппии». Что мы сможем написать под одной маленькой находкой?</span>`
const pen=(d:string)=>`<svg viewBox="0 0 42 42" stroke="currentColor" fill="none" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const symbols=[
  leafIcon,pen('M8 3H34V39H8ZM13 11h16M13 17h3m4 0h9M13 23h3m4 0h9M13 29h3m4 0h9'),
  pen('M3 32L32 3l7 7-29 29zM8 27l5 5m0-10 3 3m2-8 5 5m0-10 3 3m2-8 5 5'),
  pen('M4 13h25v25H4zM13 4h25v25H13zM18 22h6m-3-3v6M5 8h5M7.5 5.5v5M32 34h5m-2.5-2.5v5'),
  pen('M17 11a11 11 0 1 1-1 0m11 1a11 11 0 1 1-2-1M7 17l-3-2m4 12-3 2m31-11 3-2m-5 12 3 3')
]

export function folder(has:(id:number)=>boolean){
  return `<div class="sSpread gFile"><div class="sBook">
    <section class="sLeft sPaper">${folio('Анапский музей','2007 — 2016')}
      <div class="gJacket"><small>А. Новичихин &nbsp; · &nbsp; О. Галут</small>${insignia}
      <strong>Золото Горгиппии</strong><small>Альбом-каталог &nbsp; · &nbsp; Анапа &nbsp; · &nbsp; 2015</small></div>
      ${rough}
    </section>
    <section class="sRight sPaper">${folio('Материалы к этикетке','IV')}
      <h3>Тайна золотого листа</h3>
      <div class="gQuestion">${opening}</div>
      <div class="gTabs">${names.map((name,i)=>`<button data-case-act="box${i}" aria-label="${marks[i]} · ${name}${has(i)?' · на столе':''}">
        <i>${symbols[i]}</i><span>${name}<small>${details[i]}</small></span><small>${has(i)?'На столе':icons.arrow}</small><b>${marks[i]}</b></button>`).join('')}</div>
    </section></div></div>`
}

export const letter=`<h2 id="dialogTitle">К юбилейному альбому</h2>
  <p>В 2015 году вышло второе, переработанное издание альбома-каталога «Золото Горгиппии». Его составили Андрей Новичихин и Ольга Галут.</p>
  <p>Для нашего разворота я попробовал написать одну этикетку. «Лист от венка из склепа Геракла». Так ли это? Какие слова вы бы оставили?</p>
  <p>В папку я вложил материалы из более поздней книги Екатерины Алексеевой. В ней есть обмеры и описание раскопок.</p>
  <p>Редактор юбилейного альбома · Игровое письмо</p><button data-close>Закрыть письмо</button>`

export const reference=`<h2 id="dialogTitle">Две книги о Горгиппии</h2>
  <p>Андрей Новичихин и Ольга Галут. «Золото Горгиппии». Второе, переработанное издание альбома-каталога. Краснодар, Анапа, 2015. В библиографической записи А. Новичихин указан как заместитель руководителя Анапского археологического музея по научной работе. <a target="_blank" rel="noopener noreferrer" href="https://kerchmuseum.ru/ru/publish/novye-izdaniya-muzeev-rossii-1.html">Библиография музея, пункт 6</a>.</p>
  <p>Екатерина Михайловна Алексеева. «Некрополь античного города Горгиппии. Комплекс гробниц рубежа II–III вв. н. э.». ИА РАН, 2021. На с. 182 даны обмеры, на с. 183 описаны расчистка и находки. См. также рис. 104–106. <a target="_blank" rel="noopener noreferrer" href="https://archaeolog.ru/media/books_2021/alekseeva_2021.pdf#page=183">Открыть книгу на сайте Института археологии РАН</a>.</p>
  <p>Модель, рисунки обложек, документы и этикетка созданы для игры. Нумерация предметов полевая. Публикация этого набора в альбоме 2015 года и нынешнее место хранения каждого листа требуют подтверждения музея.</p>
  <p>Для перехода по ссылкам нужен интернет.</p><button data-close>Назад</button>`

export const hall=`<h2 id="dialogTitle">В зале музея</h2>
  <p>Если открыта выставка золотых изделий, найдите два предмета из одного металла. Что в подписях говорит о материале? Что говорит о том, как ими пользовались?</p>
  <p>Присмотритесь к одному из предметов. Какой след помог бы проверить его назначение?</p>
  <button data-close>К развороту</button>`

export const questions=[
  ['Проверьте отдельно, где лежали листья и как они могли крепиться.','Найдите запись о глине. Сравните равные группы на лентах с раскладкой на ткани.'],
  ['Когда вышли книги? Какую мог открыть составитель в 2015 году?','Посмотрите на название первой книги и подзаголовок второй. В какой из них описана гробница?']
]
export const errors=[
  'Какая строка описи совпадает с формой образца и рисунком жилок?',
  'Сколько листьев во всём наборе по описи?',
  'В каком ящике находился кубок? Сравните обмер с подписями на плане и кальке.',
  'Какой документ сохранил расположение каждого листа до расчистки?'
]

// The two sheets use the same 26 outlines. The reverse side of the album
// distinguishes the catalogue inspiring the chapter from later evidence.
export function tracing(fabric:boolean){
  const loops='<g stroke="#904826" stroke-width="6" fill="none" opacity=".69"><circle cx="87" cy="74" r="52"/><circle cx="253" cy="74" r="52"/></g>'
  const cloth='<path fill="#ad81593b" stroke="#885d40" stroke-dasharray="3 4" d="M25 5H315V143H25Z"/>'
  const shapes=Array.from({length:26},(_,j)=>{
    const a=2*Math.PI*j/13
    const x=fabric?48+j%7*40+(j>=21?40:0):(j<13?87:253)+52*Math.sin(a)
    const y=fabric?26+Math.floor(j/7)*32:74-52*Math.cos(a)
    return `<path transform="translate(${x} ${y}) rotate(${fabric?18*Math.sin(j):a*180/Math.PI}) scale(.22) translate(-50 -50)" d="${shape} M50 91V22M50 72 18 47M50 72 82 47"/>`
  }).join('')
  return `<svg class="gTrial" viewBox="0 0 340 148" role="img" aria-label="${fabric?'Листья на покрывале':'Две ленты по тринадцать листьев'}">${fabric?cloth:loops}<g fill="#cc9135" stroke="#593814" stroke-width="4">${shapes}</g></svg>`
}

export function studies(ends:number,plate:number){
  const index=(ends&(1<<plate))?plate:(ends&1)?0:1
  const label=['Две ленты','Полотно']
  return `<div class="gTrials">
    ${ends?tracing(!!index):`<div class="gGlass">${leafIcon}<span>Место для пробных раскладок</span></div>`}
    <div>${label.map((name,i)=>ends&(1<<i)?`<button data-case-act="plate${i}" aria-pressed="${index===i}">${name}</button>`:'').join('')}
    ${btn('box4',ends?'К примерке':'Д · Версии','sFlip')}</div></div>`
}

const volumes=[
  ['2015','Андрей Новичихин<br>Ольга Галут','Золото<br>Горгиппии','Второе издание<br>Анапа'],
  ['2021','Екатерина<br>Алексеева','Некрополь античного города Горгиппии','Комплекс гробниц<br>ИА РАН']
]
const ribbons=['Музейный альбом-каталог','Обмеры ящика']
export function library(pins:number[],active:number){
  return `<section class="sLeft sPaper">${folio('Рабочая библиотека','Два издания')}
    <div class="gVolumes">${volumes.map(([year,author,title,place],i)=>`<button data-case-act="volume${i}" class="gVolume">
      <small>${author}</small><b>${title}</b><span>${place}</span><strong>${year}</strong>
      ${pins.map((v,k)=>v===i?`<i class="gTip t${k}" aria-label="${ribbons[k]}">${k+1}</i>`:'').join('')}</button>`).join('')}</div>
    <small>Условные обложки · Из рабочей папки редактора</small>
    </section><section class="sRight sPaper">${folio('За кадром','IV')}
    <h3>Чья это книга?</h3>
    <div class="gQuestion">В одной книге мы искали замысел разворота, в другой проверяли размеры ящика. Где оставить закладки?</div>
    <div class="gRibbons">${ribbons.map((text,i)=>`<button data-grip="ribbon" data-case-act="ribbon${i}" aria-pressed="${active===i}"><i>${i+1}</i><span>${text}</span><b>${volumes[pins[i]]?.[0]??'···'}</b></button>`).join('')}</div>
    <small>Выберите закладку и коснитесь обложки. Можно перетащить закладку прямо на книгу.</small>
    ${btn('side',icons.flip+' К этикетке','sFlip')}</section>`
}

export function editor(draft:number[],active:number,ends:number,plate:number){
  const rows=['Полевая опись','Число находок','Место находки','Возможное назначение']
  const choices=fields[active].options
  return `<section class="sLeft sPaper">${folio('Горгиппия','2007 — 2016')}
      <h3>Тайна золотого листа</h3>${rough}
      <div class="gQuestion">Какие слова можно оставить в подписи?</div>
      <div class="gStudies">${studies(ends,plate)}</div>
    </section>
    <section class="sRight sPaper">${folio('Черновик альбома','IV')}
      <h3>Ваша этикетка</h3>
      <div class="mLabel">${rows.map((name,i)=>`<button class="sSlot" data-case-act="field${i}" aria-pressed="${i===active}"><span>${name}</span><b>${fields[i].options[draft[i]]??'· · ·'}</b></button>`).join('')}</div>
      <div class="mOptions">${choices.map((s,k)=>`<button class="sToken" data-grip="option" data-case-act="option${k}" aria-pressed="${k===draft[active]}">${s}</button>`).join('')}</div>
      ${btn('side',icons.flip+' Две закладки','sFlip')}
    </section>`
}

export const spread=(body:string,done=false)=>`<div class="sSpread gSpread">
  <div class="sBook">${body}</div>
  <div class="sResponse mStatus" role="status">${done?'<button class="jOpen" data-jubilee>Четвёртый разворот готов · В альбом</button>':''}</div>
  <div class="sControls">${done?
    btn('edit','Править этикетку','mLink')+btn('source','Источники','mLink')+next('hall','В зал'):
    btn('undoChoice','Отменить','mLink')+btn('hint','Подсказка','mLink')+next('check','Сверить разворот')}</div>
  </div>`
export function result(plate:number){
  return spread(`<section class="sLeft sPaper">${folio('Горгиппия','Анапа &nbsp; / &nbsp; 1977 — 2027')}
      <h3>Золотые трилистники</h3>
      <figure class="gObject">${templates[0]()}<figcaption>Условная модель · золотая фольга</figcaption></figure>
      <div class="gCaption"><b>Некрополь Горгиппии, склеп II-75, саркофаг № 1.</b> В полевой описи под № 8 отмечены 26 листьев из золотой фольги. Они могли украшать два погребальных венка или покрывало. При расчистке первоначальное расположение вещей нарушилось.</div>
    </section>
    <section class="sRight sPaper">${folio('Юбилейный альбом','IV')}
      <h3>Тайна золотого листа</h3>
      <div class="gStory"><b>2007 — 2016</b>В 2015 году Анапский музей выпустил второе издание альбома-каталога «Золото Горгиппии». Его подготовили Андрей Новичихин и Ольга Галут.</div>
      <div class="gStudies">${studies(3,plate)}</div>
      <div class="gStory">В 2021 году Екатерина Алексеева опубликовала обмеры саркофага и описала оба возможных назначения листьев.</div>
    </section>`,true)
}
