import * as T from 'three'
import {finish,pulp} from './patina'
import {box,group,mat,mesh,pi,rod,type Surfaces} from './workshop'

export const chestX=.582
export function casket(scene:T.Scene,s:Surfaces,photo:T.Texture){
  const g=group(scene,chestX,.0002,.073)
  const lid=group(g,0,.076,-.084)
  const board=finish(mat(0xf3cb9c,.67,0,s.grain),`
    vec4 wear=texture2D(patina,vec2(stockPoint.x,stockPoint.z+stockPoint.y)*6.8);
    float exposed=(1.-smoothstep(.0,.028,edge))*smoothstep(.33,.72,wear.a);
    diffuseColor.rgb*=.89+.31*(wear.g-.5);
    diffuseColor.rgb+=vec3(.205,.092,.032)*exposed;
    roughnessFactor+=.09*wear.g;
  `),edge=s.brass
  const lining=mat(0x582821,.95,0,s.linen)
  s.contact(scene,chestX,.074,.27,.198,.98)
  box(g,board,.249,.016,.18,0,.008,0,.004)
  box(g,lining,.226,.003,.149,0,.0165,0)
  for(const a of [-1,1]){
    box(g,board,.014,.063,.17,.113*a,.044,0,.002)
    box(g,board,.24,.062,.012,0,.044,.08*a,.002)
    box(g,edge,.24,.0014,.011,0,.075,.08*a,.0006)
    for(const x of [-.106,0,.106]){
      const head=mesh(g,new T.SphereGeometry(.00167,12,8),edge,x,.07588,.08*a)
      head.scale.y=.39
      box(g,s.ink,.00229,.0001,.00031,x,.07655,.08*a).rotation.y=(x*3+a)*1.18
    }
    box(g,edge,.012,.0014,.149,.113*a,.075,0,.0006)
    box(g,edge,.01,.062,.003,.104*a,.045,.086,.001)
    for(const y of [.023,.068]){
      mesh(g,new T.SphereGeometry(.0025,10,8),edge,.104*a,y,.087)
    }
    const hinge=.076*a
    rod(g,edge,.004,[hinge-.018,.076,-.084],[hinge+.018,.076,-.084])
    box(lid,edge,.01,.003,.165,.104*a,.027,.085,.001)
  }
  box(lid,board,.247,.021,.177,0,.01,.084,.004)
  box(lid,lining,.221,.004,.15,0,-.0005,.084,.002)
  box(lid,board,.233,.007,.16,0,.021,.084,.002)
  box(g,edge,.044,.049,.004,0,.046,.087,.002)
  for(const z of [.0892,.08965])mesh(g,new T.TorusGeometry(z<.0895?.0084:.0074,.00047,7,40),edge,0,.05,z)
  for(const x of [-.017,.017])for(const y of [.028,.064]){
    mesh(g,new T.SphereGeometry(.0018,12,8),edge,x,y,.089)
  }
  rod(g,s.ink,.007,[0,.05,.089],[0,.05,.0898])
  box(g,s.ink,.005,.017,.0006,0,.041,.0896)
  const paper=finish(mat(0xe4cfad,.81,0,{map:s.fiber}),pulp)
  for(let i=0;i<5;i++){
    box(g,paper,.177,.0017,.117,0,.019+.00175*i,0).rotation.y=(i-2)*.046
  }
  const print=group(g,0,.028,0)
  print.rotation.y=.092
  const pic=mesh(print,new T.PlaneGeometry(.165,.102),mat(0xf4ddbe,.73,0,{map:photo,emissive:0x544331,emissiveMap:photo}),0,0,-.003)
  pic.rotation.x=-pi/2
  const light=new T.PointLight(0xffcc89,0,.52)
  light.position.set(.03,.24,.146);g.add(light)
  return {
    pic,lid,
    open(amount:number,near:number){
      lid.rotation.x=-amount*1.91
      light.intensity=near*.162
    }
  }
}
