import {photos} from './media'
import {stories,historyURL} from './stories'

// A visitor can take the discoveries along without the renderer, an account
// or a network connection. The order follows the actual visit to the cabinet.
export function saveVisit(order:Set<number>){
  const cards=[...order].map((i,n)=>{
    const story=stories[i],p=photos[story.photo]
    const by=p.author+' · '+p.date
    const rights=story.photo<2?'by-sa':'by'
    const credit=i===3?'Библиографическая карточка · Макет':
      `<a href="https://commons.wikimedia.org/wiki/File:${p.file}">${by}</a> · <a href="https://creativecommons.org/licenses/${rights}/4.0/">CC ${rights.toUpperCase()} 4.0</a>`
    return `<article>
      <figure>${i===3?'<div>Золото<br>Горгиппии<small>Альбом-каталог · 2015</small></div>':`<img src="${p.url}" alt="${p.title}">`}
      <figcaption>${credit}</figcaption></figure>
      <section><small>0${n+1} &nbsp; / &nbsp; ${story.year}</small>
      <h2>${story.discovery}</h2><p>${story.fact}</p>
      <label><input type="checkbox">${story.look}</label>
      <a href="${story.url}">${story.source}</a>${i===0?` · <a href="${historyURL}">История заповедника</a>`:''}</section>
    </article>`
  }).join('')
  const html=`<!doctype html><html lang="ru"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Мой маршрут · Горгиппия</title>
  <style>
  *{box-sizing:border-box}body{max-width:980px;margin:0 auto;padding:5vw;color:#302419;background:#f8f2e7;font:16px/1.53 Arial,sans-serif}
  h1,h2,figure div{font:normal 2.45em/1.07 Georgia,serif;margin:.24em 0;letter-spacing:-.03em}h2{font-size:1.75em}p{margin:.5em 0}
  small{display:block;color:#875431;font:600 .76em/1.5 Arial,sans-serif;text-transform:uppercase;letter-spacing:.14em}
  article{display:grid;grid-template-columns:30% auto;gap:6%;padding:2em 0;break-inside:avoid}
  article,footer{border-top:1px solid #b69e73}figure{margin:.4em 0}figcaption,footer,section>a{font-size:.77em;line-height:1.5}a{color:#634c30}
  img,figure div{width:100%;display:block}figure div{font-size:1.7em;text-align:center;padding:1.5em 0;background:#293b3b;color:#f8e6c1}figure small{color:inherit;font-size:.4em;margin-top:1em}
  label{display:flex;align-items:flex-start;gap:.6em;color:#3c5344;font-weight:600;cursor:pointer;margin:.9em 0}input{accent-color:#305a47;width:1.3em;height:1.3em;flex:none}
  header,footer{padding:1.8em 0}
  @media screen and (max-width:600px){article{display:flex;flex-direction:column;gap:1em}img{max-height:44vh;object-fit:contain}}
  @media print{body{padding:0;font-size:10pt;background:white}article{padding:1.2em 0}figure div,figure small{background:white;color:black}img{max-height:43mm;object-fit:contain}}
  </style><header><small>Проявление · 50 лет Горгиппии</small><h1>Мой маршрут по музею</h1>
  <p>Анапа · Набережная, 4</p>
  <p>Здесь собраны истории в том порядке, в котором вы открыли их в кабинете. Возьмите лист на прогулку по заповеднику. Отмечайте то, что удалось рассмотреть.</p></header>
  ${cards}
  <footer>Музей «Горгиппия» · Интерактивный проект «Проявление». Современные иллюстрации из Wikimedia Commons. Авторы, даты съёмки и лицензии указаны под изображениями. Для перехода к источникам нужен интернет. Отметки действуют до закрытия страницы.</footer></html>`
  const link=document.createElement('a')
  link.download='Горгиппия — мой маршрут.html'
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
  link.href=url
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
