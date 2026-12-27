// End-to-end smoke tests for the standalone file. No network, no mock clock.
import {chromium} from 'playwright'
import {statSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const version=process.argv.includes('--tools')?'tools':process.argv.includes('--desk')?'desk':process.argv.includes('--mystery')?'mystery':'cabinet'
const file='output/'+version+'/Проявление.html',url=pathToFileURL(file).href
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const auto=process.argv.includes('--auto')
const dest='.qa/check-'+version+'/'
mkdirSync(dest,{recursive:true})
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const report={browser:b.version(),bytes:statSync(file).size,errors:[]}
const snapshot=async(p,id)=>p.screenshot({path:dest+id+'.jpg',quality:92,timeout:10000})
async function load(options={},suffix=''){
  const p=await b.newPage({offline:true,viewport:{width:1366,height:768},...options})
  p.setDefaultTimeout(7500)
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,320)))
  p.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push('External request '+r.url().slice(0,100))})
  p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,260))})
  await p.addInitScript(()=>{
    window.telemetry={audio:[],scenes:[],frames:[],count:[],voiceProgress:[]}
    const m=window.telemetry
    const play=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.duration>48&&!this.loop){
        const ctx=this.context,at=ctx.currentTime
        m.audio.push([ctx.state,...args])
        setTimeout(()=>m.voiceProgress.push([ctx.state,ctx.currentTime-at]),600)
      }
      return play.apply(this,args)
    }
    const original=WebGL2RenderingContext.prototype.clear
    let dirty=false
    WebGL2RenderingContext.prototype.clear=function(...args){
      if(this.canvas.id==='world')dirty=true
      return original.apply(this,args)
    }
    function sample(t){
      if(dirty)m.frames.push(t)
      dirty=false
      const start=document.getElementById('start')
      if(start&&!start.disabled&&!m.ready)m.ready=performance.now()
      const s=document.getElementById('stage')?.dataset.scene
      if(s&&s!==m.scenes.at(-1)?.[0])m.scenes.push([s,performance.now()])
      const count=document.getElementById('count')?.textContent
      if(count&&count!==m.count.at(-1))m.count.push(count)
      if(!m.finish&&document.getElementById('pause')?.title==='Повторить')m.finish=performance.now()
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await p.goto(url+suffix)
  await p.waitForFunction(()=>window.telemetry.ready>0,null,{timeout:30000})
  const start=await p.evaluate(()=>window.telemetry.ready)
  console.log('ready',start,options.viewport||'desktop',suffix)
  if(!suffix)assert(await p.isVisible('#explore'))
  return p
}
const stage=(p,scene)=>p.waitForSelector('#stage[data-scene="'+scene+'"]',{state:'attached'})
const inspect=(p,mode)=>p.waitForSelector('#stage[data-inspect="'+mode+'"]',{state:'attached'})
const checkFit=async(p,selector)=>{
  const bad=await p.evaluate(sel=>Array.from(document.querySelectorAll(sel)).filter(e=>{
    const r=e.getBoundingClientRect()
    return r.width&&r.height&&(r.x<0||r.right>innerWidth+1||r.y<0||r.bottom>innerHeight+1)
  }).map(e=>e.id),selector)
  assert.deepEqual(bad,[])
}
const wait=(p,n)=>p.waitForTimeout(n)
const drag=async(p,a,b,c,d)=>{
  await p.mouse.move(a,b);await p.mouse.down();await p.mouse.move(c,d,{steps:10});await p.mouse.up()
}
try{
  const p=await load()
  report.desktop=await p.evaluate(()=>{
    const gl=document.getElementById('world').getContext('webgl2')
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    return {gpu:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),ready:window.telemetry.ready,width:innerWidth,height:innerHeight,dpr:devicePixelRatio}
  })
  if(auto){
    await p.click('#auto')
    await p.waitForFunction(()=>window.telemetry.finish,null,{timeout:103000})
    const t=await p.evaluate(()=>window.telemetry)
    report.auto={seconds:(t.finish-t.scenes[1][1])/1000,scenes:t.scenes.map(s=>s[0]),audio:t.audio,count:t.count,voiceProgress:t.voiceProgress}
    await snapshot(p,'final-auto')
    assert.deepEqual(report.auto.scenes,['home','letter','film','bath','print','back','book','album','group','timer','end'])
    assert.equal(t.audio.length,6);assert.deepEqual(t.count,['3','2','1'])
    assert.equal(t.voiceProgress.length,6)
    assert(t.voiceProgress.every(([state,time])=>state==='running'&&time>0))
    assert(Math.abs(report.auto.seconds-90)<1)
  }else{
    await checkFit(p,'#cover button,header button,#coverFoot button')
    await snapshot(p,'intro')
    const hide=await p.addStyleTag({content:'#stage>:not(#world){display:none!important}'})
    await wait(p,150)
    await p.screenshot({path:dest+'desk.jpg',quality:97})
    await hide.evaluate(el=>el.remove())
    await p.mouse.move(1212,495)
    await p.waitForSelector('#hoverTitle:not([hidden])')
    assert.match(await p.innerText('#hoverTitle'),/ключ/)
    await p.mouse.click(1212,495);await inspect(p,'held')
    await wait(p,2800)
    await snapshot(p,'key')
    await drag(p,610,280,832,423);await p.mouse.wheel(0,-195)
    await wait(p,450);await snapshot(p,'turned')
    await p.keyboard.press('r')
    await p.click('#use');await inspect(p,'case')
    await wait(p,2500);await snapshot(p,'case')
    await p.click('#use');await p.waitForSelector('#panel[open]')
    assert.match(await p.innerText('#panel'),/Байдуков/)
    await p.keyboard.press('Escape');await p.waitForSelector('#panel',{state:'hidden'})
    await p.keyboard.press('Escape');await inspect(p,'home')
    await p.click('#explore');await inspect(p,'room')
    const sample=async(id,fn)=>{
      await p.evaluate(()=>window.telemetry.frames=[])
      await fn()
      const fps=await p.evaluate(()=>{const a=window.telemetry.frames;return [a.length,(a.at(-1)-a[0])/1000,(a.length-1)*1000/(a.at(-1)-a[0])]})
      report.desktop[id]=fps
    }
    await sample('room',async()=>{
      await drag(p,985,295,593,336);await wait(p,1400);await drag(p,330,281,990,287);await wait(p,1500)
    })
    await drag(p,165,340,1045,340);await wait(p,900)
    await snapshot(p,'side')
    await p.click('#resetView');await wait(p,750)
    await drag(p,1060,320,195,320);await wait(p,900);await snapshot(p,'opposite')
    await p.click('#resetView');await wait(p,690)
    await drag(p,665,610,665,80);await wait(p,600);await snapshot(p,'top')
    await p.click('#resetView');await wait(p,850)
    await p.mouse.click(1090,459);await inspect(p,'held');await wait(p,1550)
    await snapshot(p,'loupe')
    await sample('held',async()=>{await drag(p,534,380,774,515);await wait(p,1500);await p.click('#resetView');await wait(p,1400)})
    await p.click('#use');await inspect(p,'film');await wait(p,1550);await snapshot(p,'lens')
    await sample('scan',async()=>{
      await p.mouse.move(560,380);await p.mouse.down()
      await p.mouse.move(247,402,{steps:23});await p.mouse.move(1097,376,{steps:56})
      await p.mouse.move(818,369,{steps:25});await p.mouse.up()
    })
    await wait(p,250);await snapshot(p,'lens-right')
    await p.keyboard.press('ArrowLeft');await p.click('#plus')
    await p.click('#use');await inspect(p,'held');await wait(p,850);await p.click('#leave');await inspect(p,'room')
    await p.keyboard.press('1');await inspect(p,'held');await wait(p,810)
    await p.keyboard.press('Escape');await inspect(p,'room')
    await p.mouse.click(700,550);await inspect(p,'held');await wait(p,1700);await snapshot(p,'letter')
    await p.click('#flipItem');await wait(p,850);await snapshot(p,'reverse')
    await p.click('#use');await stage(p,'letter')
    await wait(p,1250);await p.keyboard.press('Space');assert(await p.isVisible('#paused'))
    await wait(p,380);await p.keyboard.press('Space');await wait(p,230)
    const voice=report.voice=await p.evaluate(()=>window.telemetry.audio)
    assert.equal(voice.length,2);assert(voice[1][2]>1&&voice[1][0]==='running')
    await p.keyboard.press('m');await p.keyboard.press('m')
    await p.click('#cc');await p.click('#cc')
    await p.click('#act');await stage(p,'film');await wait(p,430)
    await drag(p,600,270,793,270);await wait(p,740)
    assert.match(await p.innerText('#frameLabel'),/Античная улица/)
    await p.click('#rightFrame');await wait(p,720);await p.click('[data-frame="2"]')
    await stage(p,'bath');await wait(p,1200);await drag(p,446,315,795,337)
    await wait(p,3800);await snapshot(p,'print-progress')
    await p.waitForSelector('#act:text("Взять отпечаток")');await snapshot(p,'print-ready')
    for(const name of ['print','back','book','album']){await wait(p,620);await p.click('#act');await stage(p,name)}
    await wait(p,1350);await snapshot(p,'album')
    for(let i=0;i<5;i++){
      await p.click('[data-photo="'+i+'"]');assert.equal(await p.locator('#panel a').count(),2);await p.click('#close')
    }
    await p.click('.blank');await stage(p,'group');await wait(p,620);await p.click('#act');await stage(p,'timer')
    await stage(p,'end');await wait(p,2700);await snapshot(p,'final')
    report.count=await p.evaluate(()=>window.telemetry.count)
    assert.deepEqual(report.count,['3','2','1'])
    await p.click('#home');await stage(p,'home');await p.close()
    const m=await load({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,reducedMotion:'reduce'})
    report.mobileReady=await m.evaluate(()=>window.telemetry.ready)
    await checkFit(m,'#cover button,header button,#coverFoot button')
    await snapshot(m,'mobile');await m.tap('#explore');await m.tap('#take-loupe')
    await inspect(m,'held');await wait(m,480);await snapshot(m,'touch-before')
    const client=await m.context().newCDPSession(m)
    const touch=(type,...pts)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))})
    await touch('touchStart',[156,374]);await touch('touchMove',[221,415]);await touch('touchEnd')
    await touch('touchStart',[139,420],[257,420]);await touch('touchMove',[98,420],[293,420]);await touch('touchEnd')
    await wait(m,380);await snapshot(m,'touch-after')
    await m.tap('#resetView');await m.tap('#use');await inspect(m,'film');await wait(m,200)
    await touch('touchStart',[150,424]);await touch('touchMove',[212,421]);await touch('touchCancel')
    await snapshot(m,'touch-lens');await m.tap('#leave');await inspect(m,'room')
    await m.tap('#take-letter');await m.tap('#flipItem');await m.tap('#use');await stage(m,'letter')
    await m.tap('#home');await m.setViewportSize({width:844,height:390});await wait(m,400)
    await checkFit(m,'#cover button,header button,#coverFoot button');await snapshot(m,'landscape')
    await m.tap('#start');await stage(m,'letter');await m.close()
    const lite=await load({reducedMotion:'reduce'},'#lite')
    report.liteReady=await lite.evaluate(()=>window.telemetry.ready)
    assert(!await lite.isVisible('#world'));await lite.click('#start')
    await lite.click('#next');await lite.click('#next');await stage(lite,'bath')
    await wait(lite,350);await lite.click('#act');await lite.waitForSelector('#act:text("Взять отпечаток")')
    await snapshot(lite,'simple')
    report.touch=true;report.fallback=true
  }
  assert.deepEqual(report.errors,[])
  report.ok=true
}finally{
  writeFileSync(dest+(auto?'auto':'walk')+'.json',JSON.stringify(report,null,2))
  console.log(JSON.stringify(report))
  await b.close()
}
