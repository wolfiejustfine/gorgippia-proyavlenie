// Independent stress check. No emulated clock. Do not mix with FPS trials.
// Occupy the main thread briefly once per frame to trigger the adaptive pass
// even on a fast GPU, then let the camera settle and check the real GL buffer.
import {chromium} from 'playwright'
import {existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const report=[]
try{
  for(const [width,height] of [[1366,768],[1920,1080]]){
    const p=await b.newPage({offline:true,viewport:{width,height},deviceScaleFactor:1})
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    await p.addInitScript(()=>{
      window.buffers=[]
      const real=WebGL2RenderingContext.prototype.copyTexSubImage2D
      WebGL2RenderingContext.prototype.copyTexSubImage2D=function(...args){
        if(this.canvas.id==='world'){
          const size=this.drawingBufferWidth+'x'+this.drawingBufferHeight
          if(size!==args[6]+'x'+args[7])throw Error('Incorrect framebuffer copy')
          if(window.buffers.at(-1)?.size!==size)window.buffers.push({time:performance.now(),size})
        }
        return real.apply(this,args)
      }
    })
    await p.goto(pathToFileURL('output/demo-3d/Проявление.html').href)
    await p.click('#explore')
    await p.waitForTimeout(1200)
    const native=width+'x'+height
    await p.mouse.move(width*.81,height*.36)
    await p.mouse.down()
    await p.evaluate(()=>{
      window.buffers=[]
      const until=performance.now()+2400
      function load(){
        if(performance.now()>until||window.done)return
        const end=performance.now()+40
        while(performance.now()<end){}
        requestAnimationFrame(load)
      }
      requestAnimationFrame(load)
    })
    await p.mouse.move(width*.20,height*.40,{steps:32})
    await p.mouse.up()
    const released=await p.evaluate(()=>{window.done=true;return performance.now()})
    await p.waitForTimeout(2100)
    const row=await p.evaluate(()=>({buffers:window.buffers,bufferEnd:document.querySelector('#world').width+'x'+document.querySelector('#world').height}))
    assert.equal(row.bufferEnd,native)
    assert.equal(row.buffers.at(-1).size,native)
    assert(row.buffers.some(o=>o.size!==native))
    assert.deepEqual(errors,[])
    report.push({width,height,loadMs:40,released,...row})
    await p.close()
  }
  mkdirSync('.qa/check3d',{recursive:true})
  writeFileSync('.qa/check3d/buffer.json',JSON.stringify(report,null,2))
  console.log(JSON.stringify(report))
}finally{await b.close()}

