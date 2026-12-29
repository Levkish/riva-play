import {advance,handling,integrate,shift} from './handling.js'
import {daylight,sun as sunDirection} from './summer/daylight.js'
import {finish} from './summer/finish.js'
import {loading} from './pass/loading.js'
const params=new URLSearchParams(location.search)
const eco=params.has('eco'),ultra=!eco&&params.has('ultra')
const tier=eco?0:ultra?2:1
const labels=['Eco','High','Ultra']
const boot=loading(params,tier)
if(boot)T.DefaultLoadingManager.onProgress=(_,n,total)=>boot.report('Загрузка моделей и текстур…',.06+.58*n/total)
let post,cut=true
import {countryside} from './countryside.js'
import {events,nearest} from './events.js'
import {engine,silence,audioKey,soundOn,getVolume,setVolume,cue,impact} from './motor.js'
import {traffic} from './traffic.js'
import * as T from 'three'
import {HDRLoader} from './HDRLoader.js'
import {GLTFLoader} from './GLTFLoader.js'
import {detail} from './vehicle.js'
import {drivingCamera} from './camera.js'
const {sin,cos,abs,min,max,atan}=Math
const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1,.12,eco?1200:2100)
const renderer=new T.WebGLRenderer({powerPreference:'high-performance'})
document.body.append(renderer.domElement)
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.02
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
onresize=()=>{const scale=Math.min(1,(eco?1280:ultra?2560:1920)/innerWidth,(eco?720:ultra?1440:1080)/innerHeight)
 renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false)
 post?.resize();cut=true;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
onresize()
const note=document.querySelector('#note')
window.addEventListener('unhandledrejection',e=>{note.hidden=false;note.textContent='Ошибка загрузки · '+e.reason})
const loader=new T.TextureLoader()
async function texture(id){
 const t=await loader.loadAsync((id.includes('asphalt')?'./valley/':'./nature/')+id+'_1k.jpg')
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8
 if(id.endsWith('_diff'))t.colorSpace=T.SRGBColorSpace
 return t
}
import {makeEffects} from './effects.js'
import {landscape} from './landscape.js'
import {atlas} from './atlas.js'
import {course,strip} from './course.js'
import {dashboard} from './telemetry.js'
const track=params.has('track')
const pass=!track&&params.has('pass')?await import('./pass.js'):null
// Bake a single sky probe for the selected conditions. No additional
// lights, runtime sky rebuild or changes to the tyre surface.
const light=pass&&['sunset','mist'].includes(params.get('light'))?params.get('light'):'day'
const dusk=light==='sunset',mist=light==='mist'
scene.userData.light=light
if(dusk)sunDirection.set(-.42,.235,-.88).normalize()
else if(mist)sunDirection.set(-.62,.65,-.53).normalize()
const {state,reset:resetHandling}=handling(!!pass)
const standalone=track||!!pass
const height=track?()=>0:pass?.height??regionHeight,nearby=track?x=>x<122:pass?.nearby??regionNearby
import {height as regionHeight,nearby as regionNearby,stops,racePath} from './region.js'
async function loadCar(){
 const preferred=params.get('car')??document.querySelector('meta[name="riva-car"]')?.content
 if(preferred!=='gt'){
  try{return await new GLTFLoader().loadAsync('./slk-drive.glb')}
  catch(error){console.warn('Локальный SLK недоступен. Выбрана RIVA GT.',error)}
 }
 return (await import('./coupe.js')).coupeModel()
}
const [hdr,tar,norm,grass,mapBark,normalBark,glb,pack,art]=await Promise.all([
 new HDRLoader().loadAsync('./summer/sky.hdr'),standalone?null:texture('asphalt_02_diff'),track?null:texture('asphalt_02_nor_gl'),
 standalone?null:texture('forrest_ground_01_diff'),track?null:texture('bark_willow_02_diff'),track?null:texture('bark_willow_02_nor_gl'),
 loadCar(),standalone?null:new GLTFLoader().loadAsync('./nature/shire.glb'),countryside(renderer,{region:true,eco,mountainPass:!!pass})])
const models=pack?Object.fromEntries(pack.scene.children.map(m=>[m.name,m])):{}
if(boot){
 T.DefaultLoadingManager.onProgress=undefined
 boot.report('Подготовка освещения и рельефа…',.72)
}
hdr.mapping=T.EquirectangularReflectionMapping
const bakeSky=daylight(renderer,scene,hdr)
bakeSky()
scene.environmentIntensity=dusk?.58:mist?.87:.64
scene.fog=new T.FogExp2(dusk?0xe2a589:mist?0xb5c3cc:0x91b6d6,eco?.00165:.00113)
const sun=new T.DirectionalLight(dusk?0xffb679:mist?0xeff4ff:0xffe6c1,dusk?6.2:mist?1.54:5.75)
scene.add(sun,sun.target,new T.HemisphereLight(dusk?0xb4c9fa:mist?0xdbedff:0xc0deff,
 dusk?0xe0a47b:mist?0xb7af97:0xe2bc8d,dusk?1.06:mist?1.8:1.27))
sun.castShadow=true
sun.shadow.mapSize.setScalar([1024,2048,3072][tier])
const span=[38,54,68][tier]
Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:340})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias=eco?.048:.023
sun.shadow.bias=-.000065
const resources={grass,bark:{map:mapBark,normalMap:normalBark},tar,norm,models,art,camera,tier,sunDirection}
const world=track?course(scene,sun,sunDirection,art):pass?await pass.buildPass(scene,sun,resources):await landscape(scene,renderer,sun,resources)
boot?.report('Настройка камеры и графики…',.9)
quality.textContent=labels[tier]
post=finish(renderer,camera,sunDirection,ultra,eco,{lights:[sun]},scene,art.breeze)
renderer.domElement.addEventListener('webglcontextrestored',()=>{bakeSky();scene.background=null;cut=true})
const driveTraffic=standalone?()=>{}:traffic(scene,models)
const cube=new T.BoxGeometry()
const car=new T.Group(),gate=new T.Group()
gate.visible=false
scene.add(car,gate)
const effects=makeEffects(scene,eco)
for(const x of [-5.65,5.65]){
 const bar=new T.Mesh(cube,new T.MeshBasicMaterial({color:0xcaff43}))
 bar.scale.set(.19,3.8,.19);bar.position.set(x,1.9,0);gate.add(bar)
}
if(!pass){
 const contact=document.createElement('canvas')
 contact.width=contact.height=128
 const brush=contact.getContext('2d')
 brush.filter='blur(8px)';brush.fillRect(17,14,94,100)
 const shadow=new T.Mesh(new T.PlaneGeometry(2.56,5.25),new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,opacity:.76,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.048;car.add(shadow)
}

const model=glb.scene
if(model.userData.label)document.querySelector('#hud header span:last-child').textContent=model.userData.label
model.rotation.y=Math.PI
const vehicle=detail(model,scene,renderer,car,0x98030c)
world.bindCar?.(car,model,vehicle.paint)
model.position.y=.018-new T.Box3().setFromObject(model).min.y
const baseY=model.position.y
car.add(model)
const rig=drivingCamera(camera,renderer.domElement,world.obstacles,true,height,!!pass,!!model.userData.label)
const keys={},panel=document.querySelector('#atlas')
let v=0,yaw=0,race=-1,start=0,result='',stop=8,paused=0
let event=events[0]
function reset(i=stop,circle=false,metres){
 resetHandling();cut=true;stop=i
 effects.reset()
 if(pass){yaw=pass.spawn(car,circle,metres);v=0;rig.reset(yaw);return}
 if(track){car.position.set(circle?-136.873:0,.015,circle?481.311:550);yaw=v=0;rig.reset(0);return}
 const [,r,d]=stops[i],j=r.points.findIndex(q=>q.s>=d)
 const p=r.points[j],q=r.points[j+1]
 car.position.copy(p)
 const side=min(3,r.width*.245)/Math.hypot(q.x-p.x,q.z-p.z)
 car.position.x+=(q.z-p.z)*side
 car.position.z-=(q.x-p.x)*side
 car.position.y=height(car.position.x,car.position.z)
 event=nearest(p);yaw=Math.atan2(p.x-q.x,p.z-q.z)
 v=0;race=-1;result='';rig.reset(yaw);panel.hidden=true;paused=0
}
reset(stops[+params.get("place")-1]?+params.get("place")-1:8)
const dash=dashboard(state,track,pass)
function changeQuality(which,down,conditions=light){
 const url=new URL(location.href)
 url.searchParams.delete('eco');url.searchParams.delete('ultra')
 if(which!==1)url.searchParams.set(which===2?'ultra':'eco','1')
 if(pass){
  if(conditions==='day')url.searchParams.delete('light')
  else url.searchParams.set('light',conditions)
  if(down)url.searchParams.set('down','1')
  else url.searchParams.delete('down')
 }else url.searchParams.set('place',stop+1)
 location.assign(url)
}
document.querySelector('#audio').textContent=soundOn()?'Звук':'Без звука'
let cockpit=false
const refreshCabin=pass?(await import('./pass/cockpit.js')).cockpitDisplay(scene,renderer,car,model,world.points,tier):null
const session=pass?(await import('./pass/game.js')).passGame({
 scene,world,car,model,state,pass,reset:(reverse,metres)=>reset(stop,reverse,metres),silence,keys,hud,dash,
 camera:()=>{cut=true;rig.next(yaw,v)},enableSound:()=>audioKey(''),
 photography:{
  camera,car,height,canvas:renderer.domElement,model,paint:vehicle.paint,showSmoke:effects.showSmoke,
  apply:(sample,offset)=>{
   model.position.y=baseY+sample.z
   model.rotation.set(sample.pitch,Math.PI,-sample.roll,'ZXY')
   vehicle.animate(sample,1)
   effects.seek(offset)
  },
  interior:restore=>{
   vehicle.interior(restore&&cockpit)
   refreshCabin(restore&&cockpit,performance.now(),state)
  },
  render:(change,resetAA=change)=>{
   if(change){
    camera.updateMatrixWorld()
    world.update(car.position,art.breeze.value)
    world.markers(session.run,car.position)
   }
   post.draw(scene,0,change,resetAA)
  }
 },
 settings:{tier,light,soundOn,getVolume,setVolume,changeQuality,toggleSound:()=>audioKey('KeyV')},down:params.has('down'),cue,
 gearbox:delta=>{if(state.config.manual)shift(state,delta)}
}):null
if(standalone)map.hidden=true
const test=params.has('test')?window.sim={state,car,reset,keys,blocked:world.blocked,route:world.points,stage:session?.run}:null
const minimap=standalone?()=>{}:atlas(map,reset)
onkeydown=e=>{
 if(session?.key(e))return
 if(dash.key(e)||e.repeat)return
 if(standalone&&e.code==="KeyF"){reset(stop,true);return}
 if(standalone&&['KeyM','KeyE'].includes(e.code))return
 const audible=audioKey(e.code)
 if(e.code==='KeyV')document.querySelector('#audio').textContent=audible?'Звук':'Без звука' 
 if(e.code==='KeyM'||(!panel.hidden&&e.code==='Escape')){
  if(panel.hidden){silence();paused=performance.now();panel.hidden=false;minimap(car.position,yaw,event.path[event.checks[race]??0],true,event)}
  else{panel.hidden=true;if(race>=0)start+=performance.now()-paused}
  for(const key in keys)keys[key]=false
  return
 }
 if(!panel.hidden){if(/^Digit[1-9]$/.test(e.code))reset(+e.code.slice(-1)-1);return}
 keys[e.code]=true
 if(e.code==='KeyH'){hud.hidden=!hud.hidden;gate.visible=!hud.hidden}
 if(e.code==='KeyL')vehicle.toggle()
 if(e.code==='KeyG'){
  changeQuality((tier+1)%3,session?.run.reverse)
 }
 if(e.code==='KeyC'||/^Digit[1-5]$/.test(e.code))cut=true
 if(e.code==='KeyR')reset()
 if(e.code==='KeyC')rig.next(yaw,v)
 if(/^Digit[1-5]$/.test(e.code))rig.select(Number(e.code.slice(-1))-1,yaw,v)
 if(e.code==='KeyE'&&race<0&&car.position.distanceTo(event.path[0])<16){reset(event.id);race=0;start=performance.now()+3000}
}
onkeyup=e=>keys[e.code]=false
onblur=()=>Object.keys(keys).forEach(k=>keys[k]=false)
let last=performance.now()
let worldTime=0,nextShadow=0
function sample(w){
 const p=car.position,x=p.x-sin(yaw)*w.x+cos(yaw)*w.y,z=p.z-cos(yaw)*w.x-sin(yaw)*w.y
 if(track){w.surface=strip(x);w.bump=0;return}
 // One projection determines both tyre grip and suspension height.
 const hit=pass?.project(x,z)
 const y=pass?height(x,z,hit):height(x,z)
 const dry=pass?hit?.edge<=0:nearby(x,z)
 const shoulder=!dry&&(pass?hit?.edge<=1.3:nearby(x,z,1.3))
 w.surface=dry?'dry':shoulder?'gravel':y<4?'sand':'grass'
 w.bump=T.MathUtils.clamp(y-ground-grade*w.x-crossGrade*w.y,-.11,.11)
}
let ground=0,grade=0,crossGrade=0
function rise(dx,dz){
 const p=car.position
 return (height(p.x+dx,p.z+dz)-height(p.x-dx,p.z-dz))/2
}
function plane(){
 grade=rise(-sin(yaw),-cos(yaw));crossGrade=rise(cos(yaw),-sin(yaw))
}
const previous=new T.Vector3()
function frame(now){
 let dt=min(.12,(now-last)/1000);last=now
 const device=session?.read(now)
 if(!panel.hidden||session?.stop()){
  if(session?.photo.active){session.photo.frame(cut,dt);cut=false}
  else if(cut){camera.updateMatrixWorld();post.draw(scene,0,true,true);cut=false}
  requestAnimationFrame(frame);return
 }
 if(session?.resumed()){dt=0;cut=true}
 const p=car.position,brake=keys.KeyS||keys.ArrowDown?1:device?.brake??0
 const gas=keys.KeyW||keys.ArrowUp?1:device?.gas??0
 if(!standalone)previous.copy(p)
 const left=keys.KeyA||keys.ArrowLeft,right=keys.KeyD||keys.ArrowRight
 const turn=left||right?Number(!!right)-Number(!!left):device?.turn??0
 if(now>=start||race<0){
 integrate(state,dt,t=>{
  if(session?.hold(t))return
  ground=height(p.x,p.z);plane()
  const input=test?.input?.(state.ticks)
  advance(state,t,input?.gas??gas,input?.brake??brake,input?.hand??!!(keys.Space||device?.hand),input?.turn??turn,sample,atan(grade),Infinity,atan(crossGrade))
  yaw-=state.r*t
  const dx=(-sin(yaw)*state.u+cos(yaw)*state.v)*t
  const dz=(-cos(yaw)*state.u-sin(yaw)*state.v)*t
  let hit
  if(pass){
   hit=world.move(p,dx,dz,yaw,state)
   if(hit)impact(Math.hypot(dx/t+sin(yaw)*state.u-cos(yaw)*state.v,dz/t+cos(yaw)*state.u+sin(yaw)*state.v))
  }
  else if(world.blocked(p.x+dx,p.z+dz)){
   state.u*=-.19;state.v=state.r=0
  }else{p.x+=dx;p.z+=dz}
  session?.step(t,hit,yaw,atan(grade),atan(crossGrade))
  test?.record?.(state,p)
 })
 v=state.u<0?state.u:Math.hypot(state.u,state.v)
 }
 const sampleAtCar=pass?.project(p.x,p.z)
 const road=pass?sampleAtCar?.edge<=0:nearby(p.x,p.z)
 p.y=(pass?height(p.x,p.z,sampleAtCar):height(p.x,p.z))+((track||road)?.015:-.05)
 plane()
 car.rotation.set(atan(grade),yaw,atan(crossGrade),'YXZ')
 model.position.y=baseY+state.z
 model.rotation.set(state.pitch,Math.PI,-state.roll,'ZXY')
 const slip=state.u>3?Math.atan2(-state.v,state.u):0

 cockpit=rig.update(car,v,road,keys.KeyB||device?.back,dt,slip,state)
 vehicle.interior(cockpit)
 camera.updateMatrixWorld()
 if(pass)worldTime+=dt
 world.update(p,pass?worldTime:now/1000,dt)
 driveTraffic(p,dt,world.high)
 engine(state,camera,car,cockpit)
 vehicle.animate(state,dt)
 effects(car,dt,state,height)
 dash.update(now)
 if(session){
  session.draw(now,yaw)
  refreshCabin(cockpit,now,state)
  // When the car is stationary the only moving casters are swaying trees.
  // Keep the full shadow map for motion, camera cuts and photo captures.
  if(eco){
   renderer.shadowMap.autoUpdate=cut||Math.hypot(state.u,state.v)>.08||Math.abs(state.r)>.02||now>=nextShadow
   if(renderer.shadowMap.autoUpdate)nextShadow=now+65
  }
  post.draw(scene,0,true,cut,Math.hypot(state.u,state.v)<.02&&abs(state.r)<.01)
  renderer.shadowMap.autoUpdate=true
  boot?.finish()
  cut=false
  requestAnimationFrame(frame)
  return
 }
 if(!standalone&&race<0)event=nearest(p)
 const {checks,path,title}=event
 if(race>=0&&now>=start){
  const point=path[checks[race]]
  if(race<checks.length-1){
   if(p.distanceTo(point)<10)race++
  }else if(p.distanceTo(point)<11){
   const direction=point.clone().sub(path.at(-2))
   const from=previous.sub(point).dot(direction),to=p.clone().sub(point).dot(direction)
   if(from<0&&to>=0){
    result=event.finish((now-start)/1000-dt*to/(to-from))
    race=-1
   }
  }
 }
 const idx=checks[race]??0,target=path[idx]
 gate.visible=!hud.hidden&&race>=0
 gate.position.copy(target);gate.lookAt(path[idx+1]||path[idx-1])
 note.textContent=race>=0?(now<start?Math.ceil((start-now)/1000):title+'　'+race+' / '+checks.length+'　 ·　'+((now-start)/1000).toFixed(1)+' с'):p.distanceTo(target)<16?'E　 ·　 '+title+'　 /　'+Math.round(event.distance)+' м':result||''
 note.hidden=standalone||!note.textContent
 document.body.classList.toggle("driving",abs(v)>3)
 speed.textContent=Math.round(abs(v)*3.6)
 minimap(p,yaw,target,false,event)
 post.draw(scene,0,true,cut)
 cut=false
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
