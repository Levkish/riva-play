import {mode,shift} from './handling.js'
import {modes} from './chassis.js'
export function dashboard(s,track,pass){
 const box=document.createElement('aside'),c=s.config,pre=document.createElement('pre')
 box.style.cssText='position:fixed;top:8%;right:2%;max-height:82vh;overflow:auto;background:#0a1823ec;padding:12px;border-top:3px solid #caff52;font:12px monospace;z-index:5'
 document.body.append(box);box.hidden=true
 if(pass)document.querySelector('small').firstChild.textContent='R Старт · F Спуск · N Регион · P Режим · F3 Физика · WASD Езда · Пробел Ручник · C Камера · V '
 if(track)document.querySelector('small').firstChild.textContent='F Круг · R Прямая · T Карта · F3 Физика · P Режим · WASD Езда · Пробел Ручник · C Камера · V '
 const title=document.querySelector('header span')
 const names=Object.keys(modes),fields=[]
 function label(text){
  const el=document.createElement('label')
  el.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px;margin:4px'
  el.textContent=text;box.append(el);return el
 }
 function select(text,options,change){
  const el=document.createElement('select')
  for(const name of options)el.add(new Option(name,name))
  el.onchange=()=>{change(el.value);el.blur()}
  label(text).append(el);return el
 }
 const presets=select('P · Помощники',names,name=>{mode(s,name);sync()})
 select('Привод',['RWD','AWD','FWD'],name=>c.drive=name)
 box.append(pre)
 function field(text,key,lo,hi,step){
  const row=label(text),el=document.createElement('input'),out=document.createElement('output')
  const src=()=>key in s.assist?s.assist:c
  el.type=step?'range':'checkbox'
  if(step)Object.assign(el,{min:lo,max:hi,step})
  el.onchange=()=>el.blur()
  el.oninput=()=>{src()[key]=step?+el.value:el.checked;sync()}
  row.append(el,out)
  fields.push(()=>{if(step){el.value=src()[key];out.value=el.value}else el.checked=src()[key]})
 }
 field('МКПП · [ / ]','manual')
 field('ABS','abs')
 for(const [k,n] of Object.entries({counter:'Контрруль',steering:'Руль',yaw:'Рыскание',tcs:'TCS',esc:'ESC'}))field(n,k,0,k==='yaw'?1.5:k==='counter'?1.2:1,.01)
 field('Отклик','steerRate',4,22,.5);field('Сцепление','grip',.5,1.5,.01)
 field('LSD','lsd',0,80,1);field('Ручник','handTorque',1000,6000,100)
 field('Пружины','spring',25000,60000,500);field('Демпфер','damper',2000,6000,100)
 function sync(){
  title.textContent=(pass?'ВЕРЕСКОВЫЙ ПЕРЕВАЛ':track?'F КРУГ · T КАРТА':'RIVA / 01')+' · '+s.mode
  presets.value=s.mode
  fields.forEach(fn=>fn())
 }
 sync()
 let start=0,frames=0,ticks=0,last=0,fps=0,hz=0
 const deg=x=>(x*180/Math.PI).toFixed(1),num=x=>x.toFixed(2)
 return {hide(){box.hidden=true},get isOpen(){return !box.hidden},key(e){
  if(e.code==='F3'){e.preventDefault();if(!e.repeat)box.hidden=!box.hidden;return true}
  if(e.repeat)return true
  if(e.code==='KeyN'){
   const url=new URL(location.href)
   url.searchParams.delete('track')
   if(pass)url.searchParams.delete('pass');else url.searchParams.set('pass','1')
   location.assign(url);return true
  }
  if(e.code==='KeyT'){
   const url=new URL(location.href)
   if(track)url.searchParams.delete('track');else url.searchParams.set('track','1')
   location.assign(url);return true
  }
  if(e.code==='KeyP'){mode(s,names[(names.indexOf(s.mode)+1)%names.length]);sync()}
  if(c.manual&&['BracketLeft','BracketRight'].includes(e.code))shift(s,e.code==='BracketLeft'?-1:1)
 },update(now){
  frames++
  if(now-start>=500||ticks>s.ticks){
   fps=Math.round(1000*frames/(now-start));hz=Math.max(0,Math.round(1000*(s.ticks-ticks)/(now-start)))
   ticks=s.ticks;start=now;frames=0
  }
  if(box.hidden||now-last<90)return
  last=now
  pre.textContent=[
   Math.round(Math.hypot(s.u,s.v)*3.6)+' км/ч   '+Math.round(s.rpm)+' RPM   '+(s.gear||'R')+'   '+fps+' FPS  '+hz+' Гц',
   'Руль '+deg(s.steer)+'°   β '+deg(Math.atan2(-s.v,s.u))+'°   ω '+deg(s.r)+'°/с',
   'a прод. '+num(s.a)+'   бок. '+num(s.ay)+' м/с²',
   'TCS '+num(s.tc)+'  ESC '+num(s.esc)+'  ABS '+(s.abs?'ON':'—'),
   'Помощь ° '+[s.correct,s.steerHelp||0,s.yawHelp].map(deg).join(' / '),
   '     α°     κ      Fz Н  Покрытие',
   ...s.wheels.map((w,i)=>['LF','RF','LR','RR'][i]+deg(w.alpha).padStart(7)+num(w.ratio).padStart(7)+Math.round(w.load).toString().padStart(7)+'  '+w.surface)
  ].join('\n')
 }}
}
