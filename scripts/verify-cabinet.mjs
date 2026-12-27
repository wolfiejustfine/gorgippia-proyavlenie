import {chromium} from 'playwright'
import {statSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'

const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const tools=process.argv.includes('--tools')
const out=tools?'.qa/check-tools/stories/':'output/cabinet/',file=(tools?'output/tools/':out)+'Проявление.html'
const url=pathToFileURL(file).href,views=out+'views/'
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const report={browser:b.version(),bytes:statSync(file).size,errors:[],boxes:[],sources:[],screens:[]}
mkdirSync(views,{recursive:true})
const qa=tools?'.qa/check-tools/':'.qa/check-cabinet/'
mkdirSync(qa,{recursive:true})
let p
async function load(mobile=false){
  p=await b.newPage({offline:true,viewport:mobile?{width:390,height:844}:{width:1920,height:1080},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,reducedMotion:mobile?'reduce':'no-preference'})
  p.setDefaultTimeout(9500)
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,200)))
  p.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push('Network '+r.url().slice(0,100))})
  p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,150))})
  await p.goto(url)
  await p.waitForSelector('#investigate:enabled',{timeout:35000})
  await wait(550)
}
const wait=t=>p.waitForTimeout(t)
const control=a=>p.locator(a.startsWith('#')?a:'[data-do="'+a+'"]').last()
const click=async(a,t=70)=>{await control(a).click();await wait(t)}
const tap=async(a,t=80)=>{await control(a).tap();await wait(t)}
const scene=async name=>p.waitForSelector('#stage[data-research="'+name+'"]')
async function snap(name,ms=550){
  await wait(ms)
  await p.screenshot({path:views+name+'.jpg',quality:94})
  report.screens.push(name)
  console.log(name)
  const bad=await p.locator('#research button:visible').evaluateAll(bs=>bs.filter(b=>{
    const r=b.getBoundingClientRect()
    return r.left<-.5||r.right>innerWidth+1||(innerWidth>innerHeight&&(r.y<-.5||r.bottom>innerHeight+1))
  }).map(b=>b.textContent))
  assert.deepEqual(bad,[])
}
const drag=async(x,y,X,Y)=>{
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(X,Y,{steps:10});await p.mouse.up()
}
const center=async sel=>{
  const r=await p.locator(sel).boundingBox()
  return [r.x+r.width/2,r.y+r.height/2]
}
async function collect(i){
  await click('result')
  await scene('result')
  await click('source')
  const link=await p.locator('#panel a').first().getAttribute('href')
  assert.match(link,/^https:/);report.sources.push(link)
  await p.keyboard.press('Escape')
  await p.waitForSelector('#panel',{state:'hidden'})
  if(i===1)await snap('06-record')
  if(i<5)await click('shelf',990)
  assert((await control('album').innerText()).includes(i+'/5'))
}
async function box(i){
  await p.mouse.click(531+i*214,426)
  await scene('folder')
  const title=await p.locator('#research h2').innerText()
  assert.match(await p.locator('.rFoot .overline').innerText(),new RegExp(['1977','1996','2000','2015','2021'][i]))
  report.boxes.push(title)
  if(i===0){
    await snap('03-folder',1650)
    await p.mouse.click(984,464)
    await scene('key')
  }else await click('task')
}
try{
  await load()
  await snap('00-home')
  await click('#investigate',950);await click('unseal')
  await scene('letter');await snap('01-letter')
  await click('shelf');await snap('02-boxes',1150)
  await box(0)
  await click('chest')
  await p.waitForSelector('[data-do="film"]:enabled')
  await snap('04-chest')
  await click('film',1700)
  await click('print')
  assert((await p.innerText('#rNote')).includes('Ищите'))
  await drag(794,540,470,540)
  await p.waitForSelector('[data-do="frame0"][aria-pressed=true]')
  await snap('05-lens')
  await click('print')
  for(let i=0;i<3;i++)await drag(740,475,915,475)
  await p.waitForSelector('[data-do="result"]')
  await snap('05b-bath')
  await collect(1)
  await box(1)
  await click('find1');assert.match(await p.innerText('#rNote'),/Сравните/)
  await click('find0');await click('hint');await snap('07-glass')
  await click('find1');await click('find2');await collect(2)
  await box(2)
  await click('event2');assert.match(await p.innerText('#rNote'),/последними/)
  await click('event0');await snap('08-time')
  await click('event1');await click('event2');await collect(3)
  await box(3)
  await wait(490)
  const [x,y]=await center('.rNames b:first-child')
  await drag(x-250,y,x,y);await snap('09-light')
  await p.mouse.click(...await center('.rNames b:last-child'))
  await collect(4)
  await box(4)
  await wait(490)
  await drag(...await center('[data-do=tile3]'),...await center('[data-do=tile0]'))
  assert.match(await p.innerText('#rNote'),/1\/9/)
  await click('sample');await click('sample')
  await click('tile1');await click('tile4')
  assert.match(await control('tile4').getAttribute('aria-label'),/Фрагмент 3/)
  await click('hint');await snap('10-shards')
  for(let i=0;i<9&&!await control('result').count();i++){
    await click('hint')
    await p.locator('.rPuzzle .clue').click()
  }
  await snap('11-vessel');await collect(5)
  await click('camera');await click('snap')
  assert.match(await p.innerText('#rNote'),/фотограф/i)
  await click('count');await scene('final')
  await snap('12-photo')
  await click('album');await snap('13-album')
  assert.equal(await p.locator('.rLeaves .saved').count(),5)
  const getFile=p.waitForEvent('download')
  await click('visit')
  const visitor=out+'Маршрут.html'
  await (await getFile).saveAs(visitor)
  await p.goto(pathToFileURL(visitor).href)
  assert.equal(await p.locator('article').count(),5)
  assert.equal(await p.locator('img').count(),4)
  assert(await p.locator('img').evaluateAll(images=>images.every(im=>im.src.startsWith('data:')&&im.naturalWidth>100)))
  await p.locator('input').first().check()
  report.route=statSync(visitor).size
  await p.goto(url);await p.waitForSelector('#investigate:enabled',{timeout:35000})
  assert.match(await p.innerText('#investigate'),/5\/5/)
  await click('#investigate');await click('album')
  await click('leaf3');await scene('result')
  await click('album');await click('reset');await p.click('.rCancel')
  assert.equal(await p.locator('.rLeaves .saved').count(),5)
  await click('reset');await p.click('[data-erase]');await scene('envelope')
  await click('#home')
  assert.match(await p.innerText('#investigate'),tools?/Пять историй/:/Открыть архив/)
  await wait(1050)
  if(tools){
    // In the new case the five spines on the title screen belong to
    // the investigation. Enter the older album through its own control.
    await click('#investigate',950);await click('unseal');await scene('letter')
    await click('shelf',1240);await click('box2')
  }else await p.mouse.click(1040,338)
  await scene('folder')
  assert.match(await p.innerText('#research'),/2000/)
  await p.keyboard.press('Escape');await scene('shelf')
  await p.keyboard.press('4');await scene('folder')
  await click('task');await click('beam');await click('beam');await click('result')
  await click('#menu');await p.click('[data-goto="1"]')
  await p.waitForSelector('#stage[data-scene=letter]:not([data-research])')
  report.persistence=true
  await p.close()
  await load(true)
  await tap('#investigate');await tap('unseal');await scene('letter')
  await tap('shelf');await snap('14-touch')
  await tap('box0');await tap('task');await tap('chest');await tap('film',420)
  await tap('frame0');await tap('print');await scene('bath')
  for(let i=0;i<3;i++)await tap('rock')
  await tap('result');await scene('result')
  await tap('shelf');await tap('box4');await tap('task');await tap('tile0');await tap('tile1')
  await snap('15-touch-puzzle')
  assert.match(await p.locator('[data-do=tile1]').getAttribute('aria-label'),/Фрагмент 5/)
  await p.setViewportSize({width:844,height:390})
  await tap('shelf');await tap('box2');await tap('task')
  await snap('16-landscape')
  report.touch=true
  assert.deepEqual(report.errors,[])
  report.ok=true
}finally{
  writeFileSync(qa+'archive.json',JSON.stringify(report,null,2))
  await b.close()
}
