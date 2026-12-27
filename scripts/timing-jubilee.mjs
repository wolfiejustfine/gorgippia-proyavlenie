// Both files run in the same local browser, with separate, empty profiles.
// Observe the availability of the same cabinet control in each edition.
import {chromium} from 'playwright'
import {statSync,mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
const b=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,headless:true})
const report={browser:'Chrome '+b.version(),offline:true,viewport:{width:1280,height:800},versions:{}}
try{
  for(const name of ['seam','jubilee','jubilee','seam','seam','jubilee']){
    const file='output/'+name+'/Проявление.html'
    if(!existsSync(file)&&name==='seam')continue
    const row=report.versions[name]??={bytes:statSync(file).size,sha256:createHash('sha256').update(readFileSync(file)).digest('hex'),readyMs:[]}
    const p=await b.newPage({offline:true,viewport:report.viewport})
    await p.addInitScript(()=>{
      const mo=new MutationObserver(()=>{
        if(document.getElementById('preparing')?.hidden&&document.querySelector('#streetStart:enabled:not([hidden])')){
          window.readyTime=performance.now()
          mo.disconnect()
        }
      })
      mo.observe(document,{subtree:true,attributes:true,attributeFilter:['disabled','hidden']})
    })
    await p.goto(pathToFileURL(file).href,{timeout:60000})
    await p.waitForFunction(()=>window.readyTime>0,undefined,{timeout:55000})
    const t=await p.evaluate(()=>Math.round(window.readyTime))
    row.readyMs.push(t)
    console.log(name,t)
    await p.close()
  }
  for(const row of Object.values(report.versions))row.medianMs=[...row.readyMs].sort((a,b)=>a-b)[1]
  mkdirSync('docs/proyavlenie/qa-3d/jubilee',{recursive:true})
  writeFileSync('docs/proyavlenie/qa-3d/jubilee/timing.json',JSON.stringify(report,null,2)+'\n')
}finally{await b.close()}
