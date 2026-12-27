import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises'
import {out,previous,studies,shoot,current} from './lamp-views.mjs'
await mkdir(out+'views',{recursive:true})
await mkdir('.qa/check3d',{recursive:true})
const shots=[
  ['side','Вид сбоку'],['opposite','Со стороны лампы'],['top','Рабочая поверхность'],['turned','Ключ в повороте'],
  ['key','Старинный ключ'],['case','Шкатулка с отпечатком'],
  ['loupe','Латунная лупа'],['lens','Лупа над плёнкой'],
  ['letter','Юбилейный оттиск'],['print-ready','Фотолаборатория']
]
for(const [id] of shots)await copyFile('.qa/check3d/'+id+'.jpg',out+'views/lamp-'+id+'.jpg')
// All 52 archived comparisons keep their original URLs and exact bytes.
const oldHTML=await readFile(previous+'Сравнение.html','utf8')
const historical=JSON.parse(oldHTML.match(/^const pairs=(.+)$/m)[1])
if(historical.length!==52||current.length!==17)throw Error('Incorrect comparison count')
const reused=new Set()
for(const row of historical){
  for(const path of row.slice(2,4)){
    if(!/^[a-zA-Z0-9-]+[.](jpg|png)$/.test(path))throw Error(path)
    if(!reused.has(path))await copyFile(previous+'views/'+path,out+'views/'+path)
    reused.add(path)
  }
}
for(const name of ['Детали.png','Материалы.png','Реквизит.png','Коробки.jpg','Фактура.jpg','Крупно.jpg','Держатели.jpg'])
  await copyFile(previous+name,out+name)
const versions=[...current,...historical]
const tabs=rows=>rows.map(([id,t])=>'<button type="button" data-id="'+id+'">'+t+'</button>').join('')
await writeFile(out+'Сравнение.html',`<!doctype html><html lang="ru"><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Проявление · Сравнение ракурсов</title>
<style>
*{box-sizing:border-box}
body{margin:0 auto;width:min(93%,1366px);color:#f6ead3;background:#15100c;font:16px/1.5 system-ui}
header{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:clamp(14px,2.4vh,30px) 0 1.65vh}
h1{font:normal clamp(27px,4.2vw,52px) Georgia;margin:0}
a{color:#ebc58f;text-decoration:none}
a:hover{text-decoration:underline}
img{display:block;width:100%;height:auto}
nav{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 10px}
details{margin-bottom:13px;color:#edcc9c}
summary{cursor:pointer;width:fit-content}
details nav{margin-top:12px}
section,label{max-width:max(640px,calc((100svh - 291px)*1.7778));margin:auto}
button{color:#ebc58f;background:transparent;border:1px solid #67533f;font:inherit;font-size:clamp(13px,1.3vw,16px);border-radius:4px;padding:.42em .76em;cursor:pointer}
button:hover{border-color:#e4c99c}
button[aria-pressed=true]{color:#241508;background:#efd6ad}
section{position:relative;--split:50%;overflow:hidden;touch-action:pan-y;cursor:ew-resize;aspect-ratio:1366/768}
section.portrait{aspect-ratio:688/1632;width:min(100%,max(192px,calc((100svh - 291px) * .421569)))}
section.portrait+label{max-width:670px}
@media(min-width:1000px){header{padding-top:2vh}h1{font-size:clamp(32px,3.8vw,48px)}}
@media(max-width:600px){section.portrait{width:min(86%,max(166px,calc((100svh - 436px)*.421569)))}}
@media(min-width:1000px) and (max-height:810px){header{padding:10px 0 14px}h1{font-size:38px}}
section img{height:100%;user-select:none;pointer-events:none}
label span{font-size:clamp(13px,1.38vw,16px);line-height:1.3}
label span:last-child{text-align:right}
@media(max-width:600px){label{flex-wrap:wrap}label span{max-width:48%}label input{order:3;flex-basis:100%}}
section img+img{position:absolute;inset:0;clip-path:inset(0 0 0 var(--split))}
section:after{content:"";position:absolute;left:var(--split);background:#ffdfaa;width:2px;inset-block:0;pointer-events:none}
label{display:flex;justify-content:space-between;gap:16px;color:#edcc9c;padding:14px 0 30px}
input{flex:1;accent-color:#f2d39d;cursor:ew-resize;min-width:55px}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(445px,100%),1fr));gap:22px;padding-bottom:50px}
figure{margin:0}figcaption{padding:9px 0}p{color:#cfbfaa}
</style>
<header><h1>Проявление · 50 лет Горгиппии</h1><a href="Проявление.html">Открыть кабинет →</a></header>
<nav aria-label="Настольная лампа">${tabs(current)}</nav>
<details><summary>Предыдущие сравнения и эскизы</summary><nav aria-label="Предыдущие этапы">${tabs(historical)}</nav></details>
<section><img alt=""><img alt=""></section>
<label><span id="before"></span><input aria-label="Граница сравнения" type="range" min="0" max="100" value="50"><span id="after"></span></label>
<p>Потяните разделитель или используйте стрелки на ползунке. Слева показана предыдущая версия, справа обновлённая. «Максимум» соответствует приближению в кабинете. Для макропланов Chrome заново отрисовал участок кадра с дополнительным увеличением. В парах «Без фактуры» и «Без ореола» слева показан контрольный кадр текущей сборки. В архивной паре «Без цифр» сравниваются карточки одного комплекта коробок. <a id="full">Открыть правый кадр целиком →</a></p>
<main>
<figure><a href="Лампа.jpg"><img src="views/desk-lamp-profile.png" alt="Лампа"><figcaption>Светильник до и после</figcaption></a></figure>
<figure><a href="Плафон.jpg"><img src="views/desk-lamp-rim.png" alt="Обод"><figcaption>Купол, завальцовка и отражатель</figcaption></a></figure>
<figure><a href="Шарниры.jpg"><img src="views/desk-lamp-elbow.png" alt="Средняя ось"><figcaption>Три шарнира и основание</figcaption></a></figure>
<figure><a href="Свет.jpg"><img src="views/desk-lamp-light.png" alt="Стол"><figcaption>Стол и письмо</figcaption></a></figure>
${[['socket','Стекло и патрон'],['link','Узел у горловины'],['cable','Ввод шнура'],['edge','За краем стола'],['support','Посадка подставки'],['paper','Край плана']].map(([id,t])=>'<figure><a href="views/lamp-'+id+'.jpg"><img src="views/lamp-'+id+'.jpg" alt="'+t+'"><figcaption>'+t+' · технический ракурс</figcaption></a></figure>').join('')}
<figure><a href="Коробки.jpg"><img src="views/row.png" alt="Пять коробок"><figcaption>Ряд до и после доработки</figcaption></a></figure>
<figure><a href="Фактура.jpg"><img src="views/folds.png" alt="Складки на второй коробке"><figcaption>Лён, крышки, подклейка и угол</figcaption></a></figure>
<figure><a href="Держатели.jpg"><img src="views/frame.png" alt="Этикетка"><figcaption>Латунь и бумага в деталях</figcaption></a></figure>
<figure><a href="views/blind.png"><img src="views/blind.png" alt="Без цифр"><figcaption>Контроль без номеров</figcaption></a></figure>
<figure><a href="Реквизит.png"><img src="views/corner.png" alt="Книги и инструменты"><figcaption>Реквизит до и после доработки</figcaption></a></figure>
<figure><a href="Кабинет.png"><img src="views/desk-lamp-room.png" alt="Общий вид кабинета"><figcaption>Кабинет без титров · Full HD</figcaption></a></figure>
<figure><a href="Детали.png"><img src="views/iron.png" alt="Бумага, металл, тени и стекло"><figcaption>Конверт, ключ и оптика лупы</figcaption></a></figure><figure><a href="Материалы.png"><img src="views/lamp.png" alt="Сравнение крупным планом"><figcaption>Свет и фактуры крупным планом</figcaption></a></figure><figure><a href="views/desk-lamp-intro.png"><img src="views/desk-lamp-intro.png" alt="Заставка"><figcaption>Стартовый экран</figcaption></a></figure>
${shots.map(([id,title])=>'<figure><a href="views/lamp-'+id+'.jpg"><img src="views/lamp-'+id+'.jpg" alt="'+title+'"><figcaption>'+title+'</figcaption></a></figure>').join('')}</main>
<p>Кабинет и реквизит созданы для интерактивной истории. Виды раскопа принадлежат Alexxx1979 и Александру Байдукову (CC BY-SA 4.0), фотографии витрины и сосудов — MikSed (CC BY 4.0). <a href="Проявление.html">Все атрибуции доступны в разделе «О проекте».</a></p>
<script>
const pairs=${JSON.stringify(versions)}
const section=document.querySelector('section')
const images=document.querySelectorAll('section img')
const buttons=document.querySelectorAll('nav button')
const select=id=>{
  const pair=pairs.find(row=>row[0]===id)||pairs[0]
  section.classList.toggle('portrait',pair[0].startsWith('box-'))
  document.querySelector('#full').href='views/'+pair[3]
  images.forEach((img,i)=>{img.src='views/'+pair[i+2];img.alt=pair[i+4]+' · '+pair[1]})
  document.querySelector('#before').textContent=pair[4]
  document.querySelector('#after').textContent=pair[5]
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===pair[0])))
  if(document.querySelector('details [aria-pressed="true"]'))document.querySelector('details').open=true
}
const slider=document.querySelector('input')
slider.oninput=()=>section.style.setProperty('--split',slider.value+'%')
const move=e=>{
  const rect=section.getBoundingClientRect()
  slider.value=Math.round(100*(e.clientX-rect.x)/rect.width)
  slider.oninput()
}
section.onpointerdown=e=>{if(e.isPrimary){section.setPointerCapture(e.pointerId);move(e)}}
section.onpointermove=e=>{if(section.hasPointerCapture(e.pointerId))move(e)}
buttons.forEach(b=>b.onclick=()=>{location.hash=b.dataset.id})
window.onhashchange=()=>select(location.hash.slice(1))
select(location.hash.slice(1))
</script></html>`)

const {chromium}=await import('playwright')
const {existsSync}=await import('node:fs')
const {pathToFileURL}=await import('node:url')
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
try {
  const first=await browser.newPage({offline:true,viewport:{width:1024,height:576}})
  const report=await shoot(first)
  report.historicalFiles=reused.size
  await first.goto(pathToFileURL(out+'Сравнение.html').href)
  await first.setViewportSize({width:1572,height:860})
  const base=pathToFileURL(out+'views/').href
  async function plate(name,rows,format='png'){
    await first.setContent(`<!doctype html><meta charset="utf-8"><base href="${base}"><style>
      *{margin:0}body{display:grid;grid-template-columns:768px 768px;background:#17110e;gap:12px;padding:12px;color:#edcf9f}
      img{display:block;width:768px}h1,h2{font:30px Georgia;padding:14px 8px 7px}
      h2{color:#f3eadc;font-size:23px;border-top:1px solid #70553b;grid-column:span 2}
    </style><h1>До доработки</h1><h1>После доработки</h1>`+
      rows.map(([id,,title])=>'<h2>'+title+'</h2><img src="before-'+id+'.png"><img src="'+id+'.png">').join(''))
    await first.evaluate(()=>Promise.all(Array.from(document.images,im=>im.decode())))
    const height=await first.evaluate(()=>document.body.offsetHeight)
    await first.setViewportSize({width:1572,height})
    await first.screenshot({path:out+name+'.'+format,...(format==='jpg'?{quality:96}:{})})
  }
  const subset=(...ids)=>ids.map(id=>studies.find(s=>s[0]==='desk-lamp-'+id))
  await plate('Лампа',subset('profile'),'jpg')
  await plate('Плафон',subset('shell','rim','inside'),'jpg')
  await plate('Шарниры',subset('top','elbow','pivot','base'),'jpg')
  await plate('Свет',subset('above','light'),'jpg')
  await first.close()
  const page=await browser.newPage({offline:true,viewport:{width:1520,height:840}})
  await page.goto(pathToFileURL(out+'Сравнение.html').href)
  if(!await page.evaluate(()=>[...document.images].every(im=>im.naturalWidth>0)))throw Error('Missing capture')
  await page.locator('input').press('ArrowRight')
  if(!await page.locator('section img+img').evaluate(e=>getComputedStyle(e).clipPath.includes('51%')))throw Error('Comparison control')
  for(const [id] of versions){
    if(id===historical[0][0])await page.locator('summary').click()
    await page.locator('button[data-id="'+id+'"]').click()
    await page.locator('button[data-id="'+id+'"][aria-pressed="true"]').waitFor()
    await page.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('section img'),im=>im.decode())))
  }
  for(const [id] of historical){
    await page.goto(pathToFileURL(out+'Сравнение.html').href+'#'+id)
    await page.waitForSelector('button[data-id="'+id+'"][aria-pressed="true"]')
  }
  await page.locator('section').scrollIntoViewIfNeeded()
  const bounds=await page.locator('section').boundingBox()
  const y=bounds.y+bounds.height/2
  await page.mouse.move(bounds.x+bounds.width*.25,y)
  await page.mouse.down()
  await page.mouse.move(bounds.x+bounds.width*.73,y,{steps:10})
  await page.mouse.up()
  if(await page.locator('input').inputValue()!=='73')throw Error('Dragging the divider')
  await page.locator('summary').click()
  await page.locator('button[data-id="desk-lamp-profile"]').click()
  await page.waitForSelector('button[data-id="desk-lamp-profile"][aria-pressed="true"]')
  await page.locator('input').press('Home')
  for(let i=0;i<48;i++)await page.locator('input').press('ArrowRight')
  await page.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('section img'),im=>im.decode())))
  await page.evaluate(()=>window.scrollTo(0,0))
  await page.screenshot({path:'.qa/check3d/gallery.jpg',quality:92})
  report.fit=[]
  for(const [width,height] of [[1520,840],[1366,768],[1920,1080]]){
    await page.setViewportSize({width,height})
    const bottom=await page.locator('input').evaluate(n=>n.getBoundingClientRect().bottom)
    if(bottom>height)throw Error('Slider clipped '+width+' '+bottom)
    report.fit.push({width,height,bottom})
  }
  await page.setViewportSize({width:1520,height:840})
  const phone=await browser.newPage({offline:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  await phone.goto(pathToFileURL(out+'Сравнение.html').href+'#box-II')
  await phone.waitForSelector('section.portrait')
  await phone.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('section img'),im=>im.decode())))
  await phone.screenshot({path:'.qa/check3d/gallery-portrait.jpg',quality:92})
  await phone.locator('summary').tap()
  await phone.tap('button[data-id="desk-lamp-elbow"]')
  await phone.waitForSelector('button[data-id="desk-lamp-elbow"][aria-pressed="true"]')
  const r=await phone.locator('section').boundingBox()
  await phone.touchscreen.tap(r.x+r.width*.21,r.y+r.height*.46)
  const touch=Number(await phone.locator('input').inputValue())
  if(Math.abs(touch-21)>1||await phone.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Mobile comparison')
  await phone.screenshot({path:'.qa/check3d/gallery-mobile.jpg',quality:92})
  await phone.close()
  report.gallery={pairs:versions.map(v=>v[0]),slider:{keyboard:51,mouse:73,touch}}
  await writeFile('.qa/check3d/gallery.json',JSON.stringify(report,null,2))
  console.log('Offline comparisons',versions.length,report.versions.map(v=>v.stats))
  const grid=[['before-desk-lamp-room','После коробок'],['desk-lamp-room','Обновлённый кабинет'],['desk-lamp-inside','Отражатель'],['desk-lamp-elbow','Локоть']]
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{margin:0}body{display:grid;grid-template-columns:repeat(2,1fr);background:#19130f;gap:12px;padding:12px;color:#edcf9f}
    img{width:100%;display:block}figcaption{font:23px Georgia;padding:4px 6px 11px}
    </style>`+grid.map(([id,t])=>'<figure><figcaption>'+t+'</figcaption><img src="views/'+id+'.png"></figure>').join(''))
  await page.screenshot({path:out+'Обзор.jpg',type:'jpeg',quality:94,fullPage:true})
}finally{
  await browser.close()
}
