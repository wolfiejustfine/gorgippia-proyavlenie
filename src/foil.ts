import * as T from 'three'
import {random} from './workshop'

// Interpretive model of thin stamped foil. A single deformed sheet makes the
// impression on its reverse exactly concave where the face is convex.
function trefoil(){
  const ring=240, rows=100, random01=random(711)
  const verts:number[]=[], indices:number[]=[], colors:number[]=[]
  const {sin,cos,exp,abs,PI}=Math
  const outline=[[0,.97],[.18,.88],[.29,.89],[.49,.74],[.7,.48],[.85,.66],[1.13,.97],[1.37,.91],[1.53,.81],[1.67,.85],[1.94,.72],[2.25,.68],[2.65,.68],[3.04,.79],[PI,.91]]
  const ribs:number[][]=[]
  function vein(x:number,y:number,u:number,v:number,w:number){
    const dx=u-x,dy=v-y
    ribs.push([x,y,dx,dy,1/(dx*dx+dy*dy),w])
  }
  vein(0,-.8,-.012,.73,.027)
  for(const d of [1,-1]){
    vein(0,-.47,.38*d,-.08,.023)
    vein(.38*d,-.08,.76*d,.25,.021)
    vein(.34*d,-.12,.42*d,.18,.019)
    vein(.51*d,.027,.75*d,.035,.017)
    vein(.04*d,-.25,.207*d,.28,.018)
    vein(0,.15,.25*d,.53,.019)
    vein(0,.38,.175*d,.66,.017)
    vein(.11*d,-.36,.44*d,-.31,.016)
    vein(.20*d,-.265,.61*d,-.174,.017)
  }
  for(let i=0;i<ring;i++){
    const a=2*PI*i/ring, angle=Math.min(a,2*PI-a)
    const k=outline.findIndex(v=>v[0]>=angle)
    const [a0,r0]=outline[Math.max(0,k-1)],[a1,r1]=outline[k]
    const f=(angle-a0)/(a1-a0||1)
    const radius=T.MathUtils.lerp(r0,r1,.52*f+.48*f*f*(3-2*f))+.019*sin(8*a)+.008*sin(19*a)+.006*(random01()-.5)
    for(let j=0;j<=rows;j++){
      const q=j/rows,r=radius*q,x=sin(a)*r,y=cos(a)*r
      let relief=0
      for(const [u,v,dx,dy,inv,w] of ribs){
        const t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)*inv))
        const s=((x-u-dx*t)**2+(y-v-dy*t)**2)/(w*w)
        if(s<12)relief=Math.max(relief,exp(-s*.65)*w*1.14)
      }
      const crumple=.003*sin(33*x+13*y+sin(28*y))+.0015*sin(41*y-19*x)+.00075*sin(92*x-46*y)
      const z=relief+.016*exp(-((q-.913)**2)/.00078)+.07*x*x+.034*sin(4*y+2*x)+.04*q**4*sin(11*a)+crumple+.0009*(random01()-.5)*q
      verts.push(x,y,z)
      const shade=.97-.08*random01()+.06*sin(5*x+9*y)
      colors.push(shade,shade,shade)
      if(j<rows){
        const l=i*(rows+1)+j,h=((i+1)%ring)*(rows+1)+j
        indices.push(l,h+1,l+1)
        if(j)indices.push(l,h,h+1)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}

export class Foil {
  private scene=new T.Scene()
  private camera=new T.PerspectiveCamera(29,1,.1,20)
  private renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'low-power'})
  private model=new T.Mesh(trefoil(),new T.MeshStandardMaterial({color:0xedac45,metalness:.90,roughness:.31,side:T.DoubleSide,vertexColors:true}))
  private x=-.13
  private y=-.18
  private tx=this.x
  private ty=this.y
  private beam=new T.DirectionalLight(0xffdf9a,0)
  private sky=new T.DirectionalLight(0xc8ddff,0)
  private rig:T.DirectionalLight[]=[]
  private lightKey=''
  updated?:()=>void
  private glass?:HTMLCanvasElement
  private u=.5
  private v=.5
  private velocity=0
  private width=0
  private height=0
  private dirty=true
  private holder?:HTMLElement
  private dragging=false
  private onRead?:()=>void
  private settled?:(pose:number[])=>void
  constructor(){
    const scene=this.scene
    scene.add(this.model,new T.HemisphereLight(0xffefd7,0xcca787,1.3))
    for(const [color,power,x,y,z] of [[0xffe6bc,3,-3,3,4],[0xfff9d8,1.8,3,1,1],[0xfff0d8,1.5,2,-3,3],[0xffcf78,2,-2,-1,-1]]){
      const lamp=new T.DirectionalLight(color,power)
      lamp.position.set(x,y,z);scene.add(lamp)
    }
    this.rig=scene.children.filter(c=>c instanceof T.DirectionalLight) as T.DirectionalLight[]
    scene.add(this.beam,this.sky)
    // Broad studio reflectors make the fine stamped ridges legible while turning.
    const texture=document.createElement('canvas')
    texture.width=512;texture.height=256
    const c=texture.getContext('2d')!
    c.fillStyle='#211d1a';c.fillRect(0,0,512,256)
    for(const [x,y,w,h,tint] of [[5,0,110,120,'#fff2c9'],[120,28,54,132,'#fffae5'],[88,43,145,29,'#1c130e'],[205,125,155,91,'#b3c2d3'],[316,0,85,89,'#ffecbc'],[418,73,71,131,'#fff0ce'],[50,179,340,19,'#fff2cc']] as const){
      c.fillStyle=tint;c.fillRect(x,y,w,h)
    }
    const env=new T.CanvasTexture(texture)
    env.colorSpace=T.SRGBColorSpace;env.mapping=T.EquirectangularReflectionMapping
    scene.environment=env
    scene.environmentIntensity=1.0
    this.camera.position.z=4.5
    this.renderer.setClearColor(0,0)
    this.renderer.toneMapping=T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure=.88
    this.renderer.domElement.setAttribute('aria-hidden','true')
  }
  illuminate(x:number,y:number,height:number,strength:number,tilt:number,angle:number){
    const key=[x,y,height,strength,tilt,angle].join()
    if(this.lightKey===key)return
    this.lightKey=key
    const a=angle*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a)
    this.beam.position.set(x*cs+y*sn,x*sn-y*cs,height)
    this.sky.position.set(1.3*cs-sn,1.3*sn+cs,1.1)
    this.beam.intensity=strength*(6+tilt*7)
    this.sky.intensity=2.15-strength*.86
    this.rig.forEach((lamp,i)=>lamp.intensity=[.84,.49,.35,.3][i]*(.36+.7*strength))
    this.scene.environmentIntensity=.43+.42*strength
    this.scene.environmentRotation.y=.5*tilt+.23*Math.atan2(y,-x)-a
    this.model.material.roughness=.29+.06*tilt
    this.dirty=true
  }
  mount(holder:HTMLElement,read?:()=>void,pose?:number[],settled?:(pose:number[])=>void){
    this.lightKey=''
    if(!read){
      this.beam.intensity=this.sky.intensity=0;this.scene.environmentIntensity=1
      this.scene.environmentRotation.y=0;this.model.material.roughness=.31
      this.rig.forEach((lamp,i)=>lamp.intensity=[3,1.8,1.5,2][i])
    }
    this.settled=settled
    this.holder=holder;this.onRead=read
    holder.append(this.renderer.domElement)
    this.dirty=true;this.velocity=0;this.dragging=false
    this.x=this.tx=pose?.[0]??-.13;this.y=this.ty=pose?.[1]??-.18;this.glass=undefined
  }
  detach(){
    if(this.dirty)this.settled?.([this.tx,this.ty%(2*Math.PI)])
    this.updated=undefined;this.holder=undefined;this.onRead=this.settled=undefined
  }
  turn(dx:number,dy:number){
    if(!this.holder)return
    this.dragging=true
    const scale=5/Math.max(150,this.holder.getBoundingClientRect().width)
    this.velocity=T.MathUtils.clamp(dx*scale,-.14,.14)
    this.ty+=dx*scale
    this.tx=T.MathUtils.clamp(this.tx+dy*scale,-.83,.83)
    this.dirty=true
  }
  release(){this.dragging=false;this.dirty=true}
  orient(x:number,y:number){
    if(this.tx===x&&this.ty===y)return
    this.x=this.tx=x;this.y=this.ty=y;this.velocity=0;this.dirty=true
  }
  flip(){this.ty+=Math.PI;this.velocity=0;this.tx=.06;this.dirty=true}
  magnify(enabled:boolean){
    if(!this.holder)return
    if(!enabled){
      this.glass?.remove();this.glass=undefined;return
    }
    const lens=this.glass=document.createElement('canvas')
    lens.className='mGlass';lens.width=lens.height=466
    this.holder.append(lens);this.u=this.v=.5;this.dirty=true
  }
  lensAt(x:number,y:number){
    if(!this.holder||!this.glass)return
    this.u=T.MathUtils.clamp(x,.18,.82)
    this.v=T.MathUtils.clamp(y,.18,.82)
    this.dirty=true
  }
  draw(dt:number,reduced:boolean){
    const h=this.holder
    if(!h)return
    if(h.clientWidth!==this.width||h.clientHeight!==this.height){
      this.width=h.clientWidth;this.height=h.clientHeight
      this.renderer.setPixelRatio(h.closest('.dItem')?(navigator.hardwareConcurrency<=4?3:4.5):Math.min(2,devicePixelRatio))
      this.renderer.setSize(this.width,this.height,false);this.dirty=true
      this.camera.aspect=this.width/Math.max(1,this.height);this.camera.updateProjectionMatrix()
    }
    if(!this.dirty)return
    if(!this.dragging){
      if(!reduced)this.ty+=this.velocity*dt*25
      this.velocity*=Math.exp(-dt*10)
    }
    const t=reduced?1:1-Math.exp(-dt*(this.dragging?42:9))
    this.x+=t*(this.tx-this.x);this.y+=t*(this.ty-this.y)
    this.model.rotation.set(this.x,this.y,.065,'XYZ')
    this.model.scale.setScalar(Math.min(1,this.camera.aspect))
    const back=Math.cos(this.y)<-.78
    h.dataset.face=back?'back':Math.cos(this.y)>.78?'front':'edge'
    this.renderer.render(this.scene,this.camera)
    this.updated?.()
    if(this.glass){
      const lens=this.glass,c=lens.getContext('2d')!,src=this.renderer.domElement
      lens.style.left=this.u*100+'%';lens.style.top=this.v*100+'%'
      const w=src.width*.196
      c.clearRect(0,0,466,466)
      c.drawImage(src,(this.u-.03)/.94*src.width-w/2,(this.v-.01)/.94*src.height-w/2,w,w,0,0,466,466)
    }
    if(back&&this.onRead){this.onRead();this.onRead=undefined}
    this.dirty=Math.abs(this.tx-this.x)+Math.abs(this.ty-this.y)+Math.abs(this.velocity)>.0005
    if(!this.dirty&&!this.dragging)this.settled?.([this.tx,this.ty%(2*Math.PI)])
  }
}
