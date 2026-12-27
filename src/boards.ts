import * as T from 'three'
import {mesh,V} from './workshop'

type Shape=(p:T.Vector3)=>void
const {abs,sin,cos,exp,sign}=Math
const sq=(a:number)=>a*a
const sat=(a:number)=>Math.max(0,Math.min(1,a))

// Indexed boards with narrow fillets and a separate grid on the flat panels.
// Position, tangent frame and thread ends all follow the same displacement.
// Lengths are metres. This entire operation runs once, before the first frame.
export function board(parent:T.Object3D,m:T.Material,w:number,h:number,d:number,
    x:number,y:number,z:number,r:number,nx:number,ny:number,nz:number,shape:Shape){
  const geom=new T.BoxGeometry(1,1,1,nx+4,ny+4,nz+4)
  const {position,normal,uv}=geom.attributes
  const p=V(),n=V(),a=V(),b=V(),base=V()
  function axis(t:number,size:number,count:number){
    const j=Math.round((t+.5)*(count+4))
    if(j<2)return -.5*size+j*r*.5
    if(j>count+2)return .5*size-(count+4-j)*r*.5
    return ((j-2)/count-.5)*(size-2*r)
  }
  const hi=V(w/2-r,h/2-r,d/2-r),lo=hi.clone().negate()
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i)
    p.set(axis(p.x,w,nx),axis(p.y,h,ny),axis(p.z,d,nz))
    const dx=normal.getX(i),dy=normal.getY(i),dz=normal.getZ(i)
    uv.setXY(i,.5+(dx?-dx*p.z/d:(dz||1)*p.x/w),.5+(dy?-dy*p.z/d:p.y/h))
    base.copy(p).clamp(lo,hi)
    n.subVectors(p,base).normalize()
    p.copy(base).addScaledVector(n,r)
    p.x+=x;p.y+=y;p.z+=z
    // Re-evaluate the local tangent frame even across duplicated UV seams.
    if(abs(n.y)<.8)a.set(n.z,0,-n.x)
    else a.set(n.y,-n.x,0)
    a.normalize();b.crossVectors(n,a)
    a.multiplyScalar(.00022).add(p);b.multiplyScalar(.00022).add(p)
    shape(a);shape(b);shape(p)
    n.crossVectors(a.sub(p),b.sub(p)).normalize()
    position.setXYZ(i,p.x-x,p.y-y,p.z-z)
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  return mesh(parent,geom,m,x,y,z)
}

// Dimensions below are in millimetres. Keep all layers in the same rest
// space, including the fasteners. Only the free end of the lid can lift.
export const binding=[
  // lean, bow, crown, return depth, radius of the front panel, side pressure
  [-.86, -.72,-1.62, 3.5, 2.45,.42],
  [-.37, 3.45, 1.65, 4.4, 1.52,.83],
  [ .24,  .28, -.36, 2.2, 1.18,.08],
  [ .71, -.63,-1.06, 3.2, 1.70,.29],
  [ .48,  .77,-1.24, 3.9, 1.86,.34]
]
const bell=(x:number)=>exp(-x*x)
const smooth=(x:number)=>{const a=sat(x);return a*a*(3-2*a)}

export function wrappedBoard(i:number,h:number,yaw:number):Shape{
  const [tilt,bow,crown,,,load]=binding[i],k=1.56+i*4.137
  const soft=[1,.62,.18,.67,.8][i]
  return p=>{
    const x=p.x*1000,y=p.y*1000,d=-p.z*1000,H=h*1000
    const u=x/36.5,v=y/H,t=sat(d/162),top=H-y
    const face=1-smooth((d-5)/27),edge=smooth((abs(x)-26)/11)
    const span=1-u*u
    const lid=bell(top/19),toe=bell(y/10)
    const left=bell((x+36)/9),right=bell((x-36)/11)
    const pinch=bell((x+31)/12)*bell((y-86)/48)
    const grip=i===0?pinch:0
    const crush=i===4?right*bell((y-1)/13)*bell(d/16):0
    const pad=1-smooth((abs(y-.607*H)-15)/24)
    // The full file pushes out near the centre. The brass sleeve flattens
    // the crown locally. Keep a shoulder on either side of the sleeve.
    const curve=span*(1-pad)+pad*(.8-.22*u*u-.58*smooth((abs(x)-24)/12))
    const panel=bow*curve*(.17+.83*sin(Math.PI*v))
    const relaxation=soft*(.47*sin(8*v+k)*span+.21*cos(4.5*u-6*v+k)+
      .19*sin(142*p.y+k+u*.58)*edge+.26*sin(11*u+v*22+k)*(toe+lid))
    // Paired pleats propagate from the compressed right corner of II.
    const r=36-x,fold=top-.59*r-.75*sin(.31*r)
    const folds=i===1?bell(r/19)*(1.02*bell((fold-7.5)/2.6)-.59*bell((fold-11)/2.1)
      +.74*bell((fold-14-.32*r)/2.5)-.37*bell((fold-17-.32*r)/2.7)):0
    const kink=crush*(1+.18*sin(.53*y+.42*x))
    p.z+=.001*face*(panel+relaxation*(1-pad*.91)-.23*edge-
      grip*(1.28+1.29*left)-3.4*kink+folds+.33*sin(k)*v)
    // Relieve pressure along the back half of the two tight slots. Keep
    // the original front positions and yaw, including the uneven setback.
    const lateral=load*sin(Math.PI*v)*(.7+.3*sin(5*t+k))+.18*soft*sin(9*v+k+6*t)
    p.x+=.001*(tilt*v+(.53*yaw*162)*t*t+sign(x)*edge*lateral+
      face*(1.74*grip*left-3.15*kink-.38*folds+.12*soft*edge*sin(216*p.y+k)))
    p.y+=.001*(v*(crown*span*(.58+.42*cos(4*t))+.48*u*cos(k)+
      soft*(.58*sin(5*t+k)+.24*sin(9*t-5*u+k)))+
      face*(2.62*crush-.98*lid*left*soft+.43*folds+.37*toe*edge*soft))
  }
}

export function lidShape(i:number,h:number,shape:Shape):Shape{
  const depth=binding[i][3]
  return p=>{
    // A continuous return over the front edge of the millboard. The upper
    // surface rests on the board, the rounded lower arris casts a fine shadow.
    const x=p.x*1000,z=p.z*1000
    const front=smooth((z+.5)/2.35)
    const lower=smooth(((h-p.y)*1000+1.15)/2.6)
    const drop=depth+.33*sin(x*.13+i)+.22*x/36
    const lift=i===0?1.12*bell((x+26)/11):i===3?.64*bell((x-28)/8):0
    const edges=bell((abs(x)-34.5)/1.45)
    const turn=bell((z+2.7)/2.37)
    const pinch=i===1?bell((x-30)/7)*Math.sin(.81*x+.32*z)*bell(z/10):0
    const rub=i===0?bell((x+33)/10):0
    p.y+=.001*(front*(lift-lower*drop)+.36*edges+.48*turn+.59*pinch
      -.43*rub*bell(z/13))
    shape(p)
  }
}

// The pencil pins down the lower-right part of the survey sheet.
export function planWarp(p:T.Vector3){
  const u=p.x/.18,v=p.z/.18
  const free=sat((-v+.04)*2.6)
  const right=sq(sq(sq(u)))
  const rear=sq(sq(sq(Math.min(0,v))))
  const ripple=sin(u*17+2.7*v)+.51*sin(27*v+11*u)+.21*sin(63*u-53*v)
  p.y+=free*(rear*(.00177+.00065*ripple)+right*(.0012+.00057*ripple)+.00023*(1+sin(11*u-8*v)))
  p.z+=rear*(.0004*ripple+.00019*sin(106*u))
  p.x+=right*(.00035*ripple+.00017*cos(119*v))
}
