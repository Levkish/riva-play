import * as T from 'three'
import {roads,height,highway,strip,pass,land,nearby} from './region.js'
const {sin,cos,atan2,hypot,min,max,abs}=Math
const paint=[0x8c2432,0xd1d2c2,0xb7bdc2,0x214057,0x29544b,0x302d37,0x71777a,0xe09931]

// Each body style is a single coloured mesh. Instance transforms follow the road grade.
export function traffic(scene,models){
 const mat=models.auto0.material.clone()
 const eye={value:new T.Vector3()}
 mat.onBeforeCompile=shader=>{
  shader.uniforms.playerPosition=eye
  shader.vertexShader='varying float fade;uniform vec3 playerPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfade=smoothstep(2.8,6.8,length(instanceMatrix[3].xz-playerPosition.xz));')
  shader.fragmentShader='varying float fade;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(fade<fract(dot(gl_FragCoord.xy,vec2(.75488,.56984))))discard;')
 }
 const pool=paint.map((c,i)=>{
  const g=models['auto'+i%3].geometry.clone(),colors=g.attributes.color,tint=new T.Color(c)
  for(let j=0;j<colors.count;j++)if(Math.abs(colors.getY(j)-.999)<.00001)colors.setXYZ(j,tint.r,tint.g,tint.b)
  const m=new T.InstancedMesh(g,mat,100)
  m.castShadow=true;m.frustumCulled=false;m.count=0;scene.add(m);return m
 })
 const shadow=new T.InstancedMesh(new T.PlaneGeometry(2.07,4.76).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x101218,transparent:true,opacity:.58,depthWrite:false}),800)
 shadow.frustumCulled=false;scene.add(shadow)
 const dummy=new T.Object3D(),vehicles=[]
 let seed=903
 const rng=()=> (seed=seed*16807%2147483647)/2147483647
 for(const r of roads){
  if(r===strip||r===pass||r.name==='Горный въезд')continue
  const town=r.name==='Улица'||r.name==='Ратушная улица'
  const lanes=r===highway?3:1
  for(const dir of [-1,1])for(let lane=0;lane<lanes;lane++){
   const n=Math.ceil(r.length/(town?195:r===highway?205:275))
   const speed=town?9.5:r===highway?21+lane*4:14
   for(let j=0;j<n;j++)vehicles.push({r,dir,s:(j+.12+rng()*.75)*r.length/n,speed,offset:r===highway?10-lane*4:r.width*.247,id:Math.floor(rng()*8)})
   if(town)for(let s=35;s<r.length-23;s+=13+rng()*24){
    const p=r.points[Math.floor(s/r.length*(r.points.length-1))]
    if([680,880,1080,1280,1500].some(x=>abs(x-p.x)<14)&&[-1040,-820,-610,-400,-200].some(z=>abs(z-p.z)<15))continue
    vehicles.push({r,dir,s,speed:0,offset:r.width*.5-1.26,id:[0,2,3,5,6][Math.floor(rng()*5)]})
   }
  }
 }
 return (player,dt,high)=>{
  eye.value.copy(player)
  for(const m of pool)m.count=0
  shadow.count=0
  for(const t of vehicles){
   const {r,dir,offset,speed,id}=t
   t.s=(t.s+dt*speed*dir+r.length)%r.length
   const pts=r.points
   let i=Math.min(pts.length-2,Math.floor(t.s/r.length*(pts.length-1)))
   if(abs(pts[i].x-player.x)>525||abs(pts[i].z-player.z)>525)continue
   while(i>0&&pts[i].s>t.s)i--
   while(i<pts.length-2&&pts[i+1].s<t.s)i++
   const a=pts[i],b=pts[i+1],f=(t.s-a.s)/(b.s-a.s)
   const theta=atan2(b.x-a.x,b.z-a.z),dx=sin(theta)*dir,dz=cos(theta)*dir
   const x=a.x+(b.x-a.x)*f+dz*offset,z=a.z+(b.z-a.z)*f-dx*offset
   const dist=hypot(player.x-x,player.z-z)
   if(dist>(high?370:205)||dist<3.2)continue
   const m=pool[id]
   if(m.count>=100)continue
   const y=height(x,z)
   dummy.rotation.set(Math.atan((height(x+dx,z+dz)-height(x-dx,z-dz))/2),atan2(-dx,-dz),Math.atan((height(x-dz,z+dx)-height(x+dz,z-dx))/2),'YXZ')
   dummy.position.set(x,y+.045,z);dummy.updateMatrix()
   m.setMatrixAt(m.count++,dummy.matrix);shadow.setMatrixAt(shadow.count++,dummy.matrix)
  }
  for(const m of [...pool,shadow])m.instanceMatrix.needsUpdate=true
 }
}
