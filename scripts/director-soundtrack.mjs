// Run the game's Web Audio code on a sample clock. Render only the soundtrack.
import {build} from 'vite'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync,readFileSync,appendFileSync,statSync} from 'node:fs'
import {resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {strict as assert} from 'node:assert'
const qa='.qa/movie',rate=48000,score=JSON.parse(readFileSync('src/director/score.json','utf8'))
mkdirSync(qa,{recursive:true})
const id=resolve('src/director/offline-export.ts')
const result=await build({configFile:false,publicDir:false,logLevel:'error',plugins:[{
  name:'offline-soundtrack',
  resolveId(s){if(s===id)return id},
  load(s){
    if(s===id)return [
      "import {Foley} from '../sound'",
      "import {Director} from './player'",
      "import {voice,sounds,decodeTakes} from './script'",
      'window.audioModule={Foley,Director,voice,sounds,decodeTakes}'
    ].join('\n')
  }
}],build:{write:false,target:'es2022',assetsInlineLimit:16000000,modulePreload:false,
  rollupOptions:{input:id,output:{format:'iife',inlineDynamicImports:true}}}})
const js=result.output.find(x=>x.type==='chunk').code
const b=await chromium.launch({channel:'chrome',headless:true})
const pcm=qa+'/mix.f32'
try{
  const p=await b.newPage({offline:true})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message.slice(0,200)))
  await p.setContent(readFileSync('index.html','utf8').replace(/<script[^>]*>[\s\S]*?<\/script>/gi,''))
  await p.addScriptTag({content:js})
  assert.deepEqual(errors,[])
  writeFileSync(pcm,Buffer.alloc(0))
  await p.exposeFunction('pcm',base64=>appendFileSync(pcm,Buffer.from(base64,'base64')))
  const report=await p.evaluate(async ({rate,seconds})=>{
    const {Foley,Director,voice,sounds,decodeTakes}=window.audioModule
    const ctx=new OfflineAudioContext(2,rate*seconds,rate)
    // An absolute time for Foley's WebAudio calls without a real-time device.
    let now=0,seed=19772027
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    Object.defineProperty(ctx,'currentTime',{configurable:true,get:()=>now})
    window.AudioContext=class {constructor(){return ctx}}
    const sources=[]
    for(const ctor of [OscillatorNode,AudioBufferSourceNode]){
      const old=ctor.prototype.start
      ctor.prototype.start=function(...args){
        // A no-argument start() means "now" in real time, but zero before offline rendering.
        if(args[0]===undefined)args[0]=now
        sources.push({t:args[0],offset:args[1],duration:args[2],length:this.buffer?.duration,loop:this.loop,osc:ctor===OscillatorNode})
        return old.apply(this,args)
      }
    }
    const a=new Foley()
    await a.ready
    const recordings=new Map()
    await decodeTakes(ctx,(i,buf)=>recordings.set(i,buf))
    if(recordings.size!==voice.length)throw Error('Missing audio')
    const sink=document.createElement('span');sink.id='dmText';document.body.append(sink)
    const player=Object.assign(Object.create(Director.prototype),{host:{audio:a,sound:()=>true},active:true,manual:false,paused:false,cc:false,recordings,line:-2,sea:-1,lastSound:-1,audioOrigin:0})
    a.update(true,true)
    const bed=sources.slice()
    const beforeVoice=sources.length
    recordings.forEach((take,i)=>player.schedule(i,take))
    const starts=sources.slice(beforeVoice)
    const events=[]
    const instants=new Set([0,2,31,39,153,163,321,335,343,...sounds.map(s=>s[0]),...voice.flatMap(([l,r])=>[l,r])])
    for(const t of [...instants].sort((a,b)=>a-b)){
      now=t
      const k=sources.length
      player.track(t)
      const event=sounds.find(row=>row[0]===t)
      if(event)events.push({t,name:event[1],generated:sources.slice(k)})
    }
    delete ctx.currentTime
    a.master.gain.setValueAtTime(.91,seconds-.91)
    a.master.gain.linearRampToValueAtTime(0,seconds-.025)
    const rendered=await ctx.startRendering()
    const data=[rendered.getChannelData(0),rendered.getChannelData(1)]
    for(let i=0;i<rendered.length;i+=rate*4){
      const size=Math.min(rate*4,rendered.length-i),chunk=new Float32Array(size*2)
      for(let j=0;j<size;j++){chunk[2*j]=data[0][i+j];chunk[2*j+1]=data[1][i+j]}
      const encoded=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(new Blob([chunk]))})
      await window.pcm(encoded)
    }
    return {bed,starts,events,rate,duration:rendered.duration}
  },{rate,seconds:score.duration})
  writeFileSync(qa+'/sound.json',JSON.stringify(report,null,2))
  assert.equal(report.bed.filter(s=>s.loop).length,1)
  assert.equal(report.starts.length,score.voice.length)
  assert(report.starts.every((s,i)=>s.t===score.voice[i][0]&&s.offset===0&&s.length===s.duration))
  assert.equal(report.events.length,score.sounds.length)
  assert(report.events.every(({t,name,generated},i)=>generated.length>0&&generated[0].t===t&&name===score.sounds[i][1]))
  assert.equal(statSync(pcm).size,rate*score.duration*8)
  console.log('Foley',report.events.length,'Voice',report.starts.length,'Sea',report.bed[0].length,'Duration',report.duration)
  assert.deepEqual(errors,[])
}finally{await b.close()}
const f=spawnSync('ffmpeg',['-hide_banner','-nostats','-y','-f','f32le','-ac','2','-ar',String(rate),'-i',pcm,'-af','ebur128=peak=true:framelog=verbose','-c:a','pcm_s24le',qa+'/soundtrack.wav'],{encoding:'utf8'})
console.log(f.stderr.slice(-600))
assert.equal(f.status,0)

