import {writeFileSync,existsSync} from 'node:fs'

const out='output/cabinet/'
const scenes=[
  ['00-home','Кабинет археолога','Запустите «Открыть архив» или выберите коробку прямо на столе.'],
  ['01-letter','Письмо к юбилею','Уголок современной фотографии становится первой подсказкой.'],
  ['02-boxes','Пять десятилетий','Выберите корешок, коснитесь даты или нажмите клавишу от 1 до 5.'],
  ['03-folder','Тайна первого негатива','Крышка открывается. Достаньте зелёную папку.'],
  ['04-chest','Снимок в шкатулке','Присмотритесь к кладке по краям мостовой.'],
  ['05-lens','Четыре негатива','Ведите лупу по плёнке и найдите улицу из письма.'],
  ['05b-bath','Фотолаборатория','Трижды покачайте кювету. На бумаге проступит изображение.'],
  ['06-record','Под открытым небом','Вклейте первую запись и откройте ссылку на музейный источник.'],
  ['07-glass','По ту сторону стекла','Сравните ручки и силуэты трёх предметов за стеклом.'],
  ['08-time','После экспедиции','Сопоставьте воспоминание, событие и дату издания сборника.'],
  ['09-light','Подпись под светом','Две строки на игровой карточке возвращают имена авторов каталога.'],
  ['10-shards','По линиям склейки','Поменяйте местами части фотографии. Сверяйте края по линиям швов.'],
  ['11-vessel','Форма сосуда','Целый снимок позволяет проследить границы фрагментов.'],
  ['12-photo','Репетиция финала','Автоспуск даёт фотографу время занять место в кадре. Персонажи вымышлены.'],
  ['13-album','Альбом посетителя','Пять открытий становятся маршрутом для прогулки по музею.'],
  ['14-touch','Выбор касанием','Вертикальный экран · 390 × 844'],
  ['15-touch-puzzle','Фрагменты крупным планом','Выберите две части фотографии по очереди.'],
  ['16-landscape','История в датах','Горизонтальный экран · 844 × 390']
]
const pictures=scenes.map(([name,title,comment],i)=>{
  if(!existsSync(out+'views/'+name+'.jpg'))throw Error(name)
  return `<figure class="${i===0||i===14?'wide':i===15||i===16?'mobile':''}">
  <a href="views/${name}.jpg"><img loading="lazy" src="views/${name}.jpg" alt="${title}"></a>
  <figcaption><span>${String(i+1).padStart(2,'0')}</span><h2>${title}</h2><p>${comment}</p></figcaption></figure>`
}).join('')
writeFileSync(out+'Галерея.html',`<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Проявление · Кабинет в деталях</title>
<style>
*{box-sizing:border-box}body{max-width:1480px;padding:4.5vw;margin:0 auto;background:#160f0c;color:#fff4db;font:16px/1.53 Arial,sans-serif}
header,footer{margin:2em 0}main{display:grid;grid-template-columns:1fr 1fr;gap:3vw}
small,span{color:#d4ad72;letter-spacing:.13em;text-transform:uppercase}
h1,h2{font:normal clamp(38px,5vw,86px)/1.07 Georgia,serif;letter-spacing:-.04em;margin:.28em 0}
h2{font-size:clamp(23px,2.1vw,38px)}a{color:#f5dcad;text-underline-offset:4px}a:hover{color:#fff}
nav{display:flex;gap:1.75em;flex-wrap:wrap;align-items:center;margin-top:1.7em}nav a:first-child{padding:.75em 1.15em;text-decoration:none;background:#f3dfb9;color:#241a12;border-radius:4px}
p{margin:.5em 0;color:#e3d3be;max-width:72ch}figure{margin:0}img{display:block;width:100%;height:auto;box-shadow:0 12px 30px #04020140}
figcaption{padding:1.15em 0}span{font-size:.77em}.wide,footer{grid-column:span 2}.mobile img{width:auto;max-height:70vh;max-width:100%;margin:auto}
footer{padding-top:2em;border-top:1px solid #78654a;font-size:.88em}
@media(max-width:720px){main{grid-template-columns:100%}.wide,footer{grid-column:auto}nav{gap:1em}header{margin-top:1em}}
</style></head>
<body><header><small>Проявление · 50 лет Горгиппии</small><h1>Кабинет в деталях</h1>
<p>Пять расследований и один общий снимок. Нажмите на изображение, чтобы открыть его в полном размере.</p>
<nav><a href="Проявление.html">Войти в кабинет</a><a href="Маршрут.html">Пример маршрута</a><a href="#sources">О материалах</a></nav></header>
<main>${pictures}</main><footer id="sources"><p>Кадры автономной сборки в Chrome. Снимки музейных объектов в заданиях современные. Письмо и карточка каталога созданы для игры. В финале использованы постановочные изображения, созданные в ImageGen.</p>
<p>Фотографии из Wikimedia Commons. Александр Байдуков и Alexxx1979 — CC BY-SA 4.0, MikSed — CC BY 4.0. Для игры изменены кадрирование и тональная передача. Условия лицензий сохраняются. <a href="Маршрут.html">Оригиналы, авторы, лицензии и музейные источники</a>.</p></footer></body></html>`)

