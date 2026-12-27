import {magnifier} from './magnifier'
import * as T from 'three'
import {box,group,mat,mesh,paint,pi,place,random,type Surfaces} from './workshop'
import {stock,cutEdge} from './stationery'
import {finish,acetate} from './patina'
import {board} from './boards'
import {imprint} from './contact'
import {casket} from './casket'
import {fitting} from './metal'

export const ids=['key','loupe','letter'] as const
export type Id=typeof ids[number]
export const titles={key:'Старинный ключ',loupe:'Латунная лупа',letter:'Конверт'}
export const strip={x:.231,z:.231,w:.199,h:.047,yaw:-.646}

function envelope(set:T.Group,s:Surfaces){
  const kraft=mat(0xad8155,.87,0,{map:s.fiber,bumpMap:s.fiber,bumpScale:.0015,side:T.DoubleSide})
  const flapPaper=stock(kraft.clone(),'flap')
  stock(kraft,'envelope')
  // Crease the two free corners. Let the displacement taper out well
  // before the hinge, so the opening flap keeps its line of contact.
  const crease=(p:T.Vector3)=>{
    const u=p.x/.1315,v=p.z/.1105
    const fold=Math.abs(u)*.86+v
    const tip=Math.max(0,(fold-1.48)/.38)
    const edge=Math.max(Math.abs(u),v)**15
    const wave=Math.sin(u*39+v*34)+.48*Math.sin(56*u-19*v)
    p.y+=Math.max(v,0)*edge*(.00032+.00018*wave)
      +tip*tip*(.0022+.00062*wave+.00072*Math.cos(fold*49))
    p.z-=.00135*tip**4
    p.x-=Math.sign(u)*.00165*tip**4
  }
  board(set,kraft,.263,.0025,.221,0,0,0,.00081,57,1,51,crease)
  const joint=group(set,0,.00132,-.109)
  const flap=new T.Shape()
  flap.moveTo(-.131,0);flap.lineTo(-.006,-.119);flap.quadraticCurveTo(0,-.124,.006,-.119)
  flap.lineTo(.131,0);flap.closePath()
  const geo=new T.ExtrudeGeometry(flap,{depth:.00047,bevelEnabled:false})
  const uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3+.5,1+uv.getY(i)*6)
  mesh(joint,geo,flapPaper).rotation.x=-pi/2
  const seam=mat(0x532c17,.92)
  for(const sign of [-1,1]){
    const edge=box(joint,seam,.173,.00026,.00045,.066*sign,.00056,.061)
    edge.rotation.y=sign*.752
  }
  const lines=paint(1200,1010,c=>{
    c.drawImage(s.fiber.image,0,0,1200,1010)
    for(const dy of [0,3,7]){
      c.strokeStyle=dy===0?'#532105c4':dy===3?'#fce5b796':'#70462733'
      c.lineWidth=dy===0?4:2;c.beginPath();c.moveTo(0,1009-dy);c.lineTo(607,423-dy);c.lineTo(1200,1009-dy);c.stroke()
    }
    const r=random()
    // Creases in the stressed corners of the envelope.
    for(const a of [-1,1])for(const b of [-1,1]){
      c.save();c.translate(a<0?1200:0,b<0?1010:0);c.scale(a,b)
      for(let j=0;j<12;j++){
        const sx=12+r()*68,sy=r()*12
        const rise=24+r()*54
        c.beginPath();c.moveTo(sx,sy);c.quadraticCurveTo(sx*.63,rise*.46,0,rise)
        c.lineWidth=r()*3+.89;c.strokeStyle='#5e351350';c.stroke()
        c.save();c.translate(-1.5,-1);c.lineWidth=1.5;c.strokeStyle='#fff3b791';c.stroke();c.restore()
      }
      c.restore()
    }
    for(let i=0;i<5000;i++){
      const x=r()*1200,y=r()*1010
      if(Math.min(x,y,1200-x,1010-y)<r()*57){c.fillStyle='#77462265';c.fillRect(x,y,2,2)}
    }
  })
  const skin=new T.PlaneGeometry(.2612,.2192,57,51)
  skin.rotateX(-pi/2)
  const skinPos=skin.attributes.position,p=new T.Vector3()
  for(let i=0;i<skinPos.count;i++){
    p.fromBufferAttribute(skinPos,i)
    crease(p)
    skinPos.setXYZ(i,p.x,p.y,p.z)
  }
  skin.computeVertexNormals()
  mesh(set,skin,stock(mat(0xb79270,.88,0,{map:lines,bumpMap:lines,bumpScale:.001}),'envelope'),0,.00135,0)
  const paper=paint(1120,920,c=>{
    c.drawImage(s.fiber.image,0,0,1120,920)
    const r=random()
    for(let i=0;i<1900;i++){
      const x=r()*1120,y=r()*920
      c.fillStyle='rgba(141,77,31,'+r()*.19+')'
      c.beginPath();c.arc(x,y,Math.pow(r(),4)*3,0,7);c.fill()
    }
    c.translate(560,454);c.rotate(-.048);c.scale(1.47,1.78)
    c.strokeStyle=c.fillStyle='#38241bca';c.textAlign='center'
    for(const [rad,w] of [[152,3],[145,1.5],[112,1.6]]){
      c.beginPath();c.arc(0,0,rad,0,pi*2);c.lineWidth=w;c.stroke()
    }
    c.font='italic 136px Georgia';c.fillText('50',0,24)
    c.font='20px Georgia';c.fillText('1977 — 2027',0,78)
    c.font='bold 21px Georgia'
    for(const [line,step,bottom] of [['ГОРГИППИЯ',.236,false],['АНАПА',.272,true]] as const){
      Array.from(line).forEach((ch,i)=>{
        c.save();c.rotate((i-(line.length-1)/2)*step*(bottom?-1:1))
        c.fillText(ch,0,bottom?136:-122);c.restore()
      })
    }
    for(const sign of [-1,1]){
      c.beginPath();c.arc(sign*129,3,4,0,7);c.fill()
      for(let i=0;i<3;i++){
        c.beginPath();c.moveTo(sign*183,-12+i*16)
        c.bezierCurveTo(sign*235,-55+i*16,sign*252,31+i*16,sign*314,-12+i*16);c.stroke()
      }
    }
    c.fillStyle='#fff4dd87'
    for(let i=0;i<18000;i++)c.fillRect(r()*692-346,r()*320-160,1.6,1.3)
  })
  const g=new T.PlaneGeometry(.173,.154,94,74)
  const deckle=random(621)
  const pos=g.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)/.0865,y=pos.getY(i)/.077
    const cx=Math.max(.0865*Math.abs(x)-.0837,0),cy=Math.max(.077*Math.abs(y)-.0742,0)
    const radius=Math.max(Math.hypot(cx,cy),.0028)
    pos.setX(i,pos.getX(i)-Math.sign(x)*cx*(1-.0028/radius))
    pos.setY(i,pos.getY(i)-Math.sign(y)*cy*(1-.0028/radius))
    const border=Math.max(Math.abs(x),Math.abs(y))**19
    pos.setX(i,pos.getX(i)+Math.abs(x)**24*(deckle()-.5)*.00026)
    pos.setY(i,pos.getY(i)+Math.abs(y)**24*(deckle()-.5)*.00025)
    const crease=Math.exp(-((1.66+x+y+.023*Math.sin(16*y))**2)/.0019)
    pos.setZ(i,.0071*x*x+.0031*y*y-.0024*y*x+.00269-.00054*crease+.00027*Math.sin(6*x+2*y)
      +border*(.00031*Math.sin(18*x+20*y)+.00012*(deckle()-.5)))
  }
  g.computeVertexNormals()
  const card=mesh(set,g,stock(mat(0xe1c7b1,.84,0,{map:paper,bumpMap:s.fiber,bumpScale:.00043,side:T.DoubleSide}),'card'),.003,0,.005)
  cutEdge(card,g)
  card.renderOrder=-1
  card.rotation.set(-pi/2,0,.061)
  const shade=s.contact(set,.008,.01,.178,.155,.91,false,.00201)
  shade.position.set(.003,.00201,.005)
  shade.rotateZ(.061)
  imprint(shade,card,navigator.hardwareConcurrency>4?448:192)
  // Rotate the cover back from its top crease, lifting the print first.
  return (v:number)=>{
    card.position.y=v*.068
    card.position.z=.005+v*.083
    card.rotation.x=-pi/2+v*.46
    joint.rotation.x=-Math.max(0,(v-.33)*1.5)*2.65
    shade.visible=v<.16
    shade.material.opacity=.95*(1-T.MathUtils.smoothstep(v,0,.16))

  }
}

function negative(s:Surfaces,pics:T.Texture[]){
  // One high-resolution contact sheet is shared by the tabletop and lens.
  return paint(4096,928,c=>{
    c.fillStyle='#241710';c.fillRect(0,0,4096,928)
    const rnd=random()
    for(let i=0;i<4;i++){
      const im=pics[[1,0,4,2][i]].image
      const w=im.width,h=im.height,k=Math.min(w/955,h/656)
      c.filter='grayscale(1) invert(1) contrast(1.17) sepia(.65) brightness(1.25)'
      c.drawImage(im,(w-955*k)/2,(h-656*k)/2,955*k,656*k,1024*i+34,137,955,656)
      c.filter='none'
      c.fillStyle='#ffc27c';c.font='38px monospace';c.fillText('0'+(i+1)+' A    ▸',1024*i+48,130)
    }
    for(let j=0;j<32000;j++){
      c.fillStyle=j%2?'#25140233':'#ffce9633';c.fillRect(rnd()*4096,rnd()*928,rnd()*3,2)
    }
    c.strokeStyle='#ba8b6180';c.lineWidth=7;c.strokeRect(4,4,4088,920)
    for(let i=0;i<40;i++)for(const y of [22,846]){
      const x=21+i*102.4
      c.fillStyle='#ffcb95a3';c.fillRect(x-4,y-5,64,65)
      c.fillStyle='#140d0b';c.fillRect(x-3,y-2,64,64)
      c.clearRect(x,y,57,57)
    }
  })
}

export async function props(scene:T.Scene,s:Surfaces,pics:T.Texture[]){
  const [key,loupe]=await Promise.all([fitting('key',s),fitting('loupe',s)])
  const zHeight=(o:T.Group)=>new T.Box3().setFromObject(o).max.y
  const letter=group(scene,-.013,.00144,.20)
  letter.rotation.y=.211
  const stock=group(letter)
  stock.scale.set(1.055,1,1.073)
  const open=envelope(stock,s)
  stock.traverse(o=>{if(o instanceof T.Mesh)o.material.userData.penumbra=true})
  place(scene,key,.313,zHeight(key)+.0001,.122);key.rotation.y=.727
  const lh=zHeight(loupe)
  place(scene,loupe,.236,lh+.0002,.098)
  const bodies={key,loupe,letter}
  const objects=ids.map(id=>bodies[id])
  const shadows={
    letter:s.contact(scene,-.013,.20,.278,.238,.91),
    key:s.contact(scene,.313,.122,.11,.050,.94),
    loupe:s.contact(scene,.236,.098,.077,.077,.92,true)
  }
  shadows.letter.rotateZ(.211);shadows.key.rotateZ(.727)
  const full=navigator.hardwareConcurrency>4
  imprint(shadows.letter,letter,full?512:192)
  imprint(shadows.key,key,full?416:160)
  imprint(shadows.loupe,loupe,full?288:144)
  const chest=casket(scene,s,pics[1])
  const home=ids.map(id=>({p:bodies[id].position.clone(),q:bodies[id].quaternion.clone()}))
  const film=group(scene,strip.x,.001,strip.z)
  film.rotation.y=strip.yaw
  const tex=negative(s,pics)
  const filmMat=finish(mat(0x413731,.53,.17,{map:tex,alphaTest:.5,side:T.DoubleSide}),acetate)
  filmMat.envMapIntensity=.27
  filmMat.userData.penumbra=true
  filmMat.emissiveMap=tex;filmMat.emissive.set(0xfff1de);filmMat.emissiveIntensity=0
  const arc=new T.PlaneGeometry(strip.w,strip.h,52,10)
  const vertices=arc.attributes.position
  for(let i=0;i<vertices.count;i++){
    const u=vertices.getX(i)/strip.w*2,v=vertices.getY(i)/strip.h*2
    vertices.setZ(i,.00037*v*v+.00061*u**6-.00045)
  }
  arc.computeVertexNormals()
  const trackShade=s.contact(film,0,0,strip.w*1.03,strip.h*1.09,.82,false,-.00089)
  trackShade.material.map=paint(1024,256,c=>{
    c.fillStyle='black';c.filter='blur(4px)';c.fillRect(162,46,699,165)
  })
  const image=mesh(film,arc,filmMat)
  image.rotation.x=-pi/2
  const optics=magnifier(loupe,lh,tex,s.table.map!,strip.w,strip.h)
  const contactStrength={letter:shadows.letter.material.opacity,key:shadows.key.material.opacity,loupe:shadows.loupe.material.opacity}
  return {chest,objects,bodies,home,shadows,contactStrength,open,film,lh,filmMat,...optics}
}
