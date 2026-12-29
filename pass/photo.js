import {MathUtils,Vector3,Quaternion} from 'three'
import {step} from '../chassis.js'
import {garage} from './garage.js'

const layout=`
 <div class="photo-grid" hidden></div>
 <div class="photobar">
  <div class="photo-title"><strong>Фоторежим</strong><span></span></div>
  <div class="photo-tools">
   <button data-photo="grid" aria-pressed="false" aria-label="Сетка" title="Сетка (G)">
    <svg viewBox="0 0 24 24"><path d="M8 2v20M16 2v20M2 8h20M2 16h20"/></svg>
   </button>
   <button data-photo="reset" title="Вернуть ракурс (R)" aria-label="Вернуть ракурс">
    <svg viewBox="0 0 24 24"><path d="M5 10a8 8 0 1 1 1 7M5 3v7h7"/></svg>
   </button>
   <button data-photo="close" aria-label="Закрыть" title="Закрыть (Esc)">
    <svg viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19"/></svg>
   </button>
  </div>
 </div>
 <section class="review-track" hidden>
  <div class="review-line">
   <button data-photo="play" aria-label="Повтор" title="Воспроизвести или остановить (Пробел)">▶</button>
   <div><div class="review-meta"><output></output><span data-review="speed"></span><span data-review="angle"></span></div>
    <input type="range" min="-1440" max="0" step="1" value="0" aria-label="Позиция повтора">
   </div>
   <button data-photo="rate" title="Скорость повтора">½×</button>
  </div>
  <div class="review-control"><span>Руль <b></b></span><i>Газ</i><i>Тормоз</i><i>Ручник</i></div>
 </section>
 <div class="camera-tray">
  <p>Поворот мышью　·　Сдвиг правой кнопкой　·　Зум колёсиком　·　H скрывает панель</p>
  <div class="photo-tools">
   <label>Угол обзора <output></output><input type="range" min="16" max="86" aria-label="Угол обзора"></label>
   <button data-photo="save" title="Сохранить без интерфейса (Enter)">
    <svg viewBox="0 0 24 24"><path d="M2 7h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="13" r="4"/></svg>
    <span>Сохранить PNG</span>
   </button>
  </div>
  <div role="status" hidden></div>
 </div>`

export function photoMode({camera,car,canvas,height,interior,render,model,paint,showSmoke},recent,exit){
 const root=document.createElement('section')
 root.id='pass-photo';root.hidden=true
 root.setAttribute('role','dialog');root.setAttribute('aria-label','Фоторежим')
 root.innerHTML=layout
 document.body.append(root)
 const find=s=>root.querySelector(s)
 const grid=find('.photo-grid'),lens=find('.camera-tray input'),notice=find('[role=status]')
 const bar=find('.review-track'),timeline=find('.review-line input'),play=find('[data-photo=play]')
 const telemetry=[...bar.querySelectorAll('i')]
 let playing=false,time=0,rate=.5
 function playback(on){
  playing=on
  play.textContent=on?'Ⅱ':'▶'
  play.setAttribute('aria-pressed',String(on))
 }
 function seek(value,initial=false){
  time=clamp(value,-recent.log.duration,0)
  const previous=car.rotation.y
  const s=recent.seek(time)
  if(!initial){az+=car.rotation.y-previous;pose()}
  timeline.value=Math.round(time/step)
  const angle=s.u>1?Math.round(Math.atan2(-s.v,s.u)*180/Math.PI):0
  find('.review-meta output').textContent=(time<-.005?'−':'')+Math.abs(time).toFixed(2).replace('.',',')+' с'
  find('[data-review=speed]').textContent=Math.round(Math.hypot(s.u,s.v)*3.6)+' км/ч'
  find('[data-review=angle]').textContent='Угол '+angle+'°'
  find('.review-control b').textContent=(s.input<-.01?'← ':s.input>.01?'→ ':'')+Math.round(Math.abs(s.input)*100)+'%'
  telemetry[0].classList.toggle('on',s.throttle>.06)
  telemetry[1].classList.toggle('on',s.braking)
  telemetry[2].classList.toggle('on',s.hand>.1)
  if(time===0)playback(false)
 }
 timeline.oninput=()=>{playback(false);seek(+timeline.value*step)}
 const start=new Vector3(),rotation=new Quaternion()
 const aim=new Vector3(),pointers=new Map()
 const clamp=MathUtils.clamp
 let fov,az,el,r,redraw=0,save=false,flashTimer,busy=false
 let offsetX=0,offsetY=0
 const shop=garage(root,model,paint,()=>{redraw=9},close)
 function label(){
  lens.value=Math.round(camera.fov)
  find('.camera-tray output').textContent=lens.value+'°'
  find('.photo-title span').textContent=shop.active?'Цвет и номер':canvas.width+' × '+canvas.height+'  /  PNG'
 }
 function pose(){
  const p=car.position
  // Orbit around the centre of the body, even when the driving camera
  // originally looked several metres ahead. Pan in the camera's own plane.
  aim.set(p.x+offsetX*Math.cos(az),p.y+.86+offsetY,p.z-offsetX*Math.sin(az))
  const arm=r*Math.cos(el)
  camera.position.set(aim.x+arm*Math.sin(az),aim.y+r*Math.sin(el),aim.z+arm*Math.cos(az))
  const eye=camera.position
  // Follow the terrain even behind the banking of a tight hairpin.
  for(let i=1;i<=8;i++){
   const k=i/8
   const ground=height(aim.x+(eye.x-aim.x)*k,aim.z+(eye.z-aim.z)*k)+.24
   eye.y=Math.max(eye.y,aim.y+(ground-aim.y)/k)
  }
  // Keep the car clear of the paint controls without sinking the camera
  // through the road. On a narrow display the side view needs more room.
  if(shop.active)aim.y-=r*Math.tan(camera.fov*Math.PI/360)*Math.min(.33,shop.height/innerHeight+.04)
  camera.lookAt(aim)
  redraw=9
 }
 function shopDistance(){return Math.max(6.38,7.45/Math.max(.36,camera.aspect))}
 function reset(){
  const p=car.position
  offsetX=offsetY=0
  if(shop.active){
   az=car.rotation.y+.52;el=.14;camera.fov=38
   r=shopDistance()
   camera.updateProjectionMatrix();pose();label()
   return
  }
  camera.position.copy(start);camera.quaternion.copy(rotation)
  const dx=start.x-p.x,dz=start.z-p.z,horizontal=Math.hypot(dx,dz)
  if(horizontal>2.9){
   // The first photograph matches the driver's current composition.
   az=Math.atan2(dx,dz);el=Math.atan2(start.y-p.y-.86,horizontal)
   r=Math.hypot(horizontal,start.y-p.y-.86)
   camera.fov=fov
   redraw=9
  }else{
   az=car.rotation.y+2.34;el=.105
   r=camera.aspect<.94?11:6.6;camera.fov=39
   pose()
  }
  camera.updateProjectionMatrix();label()
 }
 function open(edit=false){
  start.copy(camera.position);rotation.copy(camera.quaternion);fov=camera.fov
  interior(false)
  pointers.clear();save=false;root.hidden=false;notice.hidden=true
  if(edit){shop.open();showSmoke(false)}
  const title=edit?'Гараж':'Фоторежим'
  find('.photo-title strong').textContent=title
  root.setAttribute('aria-label',title)
  bar.hidden=edit||recent.log.duration<.25
  timeline.min=-Math.round(recent.log.duration/step)
  playback(false);seek(0,true)
  root.classList.remove('unframed')
  reset()
 }
 function close(){
  if(shop.active)showSmoke(true)
  shop.close()
  root.hidden=true;pointers.clear();save=false;playback(false)
  recent.restore()
  camera.position.copy(start);camera.quaternion.copy(rotation);camera.fov=fov
  camera.updateProjectionMatrix()
  interior(true)
  exit()
 }
 function flash(text){
  notice.hidden=false
  notice.textContent=text
  clearTimeout(flashTimer);flashTimer=setTimeout(()=>notice.hidden=true,2400)
 }
 function download(){
  busy=true
  // Read only the WebGL canvas, immediately after the final AA resolve.
  // Normal driving keeps preserveDrawingBuffer off.
  try{
   canvas.toBlob(blob=>{
    busy=false
    if(!blob){flash('Не удалось создать файл');return}
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob)
    link.download='RIVA-pass-'+new Date().toISOString().slice(0,23).replace(/[:.]/g,'-')+'.png'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    flash('Снимок готов')
   },'image/png')
  }catch{busy=false;flash('Браузер заблокировал сохранение')}
 }
 function zoom(scale){r=clamp(r*scale,2.85,26);pose()}
 function action(which){
  if(shop.active){
   if(which==='previous'||which==='next'){shop.cycle(which==='previous'?-1:1);return}
   if(which==='confirm'||which==='save'){shop.apply();return}
  }
  switch(which){
   case 'close':close();break
   case 'reset':playback(false);seek(0,true);reset();break
   case 'play':
    if(bar.hidden)break
    if(!playing&&time>=-.001)seek(-recent.log.duration)
    playback(!playing)
    break
   case 'rate':
    rate=rate===.5?.25:rate===.25?1:.5
    find('[data-photo=rate]').textContent=rate===1?'1×':rate===.5?'½×':'¼×'
    break
   case 'prevFrame':case 'nextFrame':
    if(!bar.hidden){playback(false);seek(time+(which==='prevFrame'?-1:1)/30)}
    break
   case 'grid':
    grid.hidden=!grid.hidden
    find('[data-photo=grid]').setAttribute('aria-pressed',String(!grid.hidden))
    break
   case 'controls':root.classList.toggle('unframed');break
   case 'left':az-=.11;pose();break
   case 'right':az+=.11;pose();break
   case 'previous':el=clamp(el+.07,-.19,1.42);pose();break
   case 'next':el=clamp(el-.07,-.19,1.42);pose();break
   case 'in':zoom(.9);break
   case 'out':zoom(1.11);break
   case 'confirm':case 'save':
    if(!busy){playback(false);save=true;redraw=Math.max(1,redraw)}
    break
  }
 }
 function key(e){
  if(shop.active&&e.target.type==='text'){
   if(e.code==='Escape'){e.preventDefault();close()}
   if(e.code==='Enter'&&!e.isComposing){e.preventDefault();shop.apply()}
   return
  }
  if(e.target.tagName==='INPUT'&&e.code.startsWith('Arrow'))return
  const name={Escape:'close',KeyO:'close',KeyR:'reset',KeyG:'grid',KeyH:'controls',
   ArrowLeft:'left',ArrowRight:'right',ArrowUp:'previous',ArrowDown:'next',
   KeyK:shop.active?'close':null,Equal:'in',Minus:'out',Enter:'save',Space:'play',BracketLeft:'prevFrame',BracketRight:'nextFrame'}[e.code]
  if(!name)return
  if(e.target.tagName==='BUTTON'&&(name==='save'||name==='play'))return
  e.preventDefault()
  if(!e.repeat||e.code.startsWith('Arrow')||name==='in'||name==='out'||name.endsWith('Frame'))action(name)
 }
 lens.oninput=()=>{
  camera.fov=Number(lens.value)
  camera.updateProjectionMatrix()
  label();pose()
 }
 root.onclick=e=>{
  const button=e.target.closest('button')
  if(button){button.blur();action(button.dataset.photo)}
 }
 root.oncontextmenu=e=>e.preventDefault()
 root.onwheel=e=>{
  e.preventDefault()
  zoom(Math.exp(clamp(e.deltaY*.0011,-.28,.28)))
 }
 root.onpointerdown=e=>{
  if((e.button!==0&&e.button!==2)||e.target.closest('button,label,.review-track,.paint-shop'))return
  root.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 }
 root.onpointermove=e=>{
  const old=pointers.get(e.pointerId)
  if(!old)return
  const x=e.clientX,y=e.clientY
  if(pointers.size===2){
   const other=[...pointers.values()].find(p=>p!==old)
   zoom(Math.hypot(old.x-other.x,old.y-other.y)/Math.max(1,Math.hypot(x-other.x,y-other.y)))
  }else if(e.buttons===2||e.shiftKey){
   const step=2*r*Math.tan(camera.fov*Math.PI/360)/Math.max(1,innerHeight)
   offsetX=clamp(offsetX-(x-old.x)*step,-4,4)
   offsetY=clamp(offsetY+(y-old.y)*step,-.55,3.8)
   pose()
  }else{
   az-=(x-old.x)*.006
   el=clamp(el+(y-old.y)*.005,-.19,1.42)
   pose()
  }
  old.x=x;old.y=y
 }
 root.onlostpointercapture=root.onpointercancel=root.onpointerup=e=>pointers.delete(e.pointerId)
 function frame(resize,dt){
  if(resize){
   if(shop.active){r=shopDistance();pose()}
   redraw=9;label()
  }
  if(playing)seek(time+rate*dt)
  if(!redraw)return
  render(redraw===9,redraw===9&&(!playing||resize))
  if(!--redraw&&save){save=false;download()}
 }
 return {get active(){return !root.hidden},open,close,action,key,frame}
}
