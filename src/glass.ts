import type {Point} from './instruments'

// Keep the typography, SVG, layer blend and subpixel transforms of the real
// sheets. A second, tightly clipped DOM viewport shares the browser's fonts.
// Canvas pixels are copied only for the changing source in the field of view.
let css:CSSStyleSheet|undefined
let aberration=''
function lensMap(){
  if(aberration)return aberration
  const c=document.createElement('canvas'),s=192
  c.width=c.height=s
  const ctx=c.getContext('2d')!,im=ctx.createImageData(s,s)
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){
    const u=x*2/s-1,v=y*2/s-1
    const f=110*Math.min(1,Math.hypot(u,v)*1.45)**5,k=(y*s+x)*4
    im.data[k]=128+u*f;im.data[k+1]=128+v*f;im.data[k+3]=255
  }
  ctx.putImageData(im,0,0)
  return aberration=c.toDataURL()
}
type Copy={node:HTMLElement,watch:MutationObserver}
export class Glass{
  private sheet:HTMLElement
  private copies=new Map<HTMLElement,Copy>()
  private spot={x:0,y:0}
  private bg:HTMLCanvasElement
  constructor(private plane:HTMLElement,host:HTMLElement){
    if(!css){
      css=new CSSStyleSheet()
      css.replaceSync(Array.from(document.styleSheets).flatMap(s=>Array.from(s.cssRules,r=>r.cssText)).join('\n'))
    }
    const root=host.attachShadow({mode:'closed'})
    root.adoptedStyleSheets=[css]
    root.innerHTML=`<svg width="0" height="0" style="position:absolute"><defs>
      <filter id="convex" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feImage href="${lensMap()}" result="displacement" preserveAspectRatio="none"/>
        <feDisplacementMap in="SourceGraphic" in2="displacement" scale="4" xChannelSelector="R" yChannelSelector="G"/>
      </filter></defs></svg>
      <div id="mystery" class="mDesk" inert style="position:absolute;inset:0;overflow:hidden;background:none;filter:url(#convex)">
        <div class="dPlane" style="animation:none"><canvas style="position:absolute;transform-origin:0 0"></canvas></div>
      </div>`
    this.sheet=root.querySelector('.dPlane')!
    this.bg=root.querySelector('canvas')!
  }
  background(wood:HTMLCanvasElement,origin:Point,k:number){
    const c=this.bg
    c.width=wood.width;c.height=wood.height
    c.style.cssText=`position:absolute;left:${-origin.x/k}px;top:${-origin.y/k}px;width:${innerWidth/k}px;height:${innerHeight/k}px`
    c.getContext('2d')!.drawImage(wood,0,0)
  }
  private add(original:HTMLElement){
    const node=original.cloneNode(true) as HTMLElement
    node.style.transition='none'
    this.sheet.append(node)
    const watch=new MutationObserver(changes=>{
      if(changes.some(x=>x.target!==original)){
        this.remove(original)
        if(this.plane.isConnected&&original.isConnected)this.add(original)
      }else{
        node.className=original.className
        node.style.cssText=original.style.cssText
      }
    })
    watch.observe(original,{subtree:true,childList:true,attributes:true,characterData:true})
    this.copies.set(original,{node,watch})
    this.copyCanvases(original)
  }
  private remove(el:HTMLElement){
    const c=this.copies.get(el)
    c?.watch.disconnect();c?.node.remove();this.copies.delete(el)
  }
  private copyCanvases(el:HTMLElement){
    const c=this.copies.get(el)!
    const targets=c.node.querySelectorAll('canvas')
    el.querySelectorAll('canvas').forEach((a,i)=>{
      const b=targets[i]
      if(!b||a.width===0)return
      if(a.width!==b.width||a.height!==b.height){b.width=a.width;b.height=a.height}
      const ctx=b.getContext('2d')!
      ctx.globalCompositeOperation='copy';ctx.drawImage(a,0,0)
    })
  }
  changed(id:number){
    for(const o of this.copies.keys())if(o.dataset.item===String(id))this.copyCanvases(o)
  }
  track(loc:Point,lifted=false){
    this.sheet.parentElement!.classList.toggle('tCold',!!this.plane.closest('.tCold'))
    this.spot=loc
    const mag=lifted?2.45:2.08
    this.sheet.style.transform=`translate(81px,81px) scale(${mag}) translate(${-loc.x}px,${-loc.y}px)`
    this.sheet.classList.toggle('joined',this.plane.classList.contains('joined'))
    this.check()
  }
  check(){
    const {x,y}=this.spot
    for(const el of this.plane.querySelectorAll<HTMLElement>('.dItem,.tRuler,.tPencil')){
      const xx=Number(el.dataset.x),yy=Number(el.dataset.y)
      const near=Math.hypot(xx-x,yy-y)<(el.matches('.dItem')?390:265)
      if(!near)this.remove(el)
      else if(!this.copies.has(el))this.add(el)
    }
  }
  close(){for(const o of this.copies.keys())this.remove(o)}
}
