import {LENGTH} from './route.js'
import {pavement} from './pavement.js'
import * as T from 'three'
const {sin,cos,abs}=Math, V=T.Vector3
const blend=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
// Arc length parameterisation. Keep the cross sections parallel out on the hills.
const path=new T.CatmullRomCurve3(Array.from({length:LENGTH/5+1},(_,i)=>{
 const s=i*5,extension=blend(245,325,s)
 const rise=10*blend(247,355,s)-9*blend(368,470,s)
 return new V(10*sin(i*.154)+extension*8*sin((s-300)*.039),
  2.5*cos(i*.19)+1.4*sin(i*.31)+rise,-s)
}))
path.arcLengthDivisions=6*LENGTH
const scale=LENGTH/path.getLength()
path.points.forEach(p=>p.multiplyScalar(scale))
path.updateArcLengths()
export function point(s,x=0,h=0){
 const u=T.MathUtils.clamp(s/LENGTH,0,1),p=path.getPointAt(u),t=path.getTangentAt(u)
 const r=abs(x),w=blend(5,50,r)
 p.x+=x*T.MathUtils.lerp(-t.z,1,w)
 p.z+=x*t.x*(1-w)+LENGTH*u-s
 const hills=3.3*sin(p.z*.034+x*.019)+2.4*sin(.051*x)+5.2*sin(.022*x-.019*p.z)
  +blend(70,310,r)*(17+12*cos(.014*x+p.z*.021)+6*sin(.049*p.z-.011*x))+1.1*cos(.095*x+.047*p.z)
 const ditch=.32*Math.exp(-(((r-4.45)/.72)**2))
 p.y+=h-.023*Math.min(r,4)-ditch+blend(4,16,r)*.16*sin(x*.64+s*.29)
 p.y=T.MathUtils.lerp(p.y,hills+h,blend(6,68,r+Math.max(0,-s,s-LENGTH)))
 return p
}
export function ribbon(rows,cols,fn,mat){
 const pos=[],uv=[],idx=[],n=cols.length
 rows.forEach((s,i)=>cols.forEach((x,j)=>{
  const [p,u,v]=fn(s,x);pos.push(...p);uv.push(u,v)
  const k=i*n+j
  if(i&&j)idx.push(k-n-1,k-n,k,k-n-1,k,k-1)
 }))
 const g=new T.BufferGeometry()
 g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;return mesh
}
export const range=(a,b,d)=>Array.from({length:Math.floor((b-a)/d)+1},(_,i)=>a+i*d)
export function road(scene,art,eco){
 const mat=pavement(art,eco)
 const field=new T.MeshStandardMaterial({...art.meadow,color:0x8bc68f})
 // Layered horizon behind the playable strip. No extra road or collision surface.
 for(let k=0;k<2;k++){
  const radius=382+105*k
  const ridge=new T.MeshLambertMaterial({map:art.meadow.map,color:k?0x9ca6af:0x859571,side:T.DoubleSide})
  const m=ribbon(range(0,360,.5),range(0,1,.125),(i,t)=>{
   const a=i*Math.PI/180,r=radius-98*(1-t)
   const top=33+23*k+11*sin(a*7+k*4)+7*cos(16*a)+4*sin(27*a+k)+2*cos(62*a)
   return [new V(cos(a)*r,-17+t*(top+17)+3*sin(a*37+t*5)+1.2*cos(a*89+t*11),sin(a)*(r+LENGTH*.5-125)-LENGTH*.5),i*.19,t*3.1]
  },ridge)
  m.receiveShadow=false;scene.add(m)
 }
 const rows=range(0,LENGTH,.5)
 const cross=range(-4,4,.25),strip=ribbon(rows,cross,(s,x)=>[point(s,x),x/4.5,s/4.5],mat)
 scene.add(strip)
 // Interpolate the fine outer row on the exact chord of the coarser field.
 // The gutter stays watertight even on the two-metre Eco grid.
 function stitch(g,n,column,side){
  const stride=eco?4:2,road=strip.geometry.attributes
  const p=new V(),q=new V(),face=new V(),next=new V()
  for(let i=0;i<rows.length;i++){
   const j=Math.floor(i/stride)*n+column,k=Math.min(g.attributes.position.count-n+column,j+n)
   const f=i%stride/stride,index=i*cross.length+side
   p.fromBufferAttribute(g.attributes.position,j).lerp(q.fromBufferAttribute(g.attributes.position,k),f)
   face.fromBufferAttribute(g.attributes.normal,j).lerp(next.fromBufferAttribute(g.attributes.normal,k),f).normalize()
   road.position.setXYZ(index,p.x,p.y,p.z)
   road.normal.setXYZ(index,face.x,face.y,face.z)
  }
 }
 // One scalar per vertex. Unequal grid spacings need a weighted second
 // difference so a flat but inclined surface does not register as a hollow.
 const joins=new Map()
 function terrain(rows,cols){
  const tile=ribbon(rows,cols,(s,x)=>[point(s,x),x/4.5,s/4.5],field)
  const g=tile.geometry,pos=g.attributes.position,n=cols.length
  const curvature=new Float32Array(pos.count)
  function bend(i,step,a,b){
   return ((pos.getY(i-step)-pos.getY(i))/a+(pos.getY(i+step)-pos.getY(i))/b)/(a+b)
  }
  for(let j=1;j<rows.length-1;j++)for(let k=1;k<n-1;k++){
   const i=j*n+k
   curvature[i]=T.MathUtils.clamp(16*(bend(i,1,cols[k]-cols[k-1],cols[k+1]-cols[k])+bend(i,n,rows[j]-rows[j-1],rows[j+1]-rows[j])),-1,1)
  }
  // A common tangent frame at each shared north/south edge keeps the
  // slope mask and lighting continuous across independently culled tiles.
  const normals=g.attributes.normal,v=new V(),other=new V()
  for(const j of [0,rows.length-1]){
   const s=rows[j]
   if(s!==0&&s!==LENGTH)continue
   for(let k=0;k<n;k++){
    const i=j*n+k,key=s+','+cols[k],match=joins.get(key)
    if(!match){joins.set(key,{normals,i});continue}
    v.fromBufferAttribute(normals,i).add(other.fromBufferAttribute(match.normals,match.i)).normalize()
    normals.setXYZ(i,v.x,v.y,v.z)
    match.normals.setXYZ(match.i,v.x,v.y,v.z)
   }
  }
  g.setAttribute('hollow',new T.BufferAttribute(curvature,1))
  if(cols[0]===4)stitch(g,n,0,cross.length-1)
  if(cols[n-1]===-4)stitch(g,n,n-1,0)
  scene.add(tile)
 }
 const right=[...range(4,9,.25),...range(10,30,1),...range(32,100,2),...range(105,400,5)]
 const left=right.map(x=>-x).reverse()
 for(const cols of [left,right])terrain(range(0,LENGTH,eco?2:1),cols)
 // Match the exact cross-section at each end, including the road crown.
 // Beyond the first 12 m distribute the remaining rows toward the horizon.
 const endCols=[...left,...range(-3.75,3.75,.25),...right]
 const distances=[0,1,2,4,7,12]
 const count=eco?12:28
 for(let i=1;i<=count;i++)distances.push(12+338*(i/count)**1.37)
 terrain(distances.map(d=>-d).reverse(),endCols)
 terrain(distances.map(d=>LENGTH+d),endCols)
 return field
}
