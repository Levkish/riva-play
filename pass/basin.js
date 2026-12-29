import * as T from 'three'
import {bounds} from './massif.js'
import {grove} from '../pass-ridges.js'

// 40 m patches, dense only where the car can reach them. Neighbours share
// boundary vertices and normals. Transition cells have an extra centre fan,
// so a lower resolution on the far side cannot open a crack in the hillside.
export function basin(scene,material,points,height,tier){
  const step=tier?24:18
  const {west:originX,north:originZ,east,south}=bounds
  const nx=(east-originX)/40,nz=(south-originZ)/40
  const cells=new Uint8Array(nx*nz)
  const heights=new Array(nx*nz)
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const x=originX+i*40+20,z=originZ+j*40+20
    let dist=Infinity
    for(let k=0;k<points.length;k+=10){
      const p=points[k]
      dist=Math.min(dist,(p.x-x)**2+(p.z-z)**2)
    }
    cells[j*nx+i]=dist<56**2?step:tier&&dist<108**2?12:dist<188**2?6:3
  }
  const pos=[],uv=[],col=[],parts=[],distant=[],indices=[],seen=new Map()
  function vertex(u,v){
    const key=u+v*(nx*step*2+1)
    if(seen.has(key))return seen.get(key)
    const x=originX+u*20/step,z=originZ+v*20/step
    const h=height(x,z)-.115
    const f=(.94+.2*Math.sin(x*.049+z*.067)+.12*Math.sin(z*.23))*(1-.52*T.MathUtils.smoothstep(-z,500,645)*grove(x,z))
    const id=pos.length/3
    // Irregular belts of heather and wind-dried grass above the treeline.
    const heath=T.MathUtils.smoothstep(h,192,305)*T.MathUtils.smoothstep(
      Math.sin(.042*x-.019*z)+.69*Math.cos(.091*z+.027*x)+.42*Math.sin(.28*x+.13*z),-.48,1.3)
    pos.push(x,h,z);uv.push(x/5,-z/5);col.push(f*(.78+.16*heath),f*(.97-.21*heath),f*(.52+.13*heath))
    seen.set(key,id)
    return id
  }
  const count=(i,j)=>i<0||j<0||i>=nx||j>=nz?0:cells[j*nx+i]
  // A second index range reuses the same positions and UVs. Keep every
  // boundary sample required by either neighbouring tile. No skirts and
  // no change to the triangles used for tyre or vegetation contact.
  // Keep 160 m sections independently selectable at close range. Four
  // neighbours share one draw of the coarse surface in the distance.
  const partOf=(i,j)=>4*((i>>3)+(j>>3)*Math.ceil(nx/8))+((i>>2)&1)+2*((j>>2)&1)
  for(const far of [false,true])for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const part=partOf(i,j)
    const n=far?Math.min(count(i,j),6):count(i,j),scale=step*2/n
    // Retain a small CPU height grid for planting. The continuous hill
    // function can differ by over a metre from the triangles on a cut bank.
    const side=n+1
    const grid=far?null:heights[j*nx+i]=new Float32Array(side*side)
    const edge=(x,z)=>{
      const m=count(x,z)
      if(!far)return m/n
      return (part===partOf(x,z)?Math.min(m,6):Math.max(m,count(i,j)))/n
    }
    const west=edge(i-1,j),east=edge(i+1,j)
    const north=edge(i,j-1),south=edge(i,j+1)
    const out=(far?distant:parts)[part]??=[]
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){
      const u=i*step*2+a*scale,v=j*step*2+b*scale
      const x=u+scale,z=v+scale
      const A=vertex(u,v),B=vertex(u,z),C=vertex(x,z),D=vertex(x,v)
      if(grid){
        const offset=a+b*side
        grid[offset]=pos[A*3+1]
        if(a+1===n)grid[offset+1]=pos[D*3+1]
        if(b+1===n)grid[offset+side]=pos[B*3+1]
        if(a+1===n&&b+1===n)grid[offset+side+1]=pos[C*3+1]
      }
      if(Math.max(pos[A*3+1],pos[B*3+1],pos[C*3+1],pos[D*3+1])< -2)continue
      const w=a===0?west:0,e=a===n-1?east:0,t=b===0?north:0,s=b===n-1?south:0
      if(Math.max(w,e,t,s)<=1){
        out.push(A,B,D,D,B,C)
        continue
      }
      const m=vertex(u+scale/2,v+scale/2)
      const ring=[A]
      for(let k=1;k<w;k++)ring.push(vertex(u,v+k*scale/w))
      ring.push(B)
      for(let k=1;k<s;k++)ring.push(vertex(u+k*scale/s,z))
      ring.push(C)
      for(let k=1;k<e;k++)ring.push(vertex(x,z-k*scale/e))
      ring.push(D)
      for(let k=1;k<t;k++)ring.push(vertex(x-k*scale/t,v))
      ring.push(A)
      for(let k=1;k<ring.length;k++)out.push(m,ring[k-1],ring[k])
    }
  }
  const surface=new T.BufferGeometry()
  surface.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  surface.setAttribute('color',new T.Float32BufferAttribute(col,3))
  for(const part of parts)for(const id of part)indices.push(id)
  surface.setIndex(indices);surface.computeVertexNormals()
  const v=new T.Vector3(),tiles=[]
  function patch(index,bound,offset,size){
    const g=new T.BufferGeometry()
    for(const [key,value] of Object.entries(surface.attributes))g.setAttribute(key,value)
    g.boundingSphere=bound.getBoundingSphere(new T.Sphere())
    g.setIndex(index);g.setDrawRange(offset,size)
    const mesh=new T.Mesh(g,material)
    mesh.renderOrder=-2
    mesh.receiveShadow=true
    mesh.frustumCulled=false // the tighter box is checked in ground.update
    scene.add(mesh)
    return mesh
  }
  for(let k=0;k<parts.length;k+=4){
    const group=new T.Box3(),patches=[],ids=[]
    for(let i=k;i<k+4;i++){
      const part=parts[i]
      if(!part?.length)continue
      const bound=new T.Box3()
      for(const id of part)bound.expandByPoint(v.fromArray(pos,id*3))
      group.union(bound)
      patches.push({bound,i,offset:ids.length,far:distant[i].length,near:part.length})
      for(const id of distant[i])ids.push(id)
    }
    if(!patches.length)continue
    const count=ids.length
    for(const p of patches){
      p.detail=ids.length
      for(const id of parts[p.i])ids.push(id)
    }
    const index=new T.Uint32BufferAttribute(ids,1)
    for(const p of patches)p.mesh=patch(index,p.bound,p.detail,p.near)
    tiles.push({group,patches,coarse:patch(index,group,0,count)})
  }
  // Match the A-B-D / D-B-C diagonal of each cell. The roadside is
  // entirely inside the dense tier, away from the seam fans.
  function ground(x,z){
    const u=(x-originX)/40,v=(z-originZ)/40
    const i=Math.floor(u),j=Math.floor(v)
    if(i<0||j<0||i>=nx||j>=nz)return height(x,z)-.115
    const k=j*nx+i,n=cells[k],grid=heights[k]
    const a=(u-i)*n,b=(v-j)*n,s=Math.floor(a),t=Math.floor(b)
    const index=s+t*(n+1),f=a-s,g=b-t
    const B=grid[index+n+1],D=grid[index+1]
    if(f+g<=1)return grid[index]*(1-f-g)+D*f+B*g
    return grid[index+n+2]*(f+g-1)+B*(1-f)+D*(1-g)
  }
  const reach=[152,212,296][tier]
  ground.update=(eye,frustum)=>{
    for(const {group,patches,coarse} of tiles){
      const inView=frustum.intersectsBox(group)
      const close=inView&&group.distanceToPoint(eye)<reach
      coarse.visible=inView&&!close
      for(const p of patches){
        p.mesh.visible=close&&frustum.intersectsBox(p.bound)
        if(!p.mesh.visible)continue
        if(p.bound.distanceToPoint(eye)<reach)p.mesh.geometry.setDrawRange(p.detail,p.near)
        else p.mesh.geometry.setDrawRange(p.offset,p.far)
      }
    }
  }
  return ground
}
