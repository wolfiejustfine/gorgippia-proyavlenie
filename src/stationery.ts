import * as T from 'three'
import {random,mesh} from './workshop'
import {finish,surfaceNoise,pulp,kraftWear} from './patina'

// Short curved bundles of pulp. Store slope, relief and embedded straw in one
// linear tile. Shadows in the colour texture never enter the normal map.
let tile:T.DataTexture|undefined
export function cellulose(){
  if(tile)return tile
  const side=512,rnd=random(3736)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=side
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!
  ctx.fillStyle='#808000';ctx.fillRect(0,0,side,side)
  ctx.lineCap='round'
  for(let i=0;i<33000;i++){
    const x=rnd()*side,y=rnd()*side,angle=Math.PI*(rnd()-.5)*(i%3?1:.38)
    const length=2+Math.pow(rnd(),2.4)*14,dx=length*Math.cos(angle),dy=length*Math.sin(angle)
    const curl=(rnd()-.5)*.49
    ctx.lineWidth=.48+rnd()**2*1.35
    ctx.strokeStyle=i%13===0?'#2810ff':i%2?'#f8ff00':'#111800'
    ctx.globalAlpha=.16+.64*rnd()**2
    ctx.beginPath()
    for(const a of x>side-19?[0,-side]:[0])for(const b of y<18?[0,side]:y>side-18?[0,-side]:[0]){
      ctx.moveTo(x+a,y+b)
      ctx.quadraticCurveTo(x+a+dx*.5-dy*curl,y+b+dy*.5+dx*curl,x+a+dx,y+b+dy)
    }
    ctx.stroke()
  }
  const fibre=ctx.getImageData(0,0,side,side).data
  const height=new Float32Array(side*side),data=new Uint8ClampedArray(side*side*4)
  const stock=surfaceNoise().image.data as Uint8Array
  for(let i=0;i<height.length;i++){
    height[i]=fibre[i*4]+.40*(stock[i*4+1]-128)+.10*(stock[i*4]-128)
    data[i*4+2]=height[i]
    data[i*4+3]=fibre[i*4+2]
  }
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const i=y*side+x
    data[i*4]=128+1.48*(height[y*side+((x+511)&511)]-height[y*side+((x+1)&511)])
    data[i*4+1]=128+1.48*(height[((y+511)&511)*side+x]-height[((y+1)&511)*side+x])
  }
  tile=new T.DataTexture(new Uint8Array(data.buffer),side,side)
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.magFilter=T.LinearFilter;tile.minFilter=T.LinearMipmapLinearFilter
  tile.anisotropy=4;tile.generateMipmaps=true;tile.needsUpdate=true
  return tile
}

export function stock<M extends T.MeshStandardMaterial>(m:M,kind:'card'|'envelope'|'flap'){
  const card=kind==='card'
  if(navigator.hardwareConcurrency<=4)return finish(m,card?pulp:kraftWear)
  // The flap has its own UV transform, so keep the same physical grain pitch.
  const scale=card?'vec2(2.16,1.93)':kind==='flap'?'vec2(4.16,2.08)':'vec2(3.29,2.76)'
  const fine='texture2D(normalMap,stockUV*'+scale+')'
  m.bumpMap=null
  finish(m,`
    vec4 rag=${fine};
    vec4 haze=texture2D(patina,stockUV*vec2(.73,.59)+.38);
    vec4 speck=texture2D(patina,stockUV*vec2(2.15,1.83));
    float tooth=rag.b-.5;
    float margin=1.-smoothstep(.0,.13,edge);
    float tip=1.-smoothstep(.02,.19,length(distEdge));
    float fleck=smoothstep(.64,.84,.42*speck.g+.28*speck.r+.30*haze.g+margin*.08);
    // A very faint tide line follows the broken capillary front at the edge.
    float wet=edge+.019*(haze.g-.5)+.011*(speck.g-.5)+.012*tooth;
    float tide=(1.-smoothstep(.0,.005,abs(wet-.033)))*smoothstep(.48,.79,haze.g);
    float fibre=clamp(${card?'.925':'.803'}+.72*tooth-.32*rag.a+.24*(haze.g-.5)+.20*(speck.r-.5),.37,1.42);
    vec3 sheet=diffuseColor.rgb*fibre;
    sheet*=mix(vec3(1.),vec3(.69,.46,.28),clamp(.24*margin+.16*tip+.29*tide+.38*fleck,0.,.75));
    float lip=(1.-smoothstep(.0,.0048,edge))*(.48+.65*speck.a);
    sheet+=vec3(.198,.132,.069)*lip;
    ${card?`
      // The ink is absorbed deeper where the fibres are compressed.
      float ink=1.-smoothstep(.053,.21,diffuseColor.g);
      float dry=ink*smoothstep(.55,.78,.46*rag.b+.36*speck.r+.18*speck.g);
      sheet=mix(sheet,vec3(.285,.172,.07),.51*dry);
      roughnessFactor=.87-.18*ink+.13*tooth;
    `:`
      float diagonal=distEdge.x-.085+.18*distEdge.y-.67*distEdge.y+.002*(speck.r-.5);
      float dent=(1.-smoothstep(.0,.009,abs(diagonal)))*tip;
      sheet*=1.-.44*dent;
      sheet+=vec3(.129,.085,.043)*tip*(1.-smoothstep(.0,.005,abs(diagonal-.006)));
      roughnessFactor=.87+.14*tooth-.075*margin;
    `}
    diffuseColor.rgb=sheet;
  `)
  // Let Three provide the derivative-based tangent basis on the two faces.
  m.normalMap=cellulose()
  const previous=m.onBeforeCompile,prior=m.customProgramCacheKey()
  m.onBeforeCompile=(shader,renderer)=>{
    previous.call(m,shader,renderer)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        vec2 slope=(texture2D(normalMap,vNormalMapUv*${scale}).rg-.5)*${card?'.38':'.46'};
        normal=normalize(normal+slope.x*tbn[0]+slope.y*tbn[1]);`)
  }
  m.customProgramCacheKey=()=>prior+'-stationery'
  return m
}

// Join the visible fibre ends along the perimeter of the curved insert.
export function cutEdge(card:T.Mesh,g:T.PlaneGeometry){
  const {widthSegments:w,heightSegments:h}=g.parameters
  const p=g.attributes.position
  const rim:number[]=[],triangles:number[]=[],rng=random(558)
  function add(i:number){
    const j=rim.length/3
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    rim.push(x,y,z,x,y,z-.00034-.00012*rng())
    if(j)triangles.push(j-2,j-1,j,j,j-1,j+1)
  }
  for(let x=0;x<w;x++)add(x)
  for(let y=0;y<h;y++)add(y*(w+1)+w)
  for(let x=w;x>0;x--)add(h*(w+1)+x)
  for(let y=h;y>=0;y--)add(y*(w+1))
  const side=new T.BufferGeometry()
  side.setAttribute('position',new T.Float32BufferAttribute(rim,3))
  side.setIndex(triangles);side.computeVertexNormals()
  const cut=mesh(card,side,new T.MeshStandardMaterial({color:0xaa8152,roughness:.96,side:T.DoubleSide}))
  cut.castShadow=false;cut.receiveShadow=false
}
