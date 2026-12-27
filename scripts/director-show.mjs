import {score,launch} from './director-qa.mjs'
const {b,p,result,check,shot,goto,save,unchanged}=await launch('chrome')
const targets=[
  [4,'morning'],[15,'lamp'],[23.3,'spines'],[29.2,'box1'],[35.3,'bath'],[45.4,'street'],[50,'hotel'],[56,'flap'],[66,'zone'],[73,'one'],
  [83,'pair'],[89.6,'pendant'],[100,'mats'],[108,'reading'],[116,'hall'],[123,'two'],
  [133,'yard'],[141,'book'],[150,'ribbon'],[158,'silence'],[172.7,'three'],
  [184,'leaf'],[188.7,'turn'],[193,'relief'],[201,'ruler'],[212,'plan'],[219,'bands'],[225,'fabric'],[232,'catalog'],[238,'four'],
  [249,'goddess'],[255,'hands'],[265,'pencil'],[272,'labour'],[281,'article'],[288.3,'album'],
  [293,'names1'],[297,'names2'],[301,'names3'],[305,'names4'],[309.9,'names5'],[316,'walk'],[325,'court'],[337.2,'timer'],[342,'print'],[348,'dedication'],[357,'invitation']
]
try{
  await goto()
  await shot('menu')
  check(!await p.isChecked('#dmStaged'),'Документальный вариант выбран при открытии')
  await p.evaluate(()=>{
    const stage=document.querySelector('#stage'),text=document.querySelector('#dmText')
    const report=window.projection={shots:[],lines:[],frames:0,longest:0,finish:0,start:0,countdown:[],private:false}
    let lastTime=0
    const frame=()=>{
      if(stage.dataset.director==='play'){
        const t=performance.now()
        if(!report.start)report.start=t
        if(stage.dataset.take!==report.shots.at(-1))report.shots.push(stage.dataset.take)
        const line=text.textContent
        if(line&&line!==report.lines.at(-1))report.lines.push(line)
        const n=document.querySelector('.dmFinder b')?.textContent
        if(n&&report.countdown.at(-1)!==n)report.countdown.push(n)
        if(lastTime)report.longest=Math.max(report.longest,t-lastTime)
        lastTime=t;report.frames++
      }else if(report.start){report.finish=performance.now();return}
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  await p.click('#dmGo')
  const start=Date.now()
  for(const [t,name] of targets){
    await p.waitForTimeout(Math.max(0,t*1000-(Date.now()-start)))
    const state=await p.evaluate(()=>[document.querySelector('#stage').dataset.take,document.querySelector('#dmText').textContent,document.querySelector('#dmPicture').classList.contains('dmVisible')])
    if(result.errors.length)throw Error(result.errors[0])
    console.log(new Date().toISOString(),name,state[0],state[1])
    await shot(name)
    if(t===4)check(!state[2],'Управление скрыто при просмотре')
    if(t===158)check(state[1]===''&&await p.locator('.kPage:visible .kQuote[data-excerpt]').isVisible(),'Страница 10 оставлена без субтитров для чтения')
    if(t===348)check((await p.innerText('.dmEnd')).includes('Тем, кто оставался')&&(await p.getAttribute('.dmCourt img','alt')).includes('2021'),'Посвящение и фотография двора с подлинной датой')
  }
  await p.waitForFunction(()=>window.projection.finish>0)
  const stats=await p.evaluate(()=>window.projection)
  result.elapsed=(stats.finish-stats.start)/1000
  result.frames=stats.frames;result.maxFrameMs=stats.longest
  result.shots=stats.shots;result.captions=stats.lines.length
  console.log(result.elapsed,stats.frames,stats.longest)
  check(Math.abs(result.elapsed-score.duration)<1,'Непрерывный автономный показ за 360 секунд с допуском в одну секунду')
  check(score.shots.every((s,i)=>stats.shots[i]===s[2]),'Все планы в исходном порядке без перемотки')
  check(score.voice.filter(v=>v[0]<343||v[0]>=353).every(v=>stats.lines.includes(v[2])),'Все реплики субтитров прошли в реальном времени, посвящение вынесено на отпечаток')
  check(stats.countdown.join('')==='321','Три сигнала видны в документальном финале')
  check(await unchanged(),'Семь ключей профиля прежние, попыток записи не было')
  check(await p.isVisible('#streetStart')&&await p.isVisible('#directorStart'),'После финала доступны пять дел и новый показ')
  await shot('cabinet')
  await p.click('#neoklStart');await p.waitForSelector('#stage[data-neokl=folder]')
  check(true,'После 06:00 открывается личное дело II')
  check(!result.errors.length,'Нет сетевых запросов и ошибок браузера')
  save('realtime')
}catch(e){
  console.log(result.errors);await shot('failed-realtime',true);throw e
}finally{await b.close()}
