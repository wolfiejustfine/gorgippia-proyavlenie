// Capture the masthead from the existing 3D production. Run after npm run build.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'

const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1680,height:690},offline:true})
  const url=pathToFileURL('output/director/Проявление.html').href
  await page.goto(url+'?preview')
  await page.waitForSelector('#dmGo')
  // Reuse the game's local fonts, temple mark and typography around a live frame.
  await page.evaluate(url=>{
    const banner=document.createElement('section')
    banner.id='banner'
    banner.innerHTML=`
    <iframe src="${url}" width="1136" height="710" title="Кабинет археолога"></iframe>
    <div class="brandline">${document.querySelector('#home svg').outerHTML}АНАПА <span></span> 1977 — 2027</div>
    <div class="title">Проявление</div>
    <div class="subtitle">50 лет Горгиппии</div>
    <div class="credit"><b>◆</b> АРХЕОЛОГИЧЕСКИЙ МУЗЕЙ</div>`
    document.body.append(banner)
  },url)
  await page.addStyleTag({content:`
    #stage{visibility:hidden}
    #banner{position:fixed;inset:0;background:#100b07;isolation:isolate;color:#f8e9ca}
    #banner iframe{position:absolute;top:-10px;right:0;border:0;pointer-events:none;z-index:-2}
    #banner:before{content:'';position:absolute;inset:0;z-index:-1;
      background:linear-gradient(90deg,#120c07 3%,#160e08 32.5%,#160e08eb 38%,#160e0877 48%,transparent 64%),
                 linear-gradient(0deg,#1009035e,transparent 25%,transparent 80%,#150c033d)}
    #banner:after{content:'';position:absolute;inset:26px;border:1px solid #e6ba764d}
    #banner .brandline,#banner .credit{position:absolute;left:103px;display:flex;align-items:center;
      gap:26px;font:500 20px var(--font);letter-spacing:.23em;color:#e3c18d}
    #banner .brandline{top:105px}
    #banner .brandline svg{width:63px;height:60px;margin-right:2px}
    #banner .brandline span{background:#e3c18d99;width:58px;height:1px}
    #banner .title{position:absolute;left:92px;top:201px;font:500 153px/1.12 var(--serif);letter-spacing:-.05em}
    #banner .subtitle{position:absolute;left:102px;top:387px;font:italic 600 69px/1 var(--serif);color:#e7c894}
    #banner .credit{bottom:111px;font-size:17px;gap:21px;color:#d0b386;letter-spacing:.255em}
    #banner .credit b{font-size:15px;font-weight:400}
  `})
  const frame=await page.locator('#banner iframe').contentFrame()
  await frame.locator('#dmGo').evaluate(button=>button.click())
  await frame.locator('#dmSeek').evaluate(el=>{el.value='14.8';el.dispatchEvent(new Event('input',{bubbles:true}))})
  await frame.locator('#stage[data-take=stamp]').waitFor()
  await frame.locator('#dmPicture').evaluate(el=>{document.getElementById('dmPause').click(); el.style.visibility='hidden'})
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(500)
  assert.equal(await frame.locator('#world').isVisible(),true)
  await page.screenshot({path:'web/banner.jpg',type:'jpeg',quality:94})
}finally{await browser.close()}
