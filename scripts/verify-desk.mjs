import {chromium} from 'playwright'
import {statSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'

const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const out='output/desk/',file=out+'Проявление.html'
const url=pathToFileURL(file).href,views=out+'views/'
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const report={browser:b.version(),bytes:statSync(file).size,errors:[],records:[],screens:[]}
mkdirSync(views,{recursive:true})
mkdirSync('.qa/check-desk/',{recursive:true})
let p,mobile
const wait=t=>p.waitForTimeout(t)
const act=id=>p.locator(id.startsWith('#')?id:'[data-case-act="'+id+'"]').first()
const click=async(id,t=160)=>{await act(id)[mobile?'tap':'click']();await wait(t)}
const scene=view=>p.waitForSelector('[data-mystery="'+view+'"]')
const center=async obj=>{
  const r=await (typeof obj==='string'?p.locator(obj):obj).boundingBox()
  return [r.x+r.width/2,r.y+r.height/2]
}
const move=async([x,y],[X,Y],t=180)=>{
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(X,Y,{steps:10});await p.mouse.up()
  await wait(t)
}
const status=()=>p.innerText('.mStatus')
const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gorgippia.leaf.v1')))
async function load(touch=false){
  mobile=touch
  p=await b.newPage({offline:true,viewport:touch?{width:390,height:844}:{width:1920,height:1080},hasTouch:touch,isMobile:touch,deviceScaleFactor:1,reducedMotion:touch?'reduce':'no-preference'})
  p.setDefaultTimeout(9500)
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,200)))
  p.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push('Network '+r.url().slice(0,100))})
  p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,200))})
  await p.goto(url)
  await p.waitForSelector('#caseStart:enabled',{timeout:35000})
  await wait(520)
}
async function snap(name,t=440){
  await wait(t)
  await p.screenshot({path:views+name+'.jpg',quality:94})
  report.screens.push(name);console.log(name)
  const bad=await p.locator('#mystery button:visible').evaluateAll(bs=>bs.filter(b=>!b.closest('.dPlane')).filter(b=>{
    const r=b.getBoundingClientRect()
    return r.left<-.5||r.right>innerWidth+1||(innerWidth>innerHeight&&innerHeight>540&&(r.y<-.5||r.bottom>innerHeight+1))
  }).map(b=>b.textContent))
  assert.deepEqual(bad,[])
}
async function enter(i){
  if(!mobile){
    await wait(900);await p.mouse.click(529+215*i,427)
  }else await click('box'+i)
  await scene('folder')
  assert.match(await p.innerText('.mFoot .mTag'),new RegExp([' I$',' II$',' III$',' IV$',' V$'][i]))
  if(mobile){
    await click('pull');await click('pull')
  }else{
    await wait(930)
    if(i===0){
      await move([914,558],[917,514],520)
      assert.match(await act('pull').innerText(),/Поднять/)
    }
    await move([914,558],[915,317],700)
    assert.match(await act('pull').innerText(),/Вынуть/)
    if(i===0)await snap('04-folder')
    await move([984,466],[984,219],800)
  }
  await scene('evidence');await wait(740)
}
async function record(i){
  await wait(380)
  const s=await stored()
  assert(s.seen.includes(i));report.records.push([mobile?'touch':'mouse',i+1,s.seen.length])
  if(s.seen.length<5)await click('shelf')
}
async function desktop(){
  await load();await snap('00-home')
  await click('#caseStart');await snap('01-seal',1050)
  await move([965,590],[980,312])
  await scene('brief');await snap('02-letter')
  await click('shelf');await snap('03-shelf',1100)
  await click('label');await click('check')
  assert.match(await status(),/не хватает/)
  await click('shelf')
  await enter(0)
  await click('zoom')
  const [x,y]=await center('.specimen')
  await move([x,y],[x+69,y-48]);await snap('05-lens')
  await click('zoom');await click('flip',680)
  await snap('06-reverse')
  await record(0)
  await enter(1)
  assert.equal(await p.getAttribute('.specimen','data-face'),'back')
  await snap('07-brush')
  const r=await p.locator('.mDust').boundingBox()
  for(let i=0;i<6&&!(await stored()).cleaned;i++){
    const y=r.y+r.height*(.28+i*.1)
    await move([r.x+.06*r.width,y],[r.x+.94*r.width,y-18],100)
  }
  assert((await stored()).cleaned,'Brush strokes')
  await move(await center('.specimen'),await center(act('line1')))
  assert.match(await status(),/круга/)
  await snap('08-match')
  await move(await center('.specimen'),await center(act('line2')))
  assert.equal((await stored()).answers[0],1)
  assert.equal((await stored()).pieces.at(-1).id,0)
  await snap('08b-overlap')
  await record(1)
  await enter(2)
  await click('focus')
  const [u,v]=await center('.mBook')
  const book=await p.locator('.mBook').boundingBox()
  await move([u+.38*book.width,v+100],[u-129,v+98])
  assert.match(await p.innerText('.mFront'),/244/)
  await snap('09-book')
  await move([u+.36*book.width,v+110],[u-166,v+112])
  await record(2)
  await enter(3)
  await click('tidy')
  await click('pick5')
  await snap('10-trace')
  const card=i=>'[data-item="'+i+'"]'
  await move(await center(card(5)),await center(card(3)))
  assert.equal(await p.locator('.mPin').count(),0)
  await click('rotate')
  assert.equal(await p.locator('.mPin').count(),3)
  await click('pin2')
  await click('pick2');await click('prev')
  await click('beside');await click('pick5')
  await snap('11-map')
  assert.equal((await stored()).answers[2],2)
  await record(3)
  await enter(4)
  assert.equal(await p.locator('.dItem').count(),6)
  await click('tidy');await click('pick0');await wait(3350)
  await snap('11b-table')
  const top=await center('.specimen')
  await move(top,await center('.mBook'))
  await click('light')
  assert.equal((await stored()).pieces.at(-1).light,true)
  await click('pick2')
  assert.equal((await stored()).pieces.at(-1).id,2)
  await click('pick0');await click('light');await click('tidy');await click('pick5')
  await click('rotate');await move(await center(card(5)),await center(card(3)))
  assert.equal(await p.locator('.mPin').count(),3)
  const [ax,ay]=await center(card(5))
  await move([ax,ay],[ax+240,ay-125])
  assert.equal(await p.locator('.mPin').count(),0)
  await snap('11c-layers')
  await click('undo')
  assert.equal(await p.locator('.mPin').count(),3)
  await click('pick2');await click('beside');await click('pick5')
  await snap('11d-compare')
  await click('overview')
  const orig=await stored()
  await p.reload();await p.waitForSelector('#caseStart:enabled',{timeout:35000})
  await click('#caseStart',1050)
  await scene('evidence')
  assert.deepEqual((await stored()).pieces,orig.pieces)
  assert.equal(await p.locator('.mPin').count(),3)
  assert.match(await p.innerText('.mFront'),/244/)
  report.layout=true
  assert.equal(await p.getAttribute('.specimen','data-face'),'back')
  await click('pick4');await click('focus')
  const leaves=p.locator('.mArrangement i')
  assert.equal(await leaves.count(),26)
  for(let i=9;i<13;i++)await move(await center(leaves.nth(i)),await center(leaves.first()),380)
  assert.equal(await p.inputValue('.mRail input'),'13')
  await snap('12-bands')
  await click('fabric');await snap('13-fabric')
  await record(4)
  await click('notebook');await snap('14-notes')
  await click('label');await scene('label')
  await move(await center(act('option2')),await center(act('field1')))
  await click('option2');await click('check')
  assert.match(await status(),/нестыковка/)
  assert.equal((await stored()).solved,false)
  await p.locator('summary').first().click();await snap('15-label')
  await click('option0');await click('check')
  await scene('solved');await snap('16-result')
  await click('source')
  assert.match(await p.getAttribute('#details a','href'),/alekseeva_2021.pdf/)
  await p.keyboard.press('Escape')
  await p.reload();await p.waitForSelector('#caseStart:enabled',{timeout:35000})
  await click('#caseStart');await scene('solved')
  await click('reset');await p.click('#panel [data-close]');await scene('solved')
  await click('reset');await p.click('[data-new-case]');await scene('seal')
  assert.equal((await stored()).seen.length,0);report.persistence=true
  await click('#home',710)
  await p.mouse.click(1040,338);await scene('folder')
  await p.keyboard.press('Escape');await scene('shelf')
  await p.keyboard.press('5');await scene('folder')
  await click('#menu');await p.click('[data-archive]')
  await p.waitForSelector('[data-research=envelope]:not([data-mystery])')
  await p.click('[data-do=unseal]');await p.waitForSelector('[data-research=letter]')
  await p.click('[data-do=shelf]');await p.click('[data-do=box2]');await p.click('[data-do=task]')
  await p.waitForSelector('[data-research=time]')
  report.previousArchive=true;await p.close()
}
async function touch(){
  await load(true)
  await click('#caseStart');await click('unseal');await scene('brief')
  await snap('17-touch');await click('shelf')
  await enter(4)
  await click('fabric');await click('bands')
  for(let n=9;n<13;n++){await p.locator('.mArrangement i').nth(n).tap();await wait(370)}
  await record(4)
  await enter(3)
  await p.setViewportSize({width:320,height:568})
  await click('hint')
  const inView=await p.locator('.dFoot button:visible').evaluateAll(bs=>bs.every(b=>{
    const r=b.getBoundingClientRect()
    return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
  }))
  assert(inView);report.narrow=true
  await p.setViewportSize({width:390,height:844});await wait(340)
  await click('center');await click('rotate')
  await snap('18-touch-map');await click('pin0');await record(3)
  await enter(1)
  for(let n=0;n<5&&!(await stored()).cleaned;n++)await click('brush')
  await click('line2');await record(1)
  await enter(2);await click('next');await click('next');await record(2)
  await enter(0);await click('flip');await record(0)
  await click('pick2');await click('prev');await click('beside');await click('pick5');await snap('18b-touch-pair')
  await click('overview')
  const session=await p.context().newCDPSession(p)
  const gesture=async(type,xy)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:xy.map(([x,y],id)=>({x,y,id}))})
  const size=async()=>(await p.locator('.dPlane').boundingBox()).width
  const w=await size()
  await gesture('touchStart',[[157,255],[234,255]])
  await gesture('touchMove',[[102,255],[285,255]])
  await gesture('touchEnd',[]);await wait(320)
  assert((await size())>1.8*w)
  await click('overview');await click('pick0')
  const [ax,ay]=await center('.specimen'),before=(await stored()).pieces.at(-1)
  await gesture('touchStart',[[ax,ay]])
  // Model a hand setting the item down. An instantaneous one-frame
  // fling causes Chromium to consume the next tap to arrest inertia.
  for(let n=1;n<=6;n++){
    await wait(30);await gesture('touchMove',[[ax+4*n,ay+7*n]])
  }
  await wait(95);await gesture('touchEnd',[]);await wait(300)
  const after=(await stored()).pieces.at(-1)
  assert(after.x>before.x&&after.y>before.y)
  report.pinch=true
  await click('label');await scene('label')
  await click('option2');await click('option2')
  await snap('19-touch-label');await click('check');await scene('solved')
  assert.deepEqual((await stored()).seen,[4,3,1,2,0])
  await p.setViewportSize({width:844,height:390})
  await click('notebook');await click('note0')
  await snap('20-landscape')
  report.touch=true
}
try{
  if(!process.argv.includes('--touch'))await desktop()
  await touch()
  assert.deepEqual(report.errors,[])
  report.ok=true
}finally{
  writeFileSync('.qa/check-desk/'+(process.argv.includes('--touch')?'touch':'desk')+'.json',JSON.stringify(report,null,2))
  if(report.errors.length)console.error(report.errors)
  if(!report.ok&&p&&!p.isClosed())await p.screenshot({path:'.qa/check-desk/failure.jpg'})
  await b.close()
}
