import {pathToFileURL} from 'node:url'
import {statSync} from 'node:fs'
import {strict as assert} from 'node:assert'

export const previous='output/archive/before-boxes/demo-3d/'
export const out='output/demo-3d/'
export const portraits=['I','II','III','IV','V']
const subjects=['След руки у левого ребра','Выгнутый кант и складки','Плотный лён и потёртость','Подклейка у верхнего угла','Выцветший край и вмятина']
// Centres in a 1152 x 648 viewport. Extents are measured in that same
// frustum. These are fresh renders, including the separately masked study.
export const studies=[
  ['row','Все пять','Пять коробок',634,180,658],
  ...portraits.map((s,i)=>['box-'+s,s,subjects[i],[386,509,634,757,881][i],177,149]),
  ['lids','Крышки','Профили крышек сверху',616,-39,755,0,5,0],
  ['hand','Лён','Приглаженные нити под рамкой I',366,210,106],
  ['folds','Складки','Натяжение ткани у правого угла II',540,69,123],
  ['tear','Потёртость','Нити у основания III',665,298,134],
  ['repair','Подклейка','Загиб и срез ткани IV',719,78,158],
  ['dent','Угол','Смятие у основания V',894,309,146],
  ['frame','Рамка','Латунь и бумажная карточка II',506,162,112],
  ['screw','Винт','Шлиц и полировка на рамке I',341,162,52],
  ['paper-IV','Чернила','Бумага и оттиск IV',760,165,84],
  ['patina','Патина','Тёмная латунь V',885,168,112],
  ['west','Слева','Со стороны лампы',476,263,850,8,-2,7],
  ['east','Справа','Со стороны окна',816,265,978,-8,-2,7],
  ['faded','Выцветание','Боковая сторона V',1100,193,340,-8,-2,7]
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
    // Save an exact copy of the pre-ink substrate in the test page alone.
    window.blanks=new Map()
    const print=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){
      const c=this.canvas
      if(c.width===832&&/^(I|II|III|IV|V)$/.test(text))
        window.blanks.set(c,this.getImageData(0,0,c.width,c.height))
      return print.call(this,text,...args)
    }
  })
  const keys=async(k,n)=>{for(let i=0;i<n;i++)await page.keyboard.press(k)}
  async function rest(){
    await page.evaluate(()=>{window.lastPose='';window.stable=0})
    await page.waitForFunction(()=>{
      const camera=window.eye,r=window.engine
      if(!camera||r.domElement.width!==innerWidth||r.domElement.height!==innerHeight)return false
      const key=[...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join(',')
      window.stable=key===window.lastPose?window.stable+1:0;window.lastPose=key
      return window.stable>=6
    })
  }
  for(const [dir,prefix] of [[previous,'before-'],[out,'']]){
    const file=dir+'Проявление.html'
    await page.setViewportSize({width:1920,height:1080})
    await page.goto(pathToFileURL(file).href)
    await page.waitForSelector('#start:enabled')
    await page.click('#explore')
    await page.addStyleTag({content:'#stage>:not(#world){display:none!important}'})
    await keys('+',8);await keys('ArrowUp',2);await page.waitForTimeout(960);await rest()
    const capture=async(id,clip)=>page.screenshot({path:out+'views/'+prefix+id+'.png',clip,timeout:20000})
    await capture('maximum')
    const stats=await page.evaluate(()=>{
      let triangles=0,meshes=0
      cabinet.traverse(o=>{
        if(!o.isMesh)return
        triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;meshes++
      })
      const boxes=cabinet.children.find(c=>c.isGroup).children.filter(o=>o.isGroup).slice(0,5)
      const bounds=boxes.map(g=>{
        const w=g.position.clone()
        let lo=1,hi=-1,foot=1
        for(const m of g.children.filter(o=>o.isMesh&&o.material.isMeshStandardMaterial)){
          const p=m.geometry.attributes.position
          for(let i=0;i<p.count;i++){
            w.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
            lo=Math.min(w.x,lo);hi=Math.max(w.x,hi);foot=Math.min(w.y,foot)
          }
        }
        return {lo,hi,foot,placement:[...g.position.toArray(),g.rotation.y]}
      })
      const clearanceMM=bounds.slice(1).map(({lo},i)=>(lo-bounds[i].hi)*1000)
      return {bounds,clearanceMM,triangles,meshes,programs:engine.info.programs.length,...engine.info.memory}
    })
    if(!prefix){
      assert(stats.clearanceMM.every(n=>n>0))
      assert(stats.bounds.every(b=>Math.abs(b.foot)<1e-6))
      assert.deepEqual(stats.bounds.map(b=>b.placement),report.versions[0].stats.bounds.map(b=>b.placement))
    }
    const record={file,bytes:statSync(file).size,stats,views:{}}
    const pose=()=>page.evaluate(()=>[...eye.position.toArray(),...eye.quaternion.toArray(),...eye.projectionMatrix.elements,engine.domElement.width,engine.domElement.height])
    record.views.maximum=await pose()
    let last=''
    for(const [id,,,x,y,width,horiz=0,vert=-2,z=8] of studies){
      const portrait=id.startsWith('box-')
      const w=portrait?1728:id==='row'?1792:1280,h=portrait?1632:id==='row'?1008:720
      const key=[horiz,vert,z,w,h].join()
      if(last!==key){
        await page.evaluate(()=>eye.clearViewOffset())
        await page.setViewportSize({width:w,height:h})
        await page.keyboard.press('r')
        await keys('+',z);await keys(horiz<0?'ArrowLeft':'ArrowRight',Math.abs(horiz))
        await keys(vert<0?'ArrowUp':'ArrowDown',Math.abs(vert))
        await page.waitForTimeout(930);await rest()
        last=key
      }
      const crop=portrait?688:w
      await page.evaluate(([x,y,k])=>{
        eye.setViewOffset(1152*k,648*k,x*k-innerWidth/2,y*k-innerHeight/2,innerWidth,innerHeight)
      },[x,y,crop/width])
      await rest()
      record.views[id]=await pose()
      await capture(id,{x:(w-crop)/2,y:0,width:crop,height:h})
      if(!prefix&&id==='row'){
        const removed=await page.evaluate(()=>{
          window.labels=[]
          cabinet.traverse(o=>{
            if(o.name!=='number')return
            const map=o.material.map,c=map.image,ctx=c.getContext('2d')
            window.labels.push([map,ctx.getImageData(0,0,c.width,c.height)])
            ctx.putImageData(blanks.get(c),0,0);map.needsUpdate=true
          });return labels.length
        })
        assert.equal(removed,5);await rest();await capture('blind')
        await page.evaluate(()=>{for(const [map,full] of labels){
          map.image.getContext('2d').putImageData(full,0,0);map.needsUpdate=true
        }})
        report.unprinted=removed
      }
    }
    report.versions.push(record)
    assert.deepEqual(report.errors,[])
  }
  for(const id of Object.keys(report.versions[0].views)){
    const [a,b]=report.versions.map(row=>row.views[id])
    assert(a.every((v,i)=>Math.abs(v-b[i])<1e-6),'Camera mismatch '+id)
  }
  return report
}
