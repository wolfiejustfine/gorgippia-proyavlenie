import * as T from 'three'

// Spring tongs in the coordinate system of the bath's overhead camera.
// The bottom jaw runs just below the margin. The rubber tip closes first,
// then the wet corner and the tool travel as one to the cut back to the desk.
export function printTongs(){
  const rig=new T.Group(),tool=new T.Group()
  const red=new T.DirectionalLight(0xff9780,2.4)
  red.position.set(-5,2,6)
  const rim=new T.DirectionalLight(0xffc7a6,1.05)
  rim.position.set(3,-2,2)
  rig.add(tool,red,rim,new T.HemisphereLight(0xf47151,0x510c06,1.6))
  const steel=new T.MeshPhongMaterial({color:0xb1a093,specular:0xedd8ba,shininess:64})
  const rubber=new T.MeshPhongMaterial({color:0x4e3e38,specular:0x605258,shininess:24})
  const inset=new T.MeshPhongMaterial({color:0x291e1a,specular:0x44332b,shininess:15})
  const arm=new T.Shape()
  arm.moveTo(-11,-9);arm.lineTo(-11,-34);arm.bezierCurveTo(-10,-50,-15,-68,-16,-98)
  arm.lineTo(-16,-350);arm.lineTo(16,-350);arm.lineTo(16,-98)
  arm.bezierCurveTo(15,-68,10,-50,11,-34);arm.lineTo(11,-9);arm.closePath()
  const jaw=new T.Shape()
  jaw.moveTo(-16,-37);jaw.lineTo(-16,1);jaw.quadraticCurveTo(-16,9,-9,9)
  jaw.lineTo(9,9);jaw.quadraticCurveTo(16,9,16,1);jaw.lineTo(16,-37);jaw.closePath()
  const metal=new T.ExtrudeGeometry(arm,{depth:4,bevelSegments:3,bevelSize:1.55,bevelThickness:1.4})
  const pad=new T.ExtrudeGeometry(jaw,{depth:9,bevelSegments:4,bevelSize:1.8,bevelThickness:1.8})
  const body=new T.Group(),lower=new T.Group()
  for(const parent of [body,lower]){
    const handle=new T.Mesh(metal,steel),tip=new T.Mesh(pad,rubber)
    handle.position.z=3
    parent.add(handle,tip)
    tool.add(parent)
  }
  // The near arm has a recessed grip with transverse ridges.
  const groove=new T.Mesh(new T.BoxGeometry(22,108,3),inset)
  groove.position.set(0,-153,7)
  body.add(groove)
  const rib=new T.CylinderGeometry(1.65,1.65,23,10)
  const grip=new T.InstancedMesh(rib,rubber,16)
  for(let i=0;i<16;i++){
    const pose=new T.Matrix4().makeRotationZ(Math.PI/2)
    grip.setMatrixAt(i,pose.setPosition(0,-103-i*6.6,8.5))
  }
  body.add(grip)
  const smooth=(n:number,a:number,b:number)=>T.MathUtils.smoothstep(n,a,b)
  const shadow=new T.Vector4()
  function pose(t:number){
    rig.visible=t>0
    const approach=smooth(t,0,.42),shut=smooth(t,.31,.54),lift=smooth(t,.53,.98)
    const z=32+86*(1-approach)+125*lift
    const k=1-z/1450
    const x=366+215*(1-approach)+42.85*lift
    const y=-300-268*(1-approach)+88.7*lift
    const angle=.57+.17*(1-approach)-.12*lift
    tool.position.set(x*k,y*k,z)
    tool.rotation.set(.035,-.29,angle,'ZXY')
    body.position.z=18*(1-shut)
    body.rotation.x=.066*(1-shut)
    lower.position.set(4,-25,-12)
    lower.rotation.x=-.043
    shadow.set(x,y,angle,approach)
    return lift
  }
  pose(0)
  return {rig,shadow,pose}
}
