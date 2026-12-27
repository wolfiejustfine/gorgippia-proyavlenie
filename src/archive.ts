import * as T from 'three'
import {wrappedBoard} from './boards'
import {box,group,mat,mesh,paint,V} from './workshop'

const ease=(t:number)=>T.MathUtils.smoothstep(t,0,1)
const years=[1977,1996,2000,2015,2021]

// One removable insert shared by the five original bindings. Keep the approved
// closed boxes and their UVs untouched outside the reading sequence.
function insert(){
  const lining=new T.Group(), kraft=mat(0x876846,.95)
  for(const x of [-.033,.033])box(lining,kraft,.004,.094,.155,x,-.048,-.083,.00055)
  for(const z of [-.007,-.159])box(lining,kraft,.065,.094,.004,0,-.048,z,.00055)
  box(lining,mat(0x302318),.065,.003,.15,0,-.094,-.083)
  const paper=mat(0xffe6bc,.96), seam=mat(0x8c704a),tab=mat(0xffde9d,.9)
  const files=[0x724d37,0x927752,0x734234,0x426262,0x9c6a3d,0xc99454].map((color,j)=>{
    const g=group(lining,(j-2.5)*.0099,0,-.083)
    const board=mat(color,.93)
    const h=.163+(j%3)*.002
    for(const x of [-.0039,.0039])box(g,board,.00085,h,.138,x,-.097,0,.00027)
    box(g,paper,.0069,h-.004,.136,0,-.097,0,.00042)
    for(const x of [-.0023,-.001,.0017])box(g,seam,.00024,.00035,.135,x,h/2-.099,0)
    box(g,board,.00084,.012,.042,.0039,h/2-.093,(j%3-1)*.044,.0004)
    if(j===3){
      box(g,tab,.0086,.007,.052,0,h/2-.094,.03,.00075)
      const print=paint(512,128,c=>{
        c.fillStyle='#edd8ab';c.fillRect(0,0,512,128)
        c.fillStyle='#483322';c.font='bold 68px Georgia';c.textAlign='center'
        c.fillText('ГОРГИППИЯ',256,92)
      })
      const label=mesh(g,new T.PlaneGeometry(.046,.014),mat(0xffffff,.91,0,{map:print}),.00442,h/2-.109,0)
      label.rotation.y=Math.PI/2
    }
    return g
  })
  return {lining,file:files[3]}
}

export class Archive {
  private boxes
  private tray?:ReturnType<typeof insert>
  private active=false
  private age=0
  private open=0
  private choice=-1
  private manual=false
  private drag=false
  private lid=0
  private lift=0
  private lidGoal=0
  private liftGoal=0
  get raised(){return this.lid>.96}
  get taken(){return this.lift>.998&&!this.drag&&this.liftGoal===1}
  get progress(){return this.raised?this.lift:this.lid}
  get handle(){return this.raised?'file':'cap'}
  grab(x:number,y:number){
    if(!this.manual||this.choice<0||this.age<.86)return false
    const box=this.boxes[this.choice]
    const part=this.raised?this.tray!.file:box.cap
    this.ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),this.camera)
    // Keep a small touch tolerance on the thin board edge.
    const bounds=new T.Box3().setFromObject(part).expandByScalar(.009)
    if(!this.ray.ray.intersectsBox(bounds))return false
    this.drag=true
    return true
  }
  pull(what:'file'|'cap',amount:number,release=false){
    if(!this.manual)return
    const a=T.MathUtils.clamp(amount,0,1)
    this.drag=!release
    const goal=release?Number(a>.52):a
    if(what==='file')this.liftGoal=goal
    else this.lidGoal=goal
    this.refresh=true
  }
  private drawInsert(){
    const b=this.boxes[this.choice], file=this.tray!.file
    const a=1.65*this.lid
    b.cap.rotation.x=-a
    b.cap.position.copy(b.rest).add(V(0,.082*Math.sin(a),.082*(Math.cos(a)-1)))
    file.position.y=.077*ease(this.lid)+this.lift*.13
    file.rotation.y=.18*ease((this.lift-.88)/.12)
  }
  private refresh=false
  private ray=new T.Raycaster()
  private from=new T.PerspectiveCamera()
  constructor(scene:T.Scene,private camera:T.PerspectiveCamera){
    this.boxes=years.map((_,i)=>{
      const g=scene.getObjectByName('archive-'+(i+1))!
      const shell=g.getObjectByName('case') as T.Mesh<T.BoxGeometry>
      const cap=g.getObjectByName('cap')!
      return {g,cap,shell,closed:shell.geometry,rest:cap.position.clone()}
    })
  }
  get moving(){return this.active&&(this.refresh||this.age<1||this.choice>=0&&(this.manual?this.lid!==this.lidGoal||this.lift!==this.liftGoal:this.open<1))}
  show(i=-1,manual=false){
    this.reset()
    this.manual=manual;this.from.copy(this.camera)
    this.active=true;this.age=0;this.choice=i
    if(i<0)return
    const {g,shell,rest,closed}=this.boxes[i]
    // BoxGeometry group 2 is the upward face of the solid display model.
    const top=closed.groups[2],indices=Array.from(closed.index!.array)
    indices.splice(top.start,top.count)
    const cut=closed.clone()
    cut.clearGroups();cut.setIndex(indices)
    shell.geometry=cut
    this.tray??=insert()
    const {lining,file}=this.tray
    g.add(lining);lining.position.y=rest.y-.002
    file.rotation.y=0;file.position.y=0
    this.refresh=true
  }
  reset(){
    if(this.choice>=0){
      const {cap,rest,shell,closed}=this.boxes[this.choice]
      cap.rotation.x=0;cap.position.copy(rest)
      shell.geometry.dispose();shell.geometry=closed
      this.tray!.lining.removeFromParent()
      this.refresh=true
    }
    this.manual=this.drag=false
    this.lid=this.lift=this.lidGoal=this.liftGoal=0
    this.choice=-1;this.open=0;this.active=false
  }
  hit(x:number,y:number){
    this.ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),this.camera)
    // Decorative loose thread segments have no picking volume.
    const hit=this.ray.intersectObjects(this.boxes.flatMap(b=>[b.shell,b.cap,b.g.getObjectByName('spine')!]),false)[0]
    if(this.choice>=0&&this.ray.intersectObject(this.tray!.file,true).length)return this.choice
    for(let o=hit?.object;o;o=o.parent!){
      const i=this.boxes.findIndex(b=>b.g===o)
      if(i!==-1)return i
    }
    return -1
  }
  // The cut-out lid and insert also serve the film. Sample their travel by
  // time so a seek cannot accumulate velocity or leave an old lid open.
  pose(index:number,lid:number,lift:number){
    if(index!==this.choice)this.show(index,true)
    if(this.lid===lid&&this.lift===lift)return
    this.lid=this.lidGoal=lid;this.lift=this.liftGoal=lift
    this.age=1;this.drawInsert();this.refresh=true
  }
  private dates:T.Object3D[]=[]
  dateLabels(on:boolean){
    if(on&&!this.dates.length)this.dates=this.boxes.map(({g},i)=>{
      const map=paint(512,108,c=>{
        c.fillStyle='#dbc298';c.fillRect(0,0,512,108)
        c.strokeStyle='#905d34';c.strokeRect(7,7,498,94)
        c.font='bold 66px Georgia';c.fillStyle='#3b2518';c.textAlign='center'
        c.fillText((1977+10*i)+' – '+(1986+10*i),256,78)
      })
      // Conform the strip to the bowed cloth, including the fuller second file.
      const surface=wrappedBoard(i,this.boxes[i].rest.y+.00021,g.rotation.y)
      const plane=new T.PlaneGeometry(.049,.01034,18,4),p=plane.attributes.position
      for(let j=0;j<p.count;j++){
        const point=V(p.getX(j),.091+p.getY(j),.00158)
        surface(point);p.setXYZ(j,point.x,point.y,point.z)
      }
      plane.computeVertexNormals()
      return mesh(g,plane,mat(0xffffff,.94,0,{map}),0,0,0)
    })
    for(const d of this.dates)d.visible=on
  }
  update(dt:number,reduced:boolean,directed=false){
    let dirty=this.refresh
    this.refresh=false
    if(directed||!this.active)return dirty
    this.age=Math.min(1,this.age+(reduced?1:dt*1.6))
    const c=this.camera, b=this.boxes[this.choice], t=ease(this.age)
    if(b&&this.manual){
      const step=(v:number,goal:number)=>{
        if(reduced||Math.abs(goal-v)<.002)return goal
        return this.drag?T.MathUtils.lerp(v,goal,1-Math.exp(-dt*44)):v+T.MathUtils.clamp(goal-v,-dt*2,dt*2)
      }
      const lid=step(this.lid,this.lidGoal),lift=step(this.lift,this.liftGoal)
      if(lid!==this.lid||lift!==this.lift){
        this.lid=lid;this.lift=lift;this.drawInsert();dirty=true
      }
    }else if(b&&this.open<1){
      this.open=Math.min(1,this.open+(reduced?1:dt*.88))
      const a=1.65*ease(this.open/.67)
      b.cap.rotation.x=-a
      b.cap.position.copy(b.rest).add(V(0,.082*Math.sin(a),.082*(Math.cos(a)-1)))
      this.tray!.file.position.y=.077*ease((this.open-.53)/.47)
      dirty=true
    }
    const tall=c.aspect<1
    const span=b?Math.max(.56,.31/c.aspect):Math.max(.405,.46/c.aspect)
    const pitch=b?.64:.23,yaw=b?.38:0
    const focus=b?V(b.g.position.x,this.manual?.19+.08*this.lift:.16,-.062):V(.035,.081,-.04)
    const orientation=new T.Quaternion().setFromEuler(new T.Euler(-pitch,yaw,0,'YXZ'))
    const end=V(0,0,span/(2*Math.tan(13*Math.PI/180))).applyQuaternion(orientation).add(focus)
    c.position.lerpVectors(this.from.position,end,t)
    c.quaternion.slerpQuaternions(this.from.quaternion,orientation,t)
    c.fov=T.MathUtils.lerp(this.from.fov,26,t);c.updateProjectionMatrix()
    c.projectionMatrix.elements[9]=T.MathUtils.lerp(this.from.projectionMatrix.elements[9],b?(this.manual?-.01:.084):tall?-.045:-.06,t)
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    c.updateMatrixWorld()
    return dirty
  }
}
