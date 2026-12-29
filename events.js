import {racePath,stops} from './region.js'
export const events=[]
for(const [id,title,metres] of [[0,'Каменный перевал'],[3,'Лесной спринт'],[4,'Драг на 402 м',402],[5,'Скоростная миля',1609.34],[7,'Дорога к аэродрому']]){
 const [,road,d]=stops[id],source=id===0?racePath:road.points
 const first=source.findIndex(p=>p.s>=d)
 const path=source.slice(first)
 if(metres){
  const n=path.findIndex(p=>p.s>=path[0].s+metres)
  const a=path[n-1],b=path[n]
  path.splice(n,path.length,a.clone().lerp(b,(path[0].s+metres-a.s)/(b.s-a.s)))
 }
 const checks=[]
 let distance=0,next=110
 for(let i=1;i<path.length;i++){
  distance+=path[i].distanceTo(path[i-1])
  if(distance>=next&&i<path.length-9){checks.push(i);next+=110}
 }
 checks.push(path.length-1)
 const key='riva.time.v1.'+id
 let best=Infinity
 try{best=Number(localStorage.getItem(key))||Infinity}catch{}
 events.push({id,title,path,checks,distance,
  get record(){return Number.isFinite(best)?best.toFixed(2)+' с':'—'},
  finish(time){
   const improved=time<best
   if(improved){
    best=time
    try{localStorage.setItem(key,String(time))}catch{}
   }
   return (improved?'Новый рекорд':'Финиш')+'　'+time.toFixed(2)+' с　 ·　 R — на старт'
  }
 })
}
export function nearest(p){
 return events.reduce((a,b)=>a.path[0].distanceToSquared(p)<b.path[0].distanceToSquared(p)?a:b)
}
