import {slidingPower} from './tyre-work.js'

// One graph per page, unlocked by a player gesture. Procedural combustion and
// road sound are available even if a static host hasn't copied the WAVs yet.
const {abs,min,max,sin,cos,hypot}=Math
const sat=x=>min(1,max(0,x))
const smooth=x=>{x=sat(x);return x*x*(3-2*x)}
let ctx,master,motor,tail,tyres,cabin,noise,bank,intake,wind,road,grit,scrub,trees,knock
const loops={},clips={}
let muted=false,lastImpact=-1,lastUpdate=-1,previousGear=-1,previousTicks=-1
let liftArmed=false,lastPop=-1,variation=0,lastCut=-1
try{muted=localStorage.getItem('riva.sound')==='off'}catch{}
export const soundOn=()=>!muted
let output,volume=100
try{
  const saved=Number(localStorage.getItem('riva.volume'))
  if(Number.isInteger(saved)&&saved>0&&saved<=100)volume=saved
}catch{}
export const getVolume=()=>muted?0:volume
export function setVolume(value){
  if(!Number.isFinite(value))return
  const level=Math.round(max(0,min(100,value)))
  // Zero mutes without losing the previous listening level for V.
  if(level){
    volume=level
    try{localStorage.setItem('riva.volume',String(level))}catch{}
    if(output)output.gain.setTargetAtTime((level/100)**2,ctx.currentTime,.015)
  }
  if(muted!==!level)audioKey('KeyV')
}

function gain(out,volume=0){
  const n=ctx.createGain()
  n.gain.value=volume;n.connect(out)
  return n
}
function filter(type,hz,q,out){
  const n=ctx.createBiquadFilter()
  n.type=type;n.frequency.value=hz;n.Q.value=q;n.connect(out)
  return n
}
function hiss(type,hz,q,out){
  const level=gain(out),f=filter(type,hz,q,level)
  noise.connect(f)
  return {hz:f.frequency,g:level.gain}
}
async function load(name,output){
  try{
    const response=await fetch(new URL('./audio/'+name+'.wav',import.meta.url))
    if(!response.ok)throw Error(response.status)
    const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
    if(!output){clips[name]=buffer;return}
    const node=ctx.createBufferSource(),amp=gain(output)
    node.buffer=buffer;node.loop=true
    node.connect(amp);node.start()
    loops[name]={rate:node.playbackRate,volume:amp.gain}
  }catch{
    console.warn('RIVA · missing sound layer',name)
  }
}
function build(){
  ctx=new AudioContext({latencyHint:'interactive'})
  const limiter=ctx.createDynamicsCompressor()
  limiter.threshold.value=-9;limiter.knee.value=6;limiter.ratio.value=8
  limiter.attack.value=.003;limiter.release.value=.14;output=gain(ctx.destination,(volume/100)**2)
  limiter.connect(output)
  master=gain(limiter)
  cabin=filter('lowpass',17300,-2,master)
  motor=gain(cabin,1)
  tail=filter('lowpass',6800,-3,motor)
  tyres=ctx.createStereoPanner();tyres.connect(cabin)
  // Very short asymmetric early reflections, no feedback or long reverb.
  for(const side of [-1,1]){
    const pan=ctx.createStereoPanner(),delay=ctx.createDelay(.05)
    pan.pan.value=side*.87;pan.connect(cabin)
    delay.delayTime.value=side<0?.024:.037
    motor.connect(delay).connect(gain(pan,.071))
  }
  // An uneven cross-plane bank fills out the low engine orders. One cycle
  // spans two crank revolutions, eight exhaust events with unequal paths.
  const real=new Float32Array(33),imag=new Float32Array(33)
  const pulses=[1,.52,.67,1,.48,.96,1,.58]
  for(let k=1;k<real.length;k++){
    const falloff=(k<3?.16:1)/(1+.018*k*k)
    for(let i=0;i<8;i++){
      const phase=Math.PI*.25*k*(i+(pulses[i]<.8?.052:0))
      real[k]+=cos(phase)*pulses[i]*falloff
      imag[k]+=sin(phase)*pulses[i]*falloff
    }
  }
  const shaft=ctx.createOscillator(),level=gain(tail)
  shaft.setPeriodicWave(ctx.createPeriodicWave(real,imag))
  shaft.frequency.value=7.5;shaft.connect(level);shaft.start()
  bank={freq:shaft.frequency,g:level.gain}
  const b=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
  const data=b.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  noise=ctx.createBufferSource()
  noise.buffer=b;noise.loop=true;noise.start()
  wind=hiss('lowpass',545,-2,cabin)
  trees=hiss('bandpass',2480,.69,cabin)
  intake=hiss('bandpass',475,1.8,motor)
  road=hiss('bandpass',170,.88,cabin)
  grit=hiss('bandpass',1230,.72,tyres)
  scrub=hiss('bandpass',1320,7,tyres)
  knock=hiss('lowpass',360,1,cabin)
  load('idle',tail);load('load',tail);load('redline',tail)
  load('slide',tyres);load('bark')
  window.addEventListener('blur',silence)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
}

export function audioKey(code){
  if(code==='KeyV'){
    muted=!muted
    try{localStorage.setItem('riva.sound',muted?'off':'on')}catch{}
    if(muted)silence()
  }
  if(muted||!window.AudioContext)return !muted
  try{
    if(!ctx)build()
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }catch{return false}
  return true
}
function quiet(){
  return !master||muted||document.hidden||!document.hasFocus()
}
export function silence(){
  if(!master)return
  const t=ctx.currentTime
  for(const p of [master.gain,knock.g]){
    p.cancelScheduledValues(t)
    p.setTargetAtTime(0,t,.012)
  }
  lastUpdate=previousTicks=-1;liftArmed=false
}

// Short, non-musical start signal tied to the simulation lights.
export function cue(go){
  if(quiet())return
  const osc=ctx.createOscillator(),level=gain(master),t=ctx.currentTime
  osc.frequency.value=go?1060:760
  level.gain.setValueAtTime(0,t)
  level.gain.linearRampToValueAtTime(.17,t+.008)
  level.gain.exponentialRampToValueAtTime(.0001,t+(go?.27:.115))
  osc.connect(level)
  osc.start();osc.stop(t+.29)
}

// Brief mechanical transients do not require a separate looping graph.
function burst(out,when,amount,hz,duration,q=1){
  const sample=ctx.createBufferSource(),amp=gain(out)
  sample.buffer=noise.buffer
  sample.connect(filter('lowpass',hz,q,amp))
  amp.gain.setValueAtTime(0,when)
  amp.gain.linearRampToValueAtTime(amount,when+.003)
  amp.gain.exponentialRampToValueAtTime(.0001,when+duration)
  sample.start(when,Math.random()*2);sample.stop(when+duration)
}
function bark(rate,volume){
  if(!clips.bark)return
  const node=ctx.createBufferSource()
  node.buffer=clips.bark;node.playbackRate.value=rate
  node.connect(gain(tail,volume));node.start()
}
export function impact(speed){
  if(quiet()||speed<1.6||ctx.currentTime-lastImpact<.16)return
  const t=lastImpact=ctx.currentTime,force=sat(speed/11)
  knock.g.cancelScheduledValues(t)
  knock.g.setValueAtTime(1.7*force,t)
  knock.g.exponentialRampToValueAtTime(.0001,t+.32)
  burst(cabin,t,.65*force,3400,.14)
  if(force>.4)burst(cabin,t+.063,.44*force,1320,.31)
}

function transients(s,t){
  if(previousTicks>=0&&s.ticks>=previousTicks){
    if(previousGear>0&&s.gear>0&&s.gear!==previousGear&&s.shift>0){
      burst(cabin,t,.54,510,.105)
      burst(cabin,t+.054,.11,2150,.052)
      if(s.gear<previousGear&&s.rpm>1200)bark(1.82,.33)
      liftArmed=false
    }
    if(s.throttle>.63&&s.rpm>3760&&!s.shift)liftArmed=true
    if(liftArmed&&s.throttle<.21){
      liftArmed=false
      if(s.rpm>2950&&t-lastPop>.75){
        const hot=sat((s.rpm-2850)/3900)
        lastPop=t
        bark(1.24+.56*hot,.23+.23*hot)
        burst(tail,t+.075,.28+.36*hot,1270,.098)
        if(hot>.51&&variation++%3!==1)burst(tail,t+.152,.39,2110,.093)
      }
    }
  }else liftArmed=false
  previousGear=s.gear;previousTicks=s.ticks
}

export function engine(s,camera,car,cockpit){
  if(quiet())return
  const t=ctx.currentTime
  if(t-lastUpdate<.012)return
  const fresh=lastUpdate<0||s.ticks<previousTicks||t-lastUpdate>.25
  lastUpdate=t
  const set=(p,x,k=.046)=>{
    if(fresh)p.setValueAtTime(x,t)
    else p.setTargetAtTime(x,t,k)
  }
  function layer(name,rate,amp,k=.046){
    const node=loops[name]
    if(!node)return
    set(node.rate,rate,k)
    set(node.volume,amp,k)
  }

  // The actual listener position also follows orbit and rear-view cameras.
  const dx=camera.position.x-car.position.x,dz=camera.position.z-car.position.z
  const yaw=car.rotation.y,distance=hypot(dx,dz)
  const rear=(dx*sin(yaw)+dz*cos(yaw))/max(1,distance)
  const outside=cockpit?0:1,far=sat((distance-6)/5)
  set(cabin.frequency,cockpit?2350:16900,.085)
  set(motor.gain,(cockpit?.71:.93+.1*rear)*(1-.24*far),.095)
  const speed=hypot(s.u,s.v),gas=s.throttle
  // Stretch brief limiter pulses so the exhaust doesn't smooth them away.
  if(s.limiter&&gas>.3)lastCut=t
  const cut=t-lastCut<.038
  const effort=gas*(1-.52*s.tc)*(s.shift>0?.16:1)*(cut?.32:1)
  const pitch=s.rpm*(1+.018*(1-smooth((s.rpm-900)/620))*sin(t*12))
  const rev=sat((pitch-850)/6150)
  const mid=smooth((pitch-1300)/1750),top=smooth((pitch-3870)/1510)
  const power=.23+.52*effort+.16*rev
  const response=s.shift?.025:.043
  set(tail.frequency,(725+rev*1900+effort*5140)*(1+rear*.15),.038)
  set(bank.freq,pitch/120,response)
  set(bank.g,(loops.load?.051:.2)*(.57+effort*.83)+.033*rev)
  layer('idle',min(2.42,pitch/1344),(.37+.29*effort)*(1-mid)+.09*mid*(1-top),response)
  layer('load',max(.36,pitch/3840),power*Math.sqrt(mid*(1-top)),response)
  layer('redline',max(.56,pitch/5760),power*Math.sqrt(top),cut?.011:response)
  set(intake.hz,310+pitch*.185)
  set(intake.g,(.022+effort*.48)*(.95-.32*rear))

  let slip=0,total=0,balance=0,loose=0,wet=0,gravel=0
  for(const w of s.wheels){
    if(w.load<100)continue
    if(w.surface==='dry'){
      const value=sat((slidingPower(s,w)-.64)/28)
      total+=value;balance+=value*w.side;slip=max(slip,value)
    }else if(w.surface==='wet')wet+=.25
    else{loose+=.25;if(w.surface==='gravel')gravel+=.25}
  }
  const skid=sat(slip*.76+total*.12),rolling=sat(speed/28)
  const lateral=sat((abs(s.v)+abs(s.r)*1.3)*.2)
  const squeak=.7+.145*skid+.069*rolling+.061*lateral+.03*sin(t*8.4)+.011*sin(t*27)
  set(tyres.pan,balance/(.5+total)*.48*rear,.085)
  set(scrub.hz,1320*squeak)
  set(scrub.g,(loops.slide?.16:.59)*skid,.036)
  const slide=(.38+.21*lateral+.13*s.hand)*Math.pow(skid,.83)
  layer('slide',squeak,slide*(1-.13*far)*(cockpit?.63:1),.048)
  set(grit.hz,890+gravel*1500+wet*2000)
  set(grit.g,.16*skid+sat(speed/12)*(.23*loose+.07*gravel+.13*wet),.044)
  set(road.hz,110+min(55,speed)*5)
  set(road.g,rolling*(.21+.086*loose+.081*wet),.1)
  const air=sat(speed/56)
  set(wind.hz,310+690*air)
  set(wind.g,(.034+.54*air*air)*(cockpit?.32:1),.16)
  set(trees.g,(.014+.004*sin(t*1.6)+.003*cos(t*3.1))*(1-rolling)*outside,.19)
  transients(s,t)
  if(fresh)master.gain.setTargetAtTime(.68,t,.037)
}
