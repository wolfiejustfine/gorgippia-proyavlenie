import * as T from 'three'

// One optical frame for the pressed housing, glass and reflection probes.
// The exit pupil is where the ray from the globe to the lit desk crosses
// the rim plane. A virtual spot fits the reflected beam below that plane.
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
export const mouth=v(-.201,.19,.102),angle=new T.Euler(-.309,0,.354)
export const centre=.033,radius=.015,normal=v(0,-1,0).applyEuler(angle)
export const target=v(-.069,0,.134),focus=v(-.183,.174,.087)
const globe=mouth.clone().addScaledVector(normal,-centre),ray=target.clone().sub(globe)
const pupil=globe.clone().addScaledVector(ray,centre/ray.dot(normal))
const xyz=(p:T.Vector3)=>p.toArray().map(x=>x.toFixed(7)).join(',')
export const apertureGL='vec3('+xyz(pupil)+')',axisGL='vec3('+xyz(normal)+')'
// The room and the tabletop share one moving exit pupil.
export const optics={glassCenter:{value:globe.clone()},beamOrigin:{value:focus.clone()},beamShift:{value:new T.Vector2()},lampPupil:{value:pupil.clone()},lampAxis:{value:normal.clone()},lampOn:{value:1}}
export type LightPose={on:boolean,tilt:number,yaw:number}
export const neutral=():LightPose=>({on:true,tilt:0,yaw:0})
export const limitLight=(p?:Partial<LightPose>)=>({
  on:p?.on!==false,tilt:T.MathUtils.clamp(Number(p?.tilt)||0,-.25,.62),
  yaw:T.MathUtils.clamp(Number(p?.yaw)||0,-.68,.22)
})
export const exitPoint=pupil
export const bulbGL='vec3('+xyz(globe)+')',spotGL=xyz(focus)
