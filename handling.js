import {coupe,passSetup,passDrift,modes,surfaces,step} from './chassis.js'
const {abs,sign,atan2,exp,cos,sin,hypot,min,max,tanh}=Math
const clip=(x,l,h)=>max(l,min(h,x)),sat=x=>clip(x,0,1)
const damp=(a,b,k,h)=>b+(a-b)*exp(-k*h)
const g=9.81,deg=Math.PI/180
function curve(table,x){
 for(let i=1;i<table.length;i++){
  const [a,b]=table[i-1],[c,d]=table[i]
  if(x<=c)return b+(d-b)*sat((x-a)/(c-a))
 }
 return table.at(-1)[1]
}
export function mode(s,name){s.mode=name;s.assist={...(s.pass&&name==='DRIFT'?passDrift:modes[name])}}
export function handling(pass=false){
 const state={pass,config:{...coupe}}
 if(pass)Object.assign(state.config,passSetup)
 mode(state,pass?'DRIFT':'NORMAL')
 function reset(){
  Object.assign(state,{slide:0,u:0,v:0,r:0,steer:0,steerHelp:0,input:0,gear:1,hold:0,throttle:0,pedal:0,hand:0,
   a:0,ay:0,fyF:0,fyR:0,braking:false,autoBrake:false,roll:0,pitch:0,z:0,
   dz:0,dp:0,dr:0,rpm:900,clutch:0,shift:0,tc:0,esc:0,correct:0,yawHelp:0,
   limiter:false,abs:false,clock:0,ticks:0,wheels:Array.from({length:4},(_,i)=>({
    side:i%2?1:-1,front:i<2,omega:0,spin:0,angle:0,lateral:0,alpha:0,ratio:0,load:0,
    fx:0,fy:0,compression:0,bump:0,last:0,mu:surfaces.dry[0],rr:.013,release:0,surface:'dry'
   }))})
 }
 reset()
 return {state,reset}
}
export function integrate(s,dt,tick){
 s.clock+=Math.min(.25,dt)
 while(s.clock>=step-1e-10){tick(step);s.clock-=step;s.ticks++}
}
export function shift(s,delta){
 const n=clip(s.gear+delta,1,6)
 if(s.gear>0&&n!==s.gear&&s.shift<=0&&abs(s.u)*s.config.ratios[n]*s.config.final*9.55/s.config.radius<s.config.limit){
  s.gear=n;s.shift=.16
 }
}
// With the clutch open on entry, use road speed, not the rpm of the
// locking wheels. Leave more headroom for driven slip in the short gears.
function driftGear(s){
 const c=s.config,rpm=s.u*c.final*9.55/c.radius
 let gear=s.gear
 if(rpm*c.ratios[gear]>c.limit*(gear<=2?.8:.88))gear++
 else while(gear>2&&rpm*c.ratios[gear-1]<c.limit*.8)gear--
 if(gear!==s.gear)shift(s,gear-s.gear)
}
function gearbox(s,h,slip,poweredDrift){
 const c=s.config,w=s.wheels
 const arcade=s.mode==='ARCADE'&&s.gear>0
 const split=c.drive==='RWD'?0:c.drive==='AWD'?.38:1
 const shaft=abs((w[0].omega+w[1].omega)*split+(w[2].omega+w[3].omega)*(1-split))*.5
 const ratio=c.ratios[s.gear]*c.final
 const rpm=shaft*abs(ratio)*9.5493
 s.shift=max(0,s.shift-h)
 if(!c.manual&&s.gear>0&&!s.shift&&s.hand<.05){
  const rolling=hypot(s.u,s.v)*abs(ratio)*9.55/c.radius
  const drifting=arcade?s.slide>.25&&s.gear>=2:s.mode==='DRIFT'&&(abs(slip)>.09||abs(s.input)>.05&&s.gear>=2&&abs(s.u)>9)
  const corner=arcade&&(abs(s.input)>.2||s.braking||s.throttle<.2)
  const nearLimit=rolling>c.limit*.98
  const canShift=(!corner||nearLimit)&&(!drifting||nearLimit&&abs(slip)<.065)
  if(drifting&&arcade&&s.gear>2&&rolling<3600)shift(s,-1)
  else if(canShift&&rolling>3800+2750*s.throttle)shift(s,1)
  else if(rolling<1350+1250*s.throttle&&!drifting)shift(s,-1)
 }
 const release=s.shift>0||s.hand>.15&&split<1
 s.clutch=damp(s.clutch,release?0:sat(abs(s.u)/4+s.throttle*1.6),release?52:14,h)
 const free=c.idle+s.throttle*(release?4300:1900)
 s.rpm=damp(s.rpm,clip(max(rpm*(release?.3:1),free),c.idle,c.limit+120),26,h)
 s.limiter=s.rpm>c.limit||s.limiter&&s.rpm>c.limit-410
 let excess=0
 for(const t of w)if(t.front?split>0:split<1)excess=max(excess,sign(ratio)*t.ratio)
 const target=.095+(arcade ? .63*s.slide : 0)
 // One unloaded inside wheel still gets the normal traction cut. Allow
 // more torque when both rears are spinning together under lateral load.
 const spin=poweredDrift?sat((min(w[2].ratio,w[3].ratio)-.05)*5)*sat((abs(slip)-.04)*8):0
 s.tc=damp(s.tc,s.assist.tcs*(1-.2*spin)*sat((excess-target)*(arcade?5:3)),arcade?28:15,h)
 const engine=(s.limiter?0:s.throttle*(1-s.tc)*curve(c.torque,s.rpm))-c.engineBrake*(1-s.throttle)*sat(rpm/2400)*sign(s.u*ratio)
 const torque=engine*ratio*c.efficiency*s.clutch
 for(let i=0;i<4;i+=2){
  const share=i?1-split:split
  const bias=clip((w[i].omega-w[i+1].omega)*c.lsd,-420,420)*share
  w[i].motor=torque*share*.5-bias
  w[i+1].motor=torque*share*.5+bias
 }
}
// Sprung body in the local road plane. Spring reactions alone transfer load.
function suspension(s,h,surface){
 const c=s.config,w=s.wheels
 for(let i=0;i<4;i++){
  const t=w[i],fraction=t.front?c.front:1-c.front
  t.x=(t.front?1-c.front:-c.front)*c.base
  t.y=t.side*c.track/2
  if(typeof surface==='function')surface(t)
  else t.surface=surface?'grass':'dry'
  const [mu,rr]=surfaces[t.surface]
  t.mu=damp(t.mu,mu,24,h);t.rr=damp(t.rr,rr,24,h)
  const d=t.bump-s.z-s.pitch*t.x+s.roll*t.y
  t.compression=clip(d,-c.travel,c.travel)
  const rate=clip((t.bump-t.last)/h,-1.2,1.2)-s.dz-s.dp*t.x+s.dr*t.y
  t.last=t.bump
  t.load=c.mass*g*fraction/2+c.spring*d+c.damper*rate+c.bumpStop*(d-t.compression)
 }
 for(let i=0;i<4;i+=2){
  const bar=c.bar*(w[i].compression-w[i+1].compression)
  w[i].load=max(0,w[i].load+bar);w[i+1].load=max(0,w[i+1].load-bar)
 }
}
export function advance(s,h,gas,brake,hand,turn,surface=0,slope=0,remaining=Infinity,bank=0){
 const c=s.config,A=s.assist,w=s.wheels,speed=hypot(s.u,s.v)
 const slip=atan2(-s.v,max(3,s.u))*sat(s.u/5)
 const command=Number(gas)-Number(brake)
 if(command*(s.gear||-1)<0&&speed<.4&&!hand){
  s.hold+=h
  if(s.hold>.22){s.gear=s.gear===0?1:0;s.hold=0}
 }else s.hold=0
 const reverse=s.gear===0
 s.autoBrake=remaining<speed*speed/17+1
 s.braking=!!((reverse?gas:brake)||s.autoBrake)
 s.pedal=damp(s.pedal,s.autoBrake?1:Number(reverse?gas:brake),19,h)
 const driveRequested=s.pass&&s.mode==='DRIFT'&&c.drive==='RWD'&&!reverse&&gas>0&&!s.braking
 const entryTap=driveRequested&&hand&&turn&&s.hand<=.15&&s.u>8&&abs(slip)<.09
 s.hand=damp(s.hand,Number(hand),hand?26:driveRequested?16:14,h)
 s.throttle=damp(s.throttle,s.braking||hand?0:Number(reverse?brake:gas),gas?12:9,h)
 const predicted=slip+s.r*.16
 const catchSlide=s.mode==='DRIFT'&&s.u>0?sat((abs(predicted)-.67)*6):0
 const arcade=s.mode==='ARCADE'&&!reverse
 const moving=sat((speed-4)/6)
 const power=sat((abs(s.input)-.84)*6.25)*s.throttle*sat((26-speed)/9)*.58
 const entry=max(s.hand*sat(abs(turn)*3)*1.6,sat((abs(slip)-.15)*6),power)
 s.slide=arcade?damp(s.slide,sat(entry)*moving,entry>s.slide?13:3,h):0
 // Slowly build steering demand on a tap, preserve quick corrections in a slide.
 const correcting=turn*slip<0&&abs(slip)>.08
 const rate=!turn?1.6:correcting?1.95:turn*s.input<0?1.4:.62+.58*abs(s.input)
 s.input=damp(s.input,turn,c.steerRate*rate*(arcade?1.32:1),h)
 const driver=s.input*(1-.34*(1-abs(s.input))*(1-sat(abs(slip)*5)))
 const range=curve(c.steering,speed*3.6)*deg
 const intent=driver*(range*(1-.48*sat(abs(slip)*3)*A.steering)+(s.input*slip<0?abs(slip)*.42:0))
 const excess=max(0,range-.052-16/(speed*speed+15))
 s.steerHelp=-A.steering*excess*driver*sat((speed-6)/12)
 s.correct=-A.counter*slip*sat((speed-3)/6)
 const error=s.r-driver*min(1.25,10/max(5,speed))
 s.yawHelp=-A.yaw*error*.145*sat(s.u/9)
 s.correct-=A.counter*predicted*.38*catchSlide
 if(arcade){
  const slow=sat((21-speed)/12)
  const over=sat((abs(predicted)-.47)*5)
  const scrub=.58*sat((14-speed)/5)*sat(speed/6)
  const grip=.37*(1-s.slide)*sat((speed-6)/9)
  const entryLimit=.81*s.hand*moving*sat((.18-abs(slip))/.14)
  s.steerHelp-=A.steering*driver*range*max(grip+scrub,entryLimit)
  s.correct-=A.counter*(slip*(.08*slow+.38*over)+s.r*.035*slow)*moving
 }
 s.steer=damp(s.steer,clip(intent+s.steerHelp+s.correct+s.yawHelp,-c.lock*deg,c.lock*deg),34,h)
 const stability=arcade?(1-.99*s.slide)*moving:1
 s.esc=damp(s.esc,stability*A.esc*clip(error*.85+slip*1.6,-1,1)*sat(s.u/9)*(1-s.hand),14,h)
 const handLimit=arcade?sat((abs(predicted)-.46)*7):catchSlide
 const handBrake=c.handTorque*s.hand*(1-handLimit)
 suspension(s,h,surface)
 const onRoad=driveRequested&&w.every(t=>t.surface==='dry')
 if(onRoad&&entryTap&&!c.manual)driftGear(s)
 const poweredDrift=onRoad&&!hand&&s.u>4
 gearbox(s,h,slip,poweredDrift)
 let X=0,Y=0,M=0,Z=-c.mass*g-c.downforce*speed*speed,P=0,R=0
 let scrubPower=0,spinPower=0
 s.abs=false;s.fyF=s.fyR=0
 for(const t of w){
  t.angle=t.front?clip(Math.atan(Math.tan(s.steer)/(1-t.y*Math.tan(s.steer)/c.base)),-c.lock*deg,c.lock*deg):0
  const cs=cos(t.angle),sn=sin(t.angle)
  const U=s.u-s.r*t.y,V=s.v+s.r*t.x
  const x=U*cs+V*sn,y=V*cs-U*sn
  const base=max(3.2,abs(x))
  t.alpha=atan2(y,base)
  // Contact patch deflection builds with distance rolled; bleed it off at rest.
  t.lateral=damp(t.lateral,t.alpha,max(28,abs(x)/c.relaxation),h)
  const limit=t.load*t.mu*c.grip*clip(1-c.loadSensitivity*(t.load/(c.mass*g/4)-1),.7,1.15)
  const lock=s.assist.abs&&abs(x)>3&&t.ratio*sign(x)<-.14
  t.release=damp(t.release,lock?.9:0,lock?65:12,h)
  if(t.release>.15&&s.braking)s.abs=true
  const esc=max(0,-s.esc*t.side)*(t.front?1:.36)
  const brakes=c.brake*(2*(t.front?c.bias:1-c.bias)*s.pedal+esc)*(1-t.release)+(t.front?0:handBrake)
  let fx=0,fy=0
  const dt=h/c.substeps
  // Combined brush saturation with a gentle fall-off beyond peak slip.
  for(let j=0;j<c.substeps;j++){
   t.ratio=(t.omega*c.radius-x)/base
   const sx=min(c.stiffX,.9*base*c.wheelI/(dt*c.radius*c.radius*max(1,limit)))*t.ratio,sy=-c.stiffY*t.lateral
   const q=Math.sqrt(sx*sx+sy*sy)
   const f=limit*tanh(q)/max(1e-8,q)*(1-c.slideLoss*sat((q-1.6)/4))
   const longitudinal=f*sx
   if(poweredDrift&&!t.front&&x>0&&longitudinal>0){
    spinPower+=longitudinal*min(x,t.omega*c.radius-x)/c.substeps
   }
   fx+=longitudinal;fy+=f*sy*.97
   const spin=t.omega+(t.motor-longitudinal*c.radius)*dt/c.wheelI
   t.omega=sign(spin)*max(0,abs(spin)-brakes*dt/c.wheelI)
  }
  t.fx=fx/c.substeps;t.fy=fy/c.substeps;t.spin+=t.omega*h
  if(poweredDrift)scrubPower+=max(0,-t.fy*y)
  const forward=t.fx*cs-t.fy*sn-t.rr*t.load*tanh(U*3),right=t.fx*sn+t.fy*cs
  X+=forward;Y+=right;M+=right*t.x-forward*t.y
  Z+=t.load;P+=t.x*t.load;R-=t.y*t.load
  if(t.front)s.fyF+=right/c.mass
  else s.fyR+=right/c.mass
 }
 if(poweredDrift){
  // Arcade tyre model: dissipate less of the work lost to rear wheelspin
  // during lateral scrub. Both losses must be present. Resolve through
  // the mass centre along travel, without changing yaw or imposing a speed.
  const watts=min(.43*scrubPower,.8*spinPower)*s.throttle*(1-s.hand)*sat((s.u-4)/6)
  const k=watts/(speed*speed)
  X+=k*s.u;Y+=k*s.v
 }
 s.dz+=Z*h/c.mass;s.z+=s.dz*h
 s.dp+=(P+X*c.cg)*h/c.pitchI;s.pitch+=s.dp*h
 s.dr+=(R-Y*c.cg)*h/c.rollI;s.roll+=s.dr*h
 s.a=(X-c.air*s.u*speed)/c.mass-g*sin(slope)
 s.ay=Y/c.mass-g*sin(bank)
 s.r+=M*h/c.inertia
 const rot=s.r*h,u=s.u+s.a*h,v=s.v+s.ay*h
 s.u=u*cos(rot)+v*sin(rot)
 s.v=v*cos(rot)-u*sin(rot)
}

