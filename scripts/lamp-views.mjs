import {pathToFileURL} from 'node:url'
import {statSync,writeFileSync,mkdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'

export const previous='output/archive/before-lamp/demo-3d/'
export const out='output/demo-3d/'
const temp='.qa/check3d/'
const profile=[-5,0,-2],inside=[-8,-2,0],outside=[8,-2,0],desk=[0,0,0]
// Native 1920 x 1080 reference frame. Only the test page uses a subfrustum.
export const studies=[
  ['profile','Лампа','Лампа и книги',profile,485,352,1300],
  ['room','Кабинет','Кабинет',desk],
  ['intro','Заставка','Заставка',desk],
  ['left','Слева','Лампа целиком',profile],
  ['right','Справа','Вид со стороны окна',outside],
  ['shell','Купол','Тёмная эмаль',outside,379,250,650],
  ['rim','Обод','Эмаль и завальцованный край',outside,558,277,218],
  ['inside','Отражатель','Чаша и матовое стекло',inside,367,238,514],
  ['top','Крепление','Втулка у горловины',outside,170,182,193],
  ['elbow','Локоть','Средняя ось и пара планок',profile,157,285,137],
  ['pivot','Нижняя ось','Опорный шарнир',profile,283,489,162],
  ['base','Шнур','Опора, выход кабеля и план',profile,216,565,535],
  ['above','Сверху','Стол сверху',[-4,7,-2]],
  ['light','Письмо','Свет на дереве и письме',desk,805,764,1160],
  ['limit','Максимум','Предел штатного приближения',[-8,-2,8]],
  ['matte','Без фактуры','Конструкция',profile,485,352,1300],
  ['halo','Без ореола','Оптика отражателя',inside,367,238,514]
].map(([key,...row])=>['desk-lamp-'+key,...row])
export const current=studies.map(([id,label,title,,x])=>{
  const effect=id.endsWith('-halo')||id.endsWith('-matte')
  const type=x?' · макроплан':' · штатный вид'
  return [id,label,'before-'+id+'.png',id+'.png',(effect?label:'После коробок')+type,title+type]
})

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
        const room=c.isPerspectiveCamera&&c.near===.005&&s.environment
        if(room){window.eye=c;window.cabinet=s;window.engine=r}
        if(c.isOrthographicCamera&&s.children[0]?.material?.uniforms?.px)window.stock=s.children[0].material
        draw.call(r,s,room&&window.testEye||c)
        if(room)window.submitted={...r.info.render}
      }
    })
  })
  async function rest(){
    await page.evaluate(()=>{window.lastPose='';window.stable=0})
    await page.waitForFunction(()=>{
      const camera=window.eye,r=window.engine
      if(!camera||r.domElement.width!==innerWidth||r.domElement.height!==innerHeight)return false
      const key=[...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join(',')
      window.stable=key===window.lastPose?window.stable+1:0;window.lastPose=key
      return window.stable>=5
    })
  }
  async function turn([h,v,z]){
    await page.evaluate(()=>eye.clearViewOffset())
    await page.keyboard.press('r')
    for(const [n,k] of [[h,h<0?'ArrowLeft':'ArrowRight'],[v,v<0?'ArrowUp':'ArrowDown'],[z,z<0?'-':'+']])
      for(let i=0;i<Math.abs(n);i++)await page.keyboard.press(k)
    await page.waitForTimeout(930);await rest()
  }
  const pose=()=>page.evaluate(()=>{
    const gl=engine.getContext()
    return [...eye.matrixWorld.elements,...eye.projectionMatrix.elements,eye.zoom,gl.drawingBufferWidth,gl.drawingBufferHeight]
  })
  const photo=path=>page.screenshot({path,timeout:20000})
  const sample=async(key,side)=>{
    for(let i=0;i<3;i++){
      await page.waitForTimeout(310)
      await photo(temp+side+key+'-'+i+'.png')
    }
  }
  for(const [dir,prefix] of [[previous,'before-'],[out,'']]){
    const file=dir+'Проявление.html'
    const record={file,bytes:statSync(file).size,views:{}}
    await page.setViewportSize({width:1920,height:1080})
    await page.goto(pathToFileURL(file).href)
    await page.waitForSelector('#start:enabled')
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForTimeout(1400);await rest()
    const capture=id=>photo(out+'views/'+prefix+id+'.png')
    await capture('desk-lamp-intro')
    record.views['desk-lamp-intro']=await pose()
    await page.click('#explore')
    await page.addStyleTag({content:'#stage>:not(#world){display:none!important}'})
    await turn(desk)
    const stats=await sceneStats(page)
    record.stats=stats
    assert.deepEqual(stats.errors,[])
    assert(stats.clearanceMM.every(n=>n>0))
    assert(stats.bounds.every(b=>Math.abs(b.foot)<1e-6))
    if(!prefix)assert.deepEqual(stats.bounds,report.versions[0].stats.bounds)
    let last=''
    for(const [id,,,[h,v,z],x,y,w] of studies){
      if(id.endsWith('-intro')||prefix&&/-(matte|halo)$/.test(id))continue
      const code=[h,v,z].join()
      if(last!==code){await turn([h,v,z]);last=code}
      else await page.evaluate(()=>eye.clearViewOffset())
      if(id.endsWith('-room')||id.endsWith('-inside')){
        await rest()
        await sample(id,prefix)
      }
      if(w)await page.evaluate(([x,y,w])=>{
        const k=innerWidth/w
        eye.setViewOffset(1920*k,1080*k,x*k-innerWidth/2,y*k-innerHeight/2,innerWidth,innerHeight)
      },[x,y,w])
      await rest()
      record.views[id]=await pose()
      assert.deepEqual(record.views[id].slice(-2),[1920,1080])
      await capture(id)
      if(!prefix&&/-(matte|halo)$/.test(id)){
        await study(page,id,true);await rest()
        assert.deepEqual(await pose(),record.views[id])
        await photo(out+'views/before-'+id+'.png')
        await study(page,id,false);await rest()
      }
    }
    if(!prefix){
      await turn(inside)
      await details(page,report)
      await pan(page)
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

async function sceneStats(page){
  return page.evaluate(()=>{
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
      const gl=engine.getContext()
      const errors=engine.info.programs.map(p=>gl.getProgramInfoLog(p.program)||gl.getShaderInfoLog(p.fragmentShader)).filter(Boolean)
      return {errors,submitted,bounds,clearanceMM,triangles,meshes,programs:engine.info.programs.length,...engine.info.memory}
    })
}

async function study(page,id,enable){
  await page.evaluate(([id,enable])=>{
    if(id.endsWith('matte')){
      for(const name of ['lamp-shell','lamp-frame']){
        const o=cabinet.getObjectByName(name)
        if(enable){
          o.original=o.material
          const m=o.material.clone()
          m.color.setRGB(.29,.29,.29);m.roughness=.91;m.metalness=0
          o.material=m
        }else o.material=o.original
      }
    }else{
      const haze=cabinet.getObjectByName('lamp-haze')
      haze.visible=!enable
      if(enable){
        window.original=stock.fragmentShader
        stock.fragmentShader=original.replace('c+=spill*','c+=0.*spill*')
        if(stock.fragmentShader===original)throw Error('Missing spill')
      }else stock.fragmentShader=original
      stock.needsUpdate=true
    }
    if(engine.toneMappingExposure!==.98)throw Error('Exposure')
  },[id,enable])
}

async function details(page,report){
  const clearance=await page.evaluate(()=>{
    const wire=cabinet.getObjectByName('lamp-lead'),path=wire.geometry.parameters.path
    const points=[],radius=wire.geometry.parameters.radius
    let min=1,most=0,book=1,edge=1
    const sizes=wire.geometry.attributes.position
    for(let i=0;i<sizes.count;i++)
      if(sizes.getZ(i)>=-.306)edge=Math.min(edge,sizes.getY(i))
    for(let i=0;i<=4096;i++){
      const p=path.getPoint(i/4096)
      if(i%128===0)points.push(p.toArray().map(n=>+(1000*n).toFixed(3)))
      if(p.z<-.306)continue
      const gap=p.y-radius
      min=Math.min(min,gap)
      if(p.x<-.47)most=Math.max(most,gap)
      // Expanded axis-aligned envelope of both covers.
      const distance=Math.hypot(Math.max(-.516-p.x,0),Math.max(p.z+.015,0))
      book=Math.min(book,distance-radius)
    }
    const root=wire.parent
    let planMin=1,planMax=0,bookFront=-1
    for(const g of root.children.filter(c=>c.isGroup&&[-.381,-.408].includes(c.position.x))){
      g.traverse(o=>{
        if(!o.isMesh||o.material.transparent)return
        const a=o.geometry.attributes.position
        for(let i=0;i<a.count;i++){
          const p=g.position.clone().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
          const r=Math.hypot(p.x+.346,p.z-.03)
          if(r>.072||p.y>.025)continue
          if(g.position.x===-.408){planMin=Math.min(planMin,r);planMax=Math.max(planMax,p.y)}
          else bookFront=Math.max(bookFront,p.z)
        }
      })
    }
    return {points,minMM:min*1000,maxRestMM:most*1000,vertexMM:edge*1000,bookGapMM:book*1000,
      planMinMM:planMin*1000,planMaxMM:planMax*1000,bookFrontMM:bookFront*1000}
  })
  report.clearance=clearance
  assert(clearance.minMM>=0&&clearance.vertexMM>=0&&clearance.bookGapMM>0)
  assert(clearance.planMinMM>59&&clearance.planMaxMM<3.95&&clearance.bookFrontMM< -26)
  // These are inspection views of inaccessible surfaces, never used for
  // paired observations or to extend the visitor's camera range.
  for(const [id,position,target,fov] of [
    ['socket',[-.15,.118,.254],[-.217,.226,.083],20],
    ['cable',[-.534,.069,.11],[-.414,.01,.038],27],
    ['edge',[-.485,.093,-.375],[-.55,0,-.294],36],
    ['link',[-.365,.34,.188],[-.252,.25,.068],20],
    ['support',[-.52,.4,.234],[-.352,0,.03],28],
    ['paper',[-.3,.026,.13],[-.345,.003,.1],27]
  ]){
    await page.evaluate(([p,t,fov])=>{
      const c=eye.clone();c.clearViewOffset();c.position.set(...p);c.lookAt(...t);c.fov=fov
      c.updateProjectionMatrix();window.testEye=c
    },[position,target,fov])
    await page.waitForTimeout(330)
    await page.screenshot({path:out+'views/lamp-'+id+'.jpg',quality:97})
  }
  await page.evaluate(()=>window.testEye=null)
  const weight=()=>page.evaluate(()=>engine.properties.get(cabinet.getObjectByName('lamp-frame').material).uniforms.paperReturn.value)
  report.paper=[await weight()]
  await page.keyboard.press('3');await page.waitForTimeout(1360)
  report.paper.push(await weight())
  await page.keyboard.press('Escape');await page.waitForTimeout(1440)
  report.paper.push(await weight())
  assert.deepEqual(report.paper,[1,0,1])
}
async function pan(page){
  const files=[]
  for(const dir of ['Right','Left']){
    for(let i=0;i<=8;i++){
      if(i){await page.keyboard.press('Arrow'+dir);await page.keyboard.press('Arrow'+dir)}
      await page.waitForTimeout(185)
      const name='pan-'+String(files.length).padStart(2,'0')+'.jpg'
      files.push(name)
      await page.screenshot({path:temp+name,quality:95,clip:{x:0,y:0,width:760,height:519}})
    }
  }
  writeFileSync(temp+'pan.html','<!doctype html><meta charset="utf-8"><title>Поворот камеры</title><style>body{background:#16110e;color:#ffe9cd;font:21px Georgia}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr));gap:7px}img{width:100%}</style><h1>Поворот камеры туда и обратно</h1><main>'+files.map((f,i)=>'<a href="'+f+'"><img alt="Кадр '+(i+1)+'" src="'+f+'"></a>').join('')+'</main>')
}

