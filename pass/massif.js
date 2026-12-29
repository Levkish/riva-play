import {MathUtils} from '../three.module.min.js'
import {points,project,finish,grade} from './trail.js'
const {sin,cos,hypot,min,max,floor,abs}=Math
const smooth=(a,b,x)=>MathUtils.smoothstep(x,a,b)
const {lerp}=MathUtils
export const bounds={west:-120,north:-1920,east:1800,south:640}
export const onTerrace=(x,z)=>x>finish.x+10.5&&x<finish.x+28&&z<finish.z-20&&z>finish.z-45

// Model the whole mountain first. A low resolution field stores the local
// correction to that slope, interpolated from *all* surrounding hairpins.
// Choosing only the closest bend would leave a vertical seam between roads.
function hillside(x,z){
  const high=smooth(206,650,x)
  const east=max(0,x-45)
  const low=2+max(0,-z)*.072+east*.13+max(0,x-245)*.23
  const shoulder=10*sin(z*.014+x*.006)+8*cos(x*.021-z*.006)
  const ridge=.314*x+28+shoulder-32*smooth(760,1160,-z)
  return lerp(low,ridge,high)
}
const {west,north,east,south}=bounds
const step=8,cols=(east-west)/step+1,rows=(south-north)/step+1
function fit(){
  const data=new Float32Array(cols*rows),weights=new Float32Array(cols*rows)
  const radius=192
  for(let k=0;k<points.length;k+=8){
    const p=points[k],delta=p.y-hillside(p.x,p.z)
    const cx=(p.x-west)/step,cz=(p.z-north)/step,r=radius/step
    for(let i=max(0,floor(cx-r));i<min(cols,cx+r);i++){
      for(let j=max(0,floor(cz-r));j<min(rows,cz+r);j++){
        const d=((i-cx)**2+(j-cz)**2)*step*step
        if(d>radius*radius)continue
        const w=(1-d/(radius*radius))**2/(1+d/680)**1.5
        data[j*cols+i]+=delta*w;weights[j*cols+i]+=w
      }
    }
  }
  for(let i=0;i<data.length;i++)data[i]/=weights[i]+.14
  return data
}
const offsets=fit()
function correction(x,z){
  const u=(x-west)/step,v=(z-north)/step,a=floor(u),b=floor(v)
  if(a<0||b<0||a>=cols-1||b>=rows-1)return 0
  const i=a+b*cols
  return lerp(lerp(offsets[i],offsets[i+1],u-a),lerp(offsets[i+cols],offsets[i+cols+1],u-a),v-b)
}
// Cut the west bank below the long shelf. Use the actual road X at
// each northing, not the closest lane (which changes across a valley).
const brow=[]
for(let i=2330;i<=3330;i++){
  const p=points[i],q=points[i+1]
  for(let z=Math.ceil(p.z);z<=q.z;z++)
    brow[z+1200]=lerp(p.x,q.x,(z-p.z)/(q.z-p.z))
}
export function overlook(x,z){
  const k=floor(z)+1200
  if(brow[k]===undefined||brow[k+1]===undefined)return 0
  const west=lerp(brow[k],brow[k+1],z-floor(z))-x
  return smooth(-1150,-1040,z)*(1-smooth(-322,-236,z))*
    smooth(5,16,west)*(1-smooth(88,139,west))
}
export function height(x,z,hit=project(x,z)){
  if(hit&&hit.edge<1.7)return grade(hit.s)
  const upland=smooth(270,610,x)
  const folds=sin(.019*x+.008*z)+.61*cos(.025*z-.009*x)+.22*sin(z*.063+x*.039)
  const hill=sin(x*.039+z*.013)*4+cos(z*.07)*2+sin(x*.13-z*.06)*1.3
  const valley=24*smooth(465,560,-z)*(1-smooth(110,185,x))
  const spur=19*(1-smooth(9,53,hypot(x-135,z+658)))
  const head=smooth(610,1100,-z)
  const shore=x+26+sin(z*.026)*8+head*(19*cos(z*.016)+32*sin(z*.005))
  const corrie=52*smooth(1240,1580,-z)*sin(.009*x+.002*z)+43*smooth(1280,1570,x)*folds
  const apron=smooth(-239,103,z+folds*13)*upland
  const relief=hillside(x,z)+correction(x,z)+spur-valley+hill+upland*folds*6+corrie-(22+4*folds)*overlook(x,z)
  const blend=min(smooth(west,west+40,x),smooth(0,320,z-north),smooth(0,414,east-x),smooth(0,442,south-z))
  let h=lerp(-12,relief*(1-apron*.91),min(smooth(-13,15,shore),blend))
  // Cut a level shelf for the lodge on the rock above the lake.
  const ledge=1-smooth(0,16,max(abs(x-finish.x-5)-23,abs(z-finish.z+22)-24))
  // The headland falls away immediately beyond the lookout. No false
  // second crest behind the parking wall when arriving from below.
  const crown=smooth(0,104,z-finish.z+1)*(1-smooth(88,260,abs(x-finish.x)))
  h-=crown*(1-smooth(142,357,z-finish.z))*min(119,max(0,h-4))
  const drop=smooth(18,43,finish.x-x)*(1-smooth(47,103,finish.x-x))
  h-=(34+4*folds)*drop*smooth(-207,-100,z-finish.z)*(1-smooth(58,160,z-finish.z))
  h=lerp(h,finish.y,ledge)
  if(!hit)return h
  // Extend the natural downhill slope to the shoulder. The inner part of
  // the cut stays clear of the mesh even on coarse Eco ground triangles.
  return lerp(grade(hit.s),h,smooth(1.7,22,hit.edge))
}
