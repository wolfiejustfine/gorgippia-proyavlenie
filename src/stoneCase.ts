import fresco from './assets/stone-fresco.jpg'
import {article,art,photos} from './media'
import {btn,next} from './streetCase'
import {icons} from './content'
import type {Material} from './desk'

export const order=[1,6,2,4,3,0,5,7]
export const dates=['2 мая 2021','3 октября 1975','2000','8 сентября 1975']
const fields=['Заказ на надзор','Перевозка камня','Издание сборника','Съёмка двора']
const chronology=[3,1,2,0]
const people=['Т. В. Смаглюк','З. Н. Лемякина','Имя не указано']
const evidence=[
  ['Что привезли во двор?',['Фрагмент росписи','Камень пола'],1],
  ['Директор музея в 1975 году',people,1],
  ['Автор воспоминаний',people,1],
  ['Кто вёз камень?',people,2]
] as const
const captions=['Двор','Роспись','Без снимка']
export const clamp=(n:number)=>Math.min(1,Math.max(0,n))
const valid=(v:unknown,max:number,def=-1)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=max?v:def
export const fresh=()=>({
  opened:false,done:false,note:'',verso:false,envelope:false,
  page:0,mark:0,photo:-1,slots:[-1,-1,-1,-1],picks:[-1,-1,-1,-1],
  pins:[0,0,0,0],band:0
})
export type Case=ReturnType<typeof fresh>
export function read(data:Partial<Case>){
  const s=fresh()
  for(const k of ['opened','verso','envelope'] as const)s[k]=data[k]===true
  s.note=typeof data.note==='string'?data.note.slice(0,480):''
  s.page=valid(data.page,4,0);s.mark=valid(data.mark,2,0)
  s.photo=valid(data.photo,2);s.band=valid(data.band,3,0)
  for(let i=0;i<4;i++){
    const v=valid(data.slots?.[i],3)
    if(!s.slots.includes(v))s.slots[i]=v
    s.picks[i]=valid(data.picks?.[i],evidence[i][1].length-1)
    s.pins[i]=valid(data.pins?.[i],3,0)
  }
  s.done=data.done===true&&s.opened&&!check(s)
  return s
}
// Both the desk and the album edit the same four removable slips.
export function place(s:Case,i:number,v:number){
  const other=s.slots.indexOf(v)
  if(v>=0&&other>=0)s.slots[other]=s.slots[i]
  s.slots[i]=v
}
export function check(s:Case){
  const ask=(text:string,back=false,slot=0,returnPhoto=false)=>({text,back,slot,returnPhoto})
  const i=s.slots.findIndex((v,i)=>v!==chronology[i])
  if(i>=0)return ask(s.slots[i]===-1?'На полоске «'+fields[i]+'» пока нет даты.':[
    'Где обрывается фраза о первом наряде-заказе? Какой датой она заканчивается?',
    'Каким днём в очерке датирована перевозка?',
    'О чём говорит титульный лист? Год написания очерка нам неизвестен.',
    'Когда фотограф стоял во дворе? На обороте отпечатка есть запись.'
  ][i],false,i)
  if(s.photo===-1)return ask('Как оформить рамку рядом с рассказом о перевозке?',true)
  if(s.photo===0)return ask('В какой день сделан этот снимок двора? Сверьте его с датой перевозки.',true,0,true)
  if(s.photo===1)return ask('О какой части склепа сказано в книге? Что именно видно на снимке?',true,0,true)
  const j=s.picks.findIndex((v,j)=>v!==evidence[j][2])
  if(j>=0)return ask(s.picks[j]===-1?'Осталось заполнить поле «'+evidence[j][0]+'».':[
    'Какая часть склепа упоминается на странице 10?',
    'Какие годы работы двух директоров указаны в справке?',
    'Чьё имя стоит над заглавием очерка?',
    'Есть ли в очерке имя человека, который вёз камень?'
  ][j],true)
}
export const hints=['О каком дне у нас есть рассказ? А о каком — фотография?','Сопоставьте титул, оборот снимка и конец фразы на страницах 9–10.']
const link=(url:string,name:string)=>`<a href="${encodeURI(url)}" target="_blank" rel="noopener noreferrer">${name}</a>`
const bio='https://felicina.ru/news/segodnya-otmechaet-jubilej-zasluzhennyj-rabotnik-kultury-kubani-zoya-nikolaevna-lemyakina/'
const exhibition='https://museumanapa.ru/экспозиция-античный-город-горгиппи/'
const commons='https://commons.wikimedia.org/wiki/File:'
const mural='https://commons.wikimedia.org/wiki/File:Crypt_of_Heracles_(Gorgippia)_-_fresco_Apples_by_shakko.jpg'
const credit='Wikipedia / Shakko (Sofia Bagdasarova)'
export const sources=`<h2 id="dialogTitle">Последний камень</h2>
  <p>${link(article.replace('page=9','page=8'),'З. Н. Лемякина. «О чем не писали в отчетах…»')} «Горгиппийский сборник», Анапа, 2000. Начало очерка на с. 4, рассказ о склепе на с. 9–10. Нумерация печатная.</p>
  <p>${link(bio,'Биография Зои Лемякиной')} · Музей Фелицына. ${link(exhibition,'Экспозиция «Античный город Горгиппия»')} · Анапский археологический музей.</p>
  <p>${link(commons+photos[0].file,'Двор заповедника')} · Alexxx1979, 2 мая 2021 года, уменьшенная копия в WebP. ${link(mural,'Фрагмент росписи склепа Геракла')} · Photo: ${credit}, ГИМ, Москва, 2015. Оба снимка с Wikimedia Commons, ${link('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')}.</p>
  <p>Письмо, подпись, закладка, обложка, титул и карточки созданы для игры. На обороте фото воспроизведены сведения автора. В очерке использованы пересказ и короткая цитата с исходным переносом слова. Для открытия ссылок нужен интернет.</p><button data-close>Вернуться</button>`
export const intro=`<h2 id="dialogTitle">В альбом Горгиппии</h2>
  <p>В сборнике я нашла несколько строк о том, как во двор привезли последний камень. В папке два снимка и подпись, которую уже успели набрать. Я остановила печать.</p>
  <p>Что мы можем показать читателю об этом дне? И чьё имя поставить под рассказом?</p>
  <p><small>Письмо редактора для игры · Анапский археологический музей</small></p><button data-close>Отложить письмо</button>`
const im=(src:string,alt:string)=>`<img draggable="false" alt="${alt}" src="${src}">`
const yard=()=>im(art.dig,'Раскоп во дворе заповедника «Горгиппия», Анапа')
const frieze=()=>im(fresco,'Геракл у дерева со змеёй. Фрагмент росписи склепа Геракла')
const corner=(a:string,name:string)=>`<button data-case-act="${a}" aria-label="${name}" class="sCorner"></button>`
const folio=(label:string,number:string)=>`<div class="sRuling">${label}<span>${number}</span></div>`
const pin=(s:Case,i:number)=>`<button class="kBand" data-k-handle="band${i}" data-case-act="band${i}" aria-pressed="${i===s.band}" aria-label="${fields[i]} · ${dates[s.slots[i]]??'Без даты'} · сменить дату"><span>${fields[i]}</span><b>${dates[s.slots[i]]??'· · ·'}</b></button>`
const pinned=(s:Case,id:number)=>`<div class="kPinned">${s.pins.map((n,i)=>n===id?pin(s,i):'').join('')}</div>`
const strips=(s:Case)=>`<div class="kBands">${fields.map((name,i)=>s.pins[i]?
  `<button class="kMissing" data-case-act="unpin${i}">${name} <span>↩ &nbsp; ${['','Снимок','Книга','Конверт'][s.pins[i]]}</span></button>`:pin(s,i)).join('')}</div>`
const markText='3 октября 1975 года'
const marker=(s:Case)=>`<button class="kMarker" data-k-handle="mark" data-case-act="mark" aria-label="${s.mark?'Вложить закладку':'Вынуть закладку'}" style="--lift:${+!!s.mark}"><span>${markText}</span><i></i></button>`
export const print=(s:Case)=>`<div class="kPhoto sPaper">
  ${s.verso?`<div class="kVerso">${folio('Горгиппия','Анапа')}<h3>Двор заповедника</h3><em>2 мая 2021 года</em><div>Снимал Alexxx1979</div><small>По данным фотографа · Wikimedia Commons</small></div>`:
    `<div class="kNegative">${yard()}</div><span class="kImprint">Анапа &nbsp; / &nbsp; Археологический заповедник</span>`}
  ${s.mark===2?btn('mark',markText,'kLoose'):''}${corner('verso','Перевернуть отпечаток')}${pinned(s,1)}</div>`
const seal=`<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="48" cy="48" r="44"/><circle cx="48" cy="48" r="39" stroke-dasharray="2 3"/><path d="M37 24h22m-21 4h20m-16 0c0 11-2 12-10 18s-2 17 10 26h12c12-9 18-20 10-26s-10-7-10-18M37 75h22M31 49h34M30 54h36M41 32c-11-8-18 2-9 14M55 32c11-8 18 2 9 14M42 37h12M34 61h28"/></svg>`
export const pages=['Переплёт','Титульный лист','Начало очерка · С. 4','Конец страницы 9','Начало страницы 10']
function leaf(page:number){
  if(page===1)return `${folio('Титульный лист','По изданию')}<div class="kTitle">Анапский археологический музей<h3>Горгиппийский<br>сборник</h3>${seal}<em>Анапа &nbsp; · &nbsp; 2000</em></div>`
  if(page===2)return `${folio('Горгиппийский сборник','4')}<div class="kBy">З. Н. Лемякина</div><h3>О чем не писали<br>в отчетах…</h3><div>В земле вдруг блеснула маленькая бронзовая монета. Теперь она уже за стеклом. На ней есть музейный номер. Как передать тому, кто смотрит в витрину, радость той самой минуты?</div><small>Начало очерка · Пересказ</small>`
  if(page===3)return `${folio('Горгиппийский сборник','9')}<h3>Склеп Геракла</h3><div>Музей пригласил в Анапу реставраторов. Они приступили к работе вместе с археологами, едва началось раскрытие склепа.</div><small>Пересказ &nbsp; · &nbsp; Наряд-заказ — документ на выполнение работ.</small><div class="kQuote">«…первый наряд-заказ на архитектурный надзор по разборке античного склепа был подписан дирек-</div>`
  return `${folio('Горгиппийский сборник','10')}<div class="kQuote">тором Анапского музея уже 8 сентября 1975 года…»</div>
    <div>Во двор будущего заповедника 3 октября 1975 года доставили последний камень пола склепа.</div>
    <div>К тому дню археологи и корреспонденты уже уехали. Музей ещё несколько лет занимался сохранением склепа.</div>
    <small>После цитаты · Пересказ</small>`
}
export function volume(s:Case){
  return `<div class="kVolume sPaper ${s.page?'kPage':'kBound'}">
    ${s.page?leaf(s.page):`<div class="kCover"><span>Анапский<br>археологический музей</span>${btn('openBook',seal+'<b>Горгиппийский<br>сборник</b>')}<span>Анапа</span></div>`}
    ${s.page===4?(s.mark===2?'':marker(s)):!s.mark?btn('tab','III','kTab'):''}
    ${corner('turnPage',s.page===4?'Закрыть книгу':'Перелистнуть')}${pinned(s,2)}</div>`
}
const dossier=()=>`<div class="kBio sPaper">${folio('Из кармана обложки','Справка')}
  <h3>Зоя Николаевна<br>Лемякина</h3>
  <div><b>1975</b> Возглавила Анапский музей. В августе в Анапе обнаружили склеп Геракла.</div>
  <div><b>1992</b> Вернулась в музей по приглашению директора Т. В. Смаглюк.</div>
  <small>Музей им. Е. Д. Фелицына<br>По биографической публикации, 2019</small></div>`
export const sleeve=(s:Case)=>`<div class="kSleeve sPaper">
  <div class="kMural">${frieze()}<b>Фрагмент росписи склепа Геракла</b><small>Выставка в ГИМ, Москва · 2015 · Shakko</small></div>
  <div class="kPacket" style="--lift:${+s.envelope}"><div class="kFlap"></div>
    <div class="kStamp">ГОРГИППИЯ<br><b>III</b></div><div class="kLegend">Склеп Геракла<small>Один отпечаток</small></div></div>
  <button class="kPull" data-case-act="sleeve" data-k-handle="sleeve" aria-pressed="${s.envelope}" aria-label="${s.envelope?'Убрать снимок':'Достать снимок'}"></button>${pinned(s,3)}</div>`
const draft=()=>`<div class="kDraft sPaper">${folio('Подпись к снимку','Черновик')}<div>В этот день во двор привезли последний камень.</div><div>На снимке — день перевозки.</div></div>`
export const sheets=(s:Case):Material[]=>[
  {name:'Полоски',x:856,y:775,width:442,height:200,angle:-1,body:()=>strips(s)},
  {name:'Двор',x:655,y:238,width:428,height:313,angle:-4,body:()=>print(s)},
  {name:'Сборник',x:1081,y:332,width:368,height:502,angle:2.5,body:()=>volume(s)},
  {name:'Конверт',x:1502,y:244,width:414,height:306,angle:5,body:()=>sleeve(s)},
  {name:'Справка',x:223,y:570,width:366,height:389,angle:-6,body:dossier},
  {name:'Калька',x:1443,y:681,width:414,height:306,angle:-5,body:()=>`<div class="sTrace kTrace"><i></i><i></i><i></i><i></i><span>Калька &nbsp; / &nbsp; Лист III</span></div>`},
  {name:'Черновик',x:646,y:528,width:423,height:148,angle:2,body:draft}
]

export const notebook=(persistent:boolean)=>`<div class="sJournal"><div class="sNotebook sPaper">
  ${folio('Последний камень','Коробка III')}<h3>Полевой блокнот</h3>
  <textarea aria-label="Личные заметки" maxlength="480" placeholder="Что оставить под снимком?"></textarea>
  <small>${persistent?'Записи сохраняются в этом браузере.':'Записи доступны до закрытия страницы.'}</small></div>
  <div class="sControls">${btn('sources','Источники','mLink')+btn('reset','Начать заново','mLink')+next('paper','Лист пометок')}</div></div>`
export const hallView=()=>`<div class="kVisit">
  <figure class="sPaper">${folio('Склеп Геракла','Горгиппия') }${frieze()}
  <figcaption>Геракл и яблоки Гесперид<span>Фрагмент росписи · Выставка в ГИМ, Москва, 2015<br>${credit} · CC BY-SA 4.0</span></figcaption></figure>
  <div class="kVisitText">В зале «Античный город Горгиппия» найдите фрагмент росписи склепа Геракла. Что вы можете разглядеть на нём без этикетки?</div>
  <div class="sControls">${btn('sources','Источники','mLink')+next('return','Назад')}</div></div>`

function timeline(s:Case,active:number){
  const slots=fields.map((name,i)=>`<button class="sSlot" data-case-act="slot${i}" aria-pressed="${i===active}"><span>${name}</span><b>${dates[s.slots[i]]??'· · ·'}</b></button>`).join('')
  const bank=dates.map((name,i)=>`<button data-case-act="token${i}" class="sToken" data-used="${s.slots.includes(i)}">${name}</button>`).join('')
  return `<h3>Четыре даты</h3><div class="sPockets">${slots}</div><div class="sTokens">${bank}</div>`
}
const radio=(id:string,label:string,list:readonly string[],pick:number)=>`<div class="kChoice" role="group" aria-label="${label}"><strong>${label}</strong>
  <div>${list.map((name,i)=>`<button data-case-act="${id}${i}" aria-pressed="${pick===i}">${name}</button>`).join('')}</div></div>`
const frame=(photo:number)=>`<div class="kFrame" data-photo="${photo}"><i></i><i></i><i></i><i></i>${photo===0?yard():photo===1?frieze():photo===2?'':'<span>Место для фотографии</span>'}</div>`
const yardPanel=(s:Case,done:boolean)=>`<div class="kOnPage">${yard()}<i></i><i></i></div>
  <div class="sByline">Двор заповедника<small>Анапа &nbsp; · &nbsp; ${dates[s.slots[3]]??'Дата съёмки'} &nbsp; · &nbsp; Alexxx1979</small></div>
  ${done?'<em class="kSilence">Археологи уехали. Корреспонденты тоже.<br>А кто запомнил этот день?</em>':`<div class="kProof">${draft()}<canvas class="tGraphite" width="1269" height="444" aria-hidden="true"></canvas></div>`}`
function signature(s:Case){
  return `<h3>Последний камень</h3><div class="kCaptionDate">${dates[s.slots[1]]??'День перевозки'}</div>${frame(s.photo)}
    ${radio('photo','Иллюстрация к событию',captions,s.photo)}`
}
const story=()=>`<div class="sStory"><h3>Последний камень</h3>
  ${frame(2)}
  <div class="kMemory"><b>3 октября 1975 года.</b> Во двор будущего заповедника привезли последний камень пола склепа Геракла. Событие сохранилось в воспоминаниях Зои Николаевны Лемякиной.</div>
  <div>Лемякина тогда возглавляла Анапский музей. В 2000 году музей напечатал её очерк в «Горгиппийском сборнике». Имени того, кто вёз камень, в рассказе нет.</div></div>`
export function album(s:Case,back:boolean,active:number,done=false){
  const left=back?signature(s):yardPanel(s,done)
  const right=done?story():back?`<h3>За кадром</h3>${evidence.map(([title,values],i)=>radio('pickRole'+i,title,values,s.picks[i])).join('')}`:timeline(s,active)
  return `<div class="sSpread kSpread">
    <div class="sBook"><section class="sLeft sPaper">
      ${folio('Горгиппия','Анапа &nbsp; / &nbsp; 1977 — 2027') }${left}</section>
    <section class="sRight sPaper">
      ${folio(done?'Юбилейный альбом':back?'Подпись к событию':'Черновик альбома','III') }${right}
      ${done?btn('nextCase','Рядом был ещё один склеп '+icons.next,'kNext'):btn('side',icons.flip+(back?' К датам':' К подписи'),'sFlip')}
    </section></div>
    <div class="sResponse" role="status">${done?'<button class="jOpen" data-jubilee>Третий разворот готов · В альбом</button>':''}</div>
    <div class="sControls">${done?
      btn('edit','Изменить подпись','mLink')+btn('sources','Источники','mLink')+next('hall','К росписи'):
      btn('undoChoice','Отменить','mLink')+btn('hint','Подсказка','mLink')+next('check','Сверить разворот')}</div>
    </div>`
}

export const comparison=(photo:number)=>`<div class="kRevisit">${photo===0?yard():frieze()}<span><small>Сборник · С. 10</small>${photo===0?'3 октября 1975 года':'…камень пола…'}</span></div>`
