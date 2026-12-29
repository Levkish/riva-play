import * as T from 'three'
const V=T.Vector3,TAU=Math.PI*2
const {cos,sin}=Math

// A small branch, reused at different angles around each 3D crown.
function spray(random){
 const c=document.createElement('canvas');c.width=c.height=512
 const ctx=c.getContext('2d')
 function twig(x,y,angle,length,level){
  const X=x+cos(angle)*length,Y=y+sin(angle)*length
  ctx.lineWidth=level+1;ctx.strokeStyle='#594427'
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()
  if(level){
   for(let i=-1;i<=1;i++)twig(X,Y,angle+i*(.48+random()*.51)+random()*.28-.14,length*(.55+random()*.17),level-1)
  }else{
   const bright=random()*27+31+(320-y)*.06
   for(let i=0;i<17;i++){
    const dx=(random()+random()-1)*50,dy=(random()+random()-1)*43
    ctx.fillStyle='hsl('+(70+random()*24)+', '+(34+random()*22)+'%, '+(bright+random()*12-dy*.31)+'%)'
    ctx.beginPath();ctx.ellipse(X+dx,Y+dy,5+random()*9,3+random()*4,angle+random()*3,0,TAU);ctx.fill()
   }
  }
 }
 for(const a of [-.67,0,.67])twig(256,505,a-1.57,132,3)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 return tex
}

function geometry(){
 const pos=[],uv=[],colors=[],idx=[]
 function vertex(p,u,v,c){pos.push(p.x,p.y,p.z);uv.push(u,v);colors.push(c,c,c)}
 function branch(a,b,r,s,n=5){
  const axis=b.clone().sub(a).normalize()
  const right=new V(1,0,0).cross(axis).normalize(),up=right.clone().cross(axis)
  for(let i=0;i<=n;i++){
   const k=pos.length/3,angle=TAU*i/n
   const dir=right.clone().multiplyScalar(cos(angle)).addScaledVector(up,sin(angle))
   vertex(a.clone().addScaledVector(dir,r),i/n,0,.72)
   vertex(b.clone().addScaledVector(dir,s),i/n,a.distanceTo(b)*6,1)
   if(i<n)idx.push(k,k+1,k+2,k+2,k+1,k+3)
  }
 }
 function fan(p,angle,size,lift,tint){
  const k=pos.length/3,w=new V(-sin(angle),0,cos(angle)).multiplyScalar(size*.54)
  const tip=p.clone().add(new V(cos(angle)*cos(lift),sin(lift),sin(angle)*cos(lift)).multiplyScalar(size))
  vertex(p.clone().sub(w),0,0,tint*.42);vertex(p.clone().add(w),1,0,tint*.42)
  vertex(tip.clone().sub(w),0,1,tint);vertex(tip.clone().add(w),1,1,tint)
  idx.push(k,k+1,k+2,k+2,k+1,k+3)
 }
 function build(){
  const g=new T.BufferGeometry()
  for(const [name,arr,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])g.setAttribute(name,new T.Float32BufferAttribute(arr,n))
  g.setIndex(idx);g.computeVertexNormals();return g
 }
 return {branch,fan,build}
}

function tree(kind,far,random,natural=false,trunkPath=[]){
 const bark=geometry(),leaf=geometry()
 if(kind===3){
  bark.branch(new V(),new V(0,.99,0),.021,.003,6)
  if(natural){
   // Whorls sag towards the ground. Crossed sprays keep the tips visible from below.
   for(let level=0;level<15;level++){
    const t=level/15,h=.135+.835*t
    const count=level<8?6:5
    for(let i=0;i<count;i++){
     const a=level*2.39+i*TAU/count,r=(.295-.24*t)*(.81+.26*random())
     const pitch=-.46+.63*t+random()*.41
     const root=new V(0,h+random()*.025,0)
     bark.branch(root,new V(cos(a)*r*.76,h+sin(pitch)*r*.73,sin(a)*r*.76),.004,.0009,3)
     leaf.fan(root,a,r,pitch,.57+t*.49)
     leaf.fan(root,a+.27,r*.89,pitch+.89,.61+t*.43)
    }
   }
   for(let j=0;j<4;j++)leaf.fan(new V(0,.88,0),j*1.57,.14,1.42,1)
   return [bark.build(),leaf.build()]
  }
  // Vertical fans retain a dense silhouette as horizontal boughs turn edge-on.
  for(let k=0;k<6;k++){
   const h=.12+k*.132,w=.49-k*.068
   for(let j=0;j<4;j++){
    const a=1.57*j+k*2.4
    leaf.fan(new V(cos(a)*w*.14,h,sin(a)*w*.14),a,natural?w*.76:w,natural?.59:1.08,.61+k*.065)
   }
  }
  const levels=far?16:51
  for(let i=0;i<levels;i++){
   const t=i/levels,y=.19+t*.82,angle=i*2.4,r=(.32-.235*t)*(.81+.29*random())
   const point=new V(0,y,0)
   
   leaf.fan(point,angle,r,natural?-.27+t*.16:-.68+t*.29,.61+t*.38)
   if(!far)leaf.fan(point,angle+.34,r*.88,natural?.39+t*.19:.51+t*.33,.56+t*.46)
  }
  return [bark.build(),leaf.build()]
 }
 const width=[.31,.19,.38][kind],base=[.2,.085,.29][kind]
 let root=new V(),a=random()*6
 const count=far?7:15
 for(let i=0;i<count;i++){
  const t=i/count,h=base+t*(.92-base)
  const joint=new V(.052*sin(h*5+kind)+.013*random(),h,.047*cos(h*7)+.018*random())
  if(natural){joint.x*=Math.min(1,h*2);joint.z*=Math.min(1,h*2)}
  if(natural)trunkPath.push(joint)
  bark.branch(root,joint,i===0?.025:.017*(1-t),.017*(1-(i+1)/count),far?3:7)
  root=joint
  a+=2.4+random()*.32
  const spread=width*(.72+random()*.38)*Math.sqrt(1-t*t)
  const end=joint.clone().add(new V(cos(a)*spread,.09+random()*.09,sin(a)*spread))
  const elbow=joint.clone().lerp(end,.51);elbow.y-=.015+random()*.06;elbow.z+=.08*(random()-.5)
  if(!far){
   bark.branch(joint,elbow,.012*(1-t*.7),.007)
   bark.branch(elbow,end,.007,.002)
  }
  for(const sign of [-1,1]){
   const angle=a+sign*(.44+random()*.72)
   const tip=far?joint:end.clone().lerp(elbow,.48).add(new V(.087*cos(angle),.05,.087*sin(angle)))
   if(!far)bark.branch(elbow,tip,.005,.0015,3)
   const size=far?spread+.27:(natural?.211:.21)+random()*.12
   leaf.fan(tip,angle,size,.35+random()*.84,.55+t*.54)
   if(!far){
    leaf.fan(tip,angle+.48,size,(natural?-.08:-.37)+random()*.88,.72+t*.45)
    leaf.fan(tip,angle-.73,size,.89+random()*.66,.57+t*.49)
   }
  }
 }
 return [bark.build(),leaf.build()]
}

export function woodland(scene,sites,barkMap,road,terrain,verges=[],occupied,models,art){
 if(art)return forest(scene,sites,barkMap,verges,terrain,art)
 let state=894
 const random=()=> (state=state*16807%2147483647)/2147483647
 const leaves=new T.MeshLambertMaterial({map:spray(random),alphaTest:.39,side:T.DoubleSide,vertexColors:true,emissive:0x101609})
 const bark=new T.MeshStandardMaterial({...barkMap,color:0x867668,vertexColors:true,side:T.DoubleSide,roughness:.96})
 const pools=[]
 function pool(g,mat,n,cast){
  const obj=new T.InstancedMesh(g,mat,n)
  obj.count=0;obj.frustumCulled=false;obj.castShadow=cast;obj.receiveShadow=true
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(obj);pools.push(obj)
  return obj
 }
 const types=Array.from({length:terrain?4:3},(_,k)=>[false,true].map(far=>{
  const [stem,crown]=tree(k,far,random)
  return [pool(stem,bark,sites.length,!far),pool(crown,leaves,sites.length,!far)]
 }))
 const dummy=new T.Object3D()
 const trees=sites.map(([x,z,h])=>{
  dummy.position.set(x,terrain?terrain(x,z)-.35:-.06,z);dummy.scale.set(h,h*(.84+random()*.35),h)
  dummy.rotation.y=random()*TAU;dummy.updateMatrix()
  return {x,z,matrix:dummy.matrix.clone(),type:types[terrain&&z< -1080&&random()<.86?3:Math.floor(random()*3)],color:new T.Color().setHSL(terrain&&z< -1080?.42:.16+random()*.14,.25+random()*.3,.56+random()*.27)}
 })
 // Small grass patches share one tuft mesh. Only nearby patches are submitted.
 const shrub=geometry()
 for(let j=0;j<10;j++)shrub.fan(new V(0,-.05,0),j*2.4,.74+random()*.62,.3+random()*1.14,1.1)
 const bushes=pool(shrub.build(),leaves,sites.length*3,true)
 const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=128
 const ctx=shadeCanvas.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64)
 fade.addColorStop(0,'#000');fade.addColorStop(.24,'#0008');fade.addColorStop(1,'#0000')
 ctx.fillStyle=fade;ctx.fillRect(0,0,128,128)
 const shade=pool(new T.PlaneGeometry().rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,opacity:.75,depthWrite:false}),sites.length,false)
 const understory=[]
 for(const [x,z,h] of sites){
  dummy.position.set(x,terrain?terrain(x,z)-.1:.001,z);dummy.scale.set(h*.85,1,h*.85);dummy.updateMatrix()
  understory.push({x,z,target:shade,matrix:dummy.matrix.clone()})
  for(let j=0;j<(terrain?1:3);j++){
   const X=x+random()*4-2,Z=z+random()*4-2
   dummy.position.set(X,terrain?terrain(X,Z)-.2:0,Z);dummy.rotation.y=random()*TAU
   const size=.6+random()**2*2.9
   dummy.scale.set(size,size*(.58+random()*.52),size)
   dummy.updateMatrix()
   understory.push({x:X,z:Z,target:bushes,matrix:dummy.matrix.clone()})
  }
 }
 const vergePool=pool(shrub.build(),leaves,3500,false)
 const edges=verges.map(([x,y,z,scale])=>{
  dummy.position.set(x,y,z);dummy.scale.set(scale,scale*(.52+random()*.35),scale);dummy.rotation.y=random()*TAU
  dummy.updateMatrix()
  return {x,z,matrix:dummy.matrix.clone(),colour:new T.Color().setHSL(.16+random()*.09,.3+random()*.33,.36+random()*.24)}
 })
 const blades=[],colors=[]
 for(let i=0;i<43;i++){
  const x=random()-.5,z=random()-.5,h=.12+random()*.39,w=random()*.016+.006
  blades.push(x,0,z,x+w,0,z+w,x+random()*.2-.06,h,z+random()*.16-.08)
  colors.push(.052,.045,.012,.09,.11,.015,.48,.48,.095)
 }
 const turf=new T.BufferGeometry()
 turf.setAttribute('position',new T.Float32BufferAttribute(blades,3))
 turf.setAttribute('color',new T.Float32BufferAttribute(colors,3));turf.computeVertexNormals()
 const grass=pool(turf,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x171708}),9000,false)
 const tufts=new Map()
 for(const [i,p] of road.entries()){
  const q=road[(i+1)%road.length],angle=Math.atan2(q.x-p.x,q.z-p.z)
  for(let j=0;j<(terrain?12:39);j++){
   const d=(random()>.5?1:-1)*((terrain?p.width/2+1.12:9.1)+random()**2*7),l=random()*4
   const x=p.x+d*cos(angle)+l*sin(angle),z=p.z-d*sin(angle)+l*cos(angle)
   if(!terrain&&(x>278||Math.abs(z)<10||(p.x>225&&d<0)))continue
   if(occupied&&occupied(x,z,.85))continue
   dummy.position.set(x,terrain?terrain(x,z)-.09:-.022,z);dummy.rotation.y=random()*TAU;dummy.scale.set(1.7,.67+random()*1.08,1.7);dummy.updateMatrix()
   const key=Math.floor(x/32)*1000+Math.floor(z/32)
   if(!tufts.has(key))tufts.set(key,[])
   tufts.get(key).push({x,z,matrix:dummy.matrix.clone()})
  }
 }
 const last=new V(Infinity,0,0)
 let previous
 const look=new V(),oldLook=new V()
 // Group distant stands into one representative canopy per 15 m cell.
 const stands=new Map()
 for(const t of trees){
  const key=Math.floor(t.x/15)*1000+Math.floor(t.z/15)
  if(!stands.has(key))stands.set(key,[])
  stands.get(key).push(t)
 }
 for(const group of stands.values()){
  group.sort((a,b)=>b.matrix.elements[5]-a.matrix.elements[5])
  for(const t of group)t.proxy=t===group[0]?t.matrix.clone().scale(new V(group.length>1?1.52:1,1,group.length>1?1.52:1)):null
 }
 return (p,high,visible,camera)=>{
  camera?.getWorldDirection(look)
  if(last.distanceToSquared(p)<9&&previous===high&&oldLook.distanceToSquared(look)<.006)return
  oldLook.copy(look)
  last.copy(p);previous=high
  for(const obj of pools)obj.count=0
  for(const t of trees){
   const d=(t.x-p.x)**2+(t.z-p.z)**2
   if(d>(terrain?(high?740:385):(high?385:245))**2)continue
   const distant=terrain&&d>(high?415:245)**2
   if(distant&&!t.proxy||visible&&d>55**2&&!visible(t.x,t.matrix.elements[13]+7,t.z,20))continue
   const [stem,crown]=t.type[+(d>(high?127:64)**2)]
   if(stem.count>=stem.instanceMatrix.count)continue
   stem.setMatrixAt(stem.count++,distant?t.proxy:t.matrix);if(!crown)continue
   crown.setColorAt(crown.count,t.color);crown.setMatrixAt(crown.count++,t.matrix)
  }
  for(const t of understory){
   if(terrain&&t.target===shade)continue
   if((t.x-p.x)**2+(t.z-p.z)**2<(high?137:70)**2)t.target.setMatrixAt(t.target.count++,t.matrix)
  }
  for(const t of edges){
   if((t.x-p.x)**2+(t.z-p.z)**2<(high?235:127)**2&&vergePool.count<3500){
    vergePool.setColorAt(vergePool.count,t.colour);vergePool.setMatrixAt(vergePool.count++,t.matrix)
   }
  }
  const cell=Math.floor(p.x/32)*1000+Math.floor(p.z/32)
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const t of tufts.get(cell+i*1000+j)||[])if((t.x-p.x)**2+(t.z-p.z)**2<(high?61:31)**2&&grass.count<9000)grass.setMatrixAt(grass.count++,t.matrix)
  for(const obj of pools){obj.instanceMatrix.needsUpdate=true;if(obj.instanceColor)obj.instanceColor.needsUpdate=true}
 }
}

// Highland vegetation shares one branch texture and stable positions across detail levels.
function forest(scene,sites,barkMap,verges,terrain,art){
 const mountain=!!scene.userData.pass
 let seed=9427
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const pools=[],dummy=new T.Object3D()
 function pool(g,mat,n,shadow=false){
  const m=new T.InstancedMesh(g,mat,n)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.castShadow=shadow;m.receiveShadow=true;m.frustumCulled=false;m.count=0
  pools.push(m);scene.add(m);return m
 }
 const bark=new T.MeshStandardMaterial({...barkMap,color:0xb6aca0,roughness:.96,vertexColors:true,side:T.DoubleSide})
 const leaf=new T.MeshLambertMaterial({map:art.crown,alphaTest:.31,side:T.DoubleSide,vertexColors:true,emissive:0x101606})
 leaf.onBeforeCompile=s=>{
  s.uniforms.clock=art.breeze
  s.vertexShader='uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec2 root=instanceMatrix[3].xz;
   float phase=clock*1.35+dot(root,vec2(.12,.07));
   transformed.xz+=position.y*position.y*vec2(.012,.006)*(sin(phase)+.38*sin(phase*2.7+position.z*19.));
  `)
 }
 const wind=leaf.onBeforeCompile
 leaf.onBeforeCompile=s=>{
  wind(s)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   ${mountain?`
   // Broad leaves transmit a little warm light towards the viewer. Keep
   // cloudy shade cool and retain the directional contrast in a sunlit crown.
   float scatter=pow(max(0.,-dot(normalize(vViewPosition),directionalLights[0].direction)),4.);
   vec3 through=vec3(.39,.38,.15)*scatter;
   outgoingLight=diffuseColor.rgb*(vec3(.115,.148,.098)+through)+
     min(outgoingLight*.89,diffuseColor.rgb*1.71);
   `:`outgoingLight=diffuseColor.rgb*.25+min(outgoingLight,diffuseColor.rgb*1.19);`}
   #include <opaque_fragment>
  `)
 }
 const far=leaf.clone()
 far.onBeforeCompile=leaf.onBeforeCompile
 far.alphaTest=.27
 const needles=leaf.clone(),needleFar=far.clone()
 for(const mat of [needles,needleFar]){
  mat.map=art.fir;mat.alphaTest=mat===needles?.22:.16;mat.onBeforeCompile=leaf.onBeforeCompile
 }
 const firWood=bark.clone();firWood.map=art.firBark;firWood.normalMap=null
 
  // Curl each spray around its midrib to break up edge-on sheets.
  const bend=mesh=>{
   const pos=[],uv=[],col=[],nor=[],ix=[]
   for(let j=0;j<mesh.attributes.position.count;j+=4){
    const base=pos.length/3,mid=new V(),tip=new V(),rgb=new V(),N=new V()
    for(let i=0;i<4;i++){
     const a=j+i,v=new V().fromBufferAttribute(mesh.attributes.position,a)
     pos.push(...v.toArray());uv.push(mesh.attributes.uv.getX(a),mesh.attributes.uv.getY(a))
     col.push(...new V().fromBufferAttribute(mesh.attributes.color,a).toArray())
     nor.push(...new V().fromBufferAttribute(mesh.attributes.normal,a).toArray())
     mid.addScaledVector(v,.25)
     rgb.addScaledVector(new V().fromBufferAttribute(mesh.attributes.color,a),.25)
     N.add(new V().fromBufferAttribute(mesh.attributes.normal,a))
    }
    const w=tip.fromBufferAttribute(mesh.attributes.position,j).distanceTo(tip.clone().fromBufferAttribute(mesh.attributes.position,j+1))
    mid.y+=w*.21
    pos.push(...mid.toArray());uv.push(.5,.5);col.push(...rgb.toArray());nor.push(...N.normalize().toArray())
    for(const [a,b] of [[0,1],[1,3],[3,2],[2,0]])ix.push(base+a,base+b,base+4)
   }
   const result=new T.BufferGeometry()
   for(const [key,data] of Object.entries({position:pos,uv,color:col,normal:nor}))result.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3))
   result.setIndex(ix)
   return result
  }
 const species=Array.from({length:4},(_,k)=>{
  const path=[]
  const [stem,g]=tree(k,false,rand,true,path)
  const {position,normal,color}=g.attributes
  const n=new V()
  for(let i=0;i<position.count;i++){
   const id=Math.floor(i/4)
   const twist=sin(id*17.4)*(k===3?.025:.048)
   // Tilt individual branches across the rib, keeping a common rooting point.
   const tilt=(i%2===0?-1:1)*cos(id*7.9)*(k===3?.031:.053)
   position.setY(i,position.getY(i)+tilt)
   position.setY(i,position.getY(i)+(i%4===0||i%4===3?twist:-twist))
   n.fromBufferAttribute(position,i)
   n.y=n.y*.34+.13;n.normalize()
   normal.setXYZ(i,n.x,n.y,n.z)
   const f=.54+color.getX(i)*.83
   if(mountain){
    const light=f*(.64+.5*T.MathUtils.smoothstep(position.getY(i),.21,1.02))
    color.setXYZ(i,light*(k===3?.72:.92),light*(k===3?.83:.94),light*(k===3?.56:.84))
   }else color.setXYZ(i,f*(k===3?.53:.86),f*(k===3?.87:.93),f*(k===3?.85:.86))
  }
  // The simplified crown keeps the same branch tips as the close mesh.
  const coarse=g.clone(),idx=[]
  for(let j=0;j<position.count/4;j+=k===3?5:3){
   const a=4*j
   idx.push(a,a+1,a+2,a+2,a+1,a+3)
   const p=coarse.attributes.position
   for(let i=0;i<4;i++){
    n.fromBufferAttribute(position,a+i).lerp(new V().fromBufferAttribute(position,a+3-i),k===3?-.13:-.11)
    p.setXYZ(a+i,n.x,n.y,n.z)
   }
  }
  coarse.setIndex(idx)
  {
   // Keep inner foliage attached to the main scaffold in both detail levels.
   const core=geometry()
   if(k===3){
    for(let j=0;j<4;j++)core.fan(new V(0,.105,0),j*2.4,.90,1.52,.62)
   }else{
    for(let j=0;j<11;j++){
     const a=j*2.4
     core.fan(path[2+j],a,(k===1?.26:.385)-.012*j,.76+.42*sin(j),.67+.025*j)
    }
   }
   const base=core.build(),pos=base.attributes.position
   if(k===3)for(let j=0;j<pos.count;j++)pos.setXYZ(j,pos.getX(j)*.61,pos.getY(j),pos.getZ(j)*.61)
   const axis=new V()
   for(let j=0;j<pos.count;j++){
    axis.fromBufferAttribute(pos,j);axis.y=.26;axis.normalize()
    base.attributes.normal.setXYZ(j,axis.x,axis.y,axis.z)
   }
   const joined=new T.BufferGeometry()
   for(const name of ['position','uv','normal','color']){
    const a=coarse.attributes[name]
    joined.setAttribute(name,new T.Float32BufferAttribute([...a.array,...base.attributes[name].array],a.itemSize))
   }
   joined.setIndex([...idx,...Array.from(base.index.array,i=>i+position.count)])
   coarse.copy(joined)
   // Keep the same inner whorl on both sides of the detail boundary.
   const all=Array.from(g.index.array)
   g.copy(joined)
   g.setIndex([...all,...Array.from(base.index.array,i=>i+position.count)])
  }
  const lowStem=tree(k,true,rand)[0],wood=k===3?firWood:bark
  if(k!==3){
   // The lower stem is visible against the road. Keep those joints exact,
   // taking longer spans only higher up under the distant crown.
   const coarseTrunk=geometry()
   let root=new V(),radius=.025
   for(const [j,end] of path.entries()){
    if(mountain&&j>4&&j!==6&&j!==8&&j!==11&&j!==14)continue
    const tip=.017*(1-(j+1)/15)
    coarseTrunk.branch(root,end,radius,tip,3)
    root=end;radius=tip
   }
   lowStem.copy(coarseTrunk.build())
  }
  const fine=bend(g),target=[],delta=new V()
  const keep=new Set(coarse.index.array)
  // Morph outer sprays onto their exact low-detail positions. Surplus sprays
  // retract to their base instead of swapping the entire silhouette in one frame.
  for(let i=0;i<g.attributes.position.count;i+=4){
   const a=new V().fromBufferAttribute(g.attributes.position,i)
   const b=new V().fromBufferAttribute(g.attributes.position,i+1)
   const center=a.lerp(b,.5),avg=new V()
   for(let j=0;j<4;j++){
    if(keep.has(i))delta.fromBufferAttribute(coarse.attributes.position,i+j)
    else delta.copy(center)
    target.push(...delta.toArray())
    if(j===1||j===2)avg.addScaledVector(delta,.5)
   }
   target.push(...avg.toArray())
  }
  fine.setAttribute('lodTarget',new T.Float32BufferAttribute(target,3))
  fine.setAttribute('transition',new T.InstancedBufferAttribute(new Float32Array(320),1))
  const close=(k===3?needles:leaf).clone()
  close.onBeforeCompile=s=>{
   leaf.onBeforeCompile(s)
   s.vertexShader='attribute vec3 lodTarget;attribute float transition;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=mix(position,lodTarget,transition);')
  }
  return [[pool(stem,wood,320,true),pool(fine,close,320,true)],[pool(lowStem,wood,2600),pool(coarse,k===3?needleFar:far,2600)]]
 })
 // Static root occlusion in a single-channel terrain map, also active without shadow maps.
 // Populate the camera-visible prefix first. Shadow and rear-view passes
 // still use the full set of nearby trees, including those behind the car.
 const trees=pools.slice(),offscreen=[]
 let playerView
 if(mountain)for(const mesh of trees){
  mesh.onBeforeRender=(renderer,scene,view)=>{if(view===playerView)mesh.count=mesh.userData.inView}
  mesh.onAfterRender=()=>{mesh.count=mesh.userData.total}
 }
 const cells=new Map(),stands=new Map(),size=2048
 const coverage=new Uint8Array(size*size)
 function shade(x,z,r,amount){
  const u=mountain?x+256:(x+2000)*size/4000,v=mountain?z+1600:(z+2000)*size/4000
  const R=Math.max(1.25,mountain?r:r*size/4000)
  for(let j=Math.max(0,Math.floor(v-R));j<Math.min(size,v+R);j++)
   for(let i=Math.max(0,Math.floor(u-R));i<Math.min(size,u+R);i++){
    const f=Math.max(0,1-((u-i-.5)**2+(v-j-.5)**2)/(R*R))
    coverage[j*size+i]=Math.max(coverage[j*size+i],Math.round(amount*f*f))
   }
 }

 function cell(x,z){
  const key=Math.floor(x/48)*1000+Math.floor(z/48)
  if(!cells.has(key))cells.set(key,{trees:[],shrubs:[]})
  return cells.get(key)
 }
 function shrub(x,y,z,h){
  dummy.position.set(x,y,z);dummy.scale.set(h*1.28,h*(.66+rand()*.36),h);dummy.rotation.set(0,rand()*TAU,0);dummy.updateMatrix()
  shade(x,z,h*1.29,123)
  cell(x,z).shrubs.push({x,y,z,m:dummy.matrix.clone(),tint:new T.Color().setHSL(.205+rand()*.1,.26+rand()*.21,.48+rand()*.19)})
 }
 for(const [x,z,height] of sites){
  const y=terrain(x,z)
  // Mixed evergreen stands at higher elevations with clear pockets
  // around the meadow and the lake. No extra tree instances.
  const pine=mountain?z< -92&&rand()<.26+.21*cos(.057*x+.032*z)+.14*sin(z*.078)+Math.min(.33,y*.00165):z< -1080&&rand()<.78
  const k=pine?3:Math.floor(rand()*3)
  const h=height*(.84+rand()*.32),w=height*(.78+rand()*.36)*(pine?.94:1.04)
  dummy.position.set(x,y-.29,z);dummy.scale.set(w,h,w)
  dummy.rotation.set((rand()-.5)*.084,rand()*TAU,(rand()-.5)*.084);dummy.updateMatrix()
  const key=Math.floor(x/15)*1000+Math.floor(z/15)
  const t={x,y,z,h,m:dummy.matrix.clone(),k,bias:.87+.26*rand(),tint:new T.Color().setHSL(pine?.316:.17+.12*rand(),pine?.16:.26,.66+rand()*.2)}
  if(mountain){
   const patch=.5+.3*cos(x*.062-z*.033)+.2*sin(x*.103+z*.051)
   t.tint.r*=pine?.93+.29*patch:.94+.43*patch
   t.tint.g*=.96+.12*patch
   t.tint.b*=.98-.19*patch
  }
  shade(x,z,h*.45,150)
  cell(x,z).trees.push(t)
  const old=stands.get(key)
  if(!old||h>old.h)stands.set(key,t)
  if(!mountain&&x>600&&x<1550&&z<0&&z>-1100)continue
  for(let j=0;j<2;j++){
   const X=x+rand()*5-2.5,Z=z+rand()*5-2.5
   shrub(X,terrain(X,Z)-.12,Z,.56+rand()*1.7)
  }
 }
 for(const t of stands.values())t.major=true
 for(const [x,y,z,h] of verges)shrub(x,y,z,h*.78)
 art.shade=new T.DataTexture(coverage,size,size,T.RedFormat)
 art.shade.userData.mountain=mountain
 art.shade.magFilter=T.LinearFilter;art.shade.minFilter=T.LinearMipmapLinearFilter
 art.shade.generateMipmaps=true;art.shade.needsUpdate=true
 const brush=geometry()
 for(let j=0;j<9;j++)brush.fan(new V(),j*2.4,.74+rand()*.56,.23+rand()*.91,.94+rand()*.25)
 const hedge=brush.build(),tip=hedge.attributes.position
 for(let j=0;j<tip.count;j+=4){
  tip.setY(j+2,tip.getY(j+2)+.26)
  tip.setY(j+3,tip.getY(j+3)+.09)
 }
 hedge.computeVertexNormals()
 const bushes=pool(bend(hedge),leaf,1550)
 const last=new V(Infinity,0,0),look=new V(),before=new V(),eye=new V()
 let prev,fov,aspect
 function putTree(t,d,limit,reach){
  const [trunk,crown]=species[t.k][+(d>(reach*t.bias)**2)]
  if(trunk.count>=trunk.instanceMatrix.count)return
  const fade=crown.geometry.attributes.transition
  if(fade)fade.setX(crown.count,T.MathUtils.smoothstep(Math.sqrt(d)/(reach*t.bias),.69,1))
  let matrix=t.m
  if(d>(limit*.81)**2){
   const f=T.MathUtils.smoothstep(Math.sqrt(d)/limit,.81,1)
   // Narrowing the trunk faster than the crown height leaves floating
   // needles against a ridge. Let the whole tree settle into the slope.
   if(mountain){
    const scale=1-.86*f
    matrix=dummy.matrix.copy(t.m).scale(dummy.scale.setScalar(scale))
    matrix.elements[13]-=f*(.21*t.h+.4)
   }else matrix=dummy.matrix.copy(t.m).scale(dummy.scale.set(1-f,1-f*.62,1-f))
  }
  trunk.setMatrixAt(trunk.count++,matrix)
  crown.setColorAt(crown.count,t.tint);crown.setMatrixAt(crown.count++,matrix)
 }
 return (p,high,visible,camera,q)=>{
  camera.getWorldDirection(look)
  if(last.distanceToSquared(p)<4&&prev===q&&before.distanceToSquared(look)<.003&&
     Math.abs(camera.fov-fov)<1&&aspect===camera.aspect&&eye.distanceToSquared(camera.position)<4)return
  fov=camera.fov;aspect=camera.aspect
  playerView=camera;eye.copy(camera.position)
  offscreen.length=0
  last.copy(p);before.copy(look);prev=q
  for(const m of pools)m.count=0
  const range=[370,510,710][q],reach=[37,57,79][q],edge=[68,98,136][q]
  const X=Math.floor(p.x/48),Z=Math.floor(p.z/48),r=Math.ceil(range*1.13/48)
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
   const list=cells.get((X+i)*1000+Z+j)
   if(!list)continue
   for(const t of list.trees){
    const d=(t.x-p.x)**2+(t.z-p.z)**2
    const limit=range*(t.major?1:.64)*t.bias
    if(d>limit*limit||d>48**2&&!visible(t.x,t.y+t.h*.5,t.z,t.h))continue
    if(mountain&&d<=48**2&&!visible(t.x,t.y+t.h*.5,t.z,t.h+2+Math.sqrt(d)*.08)){
     offscreen.push(t)
    }else putTree(t,d,limit,reach)
   }
   if(Math.abs(i)*48>edge+48||Math.abs(j)*48>edge+48)continue
   for(const t of list.shrubs){
    if((t.x-p.x)**2+(t.z-p.z)**2>edge*edge||!visible(t.x,t.y,t.z,4)||bushes.count>=1550)continue
    const fade=T.MathUtils.smoothstep(Math.hypot(t.x-p.x,t.z-p.z)/edge,.81,1)
    bushes.setColorAt(bushes.count,t.tint)
    if(fade){
     dummy.matrix.copy(t.m).scale(dummy.scale.set(1-fade,1-fade,1-fade))
     bushes.setMatrixAt(bushes.count++,dummy.matrix)
    }else bushes.setMatrixAt(bushes.count++,t.m)
   }
  }
  if(mountain){
   for(const mesh of trees)mesh.userData.inView=mesh.count
   for(const t of offscreen)putTree(t,(t.x-p.x)**2+(t.z-p.z)**2,Infinity,reach)
   for(const mesh of trees)mesh.userData.total=mesh.count
  }
  for(const m of pools){
   m.visible=m.count>0
   if(m.visible)for(const a of [m.instanceMatrix,m.instanceColor,m.geometry.attributes.transition])if(a){
    a.clearUpdateRanges();a.addUpdateRange(0,m.count*a.itemSize);a.needsUpdate=true
   }
  }
 }
}
