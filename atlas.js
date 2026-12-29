import {events} from './events.js'
import {roads,stops,shore,land,coast,racePath} from './region.js'
export function atlas(map,jump){
 const sheet=document.createElement('canvas'),s=sheet.getContext('2d')
 sheet.width=sheet.height=1200
 s.fillStyle='#194b62';s.fillRect(0,0,1200,1200)
 for(let i=0;i<600;i++)for(let j=0;j<600;j++){
  const x=i/.15-2000,z=j/.15-2000
  if(z>coast(x)||shore(x,z)<1)continue
  const h=land(x,z)
  s.fillStyle=x>635&&x<1510&&z<0&&z>-1060?'#697578':x>560&&z< -1090?'#224939':z>0?'#65774b':'hsl('+(141-h*.53)+' 24% '+(29+h*.17)+'%)'
  s.fillRect(i*2,j*2,2,2)
 }
 function line(points,color,w){
  s.beginPath();for(const p of points)s.lineTo(600+p.x*.3,600+p.z*.3)
  s.lineWidth=w;s.strokeStyle=color;s.stroke()
 }
 for(const r of roads)line(r.points,'#1b2f36',r.width*.3+3)
 for(const r of roads)line(r.points,'#e1e4ce',r.width*.3)
 const base=document.createElement('canvas');base.width=base.height=1200
 base.getContext('2d').drawImage(sheet,0,0)
 let active
 const ctx=map.getContext('2d')
 const panel=document.querySelector('#atlas'),big=panel.querySelector('canvas'),b=big.getContext('2d')
 stops.forEach(([name],i)=>{
  const button=document.createElement('button');button.textContent=(i+1)+'　'+name
  button.onclick=()=>jump(i);panel.querySelector('nav').append(button)
 })
 const passLink=document.createElement('a'),url=new URL(location.href)
 url.searchParams.delete('place')
 url.searchParams.set('pass','1')
 passLink.href=url.href
 passLink.textContent='N　Вересковый перевал　↗'
 passLink.style.cssText='color:#ceff41;text-decoration:none;padding:1.2vh 10px;font:700 clamp(12px,1vw,17px) Arial;border:1px solid #ceff4180;border-radius:6px'
 panel.querySelector('nav').append(passLink)
 function marker(c,x,y,angle){
  c.save();c.translate(x,y);c.rotate(-angle);c.beginPath()
  c.moveTo(0,-11);c.lineTo(8,9);c.lineTo(0,5);c.lineTo(-8,9);c.closePath()
  c.strokeStyle='#182328';c.lineWidth=4;c.stroke();c.fillStyle='white';c.fill();c.restore()
 }
 return (p,yaw,target,opened,event)=>{
  if(active!==event){
   active=event;s.drawImage(base,0,0);line(event.path,'#cbfb51',6)
  }
  const x=600+p.x*.3,z=600+p.z*.3
  ctx.fillStyle='#142a35';ctx.fillRect(0,0,210,170)
  ctx.drawImage(sheet,105-x,85-z)
  marker(ctx,105,85,yaw)
  const dx=(target.x-p.x)*.3,dz=(target.z-p.z)*.3,r=Math.max(1,Math.hypot(dx,dz)/75)
  ctx.beginPath();ctx.arc(105+dx/r,85+dz/r,5,0,7);ctx.fillStyle='#ceff41';ctx.fill()
  if(!opened)return
  panel.querySelectorAll('button').forEach((el,i)=>{
   const race=events.find(o=>o.id===i)
   el.textContent=(i+1)+'　'+stops[i][0]+(race?'　⚑  '+race.record:'')
   el.title=race?.title||stops[i][0]
  })
  b.drawImage(sheet,0,0)
  stops.forEach(([,r,d],i)=>{
   const q=r.points.find(a=>a.s>=d),X=600+q.x*.3,Z=600+q.z*.3
   b.beginPath();b.arc(X,Z,22,0,7);b.fillStyle='#112430';b.fill();b.strokeStyle='#d5fe69';b.lineWidth=3;b.stroke()
   b.fillStyle='white';b.font='bold 25px Arial';b.textAlign='center';b.fillText(i+1,X,Z+9)
  })
  b.save();b.translate(x,z);b.scale(2,2);marker(b,0,0,yaw);b.restore()
 }
}

