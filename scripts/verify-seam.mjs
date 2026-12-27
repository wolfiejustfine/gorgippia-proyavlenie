// Run against the single HTML file under file://, without a network or server.
import {chromium} from 'playwright'
import {statSync,mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'

const director=process.argv.includes('--director')
const jubilee=director||process.argv.includes('--jubilee'),version=director?'director':jubilee?'jubilee':'seam'
const base=jubilee?'.qa/'+version+'/fifth/':'output/seam/', file='output/'+version+'/'+ 'Проявление.html',url=pathToFileURL(file).href+(director?'#cabinet':'')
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
const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gorgippia.seam.v1')))
const snap=async(name,ms=200)=>{
  await wait(ms);await p.screenshot({path:base+'views/'+name+'.jpg',quality:92,animations:'disabled'})
  report.screens.push(name)
}
const mode=id=>p.waitForSelector('#stage[data-seam="'+id+'"]')
const ready=async()=>{await p.waitForSelector('#seamStart:enabled',{timeout:44000});await wait(480)}
const open=async(mobile,deny=false)=>{
  touch=mobile
  p=await b.newPage({offline:true,viewport:touch?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:touch?'reduce':'no-preference'})
  p.setDefaultTimeout(15000)
  p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,200))})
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
const plane=()=>p.locator('.dPlane').boundingBox()
const piece=id=>'[data-item="'+id+'"]'
const local=async(id,x=0,y=0)=>{
  const s=await stored(),d=typeof id==='number'?s.pieces.find(t=>t.id===id):s.kit.positions[id]
  const a=d.angle*Math.PI/180,r=await plane(),k=r.width/1740
  return [r.x+k*(d.x+x*Math.cos(a)-y*Math.sin(a)),r.y+k*(d.y+x*Math.sin(a)+y*Math.cos(a))]
}
async function line(id,pts,hold=false){
  const xy=await Promise.all(pts.map(([x,y])=>local(id,x,y)))
  await p.mouse.move(...xy[0]);await p.mouse.down()
  for(const a of xy.slice(1))await p.mouse.move(...a,{steps:5})
  if(!hold)await p.mouse.up()
}
const text=()=>act('.mStatus').textContent()
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const stageButtons='.dFoot button:visible,.tDock button:visible,.tActions button:visible,.dRack button:visible,.dBar button:visible,.mNav button:visible'
const accessible=sel=>p.locator(sel).evaluateAll(bs=>bs.filter(b=>{
  const r=b.getBoundingClientRect()
  return r.left<-.6||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1||!b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
}).map(b=>b.dataset.caseAct||b.id))
const covered=async(sel=stageButtons)=>{
  const bad=await accessible(sel)
  assert.deepEqual(bad,[],'Недоступны '+bad.join(', '))
}
const resize=async(width,height)=>{await p.setViewportSize({width,height});await wait(320)}
const state=async()=>(await stored()).state
const marks=async()=>(await stored()).kit.marks
const response=()=>act('.sResponse').innerText()
const button=id=>'.dFoot [data-case-act="'+id+'"]'
const reload=async()=>{await p.reload({timeout:56000});await ready();await click('#seamStart')}
const hasInk=s=>act(s).evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x))
const hasImages=()=>p.locator('.mView img').evaluateAll(imgs=>imgs.length>0&&imgs.every(i=>i.complete&&i.naturalWidth>0))
const prev=()=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('gorgippia.')&&!k.includes('seam')).map(k=>[k,localStorage.getItem(k)])))
const cover='#cover .start button:visible,#coverFoot button:visible'
const back='#panel [data-close]'
const onDesk=async()=>{await mode('desk');await wait(670)}
const fit=()=>p.locator('.mView').evaluate(el=>el.scrollHeight<=el.clientHeight+1)
try{
  await open(false)
  const oldApp='output/gold/Проявление.html'
  if(existsSync(oldApp))check(sha256(oldApp)==='ac81d733eecfc190623a4a3fa90248582ef8186aaeeee61e662ef2a62d9c32c6','Автономная версия с четырьмя делами не изменилась')
  await snap('cabinet',720);await covered(cover)
  check(await p.locator('#cover .start [id$=Start]:visible').count()===5,'Пять доступных входов на заставке')
  await p.mouse.move(1043,296);await wait(430)
  check((await p.textContent('#hoverTitle')).includes('Почти невидимый шов'),'Заголовок на корешке V')
  await p.mouse.click(1043,296);await mode('folder');await wait(1040)
  check(!await act('#panel').isVisible()&&await act('letter').isVisible(),'Коробка без автоматического письма')
  await click('letter');check((await p.innerText('#panel')).includes('редакции'),'Редакторское письмо по запросу')
  await key('Escape');await pull(true);await onDesk()
  await covered()
  check(await p.locator('.dItem').count()===7&&await hasImages()&&!(await act('.dNotice').innerText()),'Семь материалов на столе без подсказок')
  await snap('sleeve',360)
  const start=await center('.vPull'),end=await local(3,0,157)
  await drag(start,end)
  check((await state()).sleeve,'Конверт сдвигается рукой')
  await p.mouse.move(15,35);await snap('desk',540)
  await click('focus','verso')
  check((await act('.vVerso').innerText()).includes('24 см')&&(await state()).verso,'Размеры и жест рук на обороте')
  await snap('verso',390);await click('verso','compare');await mode('compare')
  check((await state()).angle===3&&await hasImages(),'Детали при первом входе разведены')
  await snap('comparison')
  await key('r')
  check((await state()).angle===0,'Поворот прозрачного листа с клавиатуры')
  const src=await center('.vMount')
  await p.mouse.move(...src);await p.mouse.down();await p.mouse.move(src[0]-82,src[1]+24,{steps:4})
  await key('Escape');await p.mouse.up()
  check((await state()).dx===13&&(await state()).dy===-12,'Отмена перетаскивания при примерке')
  await drag(await center('.vMount'),await center('.vModel'))
  check((await state()).dx===0&&(await state()).dy===0,'Ручное совмещение по двум деталям')
  await act('.vLit input').fill('64')
  check(await act('.vMount').evaluate(e=>e.style.opacity==='0.64'),'Изменение плотности не затрагивает оригинал рисунка')
  await snap('aligned')
  await click('return','pick1','pair');await snap('pair',420)
  check((await stored()).pieces.slice(-2).every(m=>[1,3].includes(m.id)),'Детали и целая фигура рядом')
  await click('pick1','work');await wait(380)
  check((await stored()).selected===2&&(await act('.vLab').innerText()).includes('гипс'),'Под отпечатком обнаруживается рабочая карточка')
  await click('lab');await snap('workshop',420)
  check((await act('.vClip').innerText()).includes('Полина Шляхова'),'Мастерская и автор публикации')
  await click('tidy','pick0','focus');await snap('press',490)
  check(await act('.vOrigin img').evaluate(el=>el.naturalWidth>450)&&(await p.innerText('.vOrigin')).includes('пресс-службы'),'Фотография снабжена отдельным указанием источника')
  await click(button('origin'),'byline');await snap('place',460)
  check((await act('.vOrigin').innerText()).includes('Воскресенский')&&(await act('.vOrigin').innerText()).includes('две похожие'),'Место раскопок, две протомы и место публикации')
  await click('sources')
  check(await p.locator('#panel a').count()===2&&(await p.innerText('#panel')).includes('условная иллюстрация'),'Оба источника и пределы реконструкции')
  await click(back,'tidy','pick3','focus','kit-loupe');await wait(510)
  await drag(await local('loupe'),await local(3,-15,-85))
  await snap('glass',520)
  check(!!(await stored()).kit.positions.loupe,'Оптическая лупа над рисунком')
  await click('kit-lamp','kit-low')
  check((await stored()).kit.lamp.tilt>.53,'Лупа при косом освещении');await snap('light',680)
  await click('kit-power');check(!(await stored()).kit.lamp.on,'Лампа выключается');await snap('dark',370)
  await click('kit-normal','kit-park','kit-loupe','kit-park','pick4','focus','kit-loupe')
  await wait(340);await drag(await local('loupe'),await local(4,-63,-116));await snap('newsprint',410)
  await click('kit-park','pick3','focus','kit-ruler','kit-left')
  check(await act('.tRuler').isVisible()&&!await act('kit-a').count(),'Линейка без переноса мерной шкалы с золотого листа')
  await snap('rule',390);await click('kit-park','trace3','pencil');await wait(390)
  await line(5,[[-102,15],[-81,4],[-49,9],[-30,-12],[3,-17],[45,-4],[86,-32],[104,-21]])
  check((await marks())[0]?.sheet===5,'Своя гипотеза на кальке')
  await click('kit-erase');await line(5,[[-84,4],[-27,1],[9,-14]])
  check((await marks()).at(-1).erase,'Ластик на кальке');await snap('eraser',370)
  await click('kit-undo','kit-park')
  const ink=await marks()
  check(ink.length===1&&await hasInk('.vCase [data-item="5"] canvas'),'Возврат стёртой линии')
  await snap('tracing')
  await click('trace1');await snap('transfer',360)
  check(equal(ink,await marks())&&await act('.joined').isVisible(),'Перенос той же линии на второй рисунок')
  await click('remove','compare','marks')
  check(await hasInk('.vGraphite')&&await act('.vGraphite').isVisible(),'Штрихи можно посмотреть на световом столе')
  await snap('graphite');await click('marks')
  check(!await act('.vGraphite').isVisible(),'Штрихи можно скрыть')
  await click('trace3','remove','tidy','pick6','focus','pencil');await wait(400)
  await line(6,[[-102,36],[-73,51],[-49,27],[0,41],[15,34]])
  check((await marks()).at(-1).sheet===6,'Черновик принимает пометки')
  await snap('draft',340)
  await click('kit-park','notes')
  await p.fill('textarea','Смотрю на складку. Что говорит статья?')
  await click('paper','pencil');await wait(430)
  await line(7,[[-56,26],[-25,-9],[31,22]])
  await click('kit-park')
  const keep=await stored()
  check(keep.kit.marks.at(-1).sheet===7&&keep.state.note.includes('складку'),'Отдельный лист пометок и блокнот')
  await reload();await onDesk()
  const restored=await stored()
  check(equal(keep.kit.marks,restored.kit.marks)&&equal(keep.state,restored.state)&&equal(keep.pieces,restored.pieces)&&equal(keep.kit.positions,restored.kit.positions),'Восстановлены положение инструментов, раскладка, состояние листов, штрихи и запись')
  await click('album');await mode('album');await wait(430)
  check(await response()===''&&await fit(),'На рабочем развороте нет преждевременной оценки')
  for(const [w,h] of [[1366,768],[1280,720],[1024,768]]){
    await resize(w,h);await covered('.mNav button:visible')
    check(await inBounds('.vPieces button,.vSlots button,.vClaims button,.sControls button')&&await fit(),'Разворот помещается на экране '+w+' × '+h)
  }
  await resize(1440,900)
  await drag(await center('token1'),await center('slot0'))
  check((await state()).frames[0]===1&&await response()==='','Неверное сопоставление остаётся рабочей версией')
  await click('check')
  check((await response()).includes('поступила'),'Вопрос появляется только при сверке')
  await click('slot2','token1')
  check(equal((await state()).frames,[-1,-1,1]),'Перекладка карточки без дублирования')
  await click('undoChoice')
  check(equal((await state()).frames,[1,-1,-1]),'Восстановление раскладки после отмены')
  await click('slot2','token1')
  await key('3');await key('1')
  check(equal((await state()).frames,[2,0,1]),'Сборка трёх видов с клавиатуры')
  await click('claim0','check')
  check((await response()).includes('поместилась')&&await p.locator('.vDoubt .vImage').count()===2,'Вопрос о сохранности возвращает два вида')
  await click('claim1','check')
  check((await response()).includes('оттенка')&&(await state()).claim===1,'Гипотеза о цвете проверяется отдельно')
  await snap('question')
  await click('claim2','fold1');await snap('layout')
  await click('side')
  check(await hasInk('.vProof canvas'),'Карандашный черновик виден в альбоме')
  await click('token2','token1','token3','token3','check')
  check((await response()).includes('раскопки')&&(await state()).labels[1]===1,'Проверка различает место находки и музей, сохраняя остальные подписи')
  await click('token0','check')
  check((await response()).includes('автору'),'Авторство статьи отделено от труда лаборатории')
  await click('token4')
  check(equal((await state()).labels,[0,1,4,3])&&await response()==='','Исправление только выбранной строки')
  await snap('credits')
  await click('check');await mode('result');await snap('flap-down',520)
  check((await state()).done&&!(await state()).openFlap&&await act('flap').isVisible(),'Разворот с закрытым клапаном')
  await click('flap');await snap('flap-up')
  check((await state()).openFlap&&await act('.vPortfolio .vParts').isVisible(),'Клапан открывает ранний вид')
  await reload();await mode('result')
  check((await state()).openFlap&&(await state()).note===keep.state.note,'Состояние клапана и заметки после повторного запуска')
  await click('edit','fold0','check');await mode('result');await snap('result',440)
  check(await p.locator('.vPortfolio .vImage').count()===2&&(await p.innerText('.vResult')).includes('Полина Шляхова'),'Оба состояния рядом с подписью')
  await click('hall');await snap('hall',420)
  check(await hasImages()&&(await p.innerText('.vVisit')).includes('Если протома'),'Жест рук и условие доступности экспозиции')
  await click('return','voice')
  await p.locator('#panel summary').nth(0).click();await p.locator('#panel summary').nth(1).click()
  check(await p.locator('#panel details[open]').count()===2&&!(await p.locator('#panel audio').count()),'Два вопроса без вымышленных ответов или озвучивания')
  await snap('recorder')
  await click(back,'portrait');await snap('envelope',420)
  await click('rehearse','#panel [data-goto="8"]')
  await p.waitForSelector('#stage[data-scene=group]')
  await still('rehearsal')
  await click('#menu','#panel [data-seam]');await mode('result')
  check((await state()).done,'Из репетиции автоспуска обратно к пятому развороту')
  await click('toFourth');await p.waitForSelector('#stage[data-gold=folder]');await pull()
  await p.waitForSelector('#stage[data-gold=shelf]')
  await click('notebook');await p.fill('textarea','IV. Золотой лист')
  await click('label','toFifth');await mode('result')
  check((await state()).note===keep.state.note,'Прямые переходы V → IV → V')
  for(const [id,n] of [['stone','III'],['neokl','II'],['street','I']]){
    await click('#menu','#panel [data-'+id+']')
    await p.waitForSelector('#stage[data-'+id+'=folder]');await pull()
    await p.waitForSelector('#stage[data-'+id+'=desk]');await click('notes')
    await p.fill('textarea',n+'. Запись в блокноте')
  }
  await click('#menu','#panel [data-seam]');await mode('result')
  const history=await prev()
  check(['street','neokl','stone','gold'].every(id=>history['gorgippia.'+id+'.v1']?.includes(id==='gold'?'Золотой лист':'Запись в блокноте')),'В четырёх предыдущих делах остались собственные записи')
  await click('notes','reset',back,'return');await mode('result')
  check((await state()).done,'Отмена сброса оставляет разворот на месте')
  await click('notes','reset','#panel [data-new-seam]');await mode('folder')
  check(!(await state()).opened&&!(await marks()).length&&!(await state()).note&&equal(await prev(),history),'Сброс только пятой коробки. Содержимое I–IV сохранено побайтно')
  await p.close()
  await open(true,true)
  await covered(cover);await snap('mobile-cover')
  await click('#seamStart');await pull();await onDesk()
  await covered();await snap('mobile-desk')
  await click('notes')
  check((await p.innerText('.sNotebook')).includes('закрытия'),'Честное сообщение при недоступном хранилище')
  await click('return','pick4','lab','pick0',button('origin'),'pick3','sleeve','compare','twist','register')
  await snap('mobile-aligned',430)
  check(await inBounds('.vAdjust button,.vLampBoard')&&await hasImages(),'Сенсорная примерка и обратный порядок просмотра материалов')
  await click('trace3','remove','album','side','token0','token1','token4','token3','side','token2','slot2','token1','claim2')
  await snap('mobile-layout')
  await click('check');await mode('result')
  await snap('mobile-result',520)
  await covered('.vResult .sControls button:visible,.vResult .vFlag')
  check(await p.locator('.vPortfolio .vImage').count()===2&&!await p.locator('.vStory svg').count(),'Два состояния без промежуточного кадра, без рисунка шва, подсказок и localStorage')
  await click('edit','hint')
  const first=await response()
  await click('hint')
  check(first.includes('деталь')&&(await response()).includes('головной убор'),'Две разные подсказки только по желанию')
  await resize(320,568)
  check(await inBounds('.sToken,.vClaims button,.sSlot,.sControls button'),'Подписи и выбор формата на 320 × 568')
  await click('side')
  check(await inBounds('.sToken,.vProof,.sSlot,.sControls button'),'Места и имена на 320 × 568')
  await click('desk','pick3');await covered()
  await click('compare')
  check(await inBounds('.vAdjust button,.vLampBoard'),'Примерка на узком экране')
  await click('return','pick1');await covered()
  await resize(844,390);await covered()
  await resize(568,320);await covered()
  await click('home')
  await covered(cover);await resize(320,568);await covered(cover)
  check(true,'Панели и заставка доступны в портретной и альбомной ориентации')
  await p.close()
  check(!report.errors.length,'Нет сетевых запросов, ошибок страницы и ошибок консоли')
  mkdirSync('docs/proyavlenie/qa-3d/'+version,{recursive:true})
  writeFileSync('docs/proyavlenie/qa-3d/'+version+(jubilee?'/fifth.json':'/checks.json'),JSON.stringify(report,null,2)+'\n')
}catch(e){
  if(p&&!p.isClosed())await p.screenshot({path:'.qa/'+version+'/fifth-failure.jpg'})
  console.log(report.errors)
  throw e
}finally{await b.close()}
