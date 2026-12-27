import type {makeWorld} from '../world'
import type {Desk} from '../desk'
import type {Jubilee} from '../jubilee'
import type {Foley} from '../sound'
import {Street} from '../street'
import {Neokl} from '../neokl'
import {Stone} from '../stone'
import {Mystery} from '../mystery'
import {Seam} from '../seam'
import {mask,intro} from '../streetCase'
import {file,photos} from '../neoklCase'
import {volume} from '../stoneCase'
import {library} from '../goldCase'
import {at,chapters,shots,sample,ease,mix} from './script'
import {Album} from './album'

type World=Awaited<ReturnType<typeof makeWorld>>
type Host={refresh:()=>void,modal:(s:string)=>void,home:()=>void,sound:()=>Foley|undefined}
const el=(s:string)=>document.querySelector<HTMLElement>('#mystery '+s)!
const root=document.getElementById('mystery')!
const stage=document.getElementById('stage')!
const ramp=(t:number,a:number,d:number)=>ease((t-a)/d)

export class SetManager{
  private street:Street
  private neokl:Neokl
  private stone:Stone
  private gold:Mystery
  private seam:Seam
  private players
  private album=new Album()
  private first?:ReturnType<Street['rehearsal']>
  private second?:ReturnType<Neokl['rehearsal']>
  private third?:ReturnType<Stone['rehearsal']>
  private fourth?:ReturnType<Mystery['rehearsal']>
  private fifth?:ReturnType<Seam['rehearsal']>
  private set=''
  private pick=0
  private pair?:number
  private desk?:Desk
  private exposure=0
  private lastDraw=0
  private guestBox=-1
  private prior?:{pose:World['light']['pose'],changed:World['light']['changed']}
  get inspectReady(){return this.guestBox===-2||this.street.usesKey}
  constructor(private world:World,private jubilee:Jubilee,private host:Host){
    // Separate controller instances, each with a fresh Desk and instrument kit.
    // They never bind the visitor's launch buttons or read/write browser storage.
    this.street=new Street(world,host,true)
    this.neokl=new Neokl(world,host,true)
    this.stone=new Stone(world,host,true)
    this.gold=new Mystery(world,host,true,true)
    this.seam=new Seam(world,host,true)
    this.players=[this.street,this.neokl,this.stone,this.gold,this.seam]
  }
  start(){
    const {light,inspect,archive}=this.world
    this.prior={pose:light.pose,changed:light.changed}
    light.changed=undefined;inspect.clear();archive.dateLabels(true)
    this.set=''
  }
  clear(){
    this.guestBox=-1
    this.jubilee.close()
    for(const c of this.players)c.close()
    this.desk=undefined;this.pair=undefined
    this.album.close()
    this.world.frame();this.world.inspect.clear();this.world.archive.reset()
    this.world.desktop(false);this.world.selectPhoto(0)
    this.world.light.set({on:true,tilt:0,yaw:0},false)
    root.inert=false
    this.lastDraw=0;this.set=''
  }
  stop(){
    this.clear()
    this.world.archive.dateLabels(false)
    if(this.prior){
      this.world.light.changed=this.prior.changed
      this.world.light.set(this.prior.pose,false)
    }
  }
  private enter(set:string,chapter:number){
    this.clear();this.set=set
    const w=this.world
    if(set==='street')this.desk=(this.first=this.street.rehearsal()).desk
    if(set==='neokl')this.desk=(this.second=this.neokl.rehearsal()).desk
    if(set==='stone')this.desk=(this.third=this.stone.rehearsal()).desk
    if(set==='gold')this.desk=(this.fourth=this.gold.rehearsal()).desk
    if(set==='seam')this.desk=(this.fifth=this.seam.rehearsal()).desk
    if(set==='lab')w.selectPhoto(1,[.37,.833,.29])
    if(set==='album'){
      w.desktop(true,true);w.frameTable(1,0,0)
      this.album.open(Math.min(5,chapter))
    }
    if(this.desk){
      const d=this.desk
      for(const p of d.pieces)d.position(p.id,1950+p.id*510,490,0)
      d.kit.guide('loupe',244,782)
      d.kit.guide('ruler',1280,884,-4)
      d.kit.guide('pencil',1390,498,-81)
      d.kit.directLight(.19,-.18)
    }
    w.settled();root.inert=true
  }
  draw(t:number,now:number,dt:number,reduced:boolean,staged:boolean,force=false){
    const i=at(shots,t),[start,set,id]=shots[i],ch=at(chapters,t)
    const w=this.world
    if(set!==this.set)this.enter(set,ch)
    const cam=sample(i,t,reduced)
    stage.dataset.take=id
    this.pair=undefined
    if(set==='room'){
      const on=t>=5.4
      if(w.light.pose.on!==on)w.light.set({on},false)
      w.frame(cam)
    }else if(set==='box'){
      const b=ch-1,x=.035+.076*(b-2),local=(t-start)/(b===0?1.2:1)
      const focus=reduced?1:ramp(local,0,2.4),open=ramp(local,1.35,1.48),lift=ramp(local,3.05,1.55)
      w.archive.pose(b,open,lift)
      w.frame([mix(.028,x,focus),.115+.063*focus+lift*.066,-.012-.05*focus,.21+.39*focus,
        (b>2?-.37:.37)*focus,.31+.112*focus+lift*.045,.498-.241*focus])
    }else if(set==='lab'){
      this.exposure=ramp(t,31.7,5.08)
    }else if(this.desk){
      const d=this.desk
      if(set==='street')this.streetShot(t)
      else this.later(t,id)
      d.compose(cam[0],cam[1],cam[2],cam[3])
    }else if(set==='album')this.album.draw(t,reduced)
    else if(set==='courtyard'){this.album.courtyard(t,staged,reduced);return}
    const interval=set==='album'?Infinity:reduced&&set==='room'?250:1000/36
    if(force||!this.lastDraw||now-this.lastDraw>=interval){
      const delta=this.lastDraw?Math.min(.07,(now-this.lastDraw)/1000):Math.min(.04,dt)
      if(set==='lab')w.draw('bath',t-start,delta,this.exposure,reduced,ramp(t,37.85,1.15))
      else w.draw('home',t,delta,0,reduced)
      this.lastDraw=now
    }
  }
  private front(id:number,other?:number){
    const d=this.desk!
    this.pick=id;this.pair=other
    if(d.selected!==id)d.choose(id,true)
  }
  private streetShot(t:number){
    const {desk:d,state:s}=this.first!
    const hotel=ramp(t,47,1.75),flap=ramp(t,52,1.4),slip=ramp(t,52.8,1.55),book=ramp(t,61,1.85)
    this.front(t<47?3:t<61?1:2)
    d.position(3,870-435*hotel,500+26*hotel,-1.7-5*hotel)
    d.position(1,1450-580*hotel+531*book,503-5*hotel,-7+5*hotel+7*book)
    d.position(2,1060-190*book,-320+815*book,9-8*book)
    d.position(4,681-314*hotel,832,-5)
    d.position(5,355,197,-9)
    s.aperture=ramp(t,39.6,4.55)
    mask(el('.sPrint'),s)
    s.flap=flap>.5
    el('.sFlap').style.transform='rotateX('+108*flap+'deg)'
    el('.sMail').classList.toggle('sOpened',s.flap)
    el('.sSlip').style.transform='translateY('+(-3-15*Math.sin(Math.PI*slip))+'%) rotate('+(4-3*slip)+'deg)'
    el('.sSlip').style.opacity=String(Math.min(1,2*slip))
  }
  // Page turns use a second leaf with a hinge at the binding. The incoming
  // document is the one the controller will continue to edit.
  private turn(d:Desk,id:number,key:string,incoming:()=>string,outgoing:()=>string,p:number){
    const body=d.item(id).querySelector<HTMLElement>('.dBody')!
    if(body.dataset.page!==key){
      body.dataset.page=key
      body.innerHTML=incoming()+'<div class="dmLeaf" inert>'+outgoing()+'</div>'
      d.kit.track()
    }
    const leaf=body.querySelector<HTMLElement>('.dmLeaf')!
    leaf.hidden=p===1
    if(p<1){
      leaf.style.transform=`perspective(980px) rotateY(${-102*p}deg)`
      leaf.style.filter='brightness('+(1-.39*p)+')'
    }
  }
  private later(t:number,id:string){
    if(t<125)this.neoklShot(t)
    else if(t<175)this.stoneShot(t)
    else if(t<240)this.goldShot(t,id)
    else this.seamShot(t)
  }
  private neoklShot(t:number){
    const {desk:d,state:s}=this.second!
    const near=ramp(t,86,1.63)-ramp(t,93,1.94)
    const begin=ramp(t,80,2.4),end=ramp(t,103,1.83)
    const loupe=ramp(t,87.6,1.7),cross=ramp(t,90.23,1.96),away=ramp(t,92.63,1.48)
    this.front(t<103?3:2,t<103?1:undefined)
    for(const i of [0,1]){
      const dx=i?1:-1,lift=ramp(t,94.67+i*1.14,1.82)
      d.position(i?3:1,870+dx*(201+90*(1-begin)+210*end),500+(1-begin)*dx*45,dx*(1.9+5*(1-begin)+4*end))
      s.near[i]=near>.5;s.openedMat[i]=lift>.5
      const node=el('[data-print="'+i+'"]')
      const img=node.querySelector<HTMLElement>('.nWindow')!,ph=photos[i]
      node.style.setProperty('--lift',String(lift))
      img.style.setProperty('--zoom',mix(ph.portrait,ph.neck,near)+'px')
      img.style.setProperty('--neck',mix(26,50,near)+'%')
      img.style.setProperty('--nx',(ph.x+30*(1-near))/25.6+'%')
    }
    d.kit.guide('loupe',mix(392,669,loupe)+402*cross+372*away,704-215*loupe-34*Math.sin(cross*Math.PI)+220*away,-12+13*cross)
    d.position(2,880-10*end,-310+810*end,7-8*end)
    d.position(4,1321,920,-4)
    if(t>=103){
      s.fold=t<111.6;s.book=1
      this.turn(d,2,'dossier',()=>file({...s,fold:false}),()=>file({...s,fold:true}),ramp(t,111,1.35))
    }
  }
  private stoneShot(t:number){
    const {desk:d,state:s}=this.third!
    const book=ramp(t,137,1.97),back=ramp(t,163,3.8)
    this.front(t<137?1:2)
    d.position(1,870-484*book+66*back,500+37*book,-2.8-4*book)
    d.position(2,1358-488*book,499,5.6-5.6*book+back*1.5)
    d.position(3,1410,643,8)
    d.position(4,255,140,-9)
    const page=(i:number)=>volume({...s,page:i,mark:0})
    const open=ramp(t,138.9,1.63),leaf=ramp(t,144,1.51)
    s.page=open<.5?0:leaf<.5?1:4
    if(t<144)this.turn(d,2,'cover',()=>page(1),()=>page(0),open)
    else this.turn(d,2,'inside',()=>page(4),()=>page(1),leaf)
    // The full game lets visitors join the quotation across pages 9 and 10.
    // In this cut we turn straight from the title leaf to the paraphrase.
    const quote=el('.kPage .kQuote')
    if(quote&&!quote.hasAttribute('data-excerpt')){
      quote.dataset.excerpt=''
      quote.textContent='З. Н. Лемякина · «О чем не писали в отчетах…»'
      quote.parentElement!.querySelector('small')!.textContent='Пересказ · Склеп Геракла'
    }
    const marker=el('.kMarker'),lift=ramp(t,147,2.67)
    s.mark=lift>.5?1:0
    marker?.style.setProperty('--lift',String(lift))
  }
  private goldShot(t:number,id:string){
    const {desk:d,foil,align,arrange}=this.fourth!
    const side=ramp(t,181,3)-ramp(t,195,1.85)
    const turn=ramp(t,187.4,2.85),glass=ramp(t,190.5,1.84),lift=ramp(t,194.7,1.31)
    const sheet=ramp(t,196,1.86),ruler=ramp(t,197.67,1.98)
    const plan=ramp(t,205,1.89),film=ramp(t,207.28,2.56),bands=ramp(t,214,1.86)
    const catalog=ramp(t,228,1.53)
    this.front(t<196?0:t<205?6:t<214?5:4,t>=205&&t<214?3:undefined)
    d.position(0,870-337*sheet,500-79*sheet,-3+5*turn)
    d.position(1,1276,430,4)
    d.position(2,422,660,-8)
    d.position(6,1400-530*sheet,500-550*plan,6*(1-sheet)+4*plan)
    d.position(3,355+515*plan-489*bands,500+90*bands,-5+5*plan-3*bands)
    d.position(5,1470-600*film-489*bands,550-50*film+90*bands,-64*(1-film)-3*bands)
    d.position(4,870-473*catalog,1110-610*bands,4-4*bands-5*catalog)
    align()
    // Move the real ruler to exactly the same two marks as the manual snap.
    const dest=d.kit.rulerTarget(1)
    d.kit.guide('ruler',mix(802,dest.x,ruler),mix(872,dest.y,ruler)+885*plan,(-6+6*ruler)-6*plan)
    const follow=ramp(t,192,2.5)
    d.kit.guide('loupe',mix(586,847,glass)+52*follow+340*lift,638-149*glass+31*follow+178*lift,-9+14*follow)
    const stops=Math.round(side*32)/32
    d.kit.directLight(.19+.4*stops,-.18-.2*stops)
    if(t<198&&foil){
      d.kit.foil(foil)
      foil.orient(-.16+.2*turn,-.27+.21*side+Math.PI*turn)
      foil.draw(0,true)
    }
    const count=Math.round(9+4*ramp(t,215.9,2.84)),fabric=t>=221
    const tray=el('.mArrangement')
    const stamp=count+'/'+fabric
    if(tray.dataset.layout!==stamp){
      arrange(count,fabric)
      tray.dataset.layout=stamp
    }
    if(fabric){
      const p=ramp(t,221,2.12)
      tray.querySelectorAll<HTMLElement>('i').forEach((leaf,j)=>{
        const angle=(j%13)*Math.PI*2/13
        const n=ease(p*1.35-j/26*.34)
        const x=(j<13?26:74)+Math.sin(angle)*18,y=43-Math.cos(angle)*25
        leaf.style.left=mix(x,13+(j%7)*12.4+(j>=21?12:0),n)+'%'
        leaf.style.top=mix(y,14+Math.floor(j/7)*19,n)+'%'
        leaf.style.rotate=mix(angle*180/Math.PI,Math.sin(j)*23,n)+'deg'
      })
    }
    let volumes=el('.dmCatalog')
    if(id==='catalog'){
      if(!volumes){
        const src=document.createElement('template');src.innerHTML=library([-1,-1],0)
        volumes=document.createElement('div')
        volumes.className='dmCatalog sBook'
        volumes.append(src.content.querySelector('.gVolumes')!)
        d.plane!.append(volumes)
      }
      volumes.style.transform=`translate(-50%,${50-100*catalog}%) rotate(${(1-catalog)*9}deg)`
    }else volumes?.remove()
  }
  private seamShot(t:number){
    const {desk:d,state:s}=this.fifth!
    const slip=ramp(t,246,2.67),lens=ramp(t,252,1.68),glide=ramp(t,254.2,3.25),out=ramp(t,257.6,1.95)
    const pair=ramp(t,259,1.92),trace=ramp(t,261,2.33),work=ramp(t,267,2),press=ramp(t,276,1.89)
    const dx=870-181*pair-250*work
    this.front(t<259?3:t<267?5:t<276?2:4,t>=259&&t<267?3:undefined)
    d.position(3,dx,500,-2*(1-pair)-4*work)
    s.sleeve=slip>.5
    el('.vCover').style.setProperty('--lift',String(slip))
    d.kit.guide('loupe',585+311*lens+22*glide+480*out,750-247*lens+84*glide+161*out,-15+15*glide)
    d.position(1,1430-377*pair+269*work,496,6-4*pair+4*work)
    d.position(5,dx+310*(1-trace),500+545*(1-trace),-12*(1-trace)-4*work)
    d.position(2,870-429*press,1132-632*work,5-6*work-3*press)
    d.position(4,885-15*press,-311+811*press,-10+11*press)
    d.position(0,287,323,-7)
    if(trace===1&&!work){
      const p=ramp(t,263.53,2.51)
      const points:number[]=[]
      for(let j=0;j<=p*40;j++){
        const f=j/40
        points.push(48+f*46,7+Math.sin(f*Math.PI*.72)*39+f*31)
      }
      const ink=d.kit.ink
      ink.restore(p?[{sheet:5,erase:false,pts:points}]:[])
      ink.replay(5)
      const arrive=ramp(t,263.38,.55)-ramp(t,266.21,.7)
      d.kit.guide('pencil',mix(1470,dx+points.at(-2)!+125.3,arrive),mix(715,500+points.at(-1)!-97.89,arrive),142)
    }else d.kit.guide('pencil',1390,498,-81)
  }


  openBox(index:number){
    this.clear()
    this.guestBox=index
    this.players[index].rehearsal(true)
  }
  letter(){this.world.inspect.clear();this.host.modal(intro)}
  hand(t:number,staged:boolean){
    root.inert=false
    const i=at(shots,t),[start,set,id]=shots[i],ch=at(chapters,t)
    this.world.frame()
    if(this.desk){
      const d=this.desk
      // Return peripheral materials to their usual positions for free play.
      for(const p of d.pieces){
        if(p.id===this.pick||p.id===this.pair||p.id===d.traceBase||p.id===5&&d.joined)continue
        const m=d.hooks.materials?.[p.id]
        const x=m?.x??[300,690,1100,690,240,1110,1510][p.id]
        const y=m?.y??[270,260,250,700,700,690,260][p.id]
        d.position(p.id,x,y,m?.angle??0)
      }
      if(this.gold.active){
        // Keep the specimen clear of the large plan when the guest takes it.
        if(this.pick===0){d.position(5,1300,752,-83);d.position(3,469,800,-3)}
        d.kit.refreshLight()
      }
      this.restorePaper()
      d.receive(this.pick,this.pair)
      this.guestBox=ch-1
    }else if(set==='box'){
      this.openBox(ch-1)
      if(t-start>2)this.world.archive.pull('cap',1,true)
    }else if(set==='lab'){
      this.clear();this.guestBox=0;this.street.rehearsal()
      this.street.rehearsalBath(this.exposure)
    }else if(set==='room'){
      this.clear();this.guestBox=-2;this.world.inspect.room()
    }else{
      this.clear()
      this.jubilee.preview(Math.min(ch-1,4),id==='walk'?'route':set==='album'?'album':staged?(t<339?'camera':'portrait'):'yard')
    }
  }
  private restorePaper(){
    el('.dmCatalog')?.remove()
    if(this.neokl.active||this.stone.active||this.seam.active){
      const d=this.desk!
      for(const i of this.neokl.active?[1,2,3]:this.stone.active?[2]:[3]){
        d.item(i).querySelector('.dBody')!.innerHTML=d.hooks.materials![i].body()
      }
    }
    if(this.street.active){
      el('.sFlap').removeAttribute('style');el('.sSlip').removeAttribute('style')
      el('.sFlap').setAttribute('aria-label',this.first!.state.flap?'Сложить выписку':'Поднять клапан')
    }
  }
  guestTick(dt:number,reduced:boolean){
    const w=this.world
    if(this.jubilee.active){this.jubilee.tick(dt);return}
    if(this.street.active)this.street.tick(dt,reduced)
    if(this.neokl.active)this.neokl.tick(reduced)
    if(this.stone.active)this.stone.tick(reduced)
    if(this.gold.active)this.gold.tick(dt,reduced)
    if(this.seam.active)this.seam.tick(reduced)
    if(this.street.bath)w.draw('bath',this.street.time,dt,this.street.exposure,reduced,this.street.transfer)
    else if(this.inspectReady||w.settling||w.inspect.dirty||w.archive.moving)w.draw('home',0,Math.min(dt,.065),0,reduced)
  }
  keyboard(e:KeyboardEvent){
    if(this.jubilee.active)this.jubilee.keyboard(e)
    else if(this.guestBox===-2)this.world.inspect.keyboard(e)
    else this.players[this.guestBox]?.keyboard(e)
  }
}
