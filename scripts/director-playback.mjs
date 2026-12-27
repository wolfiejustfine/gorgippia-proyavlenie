// Listen to the actual voice nodes, keeping the ambience and prop sounds out of the meter.
import {launch,score} from './director-qa.mjs'
const {p,b,check,goto,result,save,unchanged}=await launch('chrome',{width:1152,height:720})
const wait=ms=>p.waitForTimeout(ms)
const key=k=>p.keyboard.press(k)
const seek=t=>p.locator('#dmSeek').evaluate((e,t)=>{e.value=String(t);e.dispatchEvent(new Event('input',{bubbles:true}))},t)
const view=()=>p.evaluate(()=>window.readVoice())
const quiet=async name=>{
  await wait(140)
  const {queued,peak}=await view()
  check(!queued&&peak===0,name)
}
const sample=async name=>{
  // A seek fades the old source for 12 ms. Let that and the analyser's previous
  // 4096 samples clear before testing the number of active voices and the offset.
  await wait(140)
  await p.waitForFunction(()=>window.readVoice().peak>.008,null,{timeout:5000,polling:50})
  const info=await view()
  result.samples.push(info)
  check(info.active===1,name)
  return info
}
try{
  result.samples=[]
  await p.addInitScript(()=>{
    const nodes=new Set(),init=AudioBufferSourceNode.prototype.start
    let ctx,analyser,starts=0
    AudioBufferSourceNode.prototype.start=function(at,from,length){
      const seconds=this.buffer?.duration
      if(arguments.length===3&&seconds<9&&seconds!==2){
        ctx=this.context
        if(!analyser){analyser=ctx.createAnalyser();analyser.fftSize=4096}
        this.connect(analyser)
        const entry={at,from,length}
        starts++
        nodes.add(entry)
        this.addEventListener('ended',()=>nodes.delete(entry))
      }
      return init.apply(this,arguments)
    }
    const waveform=new Float32Array(4096)
    window.readVoice=()=>{
      analyser?.getFloatTimeDomainData(waveform)
      const now=ctx?.currentTime||0
      const playing=[...nodes].filter(n=>n.at<=now&&now<n.at+n.length)
      return {starts,queued:nodes.size,active:playing.length,offset:playing[0]?.from,
              peak:Math.max(...waveform),subtitle:document.getElementById('dmText').textContent}
    }
  })
  await goto()
  await p.click('#dmHost')
  await p.waitForFunction(n=>window.readVoice().queued===n,score.voice.length,{timeout:10000})
  const initial=await view()
  check(initial.starts===score.voice.length,'В расписании по одной записи на каждую реплику')
  await seek(2.12)
  const first=await sample('Голос идёт через Web Audio вместе с изображением')
  check(Math.abs(first.offset-.1)<.04&&first.subtitle===score.voice[0][2],'Позиция в первой фразе и её субтитр')
  await p.click('#dmCC')
  await wait(170)
  const cc=await view()
  check(first.starts===cc.starts&&cc.active===1&&!cc.subtitle,'Кнопка CC скрывает текст без перезапуска голоса')
  await key('m')
  await quiet('Выключение звука снимает все запланированные записи')
  check(await p.isDisabled('#dmCC')&&!!(await view()).subtitle,'При выключенном звуке текст виден независимо от CC')
  await key('m')
  await seek(8.9)
  const resumed=await sample('После включения звука диктор возвращается один раз')
  check(!resumed.subtitle&&Math.abs(resumed.offset-.5)<.05,'Учтены настройка CC и полсекунды от начала реплики 002')
  await key('Space')
  await quiet('Пауза останавливает голос и будущие фразы')
  await seek(211.3)
  await quiet('На паузе нет чтения при переходе к склепу')
  await p.click('#dmCC')
  await key('Space')
  const afterPause=await sample('Возобновление со звуком в середине реплики 030')
  check(Math.abs(afterPause.offset-1.3)<.03&&afterPause.subtitle===score.voice[29][2],'Начало восстановлено со смещения 1,3 с')
  await key('h')
  await quiet('При передаче зрителю диктор замолкает')
  await p.click('#dmReturn')
  const guest=await sample('После передачи голос продолжает фразу без наложения')
  check(guest.offset>=1.3&&guest.subtitle===score.voice[29][2],'После пробы нет возврата к началу реплики')
  await seek(158)
  await wait(220)
  const hush=await view()
  check(hush.queued===30&&hush.active===0&&!hush.subtitle&&!hush.peak,'В паузе для чтения следующая реплика только запланирована')
  await seek(344.3)
  const end=await sample('Слышно первую строку посвящения')
  check(!end.subtitle&&(await p.innerText('.dmEnd')).includes('Тем, кто оставался'),'Строка напечатана на снимке один раз')
  await key('Escape')
  await quiet('Выход останавливает весь голос')
  check(await unchanged()&&!result.errors.length,'Отключённая сеть, профиль без записи, ошибок нет')
  save('playback')
}finally{await b.close()}

