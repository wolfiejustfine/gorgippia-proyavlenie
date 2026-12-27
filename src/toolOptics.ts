import * as T from 'three'
import {V} from './workshop'
import type {lamp} from './lamp'

// Reproject the actual cabinet meshes with the existing renderer. Only the
// moving lamp needs another pass, and only while its joint is being adjusted.
export function toolOptics(renderer:T.WebGLRenderer,room:T.Scene,fixture:ReturnType<typeof lamp>,loupe:T.Group,keyProp:T.Group){
  const studio=new T.Scene()
  studio.environment=room.environment
  studio.environmentIntensity=.68
  const soft=new T.DirectionalLight(0xffe6bf,2.4)
  soft.position.set(-.3,.62,.27)
  const edge=new T.DirectionalLight(0xb7d2ef,1.3)
  edge.position.set(.9,.38,-.4)
  studio.add(soft,edge,new T.HemisphereLight(0xfff3e5,0xaa7b64,.65))
  const cam=new T.OrthographicCamera(-1,1,1,-1,.01,2)
  const paper=document.createElement('canvas'),pixels=paper.getContext('2d')!
  const target=new T.WebGLRenderTarget(1,1,{samples:4})
  target.texture.colorSpace=T.SRGBColorSpace
  const shapes=new Map<string,HTMLCanvasElement>()
  const lamp=fixture.base.clone()
  const rig=lamp.children[0],hinge=rig.children[0],key=lamp.getObjectByName('lamp-switch')!.children[1]
  function paint(object:T.Object3D,w:number,h:number,span:number,center:T.Vector3,eye:T.Vector3){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    const ctx=c.getContext('2d')!
    cam.left=-span/2;cam.right=span/2;cam.bottom=-span*h/w/2;cam.top=-cam.bottom
    cam.position.copy(eye).add(center);cam.up.set(0,0,-1)
    if(object===lamp)cam.up.set(0,1,0)
    cam.lookAt(center);cam.updateProjectionMatrix()
    studio.add(object)
    const prev=renderer.getRenderTarget(),clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
    target.setSize(w,h)
    const data=pixels.createImageData(w,h)
    try{
      renderer.setRenderTarget(target);renderer.setClearColor(0,0)
      renderer.render(studio,cam)
      renderer.readRenderTargetPixels(target,0,0,w,h,new Uint8Array(data.data.buffer))
    }finally{
      renderer.setRenderTarget(prev);renderer.setClearColor(clear,alpha)
      studio.remove(object)
    }
    paper.width=w;paper.height=h;pixels.putImageData(data,0,0)
    ctx.translate(0,h);ctx.scale(1,-1);ctx.drawImage(paper,0,0)
    return c
  }
  function stock(id:'loupe'|'pencil'|'key'){
    if(!shapes.has(id)){
      const glass=id==='loupe'
      const o=(glass?loupe:id==='key'?keyProp:room.getObjectByName('desk-pencil')!).clone()
      o.position.set(0,0,0);o.quaternion.identity();o.visible=true
      if(glass)o.getObjectByName('optical-glass')!.visible=false
      const c=id==='key'?paint(o,792,330,.121,V(),V(0,.6,0)):glass?paint(o,512,512,.073,V(),V(0,.6,0)):
        paint(o,1024,84,.152,V(-.001,0,0),V(0,.6,0))
      shapes.set(id,c)
    }
    return shapes.get(id)!
  }
  let previous='',picture:HTMLCanvasElement,control=V(),shade=V()
  function image(canvas:HTMLCanvasElement){
    const tag=JSON.stringify(fixture.pose)
    if(previous!==tag){
      previous=tag
      rig.quaternion.copy(fixture.base.children[0].quaternion)
      hinge.quaternion.copy(fixture.base.children[0].children[0].quaternion)
      key.position.y=fixture.toggle.children[1].position.y
      lamp.visible=true
      soft.intensity=fixture.pose.on?1.7:.42
      studio.environmentIntensity=fixture.pose.on?.55:.38
      picture=paint(lamp,456,448,.354,V(-.269,.145,.074),V(.29,.34,.88))
      soft.intensity=2.4;studio.environmentIntensity=.68
      control=key.getWorldPosition(V()).project(cam)
      shade=lamp.getObjectByName('lamp-shade')!.getWorldPosition(V()).project(cam)
    }
    if(canvas.dataset.pose===tag)return
    canvas.dataset.pose=tag
    canvas.width=picture.width;canvas.height=picture.height
    canvas.getContext('2d')!.drawImage(picture,0,0)
    const root=canvas.parentElement!
    for(const [name,v] of [['switch',control],['hood',shade]] as const){
      root.style.setProperty('--'+name+'-x',(v.x*.5+.5)*100+'%')
      root.style.setProperty('--'+name+'-y',(1-v.y)*50+'%')
    }
  }
  // The desk uses different lighting and an offscreen render target. Start
  // linking these shaders while the viewer is still looking at the room.
  let prepared=false
  function prepare(){
    if(prepared)return
    prepared=true
    const objects=[keyProp.clone(),loupe.clone(),room.getObjectByName('desk-pencil')!.clone(),lamp]
    const prev=renderer.getRenderTarget()
    try{
      studio.add(...objects)
      renderer.setRenderTarget(target)
      void renderer.compileAsync(studio,cam)
    }finally{
      renderer.setRenderTarget(prev)
      studio.remove(...objects)
    }
  }
  return {image,stock,prepare}
}
