// Compare the actual offline builds on the same display and Chrome profile
// configuration. Count animation frames and actual WebGL redraws separately.
import {chromium} from 'playwright'
import {statSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const warm=process.argv.includes('--warm')
const report={browser:b.version(),errors:[],runs:[],warm}
const path='.qa/check-tools/'
mkdirSync(path,{recursive:true})
async function run(version,width,height,pass){
  const file='output/'+version+'/Проявление.html'
  const p=await b.newPage({offline:true,viewport:{width,height},deviceScaleFactor:1})
  const wait=ms=>p.waitForTimeout(ms)
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,200)))
  p.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push('HTTP access')})
  await p.addInitScript(()=>{
    const record=window.bench={seq:[],webgl:[],drawn:false}
    const clear=WebGL2RenderingContext.prototype.clear
    WebGL2RenderingContext.prototype.clear=function(...args){
      if(this.canvas.id==='world')record.drawn=true
      return clear.apply(this,args)
    }
    function sample(t){
      if(!record.start&&document.querySelector('#caseStart:enabled'))record.start=performance.now()
      record.seq.push(t)
      if(record.drawn)record.webgl.push(t)
      record.drawn=false
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  // Same selected paper and camera overview, via a v1 save in the private test context.
  await p.addInitScript(()=>localStorage.setItem('gorgippia.leaf.v1',JSON.stringify({
    began:true,pieces:[{id:2,x:1080,y:241,angle:3},{id:4,x:310,y:605,angle:-5},{id:3,x:660,y:455,angle:-2},{id:5,x:1080,y:630,angle:-90},{id:1,x:641,y:224,angle:-4}],
    kit:{started:true,positions:{loupe:{x:1090,y:313,angle:0},pencil:{x:1410,y:760,angle:0},ruler:{x:722,y:811,angle:0}}}
  })))
  await p.goto(pathToFileURL(file).href)
  await p.waitForSelector('#caseStart:enabled',{timeout:40000});await wait(850)
  const metrics={version,width,height,pass,bytes:statSync(file).size,...await p.evaluate(()=>{
    const gl=document.querySelector('#world').getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info')
    return {start:window.bench.start,gpu:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'undisclosed',
      buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
  })}
  async function measure(action){
    await p.evaluate(()=>{window.bench.seq=[];window.bench.webgl=[]})
    await action()
    return p.evaluate(()=>{
      const {seq,webgl}=window.bench,dt=seq.at(-1)-seq[0]
      const sorted=seq.slice(1).map((t,i)=>t-seq[i]).sort((a,b)=>a-b)
      return {ms:Math.round(dt),frames:seq.length,webgl:webgl.length,raf:+(1000*(seq.length-1)/dt).toFixed(2),
        worldFPS:webgl.length>1?+(1000*(webgl.length-1)/(webgl.at(-1)-webgl[0])).toFixed(2):0,
        p95ms:+sorted[Math.floor(sorted.length*.95)].toFixed(2)}
    })
  }
  async function sweep([x,y],dx,dy){
    await p.mouse.move(x,y);await p.mouse.down()
    const initial=performance.now()
    while(performance.now()-initial<2300){
      const t=(performance.now()-initial)*Math.PI/1150
      await p.mouse.move(x+dx*Math.sin(t),y+dy*(1-Math.cos(t)))
      await wait(6)
    }
    await p.mouse.up()
  }
  await p.click('#explore');await wait(780)
  const swing=()=>sweep([width*.72,height*.44],width*.12,height*.035)
  if(warm){
    await swing();await wait(600)
    metrics.turns=[]
    for(let i=0;i<3;i++){await p.click('#resetView');await wait(780);metrics.turns.push(await measure(swing))}
  }
  metrics.room=await measure(swing)
  await wait(800)
  metrics.rest=await measure(()=>wait(1800))
  await p.click('#leave');await wait(720)
  await p.click('#caseStart');await p.waitForSelector('.dPlane');await wait(1200)
  async function center(selector){
    const r=await p.locator(selector).boundingBox()
    return [r.x+r.width/2,r.y+r.height/2]
  }
  async function travel(selector){
    const origin=await center(selector)
    await p.mouse.move(...origin);await p.mouse.down()
    await p.mouse.move(origin[0]+63,origin[1]+35,{steps:5})
    await wait(100)
    const end=await center(selector)
    await p.mouse.move(...origin,{steps:5});await p.mouse.up()
    await wait(350)
    const delta=Math.hypot(end[0]-origin[0],end[1]-origin[1])
    assert(delta>52,selector+' did not follow pointer '+delta+' at '+origin+' in '+version)
    return +delta.toFixed(2)
  }
  const gripSelector='[data-item="1"] .dGrip'
  if(warm)metrics.paperTravel=await travel(gripSelector)
  const grip=await center(gripSelector)
  metrics.paper=await measure(()=>sweep(grip,width*.075,height*.067))
  await wait(480)
  if(version==='tools'){
    if(warm)metrics.lensTravel=await travel('.tLoupe')
    const a=await center('.tLoupe')
    metrics.lens=await measure(()=>sweep(a,width*.072,height*.04))
    await wait(550)
  }
  metrics.deskIdle=await measure(()=>wait(1100))
  assert.equal(metrics.deskIdle.webgl,0)
  await p.close()
  report.runs.push(metrics)
  console.log(version,width,pass,metrics.room.worldFPS,metrics.paper.raf,metrics.lens?.raf)
}
try{
  for(const [w,h] of (warm?[[1366,768]]:[[1366,768],[1920,1080]])){
    for(let i=0;i<2;i++)for(const v of i?['tools','desk']:['desk','tools'])await run(v,w,h,i+1)
  }
  assert.deepEqual(report.errors,[]);report.ok=true
}finally{
  writeFileSync(path+(warm?'warm':'speed')+'.json',JSON.stringify(report,null,2))
  await b.close()
}
