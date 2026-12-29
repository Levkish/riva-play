import {Stage} from './stage.js'
import {passPanel} from './panel.js'
import {raceGhost} from './ghost.js'
import {devices} from './input.js'
import {photoMode} from './photo.js'
import {review} from './review.js'

export function passGame({scene, world, car, model, state, pass, reset, silence, keys, hud, dash, enableSound, camera, gearbox, settings, down, cue, photography}) {
  document.body.classList.add('on-pass')
  document.getElementById('note').hidden=true
  let storage, ghost=true, paused=false, frozen=false
  try {
    storage=window.localStorage
    ghost=storage.getItem('riva.pass.ghost')!=='off'
  }catch{}
  const run=new Stage(world.points,storage)
  const replay=raceGhost(scene,car,model)
  const panel=passPanel(world.points,pass.height,run,command,settings,model.userData.label)
  let returnPage
  const recent=review(car,state,photography.apply)
  const photo=photoMode(photography,recent,()=>{
    world.markers(run,car.position)
    replay(run,ghost)
    if(returnPage){
      show(returnPage)
      photography.render(true)
    }else hide()
  })
  const controls=devices({hud,action:command,menu:dir=>photo.active?photo.action(dir):panel.navigate(dir),isPaused:()=>paused,enableSound,showControls:panel.device})
  const pose={x:0,y:0,z:0,yaw:0,pitch:0,roll:0}
  if(down)begin(true)
  function clear(){
    for(const key in keys)keys[key]=false
    controls.release()
  }
  function show(page){
    clear()
    silence()
    dash.hide()
    paused=true
    panel.show(page,car.position,car.rotation.y,ghost)
    hud.style.visibility='hidden'
  }
  function hide(){
    paused=false
    panel.hide()
    hud.style.visibility=''
    clear()
  }
  function begin(reverse,compete=false,sector=null){
    const gasHeld=compete&&!paused&&(keys.KeyW||keys.ArrowUp)
    const forward=keys.KeyW?'KeyW':'ArrowUp'
    hide()
    if(gasHeld)keys[forward]=true
    hud.hidden=false
    recent.log.reset()
    run.reset(reverse,compete,sector)
    reset(reverse,run.drill?.spawn)
    if(compete){enableSound();cue(false)}
  }
  function command(name){
    if(photo.active){if(name==='resume')photo.close();return}
    switch(name){
      case 'garage':case 'photo':
        returnPage=paused?panel.page:null
        clear();silence();dash.hide();panel.hide()
        paused=frozen=true
        hud.style.visibility='hidden'
        replay(run,false)
        photo.open(name==='garage')
        break
      case 'swap': begin(!run.reverse,run.phase==='finish');break
      case 'race': begin(run.reverse,true);break
      case 'sector0':case 'sector1':case 'sector2':
        begin(run.reverse,false,Number(name.at(-1)))
        break
      case 'retry':
        if(run.phase==='practice'){
          const nearest=run.marks.findIndex(m=>run.along(m)>run.progress)
          begin(run.reverse,false,run.drill?.sector??(nearest===-1?2:nearest))
        }
        break
      case 'route': show('route');break
      case 'camera': if(paused)hide();camera();break
      case 'higher': gearbox(1);break
      case 'lower': gearbox(-1);break
      case 'free': begin(run.phase==='finish'?!run.reverse:run.reverse);break
      case 'pause': show('main');break
      case 'resume':
        if(run.phase==='finish')begin(!run.reverse)
        else hide()
        break
      case 'ghost':
        ghost=!ghost
        try{storage.setItem('riva.pass.ghost',ghost?'on':'off')}catch{}
        panel.setGhost(ghost)
        break
    }
  }
  function key(e){
    if(photo.active){photo.key(e);return true}
    const code=e.code
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code)&&!paused&&!dash.isOpen)e.preventDefault()
    if(e.repeat)return true
    if(code==='KeyO'){command('photo');return true}
    if(code==='KeyK'){command('garage');return true}
    if(code==='KeyQ'){command('retry');return true}
    if(paused){
      const direction={ArrowUp:'previous',ArrowDown:'next',ArrowLeft:'left',ArrowRight:'right'}[code]
      if(direction){e.preventDefault();panel.navigate(direction);return true}
    }
    if(code==='Escape'){
      e.preventDefault()
      if(!paused&&dash.isOpen)dash.hide()
      else command(paused?'resume':'pause')
      return true
    }
    if(code==='KeyM'){
      if(paused&&panel.page==='route') command('resume')
      else show('route')
      return true
    }
    if(code==='KeyE'||(code==='Enter'&&run.phase==='finish'&&e.target.tagName!=='BUTTON')){
      e.preventDefault()
      command('race')
      return true
    }
    if(code==='KeyR'||code==='KeyF'){
      begin(code==='KeyF')
      return true
    }
    return paused
  }
  function visibility(){
    if(!paused&&(document.hidden||!document.hasFocus())&&
       (run.active||run.phase==='countdown'||Math.hypot(state.u,state.v)>1))show('main')
  }
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('blur',visibility)
  // Simulation time, including the lights, advances at the engine's fixed step.
  function hold(dt){
    if(!run.locked)return false
    const before=Math.ceil(run.countdown)
    run.ready(dt)
    if(Math.ceil(run.countdown)<before)cue(run.active)
    return true
  }
  function step(dt,hit,yaw,grade,bank){
    const p=car.position
    const sample=pass.project(p.x,p.z)
    pose.x=p.x;pose.z=p.z
    pose.y=sample?.edge<=0?pass.roadHeight(sample)+.015:pass.height(p.x,p.z)-.05
    pose.yaw=yaw;pose.pitch=grade;pose.roll=bank
    recent.log.push(pose,state)
    run.tick(dt,sample,state,hit,pose)
  }
  function draw(now,yaw){
    world.markers(run,car.position)
    replay(run,ghost)
    panel.draw(now,car.position,yaw,state)
    if(run.phase==='finish'&&!paused)show('main')
  }
  function stop(){
    if(paused){frozen=true;return true}
    return false
  }
  function resumed(){
    const flag=frozen;frozen=false
    return flag
  }
  return {run,key,hold,step,draw,stop,resumed,read:controls.read,photo}
}
