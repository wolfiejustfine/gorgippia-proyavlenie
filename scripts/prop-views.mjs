import {pathToFileURL} from 'node:url'
import {statSync} from 'node:fs'

export const previous='output/archive/before-props/demo-3d/'
export const out='output/demo-3d/'

// Arrow counts, centre in the 1024 x 576 view and optical crop factor.
// The ordinary room controls set the camera pose. Re-render the selected
// sub-frustum at full resolution, without enlarging a screenshot.
export const studies=[
  ['books','Книги','Крышки и корешок',-5,-2,196,202,4],
  ['pages','Обрез','Слои бумаги под крышкой',-3,0,188,144,6.6],
  ['brushes','Кисти','Щетина и завальцовка обойм',-1,-1,261,123,5.25],
  ['cup','Стакан','Свет окна и лампы на металле',2,2,185,146,3.54],
  ['rim','Ободок','Опора кистей и внутренняя стенка',-2,-1,283,185,5.6],
  ['pencil','Карандаш','Потёртый лак и тень на столе',-3,0,96,492,3.85],
  ['point','Заточка','Волокна древесины и графит',2,2,207,511,8.35],
  ['band','Обойма','Обойма, ластик и край плана',0,0,88,522,6.8,0]
]

export async function shoot(page){
  const report={errors:[],versions:[]}
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,200)))
  page.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,260))})
  page.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push(r.url().slice(0,200))})
  await page.addInitScript(()=>{
    window.__THREE_DEVTOOLS__=new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe',({detail:r})=>{
      if(!r.isWebGLRenderer)return
      const draw=r.render
      r.render=function(s,c){
        if(c.isPerspectiveCamera&&c.near===.005&&s.environment){
          window.eye=c;window.cabinet=s;window.engine=r
        }
        draw.call(r,s,c)
      }
    })
  })
  for(const [dir,prefix] of [[previous,'before-'],[out,'']]){
    const file=dir+'Проявление.html'
    await page.setViewportSize({width:2304,height:1296})
    await page.goto(pathToFileURL(file).href)
    await page.waitForSelector('#start:enabled')
    await page.click('#explore')
    await page.addStyleTag({content:'#stage>:not(#world){display:none!important}'})
    const keys=async(k,n)=>{for(let i=0;i<n;i++)await page.keyboard.press(k)}
    await keys('+',8);await keys('ArrowLeft',5);await keys('ArrowUp',2)
    await page.waitForTimeout(1700)
    await page.screenshot({path:out+'views/'+prefix+'corner.png',clip:{x:0,y:124,width:1024,height:576}})
    const stats=await page.evaluate(()=>{
      let triangles=0,meshes=0
      window.cabinet.traverse(o=>{
        if(!o.isMesh)return
        triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;meshes++
      })
      return {triangles,meshes,programs:window.engine.info.programs.length,...window.engine.info.memory}
    })
    const record={file,bytes:statSync(file).size,stats,views:{}}
    await page.setViewportSize({width:1024,height:576})
    for(const [id,,,x,y,u,v,k,z=8] of studies){
      await page.evaluate(()=>window.eye.clearViewOffset())
      await page.keyboard.press('r')
      await keys('+',z);await keys(x<0?'ArrowLeft':'ArrowRight',Math.abs(x));await keys(y<0?'ArrowUp':'ArrowDown',Math.abs(y))
      await page.waitForTimeout(1450)
      record.views[id]=await page.evaluate(([x,y,k])=>{
        const eye=window.eye
        eye.setViewOffset(innerWidth*k,innerHeight*k,x*k-innerWidth/2,y*k-innerHeight/2,innerWidth,innerHeight)
        return [...eye.position.toArray(),...eye.quaternion.toArray(),x,y,k]
      },[u,v,k])
      await page.waitForTimeout(400)
      await page.screenshot({path:out+'views/'+prefix+id+'.png'})
    }
    report.versions.push(record)
    if(report.errors.length)throw Error(report.errors.join())
  }
  for(const [id] of studies){
    const [a,b]=report.versions.map(row=>row.views[id])
    if(a.some((v,i)=>Math.abs(v-b[i])>.00001))throw Error('Camera mismatch '+id)
  }
  return report
}
