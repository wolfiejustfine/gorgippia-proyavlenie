import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {finish,polish,brassWear} from './patina'
import dawn from './assets/dawn.webp'

export const pi=Math.PI
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export function random(seed=37){return ()=>((seed=seed*16807%2147483647)/2147483647)}
export function place<O extends T.Object3D>(parent:T.Object3D,o:O,x=0,y=0,z=0){
  o.position.set(x,y,z)
  parent.add(o)
  return o
}
export const group=(parent:T.Object3D,...p:number[])=>place(parent,new T.Group(),...p)
export const mesh=(parent:T.Object3D,geom:T.BufferGeometry,mat:T.Material,...p:number[])=>{
  const m=place(parent,new T.Mesh(geom,mat),...p)
  m.castShadow=m.receiveShadow=true
  return m
}
export function box(g:T.Object3D,m:T.Material,w:number,h:number,d:number,x:number,y:number,z:number,r=0){
  return mesh(g,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
}
export const turn=(parent:T.Object3D,m:T.Material,profile:number[][],...p:number[])=>mesh(parent,
  new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),80),m,...p)
export function rod(g:T.Object3D,m:T.Material,r:number,a:number[],b:number[],end=r,segs=24){
  const A=V(...a),B=V(...b),dir=B.clone().sub(A)
  const o=mesh(g,new T.CylinderGeometry(end,r,dir.length(),segs),m,...A.lerp(B,.5).toArray())
  o.quaternion.setFromUnitVectors(V(0,1),dir.normalize())
  return o
}
export function paint(w:number,h:number,fn:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  fn(canvas.getContext('2d')!)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  return tex
}
export const mat=(color:T.ColorRepresentation,roughness=.76,metalness=0,params:T.MeshStandardMaterialParameters={})=>
  new T.MeshStandardMaterial({color,roughness,metalness,...params})

export async function surfaces(){
  const files=import.meta.glob('./assets/pbr/*.webp',{eager:true,import:'default'}) as Record<string,string>
  const loader=new T.TextureLoader()
  const maps:Record<string,T.Texture>={}
  await Promise.all(Object.entries({...files,dawn}).map(async ([name,url])=>{
    const tex=await loader.loadAsync(url)
    if(name.includes('Diffuse')||name==='dawn')tex.colorSpace=T.SRGBColorSpace
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=6
    maps[name.split('/').pop()!.replace('.webp','')]=tex
  }))
  const pbr=(name:string,normal:number,u=1,v=1)=>{
    const map=maps[name+'-Diffuse'],normalMap=maps[name+'-nor_gl'],roughnessMap=maps[name+'-Rough']
    for(const t of [map,normalMap,roughnessMap])t.repeat.set(u,v)
    return {map,normalMap,normalScale:new T.Vector2(normal,normal),roughnessMap}
  }
  const grain=pbr('wood_table_worn',.91),iron=pbr('rusty_iron',.55),linen=pbr('rough_linen',.65,1,1.8)
  const metal=mat(0xb19482,.67,.67,iron)
  const brass=finish(mat(0xf6c783,.43,.75,{...iron,map:null}),brassWear)
  brass.envMapIntensity=2.2
  const wood=mat(0xffeedf,.66,0,{...grain,map:maps['walnut-Diffuse']})
  const table=finish(mat(0xfff0de,.63,0,{...grain,map:maps['walnut-Diffuse']}),polish)
  table.normalScale.setScalar(1.34)
  table.envMapIntensity=.56
  const darkWood=mat(0xbc9b87,.86,0,grain)
  const ink=mat(0x211c18)
  const rnd=random()
  const fiber=paint(1024,1024,c=>{
    c.fillStyle='#fffaee';c.fillRect(0,0,1024,1024)
    // Mottled pulp and darker edges where the stock has absorbed moisture.
    c.globalCompositeOperation='multiply'
    c.globalAlpha=.16
    c.drawImage(iron.roughnessMap.image,0,0,1024,1024)
    c.globalAlpha=.14
    c.drawImage(linen.roughnessMap.image,0,0,1024,1024)
    c.globalCompositeOperation='source-over';c.globalAlpha=1
    for(let i=0;i<4;i++){
      const aging=c.createLinearGradient(0,0,0,92)
      aging.addColorStop(0,'#67381563');aging.addColorStop(.065,'#a467383e')
      aging.addColorStop(.5,'#99541b0f');aging.addColorStop(1,'#88633100')
      c.fillStyle=aging;c.fillRect(0,0,1024,98)
      c.translate(1024,0);c.rotate(pi/2)
    }
    for(let i=0;i<46000;i++){
      const x=rnd()*1024,y=rnd()*1024
      c.fillStyle='rgba(95,48,20,'+rnd()*.123+')'
      c.fillRect(x,y,1+rnd()*3,1)
      if(i<2800){
        c.beginPath();c.arc(x,y,rnd()**6*7,0,7);c.fill()
      }
    }
  })
  const paper=mat(0xe6bf8c,.86,0,{map:fiber,bumpMap:fiber,bumpScale:.0003})
  const shadow=paint(128,128,c=>{
    c.filter='blur(8px)';c.fillStyle='black';c.fillRect(20,20,88,88)
  })
  const round=paint(192,192,c=>{
    c.fillStyle='black';c.filter='blur(8px)';c.beginPath();c.arc(96,96,63,0,7);c.fill()
  })
  const halo=paint(256,256,c=>{
    const grad=c.createRadialGradient(128,128,0,128,128,128)
    for(const stop of [0,.16,.34,.65,1])grad.addColorStop(stop,'rgba(255,255,255,'+(1-stop)**3+')')
    c.fillStyle=grad;c.fillRect(0,0,256,256)
  })
  function contact(parent:T.Object3D,x:number,z:number,w:number,d:number,opacity=.8,soft=false,y=.00018){
    const o=place(parent,new T.Mesh(new T.PlaneGeometry(w*1.45,d*1.45),new T.MeshBasicMaterial({
      map:soft?round:shadow,color:0x100603,transparent:true,opacity,depthWrite:false
    })),x,y,z)
    o.rotation.x=-pi/2
    return o
  }
  return {grain,wood,table,darkWood,iron,metal,brass,ink,linen,fiber,paper,cloth:maps['cloth-Diffuse'],dawn:maps.dawn,halo,contact}
}
export type Surfaces=Awaited<ReturnType<typeof surfaces>>

// The windows and incandescent softbox reflected by the hardware. Linear HDR radiance.
export function studioLight(){
  const w=512,h=256,data=new Float32Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h
    let a=.08+.14*v,b=.05+.10*v,d=.034+.08*v
    if(Math.abs(u-.29)<.118&&v>.49&&v<.78&&Math.abs(u-.29)>.004){a+=1.2;b+=2.2;d+=4.5}
    if(Math.abs(u-.87)<.045&&v>.49&&v<.88){a+=3;b+=1.6;d+=.62}
    const q=Math.exp(-((u-.61)**2*1250+(v-.69)**2*170))
    data.set([a+q*19,b+q*10,d+q*4,1],(y*w+x)*4)
  }
  const env=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
  return env
}
