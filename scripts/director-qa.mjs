import {chromium} from 'playwright'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const file='output/director/Проявление.html'
export const dir='output/director/views/',reports='docs/proyavlenie/qa-3d/director/'
for(const d of [dir,reports,'.qa/director'])mkdirSync(d,{recursive:true})
export const score=JSON.parse(readFileSync('src/director/score.json','utf8'))
export const url=pathToFileURL(file).href
export const sha256=createHash('sha256').update(readFileSync(file)).digest('hex')
export async function launch(channel,viewport={width:1440,height:900},mobile=false){
  const b=await chromium.launch({channel,headless:true})
  const p=await b.newPage({offline:true,viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:mobile?'reduce':'no-preference'})
  const result={sha256,channel,browser:b.version(),offline:true,viewport,checks:[],errors:[],screens:[]}
  p.setDefaultTimeout(30000)
  p.on('pageerror',e=>result.errors.push((e.stack||e.message).slice(0,490)))
  p.on('console',e=>{if(e.type()==='error')result.errors.push(e.text().slice(0,120))})
  p.on('request',req=>{if(/^https?:/.test(req.url()))result.errors.push(req.url().slice(0,120))})
  await p.addInitScript(mobile=>{
    if(mobile){Object.defineProperty(window,'localStorage',{get:()=>{throw Error('Storage disabled')}});return}
    const note='Чужой блокнот № 3491'
    for(const id of ['street','neokl','stone','gold','seam','leaf','jubilee']){
      const k='gorgippia.'+id+'.v1'
      if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({state:{note},reflection:note,route:[4,0],selected:2,flipped:[3],developed:true}))
    }
    window.before=JSON.stringify(localStorage)
    window.writes=0
    for(const method of ['setItem','removeItem','clear']){
      const orig=Storage.prototype[method]
      Storage.prototype[method]=function(...args){
        if(this===localStorage)window.writes++
        return orig.apply(this,args)
      }
    }
  },mobile)
  const check=(v,name)=>{assert(v,name);result.checks.push(name);console.log('PASS',name)}
  const goto=async()=>{await p.goto(url);await p.waitForSelector('#dmGo:visible',{timeout:65000})}
  const shot=async(name,qa=false)=>{
    await p.screenshot({path:(qa?'.qa/director/':dir)+name+'.jpg',quality:92,scale:'css',type:'jpeg'})
    result.screens.push(name)
  }
  const save=(name)=>{writeFileSync(reports+name+'.json',JSON.stringify(result,null,2)+'\n')}
  const unchanged=async()=>p.evaluate(()=>window.before===JSON.stringify(localStorage)&&!window.writes)
  return {b,p,check,result,shot,goto,save,unchanged}
}
