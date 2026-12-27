import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
try{
  const p=await b.newPage({offline:true,viewport:{width:1366,height:768}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await p.goto(pathToFileURL(process.argv[2]+'/Сравнение.html').href+'#desk-lamp-inside')
  await p.waitForSelector('button[data-id="desk-lamp-inside"][aria-pressed=true]')
  await p.evaluate(()=>Promise.all(Array.from(document.images,im=>im.decode())))
  assert.equal(await p.locator('nav button').count(),69)
  await p.click('header a')
  await p.click('#explore')
  await p.waitForSelector('#stage[data-inspect=room]',{state:'attached'})
  await p.keyboard.press('2')
  await p.waitForSelector('#stage[data-inspect=held]',{state:'attached'})
  await p.waitForTimeout(1200)
  assert.deepEqual(errors,[])
}finally{await b.close()}
