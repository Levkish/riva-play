import * as T from './three.module.min.js'
const {abs,sin,cos,hypot,exp,min,max}=Math
export const clamp=(n,a=0,b=1)=>max(a,min(b,n))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
export const coast=x=>1670+85*sin(x*.006)+48*sin(x*.015)+74*cos(x*.003)
export const shore=(x,z)=>hypot((x+220+47*sin(z*.008))/425,(z+1010)/774)+.036*sin(x*.016+z*.01)
export const bridge=(x,z)=>abs(z+400)<=7&&x>-665&&x<225
function base(x,z){
 const lake=shore(x,z),g=coast(x)-z
 const west=smooth((-x-440)/1440)*smooth((255-z)/1880)
 const hills=sin(x*.012+z*.002)*cos(z*.014)+.45*sin(.019*x-.017*z)
 const fields=sin(x*.006+z*.004)*cos(z*.007)
 const town=smooth((x-460)/230)*smooth((-z-90)/190)*smooth((z+1200)/300)
 let h=24+
 (1-town)*(1.75*hills+7*fields+smooth((-z-850)/690)*(26+2*hills))*smooth((abs(z-50)-24)/230)
 h+=(24-h)*smooth((1.62-lake)/.51)*smooth((x+1100)/450)
 h+=west*(134+1.6*hills)
 h+=(24-h)*smooth((275-abs(z+400))/234)*smooth((900-abs(x+220))/290)
 h-=24*smooth((1.14-lake)/.29)
 h+=(24-h)*smooth((100-abs(z-50))/100)
 h+=(18-h)*smooth((290-abs(z-1060))/230)*smooth((940-abs(x+1070))/290)
 h+=(10-h)*smooth((z-1080)/340)
 h+=(5-h)*smooth((x-750)/250)*smooth((z-850)/330)
 return h-(h+8)*smooth((116-g)/212)
}
export function height(x,z){
 let h=land(x,z)
 if(bridge(x,z))h=max(h,24)
 if(abs(z-50)<20)h=24
 return h
}
export const roads=[]
const buckets=new Map()
function road(name,width,coords,straight=false){
 const v=coords.map(([x,z])=>new T.Vector3(x,0,z))
 const curve=new T.CatmullRomCurve3(v)
 curve.arcLengthDivisions=1200
 const pts=straight?v:v.length===2?v:curve.getSpacedPoints(Math.ceil(curve.getLength()/4))
 const points=[]
 let length=0
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],d=a.distanceTo(b),n=Math.ceil(d/4)
  for(let j=0;j<n;j++){
   const p=a.clone().lerp(b,j/n)
   p.s=length+j*d/n;points.push(p)
  }
  length+=d
 }
 const end=v.at(-1);end.s=length;points.push(end)
 for(const p of points){
  p.y=height(p.x,p.z);p.width=width
  const k=Math.floor(p.x/32)*1000+Math.floor(p.z/32)
  if(!buckets.has(k))buckets.set(k,[])
  buckets.get(k).push(p)
 }
 const r={name,width,points,length}
 for(const p of points)p.owner=r
 roads.push(r);return r
}
export function nearby(x,z,margin=0,ignore=null){
 const k=Math.floor(x/32)*1000+Math.floor(z/32)
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const a=buckets.get(k+i*1000+j)
  if(a)for(const p of a)if(p.owner!==ignore&&(p.x-x)**2+(p.z-z)**2<=(p.width/2+margin)**2+4)return true
 }
 return false
}
// All junctions share control points. North is negative Z.
const A=[-900,50],B=[1080,50],C=[-900,-400],D=[440,-400],E=[-750,-1450],F=[470,-1450],G=[1120,1240],H=[-1580,1060]
export const pass=road('Каменный перевал',12,[C,[-1000,-560],[-1390,-700],[-1450,-795],[-1360,-850],[-1100,-830],[-1040,-920],[-1190,-990],[-1540,-965],[-1620,-1060],[-1500,-1160],[-1190,-1175],[-1180,-1280],[-1360,-1350],[-1690,-1360],[-1760,-1520],[-1620,-1670],[-1250,-1770],[-1010,-1780],[-835,-1700],E])
export const causeway=road('Озёрный мост',14,[D,C])
export const west=road('Западная дорога',14,[A,C,[-790,-740],[-825,-1070],E,[-550,-1830],[-90,-1890],[260,-1770],F])
export const east=road('Озёрный берег',13,[F,[330,-1150],[395,-865],[330,-610],D,[590,-190],[680,50]])
export const forest=road('Сосновый бор',11,[F,[790,-1740],[1090,-1820],[1460,-1670],[1720,-1800],[1870,-1530],[1760,-1300],[1470,-1390],[1320,-1550],[1040,-1450],[870,-1290],[1080,-1040]])
road('Лесная петля',11,[[1760,-1300],[1840,-940],[1660,-740],[1500,-610]])
road('Северный тракт',12,[[1500,-1040],[1500,-200],[1660,50]],true)
road('Ратушная улица',14,[D,[1500,-400]])
for(const x of [680,880,1080,1280])road('Улица',13,[[x,-1040],[x,50]])
for(const z of [-1040,-820,-610,-200])road('Улица',13,[[680,z],[1500,z]])
export const highway=road('Шоссе',27,[[-1840,50],[1840,50]])
road('Объездная',14,[[1840,50],[1730,390],[1820,800],[1600,1220],G])
road('Западный тракт',13,[[-1840,50],[-1830,570],H,[-1480,1360]])
export const fields=road('Вересковые поля',13,[A,[-750,290],[-920,510],[-1300,620],[-1580,820],H])
export const strip=road('Аэродром',32,[H,[-480,1060]])
road('Мельничный переулок',11,[[-480,1060],[-360,1270],[-50,1340]])
road('Прибрежный тракт',12,[[-1480,1360],[-1080,1390],[-800,1310],[-540,1410],[-50,1340],[250,1460],[690,1360],G,[1390,1320],[1600,1220]])
export const port=road('Дорога к маяку',13,[B,[1200,330],[1050,590],[1270,810],[1120,980],G,[1110,1450]])
road('Долина',11,[[680,50],[570,405],[230,520],[-70,430],[-380,650],[-240,810],[200,860],[460,1050],[690,1360]])
road('Фермерская дорога',10,[[-920,510],[-620,420],[-380,650],[-480,1060]])
road('Восточный луг',11,[[230,520],[590,670],[1050,590]])
road('Горный въезд',11,[[-1840,50],[-1750,-260],[-1540,-475],[-1390,-700]])
// Rotate the Summer Lane centreline into the gap between the fields and valley.
const laneShape=Array.from({length:51},(_,i)=>{
 const s=i*10
 return 10*sin(s*.0308)+8*smooth((s-245)/80)*sin((s-300)*.039)
})
export const summerLane=road('Летняя дорога',7.4,laneShape.map((l,i)=>{
 const f=i/50,side=(l-f*laneShape[50])*.7071
 return [-750+370*f+side,290+360*f-side]
}))
export const stops=[
 ['Мост',causeway,410],['Перевал',pass,2470],['Старый город',roads.find(r=>r.name==='Ратушная улица'),320],
 ['Сосновый бор',forest,300],['Аэродром',strip,60],['Шоссе',highway,210],['Порт',port,port.length-140],['Поля',fields,270],['Летняя дорога',summerLane,64]]
export const racePath=[...causeway.points,...pass.points.slice(1)]



// Keep the lane profile intact and let banks rise beyond the shoulders.
export function land(x,z){
 const h=base(x,z)
 if(!ready||shore(x,z)<1.07||z>coast(x)-60||x>600&&x<1550&&z>-1100&&z<40||x< -380&&abs(z-1060)<105)return h
 let d=26
 const k=Math.floor(x/32)*1000+Math.floor(z/32)
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const list=buckets.get(k+i*1000+j)
  if(list)for(const p of list){
   const q=(p.x-x)**2+(p.z-z)**2
   if(q<(d+p.width/2)**2)d=Math.sqrt(q)-p.width/2
   if(d<3)return h
  }
 }
 const folds=sin(.028*x+.017*z)*cos(.034*z-.009*x)+.32*sin(.068*x+.058*z)
 const cut=.37*Math.exp(-((d-5)**2)/3)*smooth((d-3)/2)
 const detail=.43*sin(.14*x+.081*z)*cos(z*.16)+.16*sin(x*.32-z*.27)
 return h-cut+smooth((d-4)/21)*((1.04+folds)*(z< -550?4.2:1.93)+detail+1.6*sin(.041*z+.023*x))
}
var ready=true
