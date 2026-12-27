import * as T from 'three'
import {paint,pi,random} from './workshop'

// Local tree canopy between the plane of the sea and the glass. Its silhouette
// slides against the horizon when the visitor leans across the desk.
export function canopy(rear:T.Group){
  const rand=random(721)
  const vertices:number[]=[],colours:number[]=[]
  const leaves=paint(64,64,c=>{
    c.fillStyle='#fff'
    for(let i=0;i<32;i++){
      const a=rand()*2*pi,r=rand()**.5*24
      c.beginPath();c.ellipse(32+Math.cos(a)*r,32+Math.sin(a)*r,2+rand()*5,2+rand()*3,a,0,2*pi);c.fill()
    }
  })
  function bough(x:number,y:number,z:number,length:number,angle:number,depth:number,scale:number){
    const u=x+Math.cos(angle)*length,v=y+Math.sin(angle)*length
    const light=rand()
    if(depth>0){
      for(const dir of [-1,1])bough(u,v,z+.046*(rand()-.5),length*(.6+.21*rand()),angle+dir*(.18+rand()*.65),depth-1,scale)
      if(depth<3)return
      const stem=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(x,y,z),new T.Vector3(u,v,z)]),
        branch)
      rear.add(stem)
    }else{
      for(let j=0;j<8;j++){
        const a=rand()*pi*2,r=rand()**.55*.055*scale
        vertices.push(u+Math.cos(a)*r,v+Math.sin(a)*r*.77,z+rand()*.035)
        const b=.44+rand()*.62+light*.55
        colours.push(b*.013,b*.025,b*.032)
      }
    }
  }
  const branch=new T.LineBasicMaterial({color:0x1f292f})
  bough(.204,-.49,-1.34,.213,1.63,6,1)
  bough(.112,-.396,-1.27,.184,1.18,6,.86)
  bough(.589,-.495,-1.35,.122,1.42,5,.82)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  const canopy=new T.Points(geo,new T.PointsMaterial({vertexColors:true,map:leaves,alphaTest:.28,size:.118}))
  rear.add(canopy)
}
