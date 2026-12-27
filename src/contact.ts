import * as T from 'three'
import {paint} from './workshop'

type Shade=T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>

// Rasterise the underside into the coordinate system of its receiver. All sizes
// are in metres. Only the lowest triangle counts, including through the bow
// and between the teeth. No shadow framebuffer or screen-space pass is needed.
export function imprint(shade:Shade,body:T.Object3D,resolution:number){
  const {width:w,height:h}=shade.geometry.parameters
  const W=resolution,H=Math.round(W*h/w)
  const floor=new Float32Array(W*H).fill(1)
  shade.updateWorldMatrix(true,false)
  body.updateWorldMatrix(true,true)
  const worldToPlane=shade.matrixWorld.clone().invert()
  const transform=new T.Matrix4(),v=new T.Vector3()
  body.traverse(child=>{
    if(!(child instanceof T.Mesh)||child.material.transparent)return
    const g=child.geometry as T.BufferGeometry
    const pos=g.attributes.position,indices=g.index
    const x=new Float32Array(pos.count),y=new Float32Array(pos.count),z=new Float32Array(pos.count)
    transform.multiplyMatrices(worldToPlane,child.matrixWorld)
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(transform)
      x[i]=W*(.5+v.x/w)-.5
      y[i]=H*(.5-v.y/h)-.5
      z[i]=v.z
    }
    const count=indices?.count??pos.count
    for(let j=0;j<count;j+=3){
      const a=indices?indices.getX(j):j,b=indices?indices.getX(j+1):j+1,c=indices?indices.getX(j+2):j+2
      if(Math.min(z[a],z[b],z[c])>.028)continue
      const x0=Math.max(0,Math.ceil(Math.min(x[a],x[b],x[c]))),x1=Math.min(W-1,Math.floor(Math.max(x[a],x[b],x[c])))
      const y0=Math.max(0,Math.ceil(Math.min(y[a],y[b],y[c]))),y1=Math.min(H-1,Math.floor(Math.max(y[a],y[b],y[c])))
      const dx=x[b]-x[a],dy=y[b]-y[a],ex=x[c]-x[a],ey=y[c]-y[a]
      const area=dx*ey-dy*ex
      if(Math.abs(area)<1e-6)continue
      for(let t=y0;t<=y1;t++)for(let s=x0;s<=x1;s++){
        const u=((s-x[a])*ey-(t-y[a])*ex)/area
        const l=((t-y[a])*dx-(s-x[a])*dy)/area
        if(u<-.00001||l<-.00001||l+u>1.00001)continue
        const f=t*W+s
        floor[f]=Math.min(floor[f],z[a]+u*(z[b]-z[a])+l*(z[c]-z[a]))
      }
    }
  })
  // Three spatial scales. Narrow occlusion recedes quickly beneath raised
  // corners. The wider lobe simulates loss of skylight around the footprint.
  const source=document.createElement('canvas')
  source.width=W;source.height=H
  const ctx=source.getContext('2d')!,pixels=ctx.createImageData(W,H)
  shade.material.map=paint(W,H,c=>{
    for(const [falloff,sigma,opacity] of [[.013,.008,.47],[.005,.0027,.65],[.0014,.00072,.88]]){
      for(let i=0;i<floor.length;i++){
        const height=Math.max(0,floor[i])
        pixels.data[4*i+3]=height>.028?0:255*opacity/(1+height*height/(falloff*falloff))
      }
      ctx.putImageData(pixels,0,0)
      c.filter='blur('+Math.max(.7,sigma*W/w)+'px)'
      c.drawImage(source,0,0)
    }
  })
  shade.material.color.setRGB(.002,.0008,.00034)
}

// Fixed objects can share a compact distance-based texture. The long tail
// describes ambient occlusion, the narrow seam the final millimetre of contact.
const stock=new Map<string,T.Texture>()
export function grounding(shade:Shade,width:number,depth:number,round=false){
  const {width:w,height:h}=shade.geometry.parameters
  const id=[width,depth,round,w,h].join()
  if(!stock.has(id)){
    const W=256,H=Math.max(64,Math.round(W*h/w))
    stock.set(id,paint(W,H,c=>{
      const im=c.createImageData(W,H)
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const u=Math.abs(((x+.5)/W-.5)*w),v=Math.abs(((y+.5)/H-.5)*h)
        const a=u-width/2,b=v-depth/2
        const d=round?(Math.hypot(u/width,v/depth)-.5)*width:
          Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)
        const broad=1/(1+Math.max(0,d+.001)**2/.000061)
        const line=1/(1+Math.max(0,d+.00042)**2/.0000027)
        const fade=1-T.MathUtils.smoothstep(Math.max(u/w,v/h),.41,.5)
        im.data[(y*W+x)*4+3]=255*(.46*broad+.54*line)*fade
      }
      c.putImageData(im,0,0)
    }))
  }
  shade.material.map=stock.get(id)!
}
