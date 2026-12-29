// Geometry shared by the road mesh, tyres, pace notes, both starts and the map.
// Use the vendored module directly so the route can also be measured in Node.
import {CatmullRomCurve3,Vector3,MathUtils} from '../three.module.min.js'
const {min,max,hypot,floor,sin,cos}=Math
const smooth=(a,b,x)=>MathUtils.smoothstep(x,a,b)
const controls=[
  // Loch, south wood and the old keep.
  [0,30],[0,0],[0,-30],[6,-61],[31,-102],[37,-130],[25,-158],[2,-186],[-4,-216],
  [12,-245],[52,-270],[73,-302],[66,-334],[37,-379],[32,-416],[57,-449],[110,-477],
  [136,-510],[139,-554],[156,-581],[185,-587],[210,-569],[215,-540],[194,-500],
  [189,-473],[201,-442],[239,-408],[263,-372],
  // Pine burn. Open the last turn of the old course into a linked climb.
  [289,-349],[321,-349],[345,-371],[348,-409],[319,-469],[317,-519],
  [356,-581],[361,-623],[334,-664],[275,-701],[250,-750],[264,-799],
  [321,-828],[404,-839],[436,-873],[424,-919],[363,-967],[337,-1016],
  [352,-1073],[400,-1109],[451,-1175],[504,-1197],[556,-1178],
  // The head of the valley and the fast, exposed traverse.
  [579,-1137],[572,-1076],[536,-1002],[531,-945],[570,-854],[610,-750],
  [611,-688],[560,-561],[550,-469],[591,-350],[600,-282],[614,-236],
  // The high switchbacks.
  [641,-209],[676,-212],[699,-242],[698,-298],[670,-388],[673,-436],[708,-507],
  [710,-565],[681,-625],[685,-678],[711,-704],[743,-705],[770,-678],
  [777,-620],[808,-564],[819,-510],[810,-451],[824,-409],[858,-393],[889,-410],
  [900,-450],[897,-514],[918,-595],[920,-691],[942,-747],[982,-779],
  [1021,-770],[1045,-731],[1040,-685],[1012,-631],[1000,-566],[1012,-486],
  [998,-423],[1007,-378],[1039,-353],[1076,-357],[1104,-392],
  // Corries, crest and a straight entry to the lookout.
  [1110,-444],[1088,-586],[1101,-638],[1150,-669],[1205,-654],[1231,-604],
  [1225,-549],[1200,-491],[1200,-445],[1200,-385],[1200,-318.2]
]

// A short raised-cosine filter takes the curvature spikes out of the
// interpolated knots. Resample by *distance* afterwards for the timing line.
function survey(){
  const path=new CatmullRomCurve3(controls.map(([x,z])=>new Vector3(x,0,z)))
  path.arcLengthDivisions=16000
  const raw=path.getSpacedPoints(Math.ceil(path.getLength()))
  const weights=Array.from({length:29},(_,i)=>(1+cos(Math.PI*(i-14)/15))/30)
  const curve=raw.map((p,i)=>{
    if(i<14||i>=raw.length-14)return p
    const v=new Vector3()
    for(let k=0;k<29;k++)v.addScaledVector(raw[i-14+k],weights[k])
    return v
  })
  const distances=[0]
  for(let i=1;i<curve.length;i++)distances.push(distances[i-1]+curve[i].distanceTo(curve[i-1]))
  const total=distances.at(-1),count=Math.round(total)
  let k=1
  return Array.from({length:count+1},(_,i)=>{
    const s=i*total/count
    while(k<distances.length-1&&distances[k]<s)k++
    const p=new Vector3().lerpVectors(curve[k-1],curve[k],(s-distances[k-1])/(distances[k]-distances[k-1]))
    p.s=s
    return p
  })
}
export const points=survey(),n=points.length-1,length=points[n].s
export const start=points[0],finish=points[n]
export const width=s=>5.3+8*(1-smooth(19,53,s))+8*smooth(length-65,length-35,s)
const cells=new Map(),key=(x,z)=>floor(x/16)*1000+floor(z/16)
for(let i=0;i<=n;i++){
  const p=points[i],a=points[max(0,i-1)],b=points[min(i+1,n)]
  const d=hypot(b.x-a.x,b.z-a.z)
  p.rx=(a.z-b.z)/d;p.rz=(b.x-a.x)/d
  if(i%4===0||i===n){
    const k=key(p.x,p.z)
    for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++){
      const j=k+u*1000+v
      if(!cells.has(j))cells.set(j,[])
      cells.get(j).push(i)
    }
  }
}
// Integrate a positive gradient. Ease through tight bends and flatten both
// parking aprons. In particular neither finish line lies on the hill.
let rise=0
for(let i=1;i<=n;i++){
  const p=points[i],s=p.s,a=points[max(0,i-18)],b=points[min(i+18,n)]
  const turn=smooth(.3,.96,hypot(b.rx-a.rx,b.rz-a.rz))
  const slope=(1+.14*sin(s/109)+.14*cos(s/54)+.09*sin(s/230))*(1-.26*turn)
  rise+=slope*smooth(45,99,s)*smooth(52,119,length-s)
  p.y=rise
}
for(const p of points)p.y=3+400*p.y/rise
export function grade(s){
  const k=MathUtils.clamp(s*n/length,0,n),i=floor(k)
  return MathUtils.lerp(points[i].y,points[min(i+1,n)].y,k-i)
}
export function project(x,z){
  const list=cells.get(key(x,z))
  if(!list)return null
  let best=Infinity,j=0
  for(const i of list){
    const p=points[i],d=(x-p.x)**2+(z-p.z)**2
    if(d<best){best=d;j=i}
  }
  let d=Infinity,s=0
  for(let i=max(0,j-4);i<min(n,j+4);i++){
    const p=points[i],b=points[i+1],dx=b.x-p.x,dz=b.z-p.z
    const t=min(1,max(0,((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz)))
    const r=(x-p.x-t*dx)**2+(z-p.z-t*dz)**2
    if(r<d){d=r;s=p.s+t*(b.s-p.s)}
  }
  // The ends are flat cross-sections, not round caps beyond the car parks.
  const end=s===0?z-start.z:s>=length-.001?z-finish.z:-Infinity
  return {s,edge:max(Math.sqrt(d)-width(s),end)}
}
export function roadHeight(sample){return grade(sample.s)}
export function nearby(x,z,margin=0){return project(x,z)?.edge<=margin}
