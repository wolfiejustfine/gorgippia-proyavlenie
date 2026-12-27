import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
const kit=process.argv.includes('--kit'),dir=kit?'.qa/director/unpacked/':'output/director/'
const sha256=name=>createHash('sha256').update(readFileSync(dir+name)).digest('hex')
const checks=[],errors=[],ok=(v,n)=>{assert(v,n);checks.push(n);console.log(n)}
const reports='docs/proyavlenie/qa-3d/director/'
const score=JSON.parse(readFileSync('src/director/score.json','utf8'))
const b=await chromium.launch({channel:'chrome',headless:true})
const p=await b.newPage({offline:true,viewport:{width:1366,height:768}})
p.on('pageerror',e=>errors.push(e.message))
p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
const doc=async name=>{
  await p.goto(pathToFileURL(dir+name+'.html').href)
  await p.evaluate(()=>document.fonts.ready)
}
const action=async id=>p.click('#'+id,{timeout:6500})
try{
  if(!kit){
    await doc('Ведущему')
    await p.emulateMedia({media:'print'})
    await p.evaluate(async()=>{
      // Print the same text without machine-specific local file URLs.
      document.querySelectorAll('a').forEach(a=>a.removeAttribute('href'))
      await document.fonts.ready
    })
    await p.pdf({path:dir+'Памятка.pdf',format:'A4',preferCSSPageSize:true,printBackground:true,tagged:true})
    await p.emulateMedia({media:'screen'})
  }
  for(const name of ['Ведущему','Сценарий','Дикторский текст','Маршрут','Галерея']){
    await doc(name)
    const links=await p.evaluate(()=>[...document.links].map(a=>a.getAttribute('href')).filter(a=>a&&!a.startsWith('http')&&!a.startsWith('#')))
    ok(links.every(file=>existsSync(resolve(dir,file))),name+' · локальные ссылки')
    for(const width of [1366,390,320]){
      await p.setViewportSize({width,height:width>500?768:740})
      const bounds=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth])
      ok(bounds[0]<=bounds[1]+1,name+' · ширина '+width)
    }
    await p.setViewportSize({width:1366,height:768})
    if(name==='Сценарий')ok(await p.locator('.scene').count()===score.shots.length,'Все планы в сценарии')
    if(name==='Дикторский текст'){
      const lines=await p.locator('.line p').allTextContents()
      const starts=await p.locator('.line').evaluateAll(rows=>rows.map(r=>Number(r.dataset.start)))
      ok(JSON.stringify(starts)===JSON.stringify(score.voice.map(v=>v[0])),'Время всех кнопок совпадает с показом')
      await p.waitForFunction(()=>document.querySelector('audio').readyState>=1)
      ok(await p.locator('audio').evaluate(a=>Math.abs(a.duration-360)<.1),'В дикторском экземпляре загружено шесть минут записи')
      await p.locator('.line button').nth(29).click()
      await p.waitForFunction(()=>{const a=document.querySelector('audio');return !a.paused&&a.currentTime>210.05})
      ok(await p.locator('.line[aria-current=true]').getAttribute('data-start')==='210','Реплика 030 запускается сразу с обозначения склепа')
      await p.locator('audio').evaluate(a=>a.pause())
      await p.setViewportSize({width:360,height:720})
      await p.locator('.line button').nth(30).evaluate(btn=>{btn.click();document.querySelector('audio').pause()})
      ok(await p.isHidden('.listenError'),'Немедленная пауза после перехода не вызывает сообщения об ошибке')
      await p.locator('#follow').check()
      await p.locator('audio').evaluate(a=>{a.currentTime=354.2})
      await p.waitForFunction(()=>{
        const row=document.querySelector('.line[aria-current=true]')
        return row?.dataset.start==='354'&&row.getBoundingClientRect().top>=0&&row.getBoundingClientRect().bottom<=document.querySelector('.listen').getBoundingClientRect().top
      },null,{timeout:5000})
      ok(true,'На узком экране текст следует за голосом до последнего вопроса')
      await p.setViewportSize({width:1366,height:768})
      ok(JSON.stringify(lines)===JSON.stringify(score.voice.map(v=>v[2])),'Дикторский экземпляр совпадает с репликами показа')
    }
    if(name==='Маршрут')ok(await p.locator('section').count()===5,'Пять остановок маршрута')
  }
  const images=await p.evaluate(()=>[...document.querySelectorAll('figure img')].map(img=>img.complete&&img.naturalWidth>0))
  ok(images.length>=50&&images.every(Boolean),'Загружены все кадры галереи · '+images.length)
  await p.locator('figure a').first().click()
  await p.keyboard.press('ArrowRight')
  ok((await p.locator('dialog img').getAttribute('src')).endsWith('morning.jpg'),'Открытие и перелистывание галереи')
  await p.keyboard.press('Escape')
  await p.click('summary')
  await p.locator('details figure a').last().click()
  ok((await p.locator('dialog img').getAttribute('src')).endsWith('portrait.jpg'),'Просмотр отдельно обозначенной репетиции')
  await action('close')
  if(kit){
    await p.locator('header .enter').click({timeout:17000})
    await p.waitForSelector('#dmGo',{timeout:45000})
    await action('dmGo')
    await p.waitForSelector('#stage[data-take=morning]')
    await p.keyboard.press('Space')
    await p.keyboard.press('5')
    await p.waitForSelector('#stage[data-take=box5]')
    await p.keyboard.press('Escape')
    ok(await p.isVisible('#streetStart'),'Из распакованного ZIP в показ, к коробке V и обратно в кабинет')
    ok(sha256('Проявление.html')===JSON.parse(readFileSync(reports+'realtime.json','utf8')).sha256,'В комплекте проверенный HTML')
  }
  ok(!errors.length,'Нет обращений к сети и ошибок страниц')
  if(!kit){
    mkdirSync(reports,{recursive:true})
    const names=['Галерея.html','Ведущему.html','Сценарий.html','Дикторский текст.html','Маршрут.html','Памятка.pdf','Реплики.srt','Григорий.mp3','Голос-06-00.mp3']
    writeFileSync(reports+'delivery.json',JSON.stringify({sha256:sha256('Проявление.html'),browser:b.version(),offline:true,checks,errors,files:Object.fromEntries(names.map(name=>[name,sha256(name)]))},null,2)+'\n')
  }
}finally{await b.close()}

