// Deterministic offscreen export of the actual standalone show. No changes to the playable edition.
import {chromium} from 'playwright'
import {writeFileSync,mkdirSync,readFileSync,existsSync,mkdtempSync,statSync,renameSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
const file=resolve('output/director/Проявление.html')
const input=createHash('sha256').update(readFileSync(file)).digest('hex')
const score=JSON.parse(readFileSync('src/director/score.json','utf8'))
const qa='.qa/movie',fps=30,frames=fps*score.duration,count=(n)=>String(n).padStart(5,'0')
const key=qa+'/export.json',resume=process.argv.includes('--resume')
mkdirSync(qa,{recursive:true})
const settings={input,fps,frames,width:1920,height:1080,quality:93}
let cache
if(resume){
  const cfg=JSON.parse(readFileSync(key,'utf8'))
  for(const [k,v] of Object.entries(settings))assert.equal(cfg[k],v)
  cache=cfg.cache
}else{
  cache=mkdtempSync(join(tmpdir(),'proyavlenie-frames-'))
  writeFileSync(key,JSON.stringify({...settings,cache},null,2))
}
const output=n=>join(cache,count(n)+'.jpg')
const run=async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu','--use-angle=d3d11','--force-color-profile=srgb','--mute-audio']})
  try{
    const p=await browser.newPage({offline:true,viewport:{width:settings.width,height:settings.height},deviceScaleFactor:1,reducedMotion:'no-preference'})
    const cdp=await p.context().newCDPSession(p)
    const problems=[]
    p.on('pageerror',err=>problems.push(err.message.slice(0,200)))
    p.on('request',req=>{if(/^https?:/.test(req.url()))problems.push(req.url().slice(0,120))})
    await p.addInitScript(()=>{
      let time=10000,callback
      performance.now=()=>time
      window.requestAnimationFrame=fn=>{callback=fn;return 5}
      // The soundtrack is scheduled separately on an OfflineAudioContext.
      AudioContext.prototype.resume=async()=>{}
      window.paintMovie=async t=>{
        time=10000+t*1000+.0001
        const stage=document.querySelector('#stage'),prev=stage.dataset.take
        callback(time)
        const id=stage.dataset.take
        if(id==='morning'&&!document.querySelector('#movieTitle')){
          document.querySelector('#dmChapter').innerHTML='<small>АНАПА &nbsp; / &nbsp; 1977 — 2027</small>Проявление<span id="movieTitle">50 лет Горгиппии</span>'
        }
        if(prev!==id||t===0){
          await document.fonts.ready
          await Promise.all([...document.images].filter(el=>el.currentSrc&&!el.complete).map(el=>el.decode().catch(()=>{})))
        }
        return [id,document.querySelector('#dmText').textContent,document.querySelector('.dmFinder b')?.textContent]
      }
    })
    await p.goto(pathToFileURL(file).href,{waitUntil:'domcontentloaded'})
    await p.waitForFunction(()=>!!document.querySelector('#dmGo'),null,{timeout:60000,polling:50})
    console.log(await p.evaluate(async()=>{
      await document.fonts.ready
      const style=document.createElement('style')
      style.textContent='#dmControls{display:none!important} #movieTitle{display:block;color:#ffebc1;font:500 .51em/1.1 var(--serif);margin:.29em 0 0 .048em;letter-spacing:.01em}'
      document.head.append(style)
      const gl=document.querySelector('canvas').getContext('webgl2')
      document.querySelector('#dmGo').click()
      return [innerWidth,innerHeight,gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)]
    }))
    const start=Date.now(),changes=[],lines=new Set()
    let last='',bytes=0,rendered=0
    const skipTo=resume?Array.from({length:frames},(_,n)=>n).find(i=>!existsSync(output(i))||statSync(output(i)).size<2000)??frames:0
    // Re-enter from the beginning of the chapter when resuming an interrupted job.
    let first=score.chapters.filter(([t])=>t*fps<=skipTo).at(-1)[0]*fps
    if(skipTo===frames)return
    for(let i=first;i<frames;i++){
      const t=i/fps
      const expected=score.shots.findLast(row=>row[0]<=t)[2]
      const [id,text,k]=await p.evaluate(t=>window.paintMovie(t),t)
      assert.equal(id,expected,'Plan '+t)
      const caption=score.voice.find(([a,b])=>a<=t&&t<b)
      assert.equal(text,t>=343&&t<353?'':caption?.[2]||'','Caption '+t)
      if(t>=336&&t<339)assert.equal(k,String(339-Math.floor(t)))
      if(text)lines.add(text)
      if(problems.length)throw Error(problems.join(', '))
      if(last!==id){changes.push([i,id]);last=id}
      if(i<skipTo)continue
      const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:settings.quality,optimizeForSpeed:true})
      const frame=Buffer.from(data,'base64')
      assert(frame.length>=2000&&frame.readUInt16BE(0)===0xffd8&&frame.readUInt16BE(frame.length-2)===0xffd9,'JPEG '+i)
      const path=output(i)
      writeFileSync(path+'.writing',frame);renameSync(path+'.writing',path)
      bytes+=frame.length;rendered++
      if(i%150===0||i===frames-1){
        const info={time:new Date().toISOString(),frame:i,sec:t,id,fps:+(1000*rendered/(Date.now()-start)).toFixed(2),bytes,changes,lines:lines.size,problems}
        writeFileSync(qa+'/progress.json',JSON.stringify(info))
        if(i%600===0||i===frames-1)console.log(i,t,id,info.fps+' fps')
      }
    }
    if(!first){assert.equal(changes.length,score.shots.length);assert.equal(lines.size,score.voice.length-2)}
    writeFileSync(qa+'/picture.json',JSON.stringify({...settings,first,skipTo,changes,problems,subtitles:lines.size,bytes},null,2))
  }finally{await browser.close()}
}
await run()

