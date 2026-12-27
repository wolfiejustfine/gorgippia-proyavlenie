// Exercise a fresh extraction via file:// with no access to the network.
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,existsSync,mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const zip='output/Проявление-Инструменты.zip',qa='.qa/check-tools/'
const proof='docs/proyavlenie/qa-3d/tools/'
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const delivery=hash(zip)
mkdirSync(qa,{recursive:true});mkdirSync(proof,{recursive:true})
const dest=mkdtempSync(qa+'unpack-')+'/'
execFileSync('python',['-X','utf8','-m','zipfile','-e',zip,dest])
const file=dest+'Проявление.html'
assert.equal(hash(file),hash('output/tools/Проявление.html'))
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const report={delivery,html:hash(file),browser:b.version(),offline:true,protocol:'file:',frames:[],errors:[],checks:[]}
try{
  const p=await b.newPage({offline:true,viewport:{width:1366,height:768}})
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,200)))
  p.on('console',e=>{if(e.type()==='error') report.errors.push(e.text().slice(-270))})
  p.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push('HTTP access')})
  p.on('requestfailed',r=>report.errors.push('Missing: '+r.url().slice(0,165)))
  p.setDefaultTimeout(9000)
  await p.goto(pathToFileURL(dest+'Галерея.html').href)
  assert.equal(await p.evaluate(()=>navigator.onLine),false)
  const details=p.locator('#case')
  assert.equal(await details.evaluate(d=>d.open),false)
  const view=p.locator('dialog[open]')
  await p.locator('figure a').first().click()
  await view.waitFor()
  await p.keyboard.press('ArrowLeft')
  assert.match(await view.locator('img').getAttribute('src'),/fieldwork.jpg$/)
  await p.keyboard.press('ArrowRight')
  assert.match(await view.locator('img').getAttribute('src'),/cabinet.jpg$/)
  await p.keyboard.press('Escape')
  await view.waitFor({state:'hidden'})
  report.checks.push('spoilers hidden even in viewer, arrow and Escape navigation')
  const seen=new Set()
  for(const name of ['lamp-side','lamp-off','lamp-direct']){
    await p.click('[data-frame="'+name+'"]')
    const src=await p.locator('#profile img').evaluate(async img=>{await img.decode();return img.getAttribute('src')})
    assert.equal(src,'views/'+name+'.jpg')
    seen.add(src.slice(6))
  }
  await p.click('summary')
  const sources=await p.locator('figure img').evaluateAll(imgs=>Promise.all(imgs.map(async img=>{
    await img.decode()
    if(img.naturalWidth<640||!img.naturalHeight||img.src!==img.parentNode.href)throw Error(img.src)
    return img.getAttribute('src')
  })))
  for(const f of sources)seen.add(f.slice(6))
  report.frames=[...seen].sort()
  assert.deepEqual(report.frames,readdirSync(dest+'views').sort())
  report.checks.push('all extracted pictures decoded, three lamp settings, relative links')
  await p.setViewportSize({width:320,height:568})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.locator('header a').first().click()
  await p.waitForURL(pathToFileURL(dest+'Ведущему.html').href)
  await p.click('summary')
  assert(await p.locator('kbd').first().isVisible())
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  report.checks.push('gallery and guide at 320 px')
  await p.setViewportSize({width:1366,height:768})
  await p.locator('nav a').first().click()
  await p.waitForURL(pathToFileURL(file).href)
  await p.waitForSelector('#caseStart:enabled',{timeout:44000})
  const action=id=>p.locator('[data-case-act="'+id+'"]').first().click()
  await p.click('#caseStart')
  for(const x of ['unseal','shelf','box2','pull'])await action(x)
  await p.waitForFunction(()=>document.querySelector('[data-case-act=pull]')?.innerText.includes('Вынуть'))
  await action('pull')
  await p.waitForSelector('.mSurvey')
  await p.waitForTimeout(900)
  for(const x of ['pick6','kit-lamp','kit-low','kit-park','kit-ruler','kit-a','kit-pencil'])await action(x)
  await p.keyboard.press('Shift+ArrowLeft')
  await action('kit-loupe')
  const state=await p.evaluate(()=>JSON.parse(localStorage.getItem('gorgippia.leaf.v1')))
  assert(state.kit.lamp.tilt>.5&&state.kit.marks[0].sheet===6)
  assert(await p.locator('.tGlass').isVisible())
  assert(await p.evaluate(()=>document.querySelector('#world').getContext('webgl2')!==null))
  report.checks.push('guide to case, box III, warm side light, ruler on survey, graphite and lens')
  await p.reload()
  await p.waitForSelector('#caseStart:enabled',{timeout:44000})
  await p.click('#caseStart')
  await p.waitForSelector('.mSurvey')
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('gorgippia.leaf.v1')).kit),state.kit)
  report.checks.push('kit and marks survived reload after unpacking')
  assert.deepEqual(report.errors,[])
  report.ok=true
  writeFileSync(proof+'unpacked.json',JSON.stringify(report,null,2)+'\n')
  console.log('Offline ZIP OK',report.frames.length,'images',delivery)
}finally{await b.close()}
