import voiceURL from './assets/voice.mp3'
import seaURL from './assets/sea.mp3'
import foleyURL from './assets/effects.mp3'

// Playback uses the performance clock of the scene. The narration is not a continuous
// track: any chapter can be opened, paused and resumed independently.
const lines:Record<number,number[]> = {
  1:[0,0,11],2:[0,11.4,17.5],4:[0,18.55,26.95],6:[.22,28.2,38.7],
  8:[0,39.9,46.6],10:[.98,47.35,54.2]
}
export class Foley {
  ctx:AudioContext
  master:GainNode
  sea:GainNode
  voice?:AudioBuffer
  effects?:AudioBuffer
  playingEffects=new Set<AudioBufferSourceNode>()
  current?:AudioBufferSourceNode
  noise: AudioBuffer
  enabled=true
  running=false
  ready:Promise<void>
  private lastSlosh=-1
  private narration=new Map<AudioBufferSourceNode,GainNode>()
  constructor(){
    const a=this.ctx=new AudioContext()
    this.master=a.createGain()
    this.master.connect(a.destination)
    this.master.gain.value=0
    this.sea=a.createGain()
    this.sea.gain.value=.29
    this.sea.connect(this.master)
    this.noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate)
    const n=this.noise.getChannelData(0)
    for(let i=0;i<n.length;i++)n[i]=Math.random()*2-1
    const load=async (url:string)=>a.decodeAudioData(await (await fetch(url)).arrayBuffer())
    this.ready=Promise.all([load(voiceURL),load(seaURL),load(foleyURL)]).then(([voice,ambience,effects])=>{
      this.voice=voice
      this.effects=effects
      const bed=a.createBufferSource()
      bed.buffer=ambience
      bed.loop=true
      bed.connect(this.sea)
      bed.start()
    })
  }
  unlock(){if(this.ctx.state!=='running')void this.ctx.resume().catch(()=>{})}
  update(running:boolean,enabled:boolean){
    this.enabled=enabled;this.running=running
    this.master.gain.setTargetAtTime(running&&enabled?.91:0,this.ctx.currentTime,.052)
    if(!running||!enabled)this.cancelEffects()
  }
  seaLevel(level:number,fade=.25){
    const t=this.ctx.currentTime
    this.sea.gain.cancelScheduledValues(t)
    this.sea.gain.setTargetAtTime(level,t,fade)
  }
  // Schedule against the audio clock so rendering a new scene never clips the first word.
  narrate(buffer:AudioBuffer,when:number,window:number){
    const a=this.ctx, offset=Math.max(0,a.currentTime-when)
    const length=Math.min(window,buffer.duration)-offset
    if(!this.enabled||!this.running||length<=0)return
    const src=a.createBufferSource(), gain=a.createGain()
    const start=Math.max(when,a.currentTime)
    src.buffer=buffer;src.connect(gain);gain.connect(this.master)
    if(offset>0){
      gain.gain.setValueAtTime(0,start)
      gain.gain.linearRampToValueAtTime(1,start+.006)
    }
    this.narration.set(src,gain)
    src.onended=()=>{this.narration.delete(src);src.disconnect();gain.disconnect()}
    src.start(start,offset,length)
  }
  stop(){
    this.current?.stop();this.current=undefined
    const t=this.ctx.currentTime
    this.narration.forEach((gain,src)=>{
      gain.gain.cancelScheduledValues(t)
      gain.gain.setTargetAtTime(0,t,.002)
      src.stop(t+.012)
    })
    this.narration.clear()
  }
  cue(n:number,elapsed=0){
    this.stop()
    const l=lines[n]
    const a=this.ctx
    const duck=this.sea.gain
    duck.cancelScheduledValues(a.currentTime)
    duck.setTargetAtTime(n===3?.09:n===10?.33:.28,a.currentTime,.45)
    if(!this.running||!this.enabled||!this.voice||!l)return
    const [delay,start,end]=l
    const offset=start+Math.max(0,elapsed-delay)
    if(offset>=end)return
    const src=this.current=a.createBufferSource()
    src.buffer=this.voice
    const gain=a.createGain()
    gain.gain.value=.94
    src.connect(gain);gain.connect(this.master)
    const playAt=a.currentTime+Math.max(0,delay-elapsed)
    duck.setTargetAtTime(.13,playAt,.1)
    duck.setTargetAtTime(.28,playAt+end-offset,.5)
    src.start(playAt,offset,end-offset)
  }
  // Procedural foley, independent of the recorded ambience.
  private hiss(f:number,end:number,vol:number,duration:number,delay=0,q=.8){
    if(!this.running || !this.enabled)return
    const a=this.ctx, when=a.currentTime+delay
    const s=a.createBufferSource(),bp=a.createBiquadFilter(),v=a.createGain()
    bp.type='bandpass';bp.Q.value=q
    bp.frequency.setValueAtTime(f,when);bp.frequency.exponentialRampToValueAtTime(end,when+duration)
    v.gain.setValueAtTime(.00001,when)
    v.gain.exponentialRampToValueAtTime(vol,when+duration*.13)
    v.gain.exponentialRampToValueAtTime(.00001,when+duration)
    s.buffer=this.noise;s.connect(bp);bp.connect(v);v.connect(this.master)
    s.start(when,Math.random()*.95,duration)
  }
  cancelEffects(){
    this.playingEffects.forEach(s=>s.stop())
    this.playingEffects.clear()
    this.lastSlosh=-1
  }
  private sample(offset:number,duration:number,level:number){
    if(!this.effects||!this.enabled||!this.running)return
    const a=this.ctx, src=a.createBufferSource(), gain=a.createGain(), now=a.currentTime
    src.buffer=this.effects
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(level,now+.03)
    gain.gain.setValueAtTime(level,now+duration-.17)
    gain.gain.linearRampToValueAtTime(0,now+duration)
    src.connect(gain);gain.connect(this.master)
    this.playingEffects.add(src)
    src.onended=()=>this.playingEffects.delete(src)
    src.start(now,offset,duration)
  }
  page(){this.sample(.84,1.66,.47)}
  step(){this.hiss(2500,530,.13,.076);this.hiss(380,280,.15,.11,.015)}
  handle(heavy:boolean,drop:boolean){
    if(drop){
      this.hiss(heavy?310:870,heavy?105:340,.21,.122,0,1.35)
      this.hiss(2900,900,.069,.048)
    }else this.hiss(heavy?830:1900,heavy?440:3300,.079,.14)
  }
  tool(kind:'loupe'|'ruler'|'pencil'|'rubber'|'lamp'|'pivot'|'draw',down=true,paper=false){
    const v=(down?1:.48)*(paper?.58:1)
    switch(kind){
      case 'loupe':
        this.hiss(430,156,.21*v,.126,0,1.35);this.hiss(4930,3910,.13*v,.103,.007,8);break
      case 'ruler':
        this.hiss(1050,493,.18*v,.091,0,2);this.hiss(840,352,.15*v,.07,.029,1.6);break
      case 'pencil':this.hiss(2140,650,.16*v,.068,0,1.9);break
      case 'lamp':this.hiss(2950,1380,.22,.043);this.hiss(768,329,.28,.085,.023,2);break
      case 'pivot':this.hiss(870,530,.061,.14,0,4);break
      case 'rubber':this.hiss(600,265,.135,.122);break
      case 'draw':this.hiss(3600+Math.random()*490,1980,.084,.085,0,.65);break
    }
  }
  shutter(){this.hiss(4100,900,.29,.12);this.hiss(750,230,.38,.22,.038);this.hiss(3100,500,.23,.09,.16)}
  beep(){
    const a=this.ctx,o=a.createOscillator(),gain=a.createGain(),t=a.currentTime
    o.frequency.value=1110
    o.connect(gain);gain.connect(this.master)
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.05,t+.01);gain.gain.exponentialRampToValueAtTime(.0001,t+.16)
    o.start();o.stop(t+.18)
  }
  liquid(){
    if(this.ctx.currentTime-this.lastSlosh<1.12)return
    this.lastSlosh=this.ctx.currentTime
    this.sample(4.84+Math.random()*7,1.53,.61)
  }
}
