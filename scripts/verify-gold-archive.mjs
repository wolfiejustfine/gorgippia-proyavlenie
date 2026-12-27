import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {existsSync,mkdirSync} from 'node:fs'
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const version=process.argv.includes('--jubilee')?'jubilee':process.argv.includes('--seam')?'seam':'gold'
mkdirSync('.qa/'+version,{recursive:true})
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const p=await b.newPage({offline:true,viewport:{width:1280,height:800},reducedMotion:'reduce'})
p.setDefaultTimeout(12000)
const logs=[]
p.on('pageerror',e=>logs.push(e.message))
p.on('request',req=>{if(/^https?:/.test(req.url()))logs.push(req.url())})
const at=n=>p.locator(n.startsWith('#')?n:'[data-case-act="'+n+'"]').first()
const click=async(...ns)=>{for(const n of ns){await at(n).click();await p.waitForTimeout(100)}}
const state=()=>p.evaluate(()=>JSON.parse(localStorage['gorgippia.leaf.v1']))
async function add(i){
  if(i)await click('shelf')
  await click('box'+i,'pull')
  await p.waitForFunction(()=>document.querySelector('[data-case-act=pull]')?.innerText.includes('Вынуть'))
  await click('pull')
  await p.waitForSelector('#stage[data-mystery=evidence]')
}
try{
  await p.goto(pathToFileURL('output/'+version+'/Проявление.html').href,{timeout:60000})
  await p.waitForSelector('#caseStart:enabled',{timeout:44000})
  await click('#caseStart','unseal','shelf');await add(0)
  await click('flip');await p.waitForSelector('.specimen[data-face=back]')
  await add(1)
  for(let i=0;i<6&&await at('brush').isVisible();i++)await click('brush')
  await click('focus','line2')
  await add(2);await click('next','next','pick6','measureB')
  await add(3);await click('rotate','center','pin0')
  await add(4);await p.locator('.mRail input').fill('13');await click('fabric')
  assert.equal((await state()).seen.length,5)
  await click('label','field1','option2','field3','option2','check')
  await p.waitForSelector('#stage[data-mystery=solved]')
  assert.equal((await state()).solved,true)
  const prior=await state()
  await click('#menu','#panel [data-gold]')
  await p.waitForSelector('#stage[data-gold=folder]')
  await click('home')
  await click('#caseStart')
  await p.waitForSelector('#stage[data-mystery=solved]')
  assert.deepEqual(prior,await state())
  assert.deepEqual(logs,[])
  console.log('Полностью пройдена исходная версия с пятью коробками. Переход через IV сохранил раннюю этикетку.')
} catch(e) {
  console.log(logs)
  await p.screenshot({path:'.qa/'+version+'/legacy-fail.jpg'})
  throw e
} finally{await b.close()}
