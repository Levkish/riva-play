import {Vector3,Ray,Box3,MathUtils} from 'three'
const views=[
 {name:'Ближняя',distance:6.5,height:2.48,fov:60},
 {name:'Дальняя',distance:10,height:4.55,fov:63},
 {name:'Салон',x:-.367,y:1.142,z:.47,pitch:-.11,fov:75},
 {name:'Капот',x:0,y:1.09,z:-.59,pitch:-.09,fov:66},
 {name:'Бампер',x:0,y:.5,z:-2.18,pitch:-.025,fov:72}
]
const clamp=MathUtils.clamp
export function drivingCamera(camera,canvas,obstacles,landscape=false,terrain=null,pass=false,compact=false){
 const modes=landscape?[{...views[0],distance:(pass?6.08:5.72)+(compact?.42:0),height:pass?2.08:1.99,fov:44},...views.slice(1)]:views
 if(pass&&!compact)modes[2]={...views[2],y:1.074,z:.40,pitch:-.113,fov:69}
 const label=document.getElementById('viewName')
 let mode=0,drag=null,az=0,el=0,lag=0,phase=0,prevSpeed=0,sway=0,grade=0,push=0,range=Infinity,timer
 const boxes=obstacles.map(([x,z,w,d,h=32])=>{
  const a=w>3?w-.1:.56,b=d>3?d-.1:.56
  const y=terrain?terrain(x,z):0
  return new Box3(new Vector3(x-a,terrain?y-4:0,z-b),new Vector3(x+a,terrain?y+h:90,z+b))
 })
 // The farthest chase camera is < 16 m from the pivot. Put expanded
 // boxes into a grid so only the nearby bend needs a ray test.
 const occluders=new Map()
 if(pass)for(const box of boxes){
  for(let i=Math.floor((box.min.x-16)/32);i<=Math.floor((box.max.x+16)/32);i++){
   for(let j=Math.floor((box.min.z-16)/32);j<=Math.floor((box.max.z+16)/32);j++){
    const key=i*1000+j
    if(!occluders.has(key))occluders.set(key,[])
    occluders.get(key).push(box)
   }
  }
 }
 const none=[]
 const ray=new Ray(),hit=new Vector3(),arm=new Vector3(),aim=new Vector3()
 function reset(yaw=0,v=0){
  drag=null;az=el=push=sway=grade=0;lag=yaw;prevSpeed=v;range=Infinity
 }
 function select(i,yaw,v){
  mode=i%views.length;reset(yaw,v)
  label.textContent=`${mode+1} / 5　${views[mode].name}`
  label.hidden=false;clearTimeout(timer);timer=setTimeout(()=>label.hidden=true,1600)
 }
 canvas.onpointerdown=e=>{
  if(e.button!==0)return
  canvas.setPointerCapture(e.pointerId);drag=e.pointerId
 }
 canvas.onpointermove=e=>{
  if(e.pointerId!==drag)return
  az-=e.movementX*.006
  az=mode<2?Math.atan2(Math.sin(az),Math.cos(az)):clamp(az,-1.55,1.55)
  el=clamp(el-e.movementY*.005,-.55,.65)
 }
 canvas.onlostpointercapture=()=>{drag=null}
 window.addEventListener('blur',()=>{drag=null;az=el=0})
 function update(car,v,road,back,dt,slip=0,dynamics){
  const yaw=car.rotation.y,p=car.position,speed=Math.abs(v),fast=clamp(speed/55,0,1)
  const follow=rate=>1-Math.exp(-rate*dt)
  if(drag===null){az*=1-follow(6);el*=1-follow(6)}
  // Look down the path of travel during a slide, keeping the car in frame.
  const drift=clamp(Math.abs(slip)*2,0,1)
  const offset=clamp(slip,-1.15,1.15)*(.4+.26*drift)
  sway+=(clamp((dynamics?.ay??0)/10,-1,1)-sway)*follow(5)
  grade+=(car.rotation.x-grade)*follow(8)
  lag+=(yaw+offset-lag)*follow(9+drift*4)
  const acceleration=(speed-prevSpeed)/Math.max(.001,dt);prevSpeed=speed
  push+=(clamp((dynamics?.a??acceleration)/10,-1,1)-push)*follow(5)
  phase+=speed*dt
  const bump=(road?.006:.026)*Math.min(speed/10,1)*(Math.sin(phase*1.6)+.45*Math.sin(phase*3.4))
  const view=modes[mode], chase=back?modes[0]:view
  const vertical=chase.fov+drift*2+fast*(landscape?11:10)+push*2.1
  const target=pass&&camera.aspect<.86?Math.min(89,2*Math.atan(Math.tan(vertical*Math.PI/360)*.86/camera.aspect)*180/Math.PI):vertical
  camera.fov+=(target-camera.fov)*follow(5)
  camera.updateProjectionMatrix()
  if(chase.distance){
   const a=back?yaw+Math.PI:lag+az
   const length=chase.distance+drift*.66+fast*.38+push*.44
   const angle=clamp((landscape?-grade*Math.cos(a-yaw)*.74:0)+Math.atan2(chase.height-.98,length)-(back?0:el),-.055,1.13)
   arm.set(Math.sin(a)*Math.cos(angle),Math.sin(angle),Math.cos(a)*Math.cos(angle))
   ray.origin.copy(p);ray.origin.y=p.y+.98+bump
   ray.direction.copy(arm)
   let allowed=Math.hypot(length,chase.height-.98)
   const local=pass&&allowed<16?(occluders.get(Math.floor(ray.origin.x/32)*1000+Math.floor(ray.origin.z/32))||none):boxes
   for(const box of local){
    if(box.distanceToPoint(ray.origin)>allowed)continue
    if(ray.intersectBox(box,hit))allowed=Math.min(allowed,Math.max(.12,hit.distanceTo(ray.origin)-.15))
   }
   range=range>=allowed?allowed:range+(allowed-range)*follow(6)
   camera.position.copy(ray.origin).addScaledVector(arm,range)
   // Raise the eye above the roof when the chase arm retracts against a wall.
   const close=clamp((3.8-range)/2.3,0,1)
   camera.position.y=Math.max(camera.position.y,p.y+.44+close*1.55,terrain?terrain(camera.position.x,camera.position.z)+.48:0)
   aim.copy(ray.origin).addScaledVector(arm,-3.6);aim.y=p.y+(landscape?.69:1.02)+bump*.4+(landscape?grade*3.1*Math.cos(a-yaw):0)
   if(!back&&landscape){
    // Lateral body motion shifts the framing slightly without tilting the horizon.
    aim.x-=Math.cos(a)*sway*.27;aim.z+=Math.sin(a)*sway*.27
    aim.y+=push*.085
   }
   camera.lookAt(aim)
  }else{
   camera.position.set(view.x,view.y+bump*.64,view.z+push*.022).applyQuaternion(car.quaternion).add(p)
   camera.rotation.set(view.pitch+car.rotation.x+el+push*.009,yaw+az,0,'YXZ')
   range=Infinity
  }
  return mode===2&&!back
 }
 return {update,reset,next:(yaw,v)=>select(mode+1,yaw,v),select}
}

