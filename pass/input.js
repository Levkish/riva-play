// The steering model and the driver assists live in handling.js. This module
// only normalises the driver's physical input, with no speed or yaw feedback.
export function axis(value,dead=.1){
  if(!Number.isFinite(value)||Math.abs(value)<=dead)return 0
  const x=Math.min(1,(Math.abs(value)-dead)/(1-dead))
  return Math.sign(value)*x*(.58+.42*x)
}
export function trigger(value){
  return Number.isFinite(value)?Math.min(1,Math.max(0,(value-.025)/.975)):0
}
const left='<svg viewBox="0 0 32 32"><path d="M22 4 9 16l13 12"/></svg>'
const pedals=`
 <div class="turn-buttons">
  <button data-drive="left" aria-label="Влево">${left}</button>
  <button data-drive="right" aria-label="Вправо">${left}</button>
 </div>
 <div class="pedal-buttons">
  <button data-drive="hand" aria-label="Ручник">Ручник</button>
  <button data-drive="brake" aria-label="Тормоз и задний ход">Тормоз</button>
  <button data-drive="gas" aria-label="Газ">Газ</button>
 </div>`

export function devices({hud,action,menu,isPaused,enableSound,showControls}){
  const values={gas:0,brake:0,turn:0,hand:false,back:false}
  const touch=new Map()
  const touchEnabled=matchMedia('(pointer:coarse)').matches||new URLSearchParams(location.search).has('touch')
  let pad=null,held=0,armed=true,search=0
  if(touchEnabled){
    const deck=document.createElement('div')
    deck.id='touch-drive'
    deck.innerHTML=pedals
    hud.append(deck)
    document.body.classList.add('touch-enabled')
    showControls('touch')
    deck.addEventListener('contextmenu',e=>e.preventDefault())
    for(const button of deck.querySelectorAll('button')){
      button.onpointerdown=e=>{
        if(e.button!==0||isPaused())return
        e.preventDefault();button.setPointerCapture(e.pointerId)
        touch.set(e.pointerId,button)
        button.classList.add('pushed')
        enableSound()
      }
      button.onlostpointercapture=button.onpointercancel=button.onpointerup=e=>{
        touch.delete(e.pointerId)
        if(![...touch.values()].includes(button))button.classList.remove('pushed')
      }
    }
  }
  function release(){
    for(const button of touch.values())button.classList.remove('pushed')
    touch.clear()
    Object.assign(values,{gas:0,brake:0,turn:0,hand:false,back:false})
  }
  function disconnect(){
    if(pad===null)return
    release();pad=null;held=0
    showControls(touchEnabled?'touch':'keyboard')
    if(!isPaused())action('pause')
  }
  window.addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===pad)disconnect()})
  window.addEventListener('gamepadconnected',()=>{search=0})
  window.addEventListener('blur',release)
  function read(now){
    values.gas=values.brake=values.turn=0
    values.back=values.hand=false
    if(document.hidden)return values
    for(const target of touch.values()){
      switch(target.dataset.drive){
        case 'left':values.turn=-1;break
        case 'right':values.turn=1;break
        case 'gas':values.gas=1;break
        case 'brake':values.brake=1;break
        case 'hand':values.hand=true;break
      }
    }
    if(!navigator.getGamepads||pad===null&&now<search)return values
    let pads
    try{pads=navigator.getGamepads()}catch{search=Infinity;return values}
    if(pad===null){
      search=now+800
      const connected=Array.from(pads).find(p=>p?.connected&&p.mapping==='standard')
      if(!connected)return values
      pad=connected.index
      showControls('pad')
    }
    const controller=pads[pad]
    if(!controller?.connected){disconnect();return values}
    const buttons=controller.buttons
    let mask=0
    for(let i=0;i<Math.min(17,buttons.length);i++)if(buttons[i].pressed)mask|=1<<i
    const down=mask&~held;held=mask
    const hit=i=>!!(down&(1<<i))
    if(!document.hasFocus())return values
    if(!armed){
      if(!(mask&15))armed=true
      else return values
    }
    if(hit(9)){
      action(isPaused()?'resume':'pause')
      return values
    }
    if(isPaused()){
      if(hit(1))action('resume')
      else if(hit(0)){armed=false;menu('confirm')}
      else if(hit(12))menu('previous')
      else if(hit(13))menu('next')
      else if(hit(14))menu('left')
      else if(hit(15))menu('right')
      else if(hit(4))menu('out')
      else if(hit(5))menu('in')
      return values
    }
    if(hit(2))action('race')
    if(hit(3))action('camera')
    if(hit(4))action('lower')
    if(hit(5))action('higher')
    if(hit(8))action('route')
    values.gas=Math.max(values.gas,trigger(buttons[7]?.value))
    values.brake=Math.max(values.brake,trigger(buttons[6]?.value))
    values.hand||=!!buttons[0]?.pressed
    values.back=!!buttons[1]?.pressed
    values.turn||=axis(controller.axes[0])
    return values
  }
  return {read,release,touchEnabled}
}
