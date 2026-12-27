import {art} from './media'
import {photos} from './neoklCase'
import {sample,views,captions} from './streetCase'
import {tracing} from './goldCase'
import {proof} from './seamCase'

export type Entry={
  done:boolean, opened:boolean, note:string, detail?:number, print?:number, aperture?:number,
  reading?:number, prior?:boolean, plate?:number, folds?:boolean, openFlap?:boolean, work?:boolean
}
export const chapters=[
  {id:'street',index:'I',era:'1977–1986',title:'Улица под ногами',place:'Во дворе заповедника',
    question:'Найдите край мостовой. Куда уходила дождевая вода? Что случилось бы с улицей без водоотвода?',
    credit:'Античная улица · Александр Байдуков, 28 августа 2017 года',
    people:[['Ирина Кругликова','обосновала границы заповедной зоны.'],['Екатерина Алексеева','руководила раскопками Горгиппии.'],['Зоя Лемякина','участвовала в создании лапидария под открытым небом.']]},
  {id:'neokl',index:'II',era:'1987–1996',title:'Два Неокла',place:'В зале у Неокла',
    question:'Рассмотрите подвеску на гривне. Где голова быка? Посмотрите на потолок. Какие две Медведицы оказались рядом?',
    credit:'Две фотографии из публикации Андрея Новичихина, 2018 год. Авторы снимков не указаны.',
    people:[['Т. В. Смаглюк','в 1992 году пригласила Зою Лемякину вернуться в музей.'],['Зоя Лемякина','участвовала в создании экспозиции 1996 года.'],['Андрей Новичихин','рассказал, как удалось уточнить имя отца Неокла.']]},
  {id:'stone',index:'III',era:'1997–2006',title:'Последний камень',place:'У росписи склепа Геракла',
    question:'Что из истории перевозки камня можно узнать только из воспоминаний? Если роспись недоступна, откройте её в третьей коробке.',
    credit:'Двор · Alexxx1979, 2 мая 2021 года. Фотографии дня перевозки в деле нет.',
    people:[['Зоя Лемякина','описала, как 3 октября 1975 года во двор привезли последний камень пола склепа Геракла.'],['Анапский музей','опубликовал её очерк в «Горгиппийском сборнике» в 2000 году. Имя человека, который вёз камень, в рассказе не названо.']]},
  {id:'gold',index:'IV',era:'2007–2016',title:'Тайна золотого листа',place:'У музейной этикетки',
    question:'Какие слова говорят о материале вещи? По каким словам вы узнаете, что её назначение ещё обсуждают?',
    credit:'Условная раскладка 26 трилистников · Склеп II-75, саркофаг № 1',
    people:[['Андрей Новичихин','подготовил вместе с Ольгой Галут альбом-каталог «Золото Горгиппии».'],['Ольга Галут','работала над каталогом. В 2015 году музей выпустил его второе издание.'],['Екатерина Алексеева','опубликовала обмеры саркофага и описала два возможных назначения листьев.']]},
  {id:'seam',index:'V',era:'2017–2026',title:'Почти невидимый шов',place:'У терракотовой протомы',
    question:'Как богиня придерживает накидку? Какой этап работы вы показали бы рядом с ней? Если протома не выставлена, вернитесь к рисунку в пятой коробке.',
    credit:'Учебный рисунок по описанию · Публикация 11 декабря 2025 года',
    people:[['Реставраторы Анапского музея','соединили фрагменты протомы, восполнили утраты гипсом и подобрали тон вставок.'],['Полина Шляхова','рассказала, как в лаборатории работали с терракотой.']]},
]

export function legend(i:number,s:Entry){
  switch(i){
    case 0:return 'Улица между постройками'+(s.detail!=null&&s.detail>=0?' · '+captions[s.detail]:'')
    case 1:return 'Анапа · Гипс &nbsp; / &nbsp; Москва · Мрамор'+(s.reading===1?' · Мойродор':s.reading===0?' · Раннее чтение имени':'')
    case 2:return 'Двор заповедника в 2021 году'
    case 3:return s.plate?'Примерка на покрывале':'Примерка на двух лентах'
    default:return (s.folds?(s.openFlap?'Клапан поднят':'Ранний вид под клапаном'):'Два вида рядом')+' · Учебный рисунок'
  }
}
export function illustration(i:number,s:Entry){
  const mount=(body:string)=>`<span class="jPhoto jP${i}">${body}</span>`
  if(i===0){
    const v=views[s.print??2]??views[2],d=1-(s.aperture??1),span=1-(1-v.span)*d
    return mount(`<img draggable="false" alt="Мощение античной улицы" src="${art.street}" style="width:${100/span}%;left:${50-(.5+(v.x-.5)*d)*100/span}%;top:${50-(.5+(v.y-.5)*d)*100/span}%">${s.detail!=null&&s.detail>=0?sample(s.detail):''}`)
  }
  if(i===1)return mount(photos.map((p,n)=>`<span class="nPrint" style="--nx:${(p.x+28)/25.6}%;--ny:${n?4.5:7.3}%;--w:${n?400:318}%"><img src="${p.file}" alt="${p.sub}" draggable="false"></span>`).join(''))
  if(i===2)return mount(`<img src="${art.dig}" alt="Двор в мае 2021 года" draggable="false">`)
  if(i===3)return mount(tracing(!!s.plate))
  return mount(s.folds?proof(s.openFlap?2:1):proof(2)+proof(1))
}

export const dedication='Тем, кто оставался после экспедиции. И тем, кто открывает музей сегодня.'
export const routeSheet=(selected:number[])=>`<article class="jTicket">
  <small>Горгиппия &nbsp; / &nbsp; Анапа &nbsp; / &nbsp; 1977–2027</small>
  <h1>Мой маршрут</h1>
  ${selected.map(i=>`<section><h2>${chapters[i].index} · ${chapters[i].place}</h2><p>${chapters[i].question}</p></section>`).join('')}
  <footer>Анапский археологический музей · Доступность экспонатов уточните в музее.</footer>
</article>`
export const routeFile=(selected:number[])=>`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Горгиппия · Мой маршрут</title>
<style>body{color:#332a23;font:16px/1.5 Georgia,serif;max-width:39em;margin:4vh auto;padding:0 6vw}
small,h2,footer{font:600 .88em/1.4 Arial,sans-serif;color:#774627}h1{font-size:2.4em;font-weight:normal;color:#264437;margin:.3em 0}
section{border-top:1px solid #977546;padding:.7em 0;break-inside:avoid}h2,p{margin:.4em 0}footer{margin-top:1.2em}
@media print{body{font-size:12pt;padding:0;margin:0}}</style>${routeSheet(selected)}</html>`
