// Run against the single HTML file under file://, without a network or server.
import {chromium} from 'playwright'
import {statSync,mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'

const director=process.argv.includes('--director')
const jubilee=director||process.argv.includes('--jubilee')
const seam=jubilee||process.argv.includes('--seam')
const gold=seam||process.argv.includes('--gold')
const third=gold||process.argv.includes('--stone')
const version=director?'director':jubilee?'jubilee':seam?'seam':gold?'gold':third?'stone':'neokl'
const base=third?'.qa/'+version+'/second/':'output/neokl/', file='output/'+version+'/'+'Проявление.html',url=pathToFileURL(file).href+(director?'#cabinet':'')
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const sha256=f=>createHash('sha256').update(readFileSync(f)).digest('hex')
const report={browser:'Chrome '+b.version(),offline:true,bytes:statSync(file).size,sha256:sha256(file),errors:[],screens:[],checks:[]}
const check=(val,test)=>{assert(val,test);report.checks.push(test);console.log('PASS',test)}
let p,touch=false
mkdirSync(base+'views',{recursive:true})
mkdirSync('.qa/'+version,{recursive:true})
const wait=ms=>p.waitForTimeout(ms)
const act=id=>p.locator(/^[.#]/.test(id)?id:'[data-case-act="'+id+'"]').first()
const click=async(...ids)=>{for(const id of ids){await act(id)[touch?'tap':'click']();await wait(100)}}
const center=async id=>{const r=await act(id).boundingBox();return [r.x+r.width/2,r.y+r.height/2]}
const drag=async(a,c)=>{
  await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...c,{steps:10});await p.mouse.up();await wait(140)
}
const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gorgippia.neokl.v1')))
const snap=async(name,ms=200)=>{
  await wait(ms);await p.screenshot({path:base+'views/'+name+'.jpg',quality:92,animations:'disabled'})
  report.screens.push(name)
}
const mode=id=>p.waitForSelector('#stage[data-neokl="'+id+'"]')
const ready=async()=>{await p.waitForSelector('#neoklStart:enabled',{timeout:44000});await wait(480)}
const open=async(mobile,deny=false)=>{
  touch=mobile
  p=await b.newPage({offline:true,viewport:touch?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:touch?'reduce':'no-preference'})
  p.setDefaultTimeout(11000)
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,200)))
  p.on('request',req=>{if(/^https?:/.test(req.url()))report.errors.push(req.url().slice(0,130))})
  if(deny)await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get:()=>{throw new Error('Storage disabled')}}))
  await p.goto(url,{timeout:50000});await ready()
}
const pull=async(show=false)=>{
  await click('pull')
  await p.waitForFunction(()=>document.querySelector('[data-case-act=pull]')?.innerText.includes('Вынуть'))
  if(show)await still('case')
  await click('pull')
}
// Wait for the camera to settle even when WebGL is running in software.
async function still(name){
  await p.evaluate(()=>new Promise(resolve=>{
    let frames=0
    const next=()=>++frames>18?resolve():requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await snap(name,1400)
}
const key=k=>p.keyboard.press(k)
const inBounds=loc=>p.locator(loc).evaluateAll(els=>els.every(el=>{
  const r=el.getBoundingClientRect()
  return r.x>=-1&&r.right<=innerWidth+1&&r.width>0
}))
const slots=async(...values)=>click(...values.map(x=>'token'+x))
const response=()=>act('.sResponse').innerText()
const trace=()=>p.evaluate(()=>JSON.parse(localStorage['gorgippia.neokl.v1']).kit.marks)
const before=()=>p.evaluate(()=>JSON.parse(localStorage['gorgippia.street.v1']))
const status=()=>p.evaluate(()=>[document.querySelector('#stage').dataset.neokl,document.querySelector('#stage').dataset.street])
const deskButton=name=>'.mTools [data-case-act="'+name+'"]'
const hasAssets=()=>p.locator('#mystery img').evaluateAll(imgs=>imgs.length>0&&imgs.every(i=>i.complete&&i.naturalWidth>=1000))
try{
  await open(false)
  await snap('cabinet',820)
  await p.mouse.click(648,295)
  await mode('folder');check((await act('.mFoot h2').innerText())==='Два Неокла','Корешок II открывает собственное дело')
  await pull(true);await mode('desk');await still('desk')
  check((await p.locator('.dItem').count())===6&&await act('.dNotice').isHidden()&&await act('.nClosed').isVisible(),'На столе шесть материалов, досье закрыто, подсказок нет')
  check(await hasAssets(),'Снимки загружены из автономного файла')
  await click('pick0','label1');await snap('label')
  check((await stored()).state.city.every(i=>i===-1)&&await act('.dNotice').isHidden(),'Пробная этикетка не считается ответом')
  await click('album');check(await act('.nPinned').isVisible(),'Положение пробной этикетки видно в черновике')
  await click('desk','pick0','unbind','pick1','focus')
  await wait(640);const [x,y]=await center('.nMount[data-print="0"] .nPull')
  await drag([x,y],[x,y-275]);await wait(520)
  check((await stored()).state.openedMat[0],'Паспарту А поднимается рукой')
  await click('pick3',deskButton('mat1'),'pair')
  await snap('sources',600)
  check((await stored()).state.openedMat.every(Boolean),'Под двумя паспарту открыты общие планы и музейные подписи')
  await click('pick1','near0','pick3','near1','pair');await snap('collars',520)
  check((await stored()).state.near.every(Boolean),'Сравнение двух настоящих крупных планов')
  await click('kit-loupe');await snap('lens',550);await click('kit-park','kit-ruler','kit-left')
  await snap('ruler',400);await click('kit-park','kit-lamp','kit-low')
  check((await stored()).kit.lamp.tilt>.53,'Боковой свет лампы')
  await snap('light',480);await click('kit-power')
  check(!(await stored()).kit.lamp.on,'Лампа выключается')
  await click('kit-normal','kit-park','trace1','pencil')
  const [a,c]=await center('.nTrace')
  await drag([a-76,c-18],[a-21,c+9]);await drag([a-21,c+9],[a+22,c+9]);await drag([a+22,c+9],[a+66,c-27])
  check((await trace()).length===3,'Три штриха по кальке на снимке Б')
  await click('kit-erase');await drag([a-10,c+38],[a+14,c-12])
  check((await trace()).at(-1).erase,'Ластик на кальке')
  await click('kit-undo','kit-park');const ink=await trace()
  await click('trace0');await snap('trace',520)
  const linked=await stored(),piece=id=>linked.pieces.find(o=>o.id===id)
  check(ink.length===3&&JSON.stringify(await trace())===JSON.stringify(ink)&&piece(1).x===piece(5).x&&piece(1).angle===piece(5).angle,'Калька со штрихами перенесена к А, отмена стирания')
  await click('remove','pick2','openBook')
  for(let i=0;i<4;i++){
    const name=['Путь статуи','Новый зал','Имя на камне','Гривна'][i]
    check((await act('.nRecord h3').innerText())===name&&await p.locator('.nRecord').evaluate(el=>{
      const last=el.querySelector('em')??el.querySelector('small').previousElementSibling
      return last.offsetTop+last.offsetHeight<=el.querySelector('small').offsetTop
    }),'Лист досье без наложений · '+name)
    if(i===1)await snap('file')
    if(i===3)await snap('study')
    else await click('.sCorner')
  }
  await click('fold','read0','read1')
  check((await stored()).state.prior&&(await stored()).state.reading===1,'История исправления раннего чтения')
  await snap('fold')
  await click('sources');check(await p.locator('#panel a').count()===3,'Три музейные публикации')
  await p.locator('#panel [data-close]').click()
  await click('pick4','hall');await snap('hall',450)
  const [hx,hy]=await center('.nSky')
  await drag([hx,hy-105],[hx,hy+150]);await snap('sky',680)
  check((await stored()).state.sky>.95,'Взгляд от статуи к потолку по вертикальному жесту')
  await click('panorama');check(await act('.nAll').isVisible(),'Доступен весь исходный кадр зала')
  await click('return','notes')
  await p.fill('textarea','Гривна на двух снимках')
  await click('return','album','city01','city10')
  await slots(2,0,1);await click('year')
  check((await response())==='','Нет проверки без запроса')
  await click('check');check((await response()).includes('фотограф'),'Вопрос о месте съёмки')
  await click('city00','city11','check')
  check((await response()).includes('биография'),'1996 год не выдан за дату фотографии')
  await click('side')
  await drag(await center('year'),await center('stampYear'))
  await drag(await center('token0'),await center('slot3'))
  await slots(2,1);await click('check')
  check((await response()).includes('вернулся'),'При перепутанных именах сохранены остальные поля')
  await click('slot3','token1','undoChoice')
  check((await stored()).state.slots[3]===0,'Отмена перестановки карточек')
  await click('slot3','token1');await snap('people')
  await click('side');await snap('album');await click('check');await mode('result');await snap('result',550)
  check((await stored()).state.done&&await act('.sStory').isVisible(),'Готовый разворот II')
  await click('toFirst');await p.waitForSelector('#stage[data-street="folder"]');await pull()
  await p.waitForSelector('#stage[data-street=desk]');await click('notes')
  await p.fill('textarea','Заметка о мостовой');await click('return','album','toSecond');await mode('result')
  check((await before()).state.note==='Заметка о мостовой'&&(await stored()).state.note==='Гривна на двух снимках','Переход между разворотами и раздельные блокноты')
  await p.reload({timeout:50000});await ready();await click('#neoklStart');await mode('result')
  check((await stored()).state.reading===1&&JSON.stringify(await trace())===JSON.stringify(ink),'После перезапуска сохранились разворот, штрихи и исправление')
  await click('notes','reset','#panel [data-new-neokl]');await mode('folder')
  check(!(await stored()).state.opened&&!(await trace()).length&&(await before()).state.note==='Заметка о мостовой','Сброс II сохраняет коробку I')
  await p.close()
  await open(true,true)
  await click('#neoklStart');await pull();await mode('desk');await snap('mobile-portrait',420)
  check(await inBounds('.dFoot button,.dRack button'),'Сенсорные кнопки на телефоне')
  await click('.nMount[data-print="0"] .nPull')
  check((await act('.nMount[data-print="0"] .nPull').getAttribute('aria-pressed'))==='true','Касание открывает паспарту')
  await click('pick4','hall','raise');await snap('mobile-sky',360)
  await click('return','album','city00','city11');await slots(2,0,1)
  await click('side','year');await slots(1,2,0)
  check(await inBounds('.sToken,.sSlot,.sControls button'),'Карточки альбома на телефоне')
  await click('check');await mode('result')
  check(await act('.sStory').isVisible(),'Сенсорный проход без кальки, имени отца, подсказок и хранилища')
  await snap('mobile-result',400)
  await click('notes')
  check((await act('.sNotebook small').innerText()).includes('закрытия'),'Честное сообщение при запрете хранилища')
  await click('return','edit');await p.setViewportSize({width:320,height:568});await wait(240)
  check(await inBounds('.nCities button,.sToken,.sControls button'),'Узкий экран 320 × 568')
  await click('desk')
  check(await inBounds('.dFoot button,.dRack button'),'Кнопки стола на узком экране')
  await p.setViewportSize({width:844,height:390});await wait(240)
  check(await inBounds('.dFoot button,.dRack button'),'Альбомная ориентация телефона')
  await p.close()
  check(!report.errors.length,'Нет сетевых запросов и необработанных ошибок')
  if(existsSync('output/street/Проявление.html'))check(sha256('output/street/Проявление.html')==='e0e1bb22fc5084033d989b5dd23d3e1f05e282ac6532f21ba4dd5d2d9cccb3e0','Предыдущая автономная сборка не изменилась')
  mkdirSync('docs/proyavlenie/qa-3d/'+version,{recursive:true})
  writeFileSync('docs/proyavlenie/qa-3d/'+version+(third?'/second.json':'/checks.json'),JSON.stringify(report,null,2)+'\n')
}catch(e){
  console.error(e.stack.slice(0,1250),report.errors)
  if(p&&!p.isClosed())await p.screenshot({path:'.qa/'+version+'/second-failure.jpg'})
  process.exitCode=1
}finally{await b.close()}
