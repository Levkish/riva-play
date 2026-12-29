import {step} from '../chassis.js'

// One compact sample per fixed physics step, about 180 KiB for 12 seconds.
// Independent of the personal-best ghost. Playback reads a separate view of
// the data and never calls advance(), integrators or the scoring code.
const samples=Math.round(12/step)+1
const stride=31
export class MotionLog {
 constructor(){
  this.data=new Float32Array(samples*stride)
  this.preview={wheels:Array.from({length:4},()=>({}))}
  this.reset()
 }
 reset(){this.index=0}
 get duration(){return Math.max(0,Math.min(samples,this.index)-1)*step}
 push(p,s){
  if(!this.index&&Math.abs(s.u)+Math.abs(s.v)<.06)return
  const a=this.data
  let i=this.index++%samples*stride
  a[i++]=p.x;a[i++]=p.y;a[i++]=p.z
  a[i++]=p.yaw;a[i++]=p.pitch;a[i++]=p.roll
  a[i++]=s.z;a[i++]=s.pitch;a[i++]=s.roll
  a[i++]=s.steer;a[i++]=s.gear;a[i++]=s.rpm
  a[i++]=s.u;a[i++]=s.v;a[i++]=s.throttle
  a[i++]=+s.braking;a[i++]=s.hand;a[i++]=s.input;a[i++]=s.pedal
  for(const w of s.wheels){
   a[i++]=w.spin;a[i++]=w.angle;a[i++]=w.compression
  }
 }
 sample(offset){
  if(!this.index)return null
  const ago=Math.min(this.duration,Math.max(0,-offset))
  let i=(this.index-1-Math.round(ago/step))%samples*stride
  const a=this.data,s=this.preview
  s.x=a[i++];s.y=a[i++];s.positionZ=a[i++]
  s.yaw=a[i++];s.grade=a[i++];s.bank=a[i++]
  s.z=a[i++];s.pitch=a[i++];s.roll=a[i++]
  s.steer=a[i++];s.gear=a[i++];s.rpm=a[i++]
  s.u=a[i++];s.v=a[i++];s.throttle=a[i++]
  s.braking=!!a[i++];s.hand=a[i++];s.input=a[i++];s.pedal=a[i++]
  for(const w of s.wheels){
   w.spin=a[i++];w.angle=a[i++];w.compression=a[i++]
  }
  return s
 }
}

export function review(car,state,apply){
 const log=new MotionLog()
 const position=car.position.clone(),rotation=car.rotation.clone()
 let previewing=false
 function restore(){
  if(!previewing)return
  car.position.copy(position)
  car.rotation.copy(rotation)
  apply(state,0)
  previewing=false
 }
 function seek(offset){
  if(offset>=0){restore();return state}
  const frame=log.sample(offset)
  if(!frame)return state
  if(!previewing){
   position.copy(car.position)
   rotation.copy(car.rotation)
   previewing=true
  }
  car.position.set(frame.x,frame.y,frame.positionZ)
  car.rotation.set(frame.grade,frame.yaw,frame.bank,'YXZ')
  apply(frame,offset)
  return frame
 }
 return {log,seek,restore}
}
