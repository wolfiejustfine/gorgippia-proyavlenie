import * as T from 'three'

// The focus is on the desk. A separate low-frequency image of the far wall
// keeps bright sky pixels from bleeding over the silhouettes of the boxes.
export function roomOptics(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,room:T.Scene,wall:T.Scene,exterior:T.Scene,weak:boolean){
  const windowView=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace,samples:weak?0:2})
  const outside=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace})
  const visible=new T.Box3()
  const panes=new T.Box3(new T.Vector3(-.04,-.091,-.59),new T.Vector3(1.09,.65,-.51))
  const frustum=new T.Frustum(),clip=new T.Matrix4()
  const eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const quad=new T.PlaneGeometry(2,2)
  const vertexShader='varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const ivec=new T.Vector2()
  const blur=new T.ShaderMaterial({
    uniforms:{image:{value:windowView.texture},offset:{value:ivec}},
    depthTest:true,depthWrite:false,vertexShader:vertexShader.replace('xy,0.,1.','xy,1.,1.'),
    fragmentShader:`
    varying vec2 coord;
    uniform sampler2D image;
    uniform vec2 offset;
    void main(){
      vec2 d=offset*1.86;
      vec3 c=texture2D(image,coord).rgb*4.;
      c+=texture2D(image,coord+d).rgb;
      c+=texture2D(image,coord-d).rgb;
      c+=texture2D(image,coord+vec2(-d.x,d.y)).rgb;
      c+=texture2D(image,coord+vec2(d.x,-d.y)).rgb;
      gl_FragColor=vec4(c*.125,1.);
      #include <colorspace_fragment>
    }`
  })
  // Fill the far plane only where the opaque geometry left pixels uncovered.
  // Dust, glows and the lens still blend over the wall in the transparent pass.
  const background=new T.Mesh(quad,blur)
  background.frustumCulled=false
  background.renderOrder=10
  room.add(background)
  const finish=new T.Scene()
  const stock=new T.ShaderMaterial({
    uniforms:{image:{value:new T.FramebufferTexture(1,1)},px:{value:ivec}},
    depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`
    varying vec2 coord;
    uniform sampler2D image;
    uniform vec2 px;
    // The framebuffer contains the display-referred ACES result.
    float grain(vec2 seed){
      vec3 p=fract(vec3(seed.xyx)*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    void main(){
      vec3 c=texture2D(image,coord).rgb;
      float luma=dot(c,vec3(.26,.64,.10));
      vec3 spill=vec3(0.);
      for(int i=1;i<=8;i++){
        float a=float(i)*2.399963;
        vec2 shift=vec2(cos(a),sin(a))*(float(i)*1.8)*px;
        vec3 glow=texture2D(image,coord+shift).rgb;
        spill+=max(glow-vec3(.79,.52,.33),0.);
      }
      c+=spill*vec3(.04,.023,.009);
      vec2 r=coord-.5;
      c*=1.-.23*dot(r,r);
      c=mix(vec3(luma),c,.83);
      c=vec3(.013,.009,.006)+c*vec3(1.,.992,.951);
      float noise=grain(gl_FragCoord.xy)+grain(-gl_FragCoord.yx+151.)-1.;
      c+=noise*(.014+.014*luma);
      gl_FragColor=vec4(c,1.);
    }`
  })
  finish.add(new T.Mesh(quad,stock))
  const previous=new T.Matrix4(),projection=new T.Matrix4()
  const css=new T.Vector2()
  let native=1,current=0
  let still=new T.FramebufferTexture(1,1)
  let motion:{texture:T.FramebufferTexture,dpr:number}[]=[]
  let cost=0,level=0,frames=0,wasPanning=false
  function buffer(w:number,h:number){
    const t=new T.FramebufferTexture(Math.max(1,Math.floor(w)),Math.max(1,Math.floor(h)))
    t.magFilter=t.minFilter=T.LinearFilter
    return t
  }
  // Scale the WebGL drawing buffer as a whole, including the final colour pass.
  // CSS size, hit testing and overlay resolution stay fixed.
  function quality(next:number){
    if(next===current)return
    const surface=motion[next-1]
    renderer.setDrawingBufferSize(css.x,css.y,surface?.dpr??native)
    stock.uniforms.image.value=surface?.texture??still
    current=next
  }
  room.background=null
  return {
    landscape:outside.texture,
    restore(){quality(0)}, 
    resize(w:number,h:number){
      ivec.set(1/w,1/h)
      windowView.setSize(Math.ceil(w/1.94),Math.ceil(h/1.94))
      if(!weak)outside.setSize(windowView.width,windowView.height)
      still.dispose()
      for(const item of motion)item.texture.dispose()
      renderer.getSize(css);native=renderer.getPixelRatio();current=0
      still=buffer(w,h)
      stock.uniforms.image.value=still
      motion=[]
      if(!weak&&w*h>610000){
        // Keep the canvas and overlay at their native size. Reduced surfaces
        // are allocated on the GPU only if a sustained slow pan needs them.
        for(const [limit,scale] of [[1090000,.84],[640000,.68]]){
          const dpr=native*Math.min(scale,Math.sqrt(limit/(w*h)))
          motion.push({texture:buffer(css.x*dpr,css.y*dpr),dpr})
        }
      }
      cost=level=frames=0;wasPanning=false
      projection.identity()
    },
    render(panTime=0){
      const needsShadow=renderer.shadowMap.needsUpdate
      const changed=!previous.equals(camera.matrixWorld)||!projection.equals(camera.projectionMatrix)
      const panning=changed&&panTime>0&&motion.length>0
      if(panning&&wasPanning){
        cost=cost?cost*.76+panTime*.24:panTime
        frames++
        if(frames>=5&&cost>.033&&level<2||frames>=24&&cost<.018&&level>0){
          level=cost>.048?2:level+(cost>.033?1:-1)
          frames=0;cost=0
        }
      }
      wasPanning=panning
      if(changed){
        if(!weak&&frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsBox(panes)){
          // Include a guard band for refraction and the sky filter.
          visible.copy(panes).applyMatrix4(clip)
          const w=outside.width,h=outside.height
          const left=Math.max(0,Math.floor((1+visible.min.x)*w*.5)-14)
          const bottom=Math.max(0,Math.floor((1+visible.min.y)*h*.5)-14)
          outside.scissor.set(left,bottom,w-left,h-bottom)
          outside.scissorTest=true
          renderer.setRenderTarget(outside)
          renderer.render(exterior,camera)
        }
        renderer.setRenderTarget(windowView)
        renderer.render(wall,camera)
        renderer.setRenderTarget(null)
        previous.copy(camera.matrixWorld)
        projection.copy(camera.projectionMatrix)
      }
      renderer.shadowMap.needsUpdate=needsShadow
      quality(panning?level:0)
      renderer.render(room,camera)
    },
    finish(){
      if(weak)return
      renderer.copyFramebufferToTexture(stock.uniforms.image.value)
      renderer.render(finish,eye)
    }
  }
}
