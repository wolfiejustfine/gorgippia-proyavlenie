// Real input on a clean profile. Fixtures are only injected for the legacy
// migration and denied-storage checks. All gallery shots come from free play.
import {chromium} from 'playwright'
import {statSync,mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const out='output/tools/',file=out+'Проявление.html',url=pathToFileURL(file).href,views=out+'views/',qa='.qa/check-tools/'
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const report={browser:b.version(),bytes:statSync(file).size,sha256:createHash('sha256').update(readFileSync(file)).digest('hex'),errors:[],records:[],screens:[],checks:[]}
mkdirSync(views,{recursive:true});mkdirSync(qa,{recursive:true})
let p,mobile,client
const check=(condition,name)=>{assert(condition,name);report.checks.push(name)}
const wait=t=>p.waitForTimeout(t)
const key=k=>p.keyboard.press(k)
const act=id=>p.locator(id.startsWith('#')?id:'[data-case-act="'+id+'"]').first()
const click=async(...ids)=>{for(const id of ids){await act(id)[mobile?'tap':'click']();await wait(mobile?135:96)}}
const scene=view=>p.waitForSelector('[data-mystery="'+view+'"]')
const center=async obj=>{
  const r=await (typeof obj==='string'?p.locator(obj):obj).boundingBox()
  return [r.x+r.width/2,r.y+r.height/2]
}
const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gorgippia.leaf.v1')))
const status=()=>p.innerText('.mStatus')
const tool=id=>center('[data-tool="'+id+'"]')
const plane=()=>p.locator('.dPlane').boundingBox()
const piece=id=>'[data-item="'+id+'"]'
const local=async(id,x=0,y=0)=>{
  const s=await stored(),d=typeof id==='number'?s.pieces.find(t=>t.id===id):s.kit.positions[id]
  const a=d.angle*Math.PI/180,r=await plane(),k=r.width/1740
  return [r.x+k*(d.x+x*Math.cos(a)-y*Math.sin(a)),r.y+k*(d.y+x*Math.sin(a)+y*Math.cos(a))]
}
const gesture=(type,xy)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:xy.map(([x,y],id)=>({x,y,id}))})
async function move([x,y],[X,Y],n=8,end=true){
  if(!mobile){
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(X,Y,{steps:n})
    if(end)await p.mouse.up()
  }else{
    await gesture('touchStart',[[x,y]])
    for(let i=1;i<=n;i++){await wait(22);await gesture('touchMove',[[x+(X-x)*i/n,y+(Y-y)*i/n]])}
    await wait(85);await gesture(end?'touchEnd':'touchCancel',[])
  }
  await wait(140)
}
async function line(id,pts,hold=false){
  const xy=await Promise.all(pts.map(([x,y])=>local(id,x,y)))
  await p.mouse.move(...xy[0]);await p.mouse.down()
  for(const a of xy.slice(1))await p.mouse.move(...a,{steps:5})
  if(!hold)await p.mouse.up()
}
async function snap(name,delay=330){
  await wait(delay);await p.screenshot({path:views+name+'.jpg',quality:95})
  report.screens.push(name);console.log(name)
}
const resize=async(width,height)=>{await p.setViewportSize({width,height});await wait(500)}
async function load(touch=false,init,dpr=touch?2:1){
  mobile=touch
  p=await b.newPage({offline:true,viewport:touch?{width:390,height:844}:init?{width:1366,height:768}:{width:1920,height:1080},hasTouch:touch,isMobile:touch,deviceScaleFactor:dpr,reducedMotion:touch||init?'reduce':'no-preference'})
  p.setDefaultTimeout(7500)
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,350)))
  p.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push('Network '+r.url().slice(0,100))})
  p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(-430))})
  if(init)await p.addInitScript(init)
  await p.goto(url)
  if(touch)client=await p.context().newCDPSession(p)
  await ready()
}
async function ready(){
  await p.waitForSelector('#caseStart:enabled',{timeout:44000});await wait(520)
}
async function enter(i,drag=false){
  if(drag){await wait(1050);await p.mouse.click(529+215*i,427)}
  else await click('box'+i)
  await scene('folder')
  assert.match(await p.innerText('.mFoot .mTag'),new RegExp([' I$',' II$',' III$',' IV$',' V$'][i]))
  if(drag){
    await wait(1040)
    await move([914,558],[917,514]);await wait(510)
    assert.match(await act('pull').innerText(),/Поднять/)
    await move([914,558],[915,317]);await wait(610)
    await snap('folder')
    await move([984,466],[984,219])
  }else await click('pull')
  if(!drag){await p.waitForFunction(()=>document.querySelector('[data-case-act=pull]')?.innerText.includes('Вынуть'));await click('pull')}
  await scene('evidence');await p.waitForSelector('.tGlass');await wait(mobile?440:850)
}
async function record(i){
  await wait(250)
  const s=await stored()
  check(s.seen.includes(i),'box '+(i+1)+(mobile?' touch':' mouse'))
  report.records.push([mobile?'touch':'mouse',i+1,s.seen.length])
  if(s.seen.length<5)await click('shelf')
}
const clearBrush=async()=>{for(let n=0;n<6&&!(await stored()).cleaned;n++)await click('brush')}
async function fit(label){
  const bad=await p.locator('.dFoot button:visible,.tDock button:visible,.tActions button:visible,.dRack button:visible,.dBar button:visible,.mNav button:visible').evaluateAll(bs=>bs.filter(b=>{
    const r=b.getBoundingClientRect()
    return r.left<-.6||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1||!b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
  }).map(b=>[b.dataset.caseAct,JSON.stringify(b.getBoundingClientRect())]))
  assert.deepEqual(bad,[],label+' '+JSON.stringify(bad));report.checks.push('fit '+label)
}
async function desktop(){
  await load();await snap('intro')
  const cover=await p.addStyleTag({content:'#stage>:not(#world){display:none!important}'})
  await snap('cabinet');await cover.evaluate(el=>el.remove())
  await click('#explore')
  for(let i=0;i<5;i++)await key('ArrowLeft')
  await key('-');await key('-');await snap('lamp-direct',1150)
  await move([433,238],[660,320]);await snap('lamp-side')
  check((await stored()).kit.lamp.tilt>.36,'physical hinge')
  const toggle=[316,583]
  await p.mouse.click(...toggle);await snap('lamp-off')
  check(!(await stored()).kit.lamp.on,'physical switch')
  await key('l');await key('Escape');await wait(1000)
  await click('#caseStart');await wait(1000);await move([965,590],[980,312])
  await scene('brief');await snap('letter')
  await click('shelf');await snap('shelf',990);await click('label','check')
  assert.match(await status(),/не хватает/)
  await click('shelf');await enter(0,true)
  await click('kit-lamp','kit-normal','kit-park')
  await snap('first');await fit('1920')
  await move(await tool('loupe'),await local(0,-26,3))
  check(!(await stored()).seen.length,'pickup is not evidence')
  await click('focus');await snap('glass-front')
  await click('kit-lamp','kit-low','flip')
  await snap('glass-back',1100)
  assert.equal(await p.getAttribute('.specimen','data-face'),'back')
  await click('kit-power');await snap('glass-cold')
  await click('kit-power','kit-park','overview')
  await move(await tool('loupe'),await local(0,197,-24))
  await click('tilt')
  await move(await local(0,0,0),await local(0,11,-7))
  await wait(980);await click('tilt','overview')
  await record(0)
  await enter(1)
  check(await p.getAttribute('.specimen','data-face')==='back','reverse retained')
  await click('pick1','focus')
  for(let n=0;n<6&&!(await stored()).cleaned;n++)await move(await local(1,-185,-74+n*34),await local(1,182,-71+n*34))
  check((await stored()).cleaned,'dust cleared by hand')
  await click('kit-loupe');await move(await tool('loupe'),await local(1,-56,70));await snap('glass-inventory')
  await move(await tool('loupe'),await local(1,-304,147))
  await click('overview')
  await move(await local(0),await center(act('line1')))
  assert.match(await status(),/круга/)
  await move(await local(0),await center(act('line2')))
  assert.equal((await stored()).answers[0],1)
  await click('light');check((await stored()).pieces.at(-1).light,'translucency')
  await click('light','tidy');await wait(650)
  await record(1)
  await enter(2)
  await click('pick2','focus')
  await move(await local(2,135,80),await local(2,-115,75))
  assert.match(await p.innerText('.mFront'),/244/)
  await click('kit-loupe');await move(await tool('loupe'),await local(2,-9,-3))
  await snap('glass-book')
  await move(await tool('loupe'),await local(2,-290,52))
  await click('next')
  check(!(await stored()).seen.includes(2),'observation requires comparison')
  await click('pick6','focus','measureA','kit-ruler','kit-a')
  await snap('measure-a')
  await click('kit-b')
  await snap('measure-b')
  const verifyMeasure=async(i)=>{
    const start=await local('ruler',-180,-26),stop=await local('ruler',-180+(i?292.8:312),-26)
    const a=await local(6,-148,i?25:-141),z=await local(6,i?144.8:164,i?25:-141)
    for(const [u,v] of [[start,a],[stop,z]])assert(Math.hypot(u[0]-v[0],u[1]-v[1])<.01)
    const r=await p.locator('.tRuler svg text').count();assert(r>=16)
  }
  await verifyMeasure(1)
  await p.mouse.move(...await local(6));await p.mouse.wheel(0,-100);await wait(340)
  await verifyMeasure(1)
  // Rotate by the actual paper corner, then swing the free end of the ruler.
  await click('kit-park','overview')
  const spin=await center(piece(6)+' .dSpin'),c=await local(6)
  await move(spin,[spin[0]+24,spin[1]+57])
  const angle=(await stored()).pieces.at(-1).angle
  check(Math.abs(angle)>8&&Math.abs(angle)<50,'free rotation of survey')
  await click('focus','kit-ruler','kit-a')
  const former=(await stored()).kit.positions.ruler.angle
  const before=await local('ruler',-180,-26)
  await move(await local('ruler',171,0),await local('ruler',115,93))
  const after=await local('ruler',-180,-26)
  check((await stored()).kit.positions.ruler.angle!==former&&Math.hypot(before[0]-after[0],before[1]-after[1])<.15,'pivot at zero')
  await click('kit-b');await verifyMeasure(1)
  await click('kit-pencil')
  await line(6,[[-143,21],[-90,24],[0,20],[134,22]])
  const stroke=(await stored()).kit.marks.at(-1)
  check(stroke.sheet===6&&stroke.pts.length>10&&stroke.pts.every((v,i)=>!(i%2)||Math.abs(v-25)<.11),'edge snap after rotation')
  await line(6,[[-146,80],[-114,81],[-73,82],[15,83],[53,83],[89,83]],true)
  await snap('pencil-on')
  await p.mouse.up();await click('kit-erase')
  await line(6,[[-39,95],[-35,72]],true);await snap('eraser');await p.mouse.up()
  check((await stored()).kit.marks.at(-1).erase,'partial erase')
  await key('Control+z')
  check(!(await stored()).kit.marks.at(-1).erase,'undo erase')
  await click('kit-draw')
  await line(6,[[-151,8],[-142,11],[-131,-2]])
  await click('kit-park','kit-loupe');await move(await tool('loupe'),await local(6,140,26))
  await snap('combined')
  await move(await tool('loupe'),await local(6,-172,-116))
  await click('kit-park','overview','kit-ruler','kit-park')
  await record(2)
  await enter(3)
  await click('tidy','pick5')
  await move(await local(5),await local(3))
  assert.equal(await p.locator('.mPin').count(),0)
  await click('rotate')
  assert.equal(await p.locator('.mPin').count(),3)
  await click('pin2','focus','kit-pencil')
  const loop=[[-72,-48],[-72,46],[-70,89],[-3,90],[-5,29],[-8,-53],[-73,-48]]
  await line(5,loop)
  await line(5,[[19,90],[31,103],[61,64]])
  await click('kit-park','kit-loupe')
  await move(await tool('loupe'),await local(5,-69,44))
  await snap('glass-trace')
  const marks=(await stored()).kit.marks
  await move(await tool('loupe'),await local(5,-300,106))
  await click('kit-park','overview')
  await move(await local(5,-78,0),await local(5,346,-23))
  assert.equal(await p.locator('.mPin').count(),0)
  await click('beside','pick3');await snap('trace-away')
  await click('pick5','center')
  assert.equal(await p.locator('.mPin').count(),3)
  await snap('trace-return')
  assert.deepEqual((await stored()).kit.marks,marks)
  await click('turn','undo')
  assert.equal(await p.locator('.mPin').count(),3)
  await record(3)
  await enter(4)
  check(await p.locator('.dItem').count()===7,'five folders + two additional drawings')
  await click('tidy','pick4','focus')
  const leaves=p.locator('.mArrangement i')
  assert.equal(await leaves.count(),26)
  for(let i=9;i<13;i++){await move(await center(leaves.nth(i)),await center(leaves.first()));await wait(350)}
  assert.equal(await p.inputValue('.mRail input'),'13')
  await snap('bands')
  await click('fabric');await snap('cloth')
  await record(4)
  await click('notebook')
  await p.fill('.mReflection','Что даёт сравнение двух раскладок?')
  await snap('notebook');await click('paper','kit-pencil')
  await line(7,[[-113,-67],[-114,-34],[-32,-32],[-28,-68],[-113,-67]])
  await line(7,[[-106,-59],[-105,-40],[-40,-40],[-39,-61],[-106,-59]])
  await line(7,[[-108,11],[-72,-5],[-31,12],[-108,11]])
  await line(7,[[4,-19],[9,-27],[19,-27],[27,-19],[20,-9],[16,-6],[14,2]])
  await line(7,[[14,9]])
  await snap('own-notes')
  await click('kit-park','tidy','pick0','kit-loupe');await move(await tool('loupe'),await local(0,65,21))
  await click('kit-lamp','kit-normal','kit-park','overview')
  await snap('desk',780)
  const old=await stored()
  await p.reload();await ready();await click('#caseStart');await scene('evidence');await wait(810)
  const saved=await stored()
  assert.deepEqual(saved.kit,old.kit);assert.deepEqual(saved.pieces,old.pieces)
  check(saved.reflection===old.reflection&&saved.contour===0,'reload positions, graphite, light, versions and reflection')
  await click('label','option2','option2','check')
  assert.match(await status(),/противоречие/)
  await click('survey','measureB','label','check')
  assert.match(await status(),/нестыковка/)
  check(!(await stored()).solved,'revisable incorrect location')
  await snap('draft')
  await click('option0','check');await scene('solved');await snap('result')
  await click('source');assert.match(await p.getAttribute('#details a','href'),/alekseeva_2021.pdf/);await key('Escape')
  await p.reload();await ready();await click('#caseStart');await scene('solved')
  await click('reset');await p.click('#panel [data-close]');await scene('solved')
  await p.evaluate(()=>localStorage.setItem('gorgippia.album.v1','{"sentinel":true}'))
  await click('reset');await p.click('[data-new-case]');await scene('seal')
  const reset=await stored()
  check(!reset.seen.length&&!reset.kit.marks.length&&!reset.pieces.length&&reset.contour===-1&&reset.kit.lamp.on&&reset.reflection==='','new case')
  check(await p.evaluate(()=>JSON.parse(localStorage.getItem('gorgippia.album.v1')).sentinel),'album isolated')
  await click('#home');await wait(830);await p.mouse.click(1040,338);await scene('folder')
  await key('Escape');await scene('shelf');await key('5');await scene('folder')
  await click('#menu');await p.click('[data-archive]')
  await p.waitForSelector('[data-research=envelope]:not([data-mystery])')
  await p.click('[data-do=unseal]');await p.waitForSelector('[data-research=letter]')
  await p.click('[data-do=shelf]');await p.click('[data-do=box2]');await p.click('[data-do=task]')
  await p.waitForSelector('[data-research=time]')
  report.previousArchive=true;await p.close()
}
try{
  const modes={mouse:desktop,touch,legacy,study}
  const choice=process.argv[2]?.slice(2)
  if(choice)await modes[choice]()
  else for(const mode of Object.values(modes))await mode()
  assert.deepEqual(report.errors,[])
  report.ok=true
}finally{
  writeFileSync(qa+(process.argv[2]?.slice(2)||'tools')+'.json',JSON.stringify(report,null,2))
  if(report.errors.length)console.error(report.errors)
  if(!report.ok&&p&&!p.isClosed())await p.screenshot({path:qa+'failure.jpg'})
  await b.close()
}
async function touch(){
  await load(true)
  await click('#caseStart','unseal','shelf');await enter(4)
  await click('fabric','bands')
  for(let n=9;n<13;n++){await p.locator('.mArrangement i').nth(n).tap();await wait(300)}
  await record(4)
  await enter(3)
  await resize(320,568);await click('pick5','hint','hint')
  await fit('320x568 hint');await snap('phone-small')
  await resize(390,844);await click('center','rotate','kit-pencil')
  await fit('390x844 pencil')
  await move(await local(5,-72,-23),await local(5,-70,70))
  const s=await stored()
  check(s.kit.marks.at(-1)?.sheet===5,'touch tracing')
  await move(await local(5,-64,10),await local(5,-64,53),4,false)
  assert.deepEqual((await stored()).kit.marks,s.kit.marks)
  await click('kit-erase')
  await move(await local(5,-78,9),await local(5,-62,9))
  check((await stored()).kit.marks.at(-1).erase,'touch eraser')
  await click('kit-undo','kit-park','kit-loupe')
  const [x,y]=await tool('loupe')
  await move([x,y],[x-36,y+42])
  const pos=await tool('loupe')
  check(pos[1]<y+14,'finger below optical centre')
  await snap('phone-map')
  await click('kit-park','pin0');await record(3)
  await enter(1);await clearBrush()
  await click('line2');await record(1)
  await enter(2);await click('next','next','pick6','kit-ruler','kit-b')
  await fit('390x844 ruler')
  await snap('phone-survey')
  await click('kit-pencil')
  await move(await local(6,-131,21),await local(6,123,20))
  const trace=(await stored()).kit.marks.at(-1)
  check(trace.sheet===6&&trace.pts.every((v,i)=>!(i%2)||Math.abs(v-25)<.2),'touch pencil and ruler')
  await click('kit-park','measureB')
  await resize(844,390);await click('pick6','kit-ruler','kit-b')
  await fit('844x390 ruler')
  await snap('phone-wide')
  await click('kit-park')
  await record(2)
  await resize(390,844)
  await enter(0)
  await click('kit-lamp','kit-low','kit-park','flip','zoom')
  await wait(670)
  await snap('phone-gold')
  await click('kit-park')
  await record(0)
  await click('overview')
  const w=(await plane()).width
  await gesture('touchStart',[[157,304],[234,304]])
  await gesture('touchMove',[[102,304],[285,304]])
  await gesture('touchEnd',[]);await wait(450)
  check((await plane()).width>1.8*w,'pinch two fingers')
  await click('overview','pick2','prev','beside','pick5')
  await snap('phone-pair')
  await click('label','option2','option2','check');await scene('solved')
  assert.deepEqual((await stored()).seen,[4,3,1,2,0])
  report.touch=true
  await p.close()
}
async function legacy(){
  await load(false,()=>{
    localStorage.setItem('gorgippia.leaf.v1',JSON.stringify({began:true,seen:[2],answers:[-1,2,-1,-1],page:2,pieces:[{id:2,x:802,y:370,angle:17,light:true}]}))
  })
  await click('#caseStart');await scene('evidence');await wait(500)
  const data=await stored(),piece=data.pieces.find(v=>v.id===2)
  check(piece.x===802&&piece.y===370&&piece.angle===17&&piece.light&&data.pieces.some(v=>v.id===6)&&data.seen[0]===2&&data.answers[1]===2,'v1 migration')
  await fit('1366x768')
  await key('g');const before=await tool('loupe');await key('ArrowRight')
  check((await tool('loupe'))[0]>before[0],'keyboard loupe')
  await key('Escape');await key('l');await key('ArrowRight')
  check((await stored()).kit.lamp.tilt>0,'keyboard light')
  await key('t');await key('r');await key('ArrowDown');await key('Escape')
  await key('n');await key('p');await key('Shift+ArrowLeft');await key('Shift+ArrowLeft')
  check((await stored()).kit.marks.at(-1).sheet===7,'keyboard graphite')
  await key('e');await key('Shift+ArrowDown')
  check((await stored()).kit.marks.at(-1).erase,'keyboard eraser')
  await key('Control+z')
  await key('Escape');await click('pick6','kit-ruler','kit-b')
  await fit('1366 controls')
  await move(await local('ruler'),await local('ruler',-23,54))
  await snap('laptop')
  await p.close()
  await load(false,()=>{
    Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}})
    Object.defineProperty(navigator,'hardwareConcurrency',{value:4})
  })
  await click('#caseStart','unseal','shelf');await enter(0)
  await click('flip');await wait(360)
  await click('kit-lamp','kit-low','kit-park','notebook')
  assert.match(await p.innerText('.mNotebook'),/до закрытия/)
  await click('evidence');await scene('evidence');await wait(520)
  check((await p.getAttribute('.specimen','data-face'))==='back','session only / four logical processors (emulated)')
  await snap('compact');await p.close()
}
async function study(){
  await load()
  await click('#caseStart','unseal','shelf');await enter(0)
  assert(await act('beside').isDisabled())
  const [u,v]=await center('.tAim')
  await move([u,v],[u+126,v+42])
  const lamp=(await stored()).kit.lamp
  check(lamp.tilt>.29&&lamp.yaw<-.09,'table hood follows pointer in both axes')
  await p.click('.tSwitch')
  await wait(480)
  assert.equal((await stored()).kit.lamp.on,false)
  await p.reload();await ready();await click('#caseStart');await scene('evidence');await wait(850)
  assert.deepEqual((await stored()).kit.lamp,{...lamp,on:false})
  check(await p.locator('.mDesk.tCold .tSwitch.off').count()===1,'switch persists when returning to the desk')
  await p.click('.tSwitch');await click('kit-normal','kit-park','kit-pencil')
  await line(0,[[-42,40],[52,42]])
  check(!(await stored()).kit.marks.length,'specimen protected from graphite')
  await click('kit-park','kit-notes')
  check(await act('beside').isEnabled(),'compare after inserting an empty sheet')
  await click('beside','pick0','overview','kit-ruler','kit-park','kit-loupe','kit-park')
  for(const i of [2,1,4,3]){await click('shelf');await enter(i)}
  await click('tidy','pick0','kit-loupe')
  await move(await tool('loupe'),await local(0,57,-15))
  await click('kit-lamp','kit-normal','kit-park','overview')
  await wait(2950)
  check(!(await stored()).seen.length,'five folders open, no automatic discoveries')
  await snap('unmarked')
  await click('pick7','focus','kit-ruler')
  await move(await tool('ruler'),await local(7,0,85))
  await click('kit-pencil')
  const drawing=[
    [[-128,54],[-96,58],[-33,62],[12,56],[88,57],[133,58]],
    [[-118,9],[-106,-18],[-90,-35],[-66,-43],[-45,-42],[-21,-51],[-31,-29],[-36,-9],[-51,7],[-70,15],[-94,16],[-118,9]],
    [[-130,17],[-103,5],[-74,-9],[-45,-29],[-22,-51]],
    [[-87,-2],[-84,-24],[-75,-40]],[[-60,-18],[-53,-35],[-46,-41]],
    [[-87,-3],[-69,2],[-51,4]],[[-60,-19],[-52,-15],[-35,-15]],
    [[-83,-68],[-81,-60],[-76,-54],[-73,-43],[-72,-20],[-78,0],[-74,32]],
    [[29,-20],[46,-31],[57,-31],[68,-28],[80,-35],[96,-30],[105,-17],[96,-5],[83,1],[69,10],[51,6],[32,-2],[29,-20]],
    [[29,-20],[58,-14],[76,-16],[94,-26]]
  ]
  for(const path of drawing)await line(7,path)
  await line(7,[[58,-14],[64,-1],[69,10]],true)
  await snap('sketch');await p.mouse.up()
  await click('kit-erase')
  await line(7,[[-74,34],[-76,15],[-78,-1],[-72,-27]],true)
  await snap('rub');await p.mouse.up()
  await key('Control+z')
  await click('kit-park','kit-loupe')
  await move(await tool('loupe'),await local(7,-68,-10))
  await click('kit-pencil')
  await line(7,[[46,48],[60,56],[92,57],[117,60]],true)
  await snap('fieldwork');await p.mouse.up()
  await p.close()
  // The lens uses a closed shadow root. Record the test handle without
  // changing focus, paints, transforms, clipping or the product's DOM.
  await load(false,()=>{
    const orig=Element.prototype.attachShadow
    Element.prototype.attachShadow=function(o){
      const tree=orig.call(this,o)
      if(this.classList.contains('tGlass'))window.glassTest=tree
      return tree
    }
  },1.25)
  await click('#caseStart','unseal','shelf');await enter(2)
  await click('kit-loupe','kit-park','kit-ruler','kit-park','pick6','turn','focus','kit-pencil')
  await line(6,[[-33,-38],[-14,-3],[17,3],[39,38]])
  check((await stored()).kit.marks.at(-1)?.sheet===6,'graphite at DPR 1.25')
  await click('kit-park','kit-loupe')
  const align=async()=>{
    await wait(330)
    const result=await p.evaluate(()=>{
      const body='[data-item="6"] .tGraphite'
      const a=document.querySelector(body),b=window.glassTest.querySelector(body)
      const mid=e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}
      const x=mid(a),y=mid(b),c=mid(document.querySelector('.tGlass'))
      const copy=el=>el.getContext('2d').getImageData(0,0,el.width,el.height).data
      const aa=copy(a),bb=copy(b)
      return {dpr:devicePixelRatio,error:Math.hypot(y[0]-c[0]-2.08*(x[0]-c[0]),y[1]-c[1]-2.08*(x[1]-c[1])),
        nonempty:aa.some(v=>v),equal:aa.length===bb.length&&aa.every((v,i)=>v===bb[i])}
    })
    check(result.nonempty&&result.equal&&result.error<.1&&result.dpr===1.25,'lens alignment and graphite '+JSON.stringify(result))
  }
  await align()
  const origin=await tool('loupe')
  await move(origin,[origin[0]+37,origin[1]-43]);await align()
  await p.mouse.wheel(0,-118);await align()
  await resize(1148,690);await align()
  await p.close()
}
