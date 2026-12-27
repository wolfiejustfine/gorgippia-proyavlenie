// Short alternating windows on two preloaded file:// builds. The existing
// menu suspends rendering. Assert the parked page submits no GL frames.
// No clock overrides or changes to resolution, camera math or quality settings.
import {chromium} from 'playwright'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const report=[]
const delay=(p,t)=>p.waitForTimeout(t)
async function park(p){
  await p.click('#menu')
  await p.waitForSelector('#panel[open]')
  await delay(p,160)
}
async function load(width,height,dir){
  const p=await browser.newPage({offline:true,viewport:{width,height},deviceScaleFactor:1})
  await p.addInitScript(()=>{
    window.framesDrawn=[]
    const copy=WebGL2RenderingContext.prototype.copyTexSubImage2D
    WebGL2RenderingContext.prototype.copyTexSubImage2D=function(...args){
      if(this.canvas.id==='world')window.framesDrawn.push([performance.now(),args[6]+'x'+args[7]])
      return copy.apply(this,args)
    }
  })
  await p.goto(pathToFileURL('output/'+dir+'/Проявление.html').href)
  await p.click('#explore')
  await delay(p,1150)
  await park(p)
  return p
}
const count=p=>p.evaluate(()=>window.framesDrawn.length)
function result(samples){
  const buffers={}
  for(const [,size] of samples)buffers[size]=(buffers[size]||0)+1
  const frames=samples.length
  assert(frames>2)
  const seconds=(samples.at(-1)[0]-samples[0][0])/1000
  return {frames,seconds,fps:(frames-1)/seconds,buffers}
}
async function collect(p,action){
  await p.evaluate(()=>window.framesDrawn=[])
  await action()
  return result(await p.evaluate(()=>window.framesDrawn))
}
try{
  for(const [width,height] of [[1366,768],[1920,1080]]){
    const pages=[]
    for(const dir of ['archive/before-lamp/demo-3d','demo-3d'])pages.push(await load(width,height,dir))
    for(const version of [0,1,1,0,1,0,0,1]){
      const p=pages[version],other=pages[1-version]
      const initial=await count(other)
      await p.bringToFront()
      await p.keyboard.press('Escape')
      await p.waitForSelector('#panel',{state:'hidden'})
      await p.keyboard.press('r')
      await delay(p,1020)
      const still=await collect(p,()=>delay(p,1550))
      assert.deepEqual(Object.keys(still.buffers),[width+'x'+height])
      const motion=await collect(p,async()=>{
        for(const [a,d] of [[.79,.24],[.24,.79]]){
          await p.mouse.move(a*width,.4*height);await p.mouse.down()
          await p.mouse.move(d*width,.445*height,{steps:23});await p.mouse.up()
          await delay(p,330)
        }
      })
      const inactiveFrames=(await count(other))-initial
      assert.equal(inactiveFrames,0)
      await park(p)
      const row={width,height,version:version?'current':'previous',still,motion,inactiveFrames}
      console.log(JSON.stringify(row))
      report.push(row)
    }
    for(const p of pages)await p.close()
  }
  mkdirSync('.qa/check3d',{recursive:true})
  writeFileSync('.qa/check3d/paired.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
