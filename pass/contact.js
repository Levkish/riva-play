// Horizontal contact model for the pass. The body is sampled at the axle
// centres and midpoint. Static radii include a half car width. Continuous
// sections of guard wall use closest points, avoiding bumps between stones.
const {sin,cos,hypot,floor,max,min}=Math
const cell=(x,z)=>floor(x/16)*1000+floor(z/16)
const offsets=[0,1.21,-1.21]
export function contactField(project){
  const grid=new Map()
  function segment(x,z,X,Z,r){
    const dx=X-x,dz=Z-z
    const feature={x,z,dx,dz,r,inverse:1/(dx*dx+dz*dz||1)}
    for(let i=floor((min(x,X)-r)/16);i<=floor((max(x,X)+r)/16);i++){
      for(let j=floor((min(z,Z)-r)/16);j<=floor((max(z,Z)+r)/16);j++){
        const key=i*1000+j
        if(!grid.has(key))grid.set(key,[])
        grid.get(key).push(feature)
      }
    }
  }
  const solid=(x,z,r)=>segment(x,z,x,z,r)
  let depth,nx,nz,lever
  function nearest(x,z,d,road){
    const list=grid.get(cell(x,z))
    if(list)for(const obstacle of list){
      const {x:X,z:Z,dx,dz,r,inverse}=obstacle
      const t=min(1,max(0,((x-X)*dx+(z-Z)*dz)*inverse))
      const u=x-X-dx*t,v=z-Z-dz*t,dist2=u*u+v*v
      if(dist2>=r*r)continue
      const dist=Math.sqrt(dist2)
      if(r-dist>depth){
        depth=r-dist;nx=dist?u/dist:0;nz=dist?v/dist:-1;lever=d
      }
    }
    // Avoid querying the road for each axle on the normal racing line.
    if(!road||road.edge<5.6)return
    const edge=project(x,z)
    if(!edge||edge.edge-7<=depth)return
    depth=edge.edge-7;lever=d
    const u=(project(x-.05,z)?.edge??7)-(project(x+.05,z)?.edge??7)
    const v=(project(x,z-.05)?.edge??7)-(project(x,z+.05)?.edge??7)
    const length=hypot(u,v)||1
    nx=u/length;nz=v/length
  }
  function blocked(x,z){
    const road=project(x,z)
    if(!road||road.edge>7)return true
    depth=0
    nearest(x,z,0,road)
    return depth>0
  }
  function move(p,dx,dz,yaw,state){
    const a=sin(yaw),b=cos(yaw)
    let x=p.x+dx,z=p.z+dz
    const road=project(x,z)
    if(!road){state.u=state.v=state.r=0;return true}
    let hit=false
    for(let i=0;i<3;i++){
      depth=0
      for(const d of offsets)nearest(x-a*d,z-b*d,d,road)
      if(!depth)break
      x+=nx*(depth+.003);z+=nz*(depth+.003)
      const normalForward=-nx*a-nz*b,normalRight=nx*b-nz*a
      const closing=-(state.u*normalForward+state.v*normalRight+state.r*lever*normalRight)
      if(closing<=0)continue
      hit=true
      // Only reflect motion into the obstacle. Tangential motion survives
      // a graze. An off-centre impulse also acts on the yaw of the vehicle.
      const torque=lever*normalRight
      const inertia=state.config.mass/state.config.inertia
      const impulse=closing*1.17/(1+torque*torque*inertia)
      const tangent=state.v*normalForward-state.u*normalRight
      const friction=Math.sign(tangent)*min(Math.abs(tangent),impulse*.24)
      state.u+=normalForward*impulse+normalRight*friction
      state.v+=normalRight*impulse-normalForward*friction
      state.r+=max(-1,min(1,impulse*torque*inertia))
    }
    p.x=x;p.z=z
    return hit
  }
  return {solid,segment,blocked,move}
}
