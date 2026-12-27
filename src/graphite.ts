import type {Desk} from './desk'
import type {Point} from './instruments'

export const writable=[5,6,7]
type Stroke={sheet:number,erase:boolean,pts:number[]}
const round=(v:number)=>Math.round(v*10)/10
export class Graphite {
  marks:Stroke[]=[]
  private line?:Stroke
  private canvases=new Map<number,HTMLCanvasElement>()
  private count=0
  private broken=false
  constructor(private desk:Desk){}
  restore(data:unknown){
    this.marks=[];this.count=0
    if(!Array.isArray(data))return
    for(const s of data){
      if(!s||!writable.includes(s.sheet)||!Array.isArray(s.pts)||s.pts.length%2||s.pts.length<2)continue
      if(this.count+s.pts.length>260000)break
      if(!s.pts.every((v:unknown)=>v===null||typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<1000))continue
      this.count+=s.pts.length
      this.marks.push({sheet:s.sheet,erase:s.erase===true,pts:s.pts.map((v:number|null)=>v??NaN)})
    }
  }
  mount(){
    for(const id of writable)if(this.desk.has(id)&&!this.canvases.has(id)){
      const body=this.desk.item(id).querySelector<HTMLElement>('.dBody')!
      const canvas=document.createElement('canvas')
      canvas.className='tGraphite'
      canvas.width=body.clientWidth*3;canvas.height=body.clientHeight*3
      body.append(canvas)
      this.canvases.set(id,canvas);this.replay(id)
    }
  }
  private draw(s:Stroke,start=0,c=this.canvases.get(s.sheet)){
    if(!c)return
    const g=c.getContext('2d')!,p=s.pts
    g.setTransform(3,0,0,3,c.width/2,c.height/2)
    g.lineCap='round';g.lineJoin='round'
    g.globalCompositeOperation=s.erase?'destination-out':'source-over'
    for(let i=start;i<p.length;i+=2){
      if(!Number.isFinite(p[i]))continue
      const x=p[i],y=p[i+1],dot=!i||!Number.isFinite(p[i-2])
      const noise=Math.sin(47*x+31*y)
      const width=s.erase?17:dot?3.5:1.75+.17*noise
      g.strokeStyle=s.erase?'#000':'rgba(38,39,42,'+(.76+.08*noise)+')'
      g.lineWidth=width;g.beginPath();g.moveTo(dot?x+.04:p[i-2],dot?y:p[i-1])
      g.lineTo(x,y);g.stroke()
      if(!s.erase&&!dot){
        g.strokeStyle='#514a4477';g.lineWidth=.32
        g.beginPath();g.moveTo(p[i-2]+1,p[i-1]+noise);g.lineTo(x+1.1,y-.5);g.stroke()
      }
    }
  }
  replay(sheet:number,c=this.canvases.get(sheet)){
    if(c){
      c.getContext('2d')!.reset()
      for(const s of this.marks)if(s.sheet===sheet)this.draw(s,0,c)
    }
  }
  begin(id:number,p:Point,erase:boolean){
    if(!this.canvases.has(id))return false
    if(this.count>251000){this.desk.notice('Много пометок. Можно отменить предыдущие штрихи.');return false}
    this.line={sheet:id,erase,pts:[]}
    this.broken=false;this.to(p)
    return true
  }
  to(point:Point){
    const s=this.line
    if(!s||s.pts.length>=8800)return
    const p=s.pts
    if(this.desk.at(point)!==s.sheet){this.broken=true;return}
    const q=this.desk.onSheet(s.sheet,point)
    if(!this.broken&&p.length&&Math.hypot(p[p.length-2]-q.x,p[p.length-1]-q.y)<.46)return
    if(this.broken){p.push(NaN,NaN);this.broken=false}
    const i=p.length
    p.push(round(q.x),round(q.y))
    this.draw(s,i);this.desk.glassChange(s.sheet)
  }
  finish(cancel:boolean){
    const s=this.line
    this.line=undefined
    if(!s)return
    if(cancel){this.replay(s.sheet);this.desk.glassChange(s.sheet);return}
    if(s.pts.length){this.marks.push(s);this.count+=s.pts.length}
  }
  undo(){
    const s=this.marks.pop()
    if(s){
      this.count-=s.pts.length;this.replay(s.sheet);this.desk.glassChange(s.sheet)
    }
    return s?.sheet
  }
  close(){this.canvases.clear();this.line=undefined}
}
