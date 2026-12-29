import * as T from 'three'
import {roads,land,nearby,strip,causeway} from './region.js'
import {sward} from './summer/sward.js'

// Keep only the address of each verge in the grid. Reuse GPU slots when
// leaving a sector. A stable seed keeps the same clumps on the return trip.
export function laneGrass(scene,art,tier,route={roads,land,nearby}){
 const meadow=sward(art.breeze,tier===0,tier===2,route.reach)
 const cells=new Map(),key=(x,z)=>Math.floor(x/64)*1000+Math.floor(z/64)
 const slots=[],active=new Map(),dummy=new T.Object3D(),color=new T.Color()
 const straw=new T.Color(0x9a9959),green=new T.Color(0x587337)
 for(const road of route.roads){
  if(road===strip||road===causeway||['Улица','Ратушная улица','Северный тракт'].includes(road.name))continue
  let prev=road.points[0]
  for(const p of road.points){
   if(p.s-prev.s<2.8)continue
   const k=key(p.x,p.z)
   if(!cells.has(k))cells.set(k,[])
   cells.get(k).push([prev,p,road])
   prev=p
  }
 }
 const count=route.reach?[1170,1890,2650][tier]:[720,1500,2400][tier]
 function fill(k,segments){
  let mesh=slots.pop()
  if(!mesh){
   mesh=new T.InstancedMesh(meadow.geometry,meadow.material,count)
   mesh.receiveShadow=true
   scene.add(mesh)
  }
  mesh.count=0
  let seed=k|0
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const density=Math.min(Math.floor(count/segments.length),[44,82,130][tier])
  for(const [a,b,road] of segments){
   const angle=Math.atan2(b.x-a.x,b.z-a.z)
   for(let j=0;j<density;j++){
    const t=rand(),edge=road.halfWidth?.(a.s+t*(b.s-a.s))??road.width*.5
    const meadowPatch=route.reach&&j%3===0
    const verge=meadowPatch?4.7+rand()*17:route.reach?1.11+rand()**1.5*4.4:.65+rand()**2*4.8
    const off=(j%2?1:-1)*(edge+verge)
    const x=a.x+(b.x-a.x)*t+off*Math.cos(angle)
    const z=a.z+(b.z-a.z)*t-off*Math.sin(angle)
    if(route.nearby(x,z,meadowPatch?2.45:.35,road))continue
    if(route.reach&&route.land(x,z)<.18)continue
    dummy.position.set(x,route.land(x,z)-(route.reach?.085:.1),z)
    if(meadowPatch)dummy.scale.set(2.9,.45+rand()*.37,2.9)
    else if(route.reach)dummy.scale.set(.88+rand()*.76,.29+rand()*.39,1.1)
    else dummy.scale.set(.55+rand()*.56,.18+rand()*.27,1)
    dummy.rotation.y=rand()*6.28
    dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count,dummy.matrix)
    mesh.setColorAt(mesh.count++,color.copy(green).lerp(straw,rand()*.55).multiplyScalar(.7+rand()*.5))
   }
  }
  mesh.visible=mesh.count>0
  mesh.computeBoundingSphere()
  mesh.instanceMatrix.needsUpdate=true
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  active.set(k,mesh)
 }
 let last
 return p=>{
  const id=key(p.x,p.z)
  if(id===last)return
  last=id
  const wanted=new Set(),r=Math.ceil((meadow.reach+6)/64)
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
   const k=id+i*1000+j
   if(cells.has(k))wanted.add(k)
  }
  for(const [k,m] of active)if(!wanted.has(k)){
   m.visible=false;slots.push(m);active.delete(k)
  }
  for(const k of wanted)if(!active.has(k))fill(k,cells.get(k))
 }
}

import {oak,batch,treeMaterials,treeCards} from './summer/grove.js'
import {treeLevels} from './summer/canopy.js'

export async function laneOaks(scene,art,bark,sites,tier,ground=land){
 const {wood,leaves}=treeMaterials(art,bark.map,bark.normalMap)
 const count=tier===0?2:4
 const {distant,card}=await treeCards(new T.TextureLoader(),count)
 const types=Array.from({length:count},(_,i)=>oak(i))
 const groups=types.map(()=>[])
 for(const [x,z,h] of sites){
  const n=groups[Math.abs(Math.floor(x*11+z*13))%count]
  n.push({p:new T.Vector3(x,ground(x,z)-.19,z),h,w:h*(.88+.18*Math.cos(x)),
   a:Math.sin(x+z)*3,t:Math.cos(x-z)*.045,c:0xe9e9c2})
 }
 const update=treeLevels(scene,groups,types,wood,leaves,card,distant,batch,[31,50,62][tier])
 const last=new T.Vector3(Infinity,0,0)
 return p=>{
  if(last.distanceToSquared(p)<.25)return
  last.copy(p)
  update(p)
 }
}
