// Test the real deployment or serve the exact artifact at the Pages subpath.
import { preview } from 'vite'
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'

const live = process.argv.includes('--live')
const base = '/gorgippia-proyavlenie/'
const server = live ? null : await preview({
  base, build:{outDir:'dist/pages'}, preview:{host:'127.0.0.1',port:4178,open:false}
})
const url = live ? 'https://wolfiejustfine.github.io' + base : server.resolvedUrls.local[0]
const dir = '.qa/pages/' + (live ? 'live' : 'local')
await mkdir(dir,{recursive:true})
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'})
const errors = []
try {
  for(const mobile of [false,true]) {
    const name=mobile?'phone':'desktop'
    const page=await browser.newPage({
      viewport:mobile ? {width:390,height:844} : {width:1440,height:900},hasTouch:mobile,isMobile:mobile
    })
    page.setDefaultTimeout(75000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/2D mode|Пропущена запись|Без аудио/.test(m.text())) errors.push(m.text().slice(0,200))})
    page.on('response',r=>{
      if(r.status()>=400)errors.push([r.status(),r.url().slice(0,140)])
      if (r.request().resourceType()==='image' && !r.url().startsWith('data:') &&
          r.headers()['content-type']?.startsWith('text/html'))errors.push(['HTML instead of image',r.url()])
    })
    await page.addInitScript(()=>{
      window.cues = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function(...args) {
        if(args.length===3 && this.buffer?.duration<9 && this.buffer?.duration!==2) window.cues.push(this)
        return start.apply(this,args)
      }
    })
    console.log('Checking',url,name)
    const result=await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000})
    assert.equal(result.status(),200)
    await page.locator('#dmGo').waitFor()
    await page.waitForFunction(()=>document.querySelector('#arrival img').naturalWidth===1680)
    await page.evaluate(()=>document.fonts.ready)
    assert.equal(await page.locator('#arrival').isVisible(),false)
    assert.equal(await page.locator('#world').isVisible(),true)
    assert.match(await page.locator('#dmIntro').evaluate(el=>getComputedStyle(el,'::after').backgroundImage),/anniversary\.svg/)
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:92})
    const activate = id => mobile ? page.tap(id) : page.click(id)
    await activate(mobile?'#dmHost':'#dmGo')
    await page.waitForFunction(()=>window.cues.length>=52)
    await page.waitForFunction(()=>document.getElementById('dmText')?.textContent.includes('Анапа'))
    assert.equal(await page.evaluate(()=>window.cues[0].context.state),'running')
    await page.screenshot({path:dir+'/'+name+'-playing.jpg',quality:88})
    console.log('Started',name,'with 52 cues and active audio')
    if(mobile){
      await page.locator('#dmSeek').evaluate(el=>{el.value='55';el.dispatchEvent(new Event('input',{bubbles:true}))})
      await page.locator('#stage[data-take=flap]').waitFor({timeout:8000})
      await page.tap('#dmPicture',{position:{x:140,y:236}})
      await activate('#dmGive')
      await page.locator('#dmReturn').waitFor({timeout:8000})
      await activate('#dmReturn')
      await page.locator('#stage[data-director=play]').waitFor()
    }
    await page.keyboard.press('Escape')
    await page.locator('#streetStart').waitFor({timeout:8000})
    await activate('#streetStart')
    await page.waitForFunction(()=>!document.getElementById('streetStart').getClientRects().length,null,{timeout:10000})
    await page.waitForTimeout(1400)
    await page.screenshot({path:dir+'/'+name+'-case.jpg',quality:86})
    if(!mobile){
      await page.goto(url+'#cabinet')
      await page.reload({waitUntil:'domcontentloaded'})
      await page.locator('#streetStart:enabled').waitFor()
      assert.equal(await page.locator('#dmGo').isVisible(),false)
    }
    console.log(name,'cabinet and first case OK')
    await page.close()
  }
  assert.deepEqual(errors,[])
} finally {
  if(errors.length)console.log(errors)
  await browser.close()
  await server?.close()
}
