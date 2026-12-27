// Run against the single HTML file under file://, without a network or server.
import {chromium} from 'playwright'
import {statSync,mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'

const director=process.argv.includes('--director')
const version=director?'director':process.argv.includes('--jubilee')?'jubilee':process.argv.includes('--seam')?'seam':process.argv.includes('--gold')?'gold':process.argv.includes('--stone')?'stone':process.argv.includes('--neokl')?'neokl':'street'
const second=version!=='street'
const base=second?'.qa/'+version+'/first/':'output/street/', file=('output/'+version+'/')+'Проявление.html',url=pathToFileURL(file).href+(director?'#cabinet':'')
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
const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gorgippia.street.v1')))
const snap=async(name,ms=200)=>{
  await wait(ms);await p.screenshot({path:base+'views/'+name+'.jpg',quality:92,animations:'disabled'})
  report.screens.push(name)
}
const mode=id=>p.waitForSelector('#stage[data-street="'+id+'"]')
const ready=async()=>{await p.waitForSelector('#streetStart:enabled',{timeout:44000});await wait(480)}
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
try{
  await open(false);await snap('cabinet',820)
  await click('#streetStart');await mode('folder')
  await pull(true);await mode('desk');await still('desk')
  check(await p.locator('.dItem').count()===3&&await act('.dNotice').isHidden(),'Стол без автоматической подсказки')
  await click('.sKey','chest')
  await p.waitForSelector('[data-case-act=takePhoto]:enabled');await snap('chest',590)
  await click('takePhoto');await mode('desk')
  check((await stored()).state.key&&await act('.sCornerPhoto').isVisible(),'Шкатулка и возвращение с фрагментом снимка')
  const [x,y]=await center('.sFlap')
  await drag([x,y],[x,y-129])
  await snap('envelope',700)
  check((await stored()).state.film&&await act('.sSlip').isVisible()&&await p.locator('.sFilm button').count()===3,'Открытие клапана рукой, выписка и три негатива')
  await click('pick2','focus')
  for(const n of [0,1,2]){
    await wait(340)
    check(await p.locator('.sRecord').evaluate(el=>el.querySelector('em').offsetTop+el.querySelector('em').offsetHeight+2<el.querySelector('small').offsetTop),'Поля листа хроники '+(n+1))
    if(n===2)await snap('chronicle')
    await click('.sCorner')
  }
  await click('pick4','focus','frame0');await snap('negatives',440)
  await click('lab');await mode('bath');await wait(850)
  await drag([577,435],[829,435])
  await p.waitForSelector('[data-case-act=take]:enabled',{timeout:42000})
  await snap('lab')
  await click('take');await snap('tongs',742);await mode('desk');await snap('crop',750)
  check((await stored()).state.print===0,'Фотолаборатория, движение кюветы, отпечаток с кладкой')
  await click('album','caption2','check')
  check((await act('.sResponse').innerText()).includes('рамки'),'Проверка ошибочной подписи по запросу')
  await click('caption0','check')
  check((await stored()).state.detail===0&&await act('.sExtra').isVisible(),'Крупный план остаётся на полях')
  await click('desk','pick3','focus','flip')
  check((await act('.sVerso').innerText()).includes('2017'),'Дата снимка на обороте')
  await click('flip');await wait(440)
  await click('turn','focus');await wait(240)
  const [rx,ry]=await center('.sMask')
  await drag([rx,ry],[rx,ry-115])
  check((await stored()).state.aperture>.13,'Сдвиг рамки с учётом поворота фотографии')
  await act('.sWidth').focus();await key('Home');await click('undo','pick3','focus')
  const [u,v]=await center('.sMask')
  await drag([u,v],[u-190,v])
  const width=(await stored()).state.aperture
  check(width>.23&&width<.69,'Промежуточное положение латунного зажима')
  await click('align','kit-pencil')
  const [a,c]=await center('.sTrace')
  await drag([a+98,c+94],[a-90,c-16])
  check((await stored()).kit.marks.length===1,'Штрих на кальке')
  await click('kit-erase')
  await drag([a-40,c+63],[a+20,c-53])
  check((await stored()).kit.marks.length===2,'Работа ластика')
  await click('kit-undo','kit-park')
  const line=JSON.stringify((await stored()).kit.marks)
  await act('.sWidth').focus();await key('End');await wait(160)
  const developed=await stored()
  check(developed.state.aperture===1&&developed.kit.marks.length===1&&JSON.stringify(developed.kit.marks)===line,'Штрих сохраняется при раскрытии кадра под калькой')
  await snap('trace')
  await click('remove','kit-loupe');await snap('loupe',450)
  await click('kit-park','kit-ruler','kit-left');await snap('ruler')
  await click('kit-park','kit-lamp','kit-low')
  check((await stored()).kit.lamp.tilt>.5,'Боковой свет')
  await snap('lamp',600)
  await click('kit-power')
  check(!(await stored()).kit.lamp.on,'Выключатель лампы')
  await click('kit-normal','kit-park','kit-notes','notes')
  await p.fill('.sNotebook textarea','Граница улицы видна у кладки')
  await click('return')
  await p.reload({timeout:50000});await ready();await click('#streetStart');await mode('desk')
  const s=await stored()
  check(s.state.note.includes('кладки')&&s.state.detail===0&&JSON.stringify(s.kit.marks)===line&&s.pieces.length===7,'Блокнот, раскладка, калька и черновик после перезагрузки')
  await click('album','caption2');await wait(320)
  await drag(await center('token1'),await center('.sPicture'))
  check(await act('.sPhotoTag').isVisible()&&!(await act('.sResponse').innerText()).trim(),'Своя версия о гостинице без немедленной поправки')
  await click('check')
  check((await act('.sResponse').innerText()).includes('построена'),'Вопрос о гостинице только при сверке')
  await click('undoChoice','token1','token0','token2','check')
  check((await act('.sResponse').innerText()).includes('затвор'),'Перепутанные даты')
  await click('slot1','token2','undoChoice')
  check((await stored()).state.assign[1]===0,'Отмена перестановки карточек')
  await click('slot1','token2')
  await snap('album');await click('side')
  await drag(await center('token2'),await center('slot3'))
  await click('token0','token1');await snap('authors')
  check((await stored()).state.assign.join(',')==='1,2,0,2,0,1','Перетаскивание и размещение имён по работам')
  await click('check');await mode('result');await snap('result',640)
  check(await act('.sStory').isVisible()&&await act('.sExtra').isVisible()&&(await stored()).state.done,'Разворот о музее с дополнительным снимком')
  await click('home');await click('#caseStart','unseal','shelf','box0')
  await pull();await p.waitForSelector('.specimen')
  check(await p.locator('.specimen').first().isVisible(),'Предыдущее расследование доступно с обложки')
  await p.reload({timeout:50000});await ready();await click('#streetStart');await mode('result')
  check((await stored()).state.done&&await p.evaluate(()=>!!localStorage.getItem('gorgippia.leaf.v1')),'Два независимых сохранения')
  await click('notes','reset','#panel [data-new-street]');await mode('folder')
  check(!(await stored()).state.done&&(await stored()).state.note===''&&await p.evaluate(()=>!!localStorage.getItem('gorgippia.leaf.v1')),'Сброс только первой коробки')
  await click('home');await wait(1250);await p.mouse.click(516,293);await mode('folder')
  check(await act('pull').isVisible(),'Корешок I на заставке открывает первую коробку нового цикла')
  await p.close()
  await open(true,true)
  await click('#streetStart');await pull();await mode('desk')
  await click('.sFlap','negatives','frame1','lab','develop','take')
  await mode('desk');await snap('mobile-print',560)
  check(await act('.mCut1').isVisible()&&await inBounds('.dFoot button'),'Вторая проба и кнопки в портретной ориентации')
  await click('.sMask');check((await act('.sWidth').inputValue())==='100','Касание края рамки')
  await click('pick4','frame2','lab','develop','take','album','caption2','token1','token2','token0','side')
  check(await inBounds('.sBook .sToken'),'В мобильном альбоме помещаются все имена')
  await click('token2','token0','token1','check');await mode('result')
  await snap('mobile-result',400)
  check(await act('.sStory').isVisible(),'Сенсорный проход без ключа, без подсказок, без рисования и без хранилища')
  await click('notes')
  check((await act('.sNotebook small').innerText()).includes('закрытия'),'Предупреждение при запрете локального хранения')
  await click('return','edit','side')
  await p.setViewportSize({width:320,height:568});await wait(260)
  check(await inBounds('.sToken,.sControls button'),'Карточки и проверка на узком экране')
  await p.close()
  check(!report.errors.length,'Нет сетевых запросов и необработанных ошибок')
  if(existsSync('output/tools/Проявление.html'))check(sha256('output/tools/Проявление.html')==='1d85b6a33e433443a5a12bd71cf53c98a08e325ec3328fb822d864b787998207','Сохранена предыдущая автономная сборка')
  mkdirSync('docs/proyavlenie/qa-3d/street',{recursive:true})
  if(second)mkdirSync('docs/proyavlenie/qa-3d/'+version,{recursive:true})
  writeFileSync(second?'docs/proyavlenie/qa-3d/'+version+'/first.json':'docs/proyavlenie/qa-3d/street/checks.json',JSON.stringify(report,null,2)+'\n')
}catch(e){
  console.error(e.message.slice(0,1150),report.errors)
  if(p&&!p.isClosed())await p.screenshot({path:'.qa/'+version+'/first-failure.jpg'})
  process.exitCode=1
}finally{await b.close()}
