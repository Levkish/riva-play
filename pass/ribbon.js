import * as T from '../three.module.min.js'
import {points,width,n} from './trail.js'

// The two direction changes span different distances. At the apex the
// tighter arc pulls the tyre paths in. Before it the wider arc pushes the
// line towards the outside of the bend. These are surface details only.
export function bendAt(j){
  function turn(span){
    const a=points[Math.max(0,j-span)],b=points[Math.min(n,j+span)]
    return Math.atan2(a.rx*b.rz-a.rz*b.rx,a.rx*b.rx+a.rz*b.rz)
  }
  const short=turn(16),long=turn(45)
  const centre=2.04*Math.tanh(short*1.65)-1.21*Math.tanh(long*.97)
  const wear=T.MathUtils.smoothstep(Math.abs(short)+.24*Math.abs(long),.38,1.08)
  return [centre,wear]
}

// One surface for the tarmac, filtered stripe paint, gravel and grass seam.
// The first two channels are actual metres, including the wider start bays.
export function passRibbon(){
  const g=new T.PlaneGeometry(1,1,4,n)
  const {position:p,uv}=g.attributes,lane=[],bend=[]
  const survey=[-3.89,-3.02,0,3.02,3.89]
  for(let j=0;j<=n;j++){
    const a=points[j],b=width(a.s),[centre,wear]=bendAt(j)
    const section=[-b-1.11,-b,0,b,b+1.11]
    for(let i=0;i<5;i++){
      const d=section[i],x=a.x+a.rx*d,z=a.z+a.rz*d,k=j*5+i
      p.setXYZ(k,x,a.y+.014,z);uv.setXY(k,x/4.5,-z/4.5)
      lane.push(survey[i],a.s)
      bend.push(d,b,centre,wear)
    }
    if(j<n)for(let i=0;i<4;i++){
      const a=j*5+i
      g.index.array.set([a,a+1,a+5,a+5,a+1,a+6],(4*j+i)*6)
    }
  }
  g.setAttribute('laneCoord',new T.Float32BufferAttribute(lane,2))
  g.setAttribute('bendData',new T.Float32BufferAttribute(bend,4))
  g.index.setUsage(T.DynamicDrawUsage)
  return g
}
