// Compare native captures from the two offline builds and exercise the two
// fallback paths independently of the ordinary manual and automatic tours.
import {chromium} from 'playwright'
import {existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const options={executablePath:existsSync(chrome)?chrome:undefined,headless:true}
const file=pathToFileURL('output/demo-3d/Проявление.html').href
const target='.qa/check3d/'
mkdirSync(target,{recursive:true})
const report={errors:[],expectedNoContext:[]}
for(const fallback of [false,true]){
  const browser=await chromium.launch({...options,args:fallback?['--disable-webgl']:[]})
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1366,height:768}})
    p.on('pageerror',e=>report.errors.push(e.message.slice(0,200)))
    p.on('console',e=>{
      if(e.type()!=='error')return
      const msg=e.text().slice(0,320)
      if(fallback&&/^THREE\.WebGLRenderer: (A WebGL context could not be created|Error creating WebGL context)/.test(msg))report.expectedNoContext.push(msg)
      else report.errors.push(msg)
    })
    if(!fallback){
      // Reading the previous capture as a data URL avoids file origin differences.
      const {readFileSync}=await import('node:fs')
      const colors=[]
      for(const path of ['output/archive/before-lamp/demo-3d/','output/demo-3d/']){
        const data='data:image/png;base64,'+readFileSync(path+'Кабинет.png').toString('base64')
        colors.push(await p.evaluate(async src=>{
          const im=new Image()
          im.src=src;await im.decode()
          const c=document.createElement('canvas')
          c.width=im.width;c.height=im.height
          const ctx=c.getContext('2d',{willReadFrequently:true})
          ctx.drawImage(im,0,0)
          function mean(x,y,w,h){
            const pix=ctx.getImageData(x,y,w,h).data
            let r=0,g=0,b=0
            for(let i=0;i<pix.length;i+=4){r+=pix[i];g+=pix[i+1];b+=pix[i+2]}
            return [r,g,b].map(n=>Number((n/(w*h)).toFixed(2)))
          }
          // Incoming light is partial, so compare a patch away from the label,
          // edges and dust. RMS of high frequency luminance is diagnostic only.
          function micro(x,y,w,h){
            const pix=ctx.getImageData(x,y,w,h).data
            let sum=0,energy=0
            const luma=i=>.2126*pix[i]+.7152*pix[i+1]+.0722*pix[i+2]
            for(let j=1;j<h-1;j++)for(let k=1;k<w-1;k++){
              const i=4*(j*w+k),c=luma(i)
              const local=(luma(i-4)+luma(i+4)+luma(i-w*4)+luma(i+w*4))*.25
              sum+=c;energy+=(c-local)**2
            }
            const n=(w-2)*(h-2)
            return {luma:+(sum/n).toFixed(2),rms:+Math.sqrt(energy/n).toFixed(2)}
          }
          return {detail:{pages:micro(217,440,121,34),tin:micro(497,451,94,105),bristles:micro(561,274,33,60),tip:micro(460,842,70,42),
              card:micro(756,726,83,56),envelope:micro(586,818,86,109),collar:micro(1518,597,49,10),shadow:micro(800,969,70,7)},
            width:im.width,height:im.height,all:mean(0,0,im.width,im.height),boxes:mean(621,165,835,408),
            letter:mean(740,709,389,152),sea:mean(1643,20,245,206),metal:mean(1436,524,427,236),paper:mean(552,692,643,219)}
        },data))
      }
      report.rgb=colors
      for(const c of colors){assert.equal(c.width,1920);assert.equal(c.height,1080)}
      for(const name of ['all','letter','boxes','sea','metal','paper']){
        const delta=colors[0][name].map((n,i)=>colors[1][name][i]-n)
        assert(Math.max(...delta.map(Math.abs))<(name==='all'?5:15),name+' colour change '+delta)
      }
      // Three independent captures per view. The rectangles for reflector
      // and bulb are strictly inside the respective visible silhouettes.
      report.regions={
        room:{letter:[740,709,389,152],paper:[552,692,643,219],boxes:[621,165,835,408],
          sea:[1643,20,245,206],metal:[1436,524,427,236],all:[0,0,1920,1080],
          dome:[330,95,160,70],wood:[471,617,185,51],baseShade:[236,647,59,13]},
        inside:{bowl:[260,251,205,53],glass:[347,222,34,10],lip:[311,327,62,11]}
      }
      report.samples=[]
      for(const [key,areas] of Object.entries(report.regions)){
        for(const prefix of ['before-',''])for(let i=0;i<3;i++){
          const filename=prefix+'desk-lamp-'+key+'-'+i+'.png'
          const data='data:image/png;base64,'+readFileSync(target+filename).toString('base64')
          const values=await p.evaluate(async ([src,areas])=>{
            const im=new Image()
            im.src=src;await im.decode()
            if(im.width!==1920||im.height!==1080)throw Error('Incorrect sample size')
            const c=document.createElement('canvas')
            c.width=im.width;c.height=im.height
            const ctx=c.getContext('2d',{willReadFrequently:true})
            ctx.drawImage(im,0,0)
            return Object.fromEntries(Object.entries(areas).map(([id,[x,y,w,h]])=>{
              const rgb=ctx.getImageData(x,y,w,h).data,hist=new Uint32Array(256)
              let sum=0,red=0,white=0,hot=0
              for(let i=0;i<rgb.length;i+=4){
                const y=.2126*rgb[i]+.7152*rgb[i+1]+.0722*rgb[i+2]
                sum+=y;hist[Math.round(y)]++
                if(rgb[i]===255)red++
                if(y>=250)hot++
                if(Math.min(rgb[i],rgb[i+1],rgb[i+2])>=250)white++
              }
              const quantile=q=>{let s=0;return hist.findIndex(n=>(s+=n)>=q*w*h)}
              const pct=n=>+(100*n/(w*h)).toFixed(3)
              return [id,{y:+(sum/(w*h)).toFixed(3),p05:quantile(.05),median:quantile(.5),
                p95:quantile(.95),red255:pct(red),y250:pct(hot),white250:pct(white)}]
            }))
          },[data,areas])
          report.samples.push({filename,values})
        }
      }
      const cdp=await p.context().newCDPSession(p)
      await cdp.send('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:4})
    }
    await p.goto(file)
    await p.waitForSelector('#start:enabled')
    if(fallback){
      assert(!await p.isVisible('#explore'))
      await p.click('#start');await p.click('#next');await p.click('#next')
      await p.waitForSelector('#stage[data-scene="bath"]',{state:'attached'})
      report.noWebGL=true
    }else{
      assert.equal(await p.evaluate(()=>navigator.hardwareConcurrency),4)
      await p.click('#explore');await p.waitForTimeout(500)
      report.weakBuffer=await p.locator('#world').evaluate(c=>[c.width,c.height])
      assert.deepEqual(report.weakBuffer,[1366,768])
      await p.screenshot({path:target+'weak.jpg',quality:94})
      await p.setViewportSize({width:1920,height:1080});await p.waitForTimeout(500)
      report.weakFullHD=await p.locator('#world').evaluate(c=>[c.width,c.height])
      assert(report.weakFullHD[0]*report.weakFullHD[1]<=1050000)
      await p.setViewportSize({width:1366,height:768});await p.waitForTimeout(400)
      await p.keyboard.press('2');await p.waitForTimeout(820)
      await p.click('#use')
      await p.waitForSelector('#stage[data-inspect="film"]',{state:'attached'})
      await p.waitForTimeout(1100);await p.keyboard.press('Escape')
      await p.waitForSelector('#stage[data-inspect="room"]',{state:'attached'})
      report.fourCores=true
    }
    await p.close()
  }finally{await browser.close()}
}
writeFileSync(target+'finish.json',JSON.stringify(report,null,2))
console.log(report)
assert.deepEqual(report.errors,[])
