// Second, unassisted run, without screen captures. Observe actual Web Audio starts.
import {launch,score} from './director-qa.mjs'
const {p,b,check,goto,result,save,unchanged}=await launch('msedge',{width:1440,height:900})
try{
  await p.addInitScript(()=>{
    const trace=window.trace={frames:0,maxGap:0,important:[],chapters:[],beeps:[],sounds:[],opened:0,finished:0,stems:[],voices:[],state:null}
    // Measure click-to-cabinet separately. The projection clock starts when
    // the master gain opens, after the one-time setup of the desk shaders.
    const fade=AudioParam.prototype.setTargetAtTime
    AudioParam.prototype.setTargetAtTime=function(...args){
      if(trace.opened&&!trace.soundStart&&args[0]===.91&&args[2]===.052){trace.soundStart=performance.now();trace.origin=args[1]}
      return fade.apply(this,args)
    }
    for(const ctor of [OscillatorNode,AudioBufferSourceNode]){
      const old=ctor.prototype.start
      ctor.prototype.start=function(...args){
        trace.state=this.context.state
        const t=(performance.now()-(trace.soundStart||trace.opened))/1000
        if(ctor===OscillatorNode)trace.beeps.push(t)
        else if(args.length===3&&this.buffer?.duration<9&&this.buffer.duration!==2){
          const line={time:args[0]-trace.origin,offset:args[1],duration:args[2],length:this.buffer.duration}
          trace.voices.push(line)
          this.addEventListener('ended',()=>{line.ended=this.context.currentTime-trace.origin})
        }
        else if(this.buffer?.duration>2.05)trace.stems.push({time:t,loop:this.loop,seconds:this.buffer.duration,offset:args[1],duration:args[2]})
        else if(trace.opened)trace.sounds.push(t)
        return old.apply(this,args)
      }
    }
  })
  await goto()
  await p.evaluate(()=>{
    const stage=document.getElementById('stage')
    const r=window.trace
    document.getElementById('dmGo').addEventListener('click',()=>{r.opened=performance.now()},{capture:true})
    let prev=0
    const frame=()=>{
      if(r.opened){
        const t=performance.now(),s=(t-r.opened)/1000
        const id=stage.dataset.take
        if(stage.dataset.director!=='play'){r.finished=t;return}
        if(!prev)r.firstFrameMs=t-r.opened
        if(id!==r.chapters.at(-1)?.[0])r.chapters.push([id,s])
        if(prev)r.maxGap=Math.max(r.maxGap,t-prev)
        if(prev&&t-prev>225)r.important.push([id,s,t-prev])
        prev=t;r.frames++
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  await p.click('#dmGo')
  await p.waitForFunction(()=>window.trace.finished>0,null,{timeout:380000,polling:500})
  const trace=await p.evaluate(()=>window.trace)
  result.elapsed=(trace.finished-trace.opened)/1000
  result.telemetry=trace
  result.showSeconds=(trace.finished-trace.soundStart)/1000
  result.preparationMs=trace.soundStart-trace.opened
  console.log(result.elapsed,trace.firstFrameMs,trace.maxGap,trace.beeps,trace.stems.length,trace.important.slice(0,8))
  save('timing')
  check(Math.abs(result.elapsed-score.duration)<1&&Math.abs(result.showSeconds-score.duration)<1,'Показ целиком в Edge от нажатия кнопки до кабинета')
  check(score.shots.every((s,i)=>s[2]===trace.chapters[i][0]),'Все планы без захвата экрана')
  check(trace.state==='running'&&trace.stems.some(s=>s.loop),'Аудиоконтекст запущен, прибой зациклен')
  const takes=trace.voices.sort((a,b)=>a.time-b.time)
  check(takes.length===score.voice.length&&takes.every(s=>s.ended>0),'Все 52 реплики прозвучали до выхода в кабинет')
  check(takes.every((s,i)=>s.offset===0&&Math.abs(s.time-score.voice[i][0])<.025),'Начало каждой фразы по часам аудиоконтекста')
  check(takes.every((s,i)=>s.duration===s.length&&s.time+s.length<=score.voice[i][1]&&s.ended>=s.time+s.length-.02),'Речь воспроизводится до конца каждого файла')
  check(takes.every(s=>s.time+s.length<153||s.time>163)&&takes.every(s=>s.time+s.length<335||s.time>=344),'Рассказ замолкает на странице книги и перед затвором')
  check(trace.stems.filter(s=>s.duration===1.53).length===3,'Три звука кюветы')
  check(score.sounds.filter(s=>s[1]==='page').every(([t])=>trace.stems.some(s=>s.duration===1.66&&Math.abs(s.time-t)<1)),'Звук бумаги в каждом запланированном месте')
  check(trace.beeps.length===3&&trace.beeps.every((t,i)=>Math.abs(t-336-i)<.35),'Сигналы на 05:36, 05:37, 05:38')
  check(trace.sounds.filter(t=>t>=339&&t<339.25).length>=3,'Затвор после последнего сигнала')
  check(trace.sounds.every(t=>t<153||t>163),'Пауза для чтения без предметных шумов')
  check(await unchanged()&&!result.errors.length,'Нет запросов в сеть, изменений профиля и ошибок')
  save('timing')
}finally{await b.close()}

