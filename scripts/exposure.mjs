// Repeat the same camera movement for the two local builds, without another browser task.
import {chromium} from 'playwright'
import {existsSync,statSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const report=[]
const native=process.argv.includes('--still')
try{
  const old='archive/before-lamp/demo-3d'
  // Balanced order at each size. Two series in Full HD for the still test.
  const current='demo-3d'
  const queue=[1366,1920,...(native?[1920]:[])].flatMap((width,i)=>
    (i===1?[current,old,old,current]:[old,current,current,old]).map(dir=>[width,dir]))
  for(const [width,dir] of queue){
    const height=width===1366?768:1080
    const p=await b.newPage({offline:true,viewport:{width,height},deviceScaleFactor:1})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message.slice(0,320)))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
    await p.addInitScript(()=>{
      let dirty=false
      const clear=WebGL2RenderingContext.prototype.clear
      WebGL2RenderingContext.prototype.clear=function(...args){
        if(this.canvas.id==='world')dirty=true
        return clear.apply(this,args)
      }
      window.times=[]
      window.surfaces={}
      const copy=WebGL2RenderingContext.prototype.copyTexSubImage2D
      WebGL2RenderingContext.prototype.copyTexSubImage2D=function(...args){
        if(this.canvas.id==='world'){
          const key=args[6]+'x'+args[7]
          window.lastSize=key
          window.surfaces[key]=(window.surfaces[key]||0)+1
        }
        return copy.apply(this,args)
      }
      const frame=t=>{
        if(!window.ready&&document.querySelector('#start:enabled'))window.ready=performance.now()
        if(dirty)window.times.push(t)
        dirty=false
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    await p.goto(pathToFileURL('output/'+dir+'/Проявление.html').href)
    await p.waitForSelector('#start:enabled')
    await p.waitForSelector('#explore:visible')
    await p.waitForFunction(()=>window.ready)
    const loading=await p.evaluate(()=>window.ready)
    const bytes=statSync('output/'+dir+'/Проявление.html').size
    await p.click('#explore')
    await p.waitForTimeout(720)
    if(native){
      await p.waitForTimeout(720)
      await p.evaluate(()=>{window.times=[];window.surfaces={}})
      await p.waitForTimeout(3500)
      const {times,surfaces}=await p.evaluate(()=>({times:window.times,surfaces:window.surfaces}))
      if(errors.length)throw Error(errors.join())
      if(times.length<2||Object.keys(surfaces).join()!==width+'x'+height)throw Error('Missing native frames')
      const seconds=(times.at(-1)-times[0])/1000
      const row={dir,width,height,bytes,loading,surfaces,frames:times.length,seconds,fps:(times.length-1)/seconds}
      report.push(row)
      console.log(JSON.stringify(row))
      await p.close()
      continue
    }
    const sweeps=[]
    await p.evaluate(()=>window.surfaces={})
    for(let i=0;i<3;i++){
      await p.evaluate(()=>window.times=[])
      for(const [a,d] of [[1080,330],[330,1080]]){
        await p.mouse.move(a*width/1366,310*height/768)
        await p.mouse.down()
        await p.mouse.move(d*width/1366,342*height/768,{steps:23})
        await p.mouse.up()
        await p.waitForTimeout(500)
      }
      const series=await p.evaluate(()=>window.times)
      const seconds=(series.at(-1)-series[0])/1000
      sweeps.push({frames:series.length,seconds,fps:(series.length-1)/seconds})
    }
    const passes=await p.evaluate(()=>window.surfaces)
    await p.waitForTimeout(1250)
    const settled=await p.evaluate(()=>window.lastSize)
    if(settled!==width+'x'+height)throw Error('Final resolution '+settled)
    await p.click('#resetView')
    await p.waitForTimeout(1450)
    await p.evaluate(()=>window.times=[])
    await p.waitForTimeout(1800)
    const still=await p.evaluate(()=>window.times)
    const stillFPS=(still.length-1)*1000/(still.at(-1)-still[0])
    if(errors.length)throw Error(errors.join())
    const row={dir,width,height,bytes,loading,passes,settled,stillFPS,sweeps,median:sweeps.map(s=>s.fps).sort((a,b)=>a-b)[1]}
    report.push(row)
    console.log(JSON.stringify(row))
    if(dir==='demo-3d'&&width===1920){
      await p.addStyleTag({content:'#stage>:not(#world){display:none!important}'})
      await p.waitForTimeout(300)
      await p.screenshot({path:'output/demo-3d/Кабинет.png',timeout:20000})
    }
    await p.close()
  }
  mkdirSync('.qa/check3d',{recursive:true})
  writeFileSync(native?'.qa/check3d/still.json':'.qa/check3d/motion.json',JSON.stringify(report,null,2))
}finally{await b.close()}
