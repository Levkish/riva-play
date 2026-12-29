import * as T from 'three'
import {KTX2Loader} from './vendor/loaders/KTX2Loader.js'
import {MeshoptDecoder} from './vendor/meshopt_decoder.mjs'
import {GLTFLoader} from './GLTFLoader.js'
import {nearby,land,shore,coast,fields,roads,pass} from './region.js'
export async function countryside(renderer,{summer=false,eco=false,region=false,mountainPass=false}={}){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const k=new KTX2Loader().setTranscoderPath('./vendor/libs/basis/').setWorkerLimit(2).detectSupport(renderer)
 async function tex(n,folder='nature'){
  const t=await k.loadAsync('./'+folder+'/'+n+'.ktx2')
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
  t.colorSpace=n.endsWith('diff')?T.SRGBColorSpace:T.NoColorSpace
  return t
 }
 async function surface(n){
  const [map,normalMap,arm]=await Promise.all(['diff','nor_gl','arm'].map(s=>tex(n+'_'+s)))
  return {map,normalMap,roughnessMap:arm,aoMap:arm,aoMapIntensity:.74,roughness:1}
 }
 const names=['rock_moss_set_01','grass_medium_01','fern_02','flower_heliophila','nettle_plant','tree_small_02','wild_rooibos_bush','painted_wooden_bench','wooden_picnic_table','modular_wooden_pier','modular_electricity_poles']
 // The short summer scene uses no town furniture or conifers.
 if(summer)names.length=eco?5:6
 const foliage=['spray','fir','fir-bark','tuft'].map(async name=>{
  if(summer&&(name==='fir'||name==='tuft')||mountainPass&&name==='tuft')return null
  const t=await new T.TextureLoader().loadAsync((summer||region)&&name==='spray'?'./summer/twig.webp':'./nature/'+name+'.webp')
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=2
  return t
 })
 const layers=summer?Promise.all(['duff','stone',...(eco?[]:['moss'])].map(n=>tex(n,'summer'))):null
 const [asphalt,ground,crown,fir,firBark,tufts,meadow,shale,masonry,grit,rough,...assets]=await Promise.all([summer||region?tex('asphalt','summer'):null,layers,...foliage,
  ...['grass_ground','rock_face_03','old_stone_wall','gravel_road'].map(n=>summer&&n==='rock_face_03'?null:surface(n)),summer||mountainPass?null:tex('asphalt_02_rough'),
  ...names.map((n,id)=>mountainPass&&![2,3,7,8].includes(id)?null:loader.loadAsync('./nature/'+n+'.glb'))])
 k.dispose()
 firBark.wrapS=firBark.wrapT=T.RepeatWrapping
 const breeze={value:0}
 const sets=assets.map((asset,kind)=>{
  if(!asset)return []
  const {scene}=asset
  scene.updateMatrixWorld(true)
  const parts=[]
  scene.traverse(m=>{
   if(!m.isMesh)return
   const g=m.geometry.clone()
   // Decode quantized positions before centering each specimen.
   for(const key of ['position','normal','tangent']){
    const a=g.attributes[key]
    if(a?.normalized)g.setAttribute(key,new T.Float32BufferAttribute(Array.from({length:a.count*a.itemSize},(_,i)=>a.getComponent(Math.floor(i/a.itemSize),i%a.itemSize)),a.itemSize))
   }
   g.applyMatrix4(m.matrixWorld)
   const bounds=kind>=5&&kind!==10?new T.Box3().setFromObject(scene,true):new T.Box3().setFromBufferAttribute(g.attributes.position)
   const c=bounds.getCenter(new T.Vector3()),s=bounds.getSize(new T.Vector3())
   g.translate(-c.x,kind===0?-c.y:-bounds.min.y,-c.z)
   const scale=1/(kind===0?Math.max(s.x,s.z):s.y)
   g.scale(scale,scale,scale)
   const mat=m.material.clone()
   if(kind&&kind<=6){
    mat.side=T.DoubleSide
    if(mat.transparent){mat.transparent=false;mat.alphaTest=.4;mat.depthWrite=true}
    mat.envMapIntensity=.8
    mat.onBeforeCompile=shader=>{
     shader.uniforms.windTime=breeze
     if(kind===6||kind===1)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=sqrt(diffuseColor.rgb)*vec3(.22,.27,.12);
      #include <opaque_fragment>
     `)
     shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x+=.028*position.y*position.y*sin(windTime*1.6+instanceMatrix[3].x*.41+instanceMatrix[3].z*.18);
     `)
    }
   }
   parts.push({geometry:g,material:mat,name:m.name})
  })
  return parts
 })
 return {asphalt,ground,meadow,shale,masonry,grit,rough,sets,breeze,crown,fir,firBark,tufts}
}
// Only build nearby cells. Sampling is deterministic across unloads.
export function understory(scene,art,sites){
 const pools=art.sets.slice(0,7).map((set,i)=>i===0?[]:set.map(({geometry,material})=>{
  const m=new T.InstancedMesh(geometry,material,[0,320,105,66,90,10,19][i])
  m.count=0;m.receiveShadow=true;m.castShadow=i===5;m.frustumCulled=false;scene.add(m);return m
 }))
 // A single instanced meadow mesh covers clearings, with a tighter budget on integrated GPUs.
 const positions=[],colors=[],uv=[],indices=[],normals=[]
 for(let i=0;i<5;i++){
  const angle=i*2.4,x=.36*Math.cos(angle),z=.36*Math.sin(angle)
  const dx=.52*Math.sin(angle+.5),dz=.52*Math.cos(angle+.5),j=i*4
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
   const t=u*2-1
   positions.push(x+t*dx+.09*v,v*(.44+.11*Math.cos(angle+u)),z+t*dz+.054*v*t)
   uv.push(u,v);normals.push(.15,1,.05)
   colors.push(...(v?[1.24,1.36,.98]:[.22,.29,.12]))
  }
  indices.push(j,j+1,j+2,j,j+2,j+3)
 }
 const tuft=new T.BufferGeometry()
 for(const [key,data] of Object.entries({position:positions,normal:normals,uv,color:colors}))tuft.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3))
 tuft.setIndex(indices)
 const lawn=new T.MeshLambertMaterial({map:art.tufts,alphaTest:.32,vertexColors:true,side:T.DoubleSide})
 lawn.onBeforeCompile=s=>{
  art.sets[1][0].material.onBeforeCompile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;').replace('#include <opaque_fragment>',`
   vec3 blade=sqrt(diffuseColor.rgb)*vec3(.45,.54,.39);
   outgoingLight=blade*(.31+.31*vMapUv.y)+min(outgoingLight,blade)*.74;
   #include <opaque_fragment>
  `)
 }
 const grass=new T.InstancedMesh(tuft,lawn,3200)
 grass.frustumCulled=false;grass.receiveShadow=true;scene.add(grass);pools.push([grass])
 const saplings=new Map()
 for(const s of sites){
  const key=Math.floor(s[0]/16)*1000+Math.floor(s[1]/16)
  if(!saplings.has(key))saplings.set(key,[])
  saplings.get(key).push(s)
 }
 const tint=new T.Color()
 const tile=new Map(),tmp=new T.Object3D(),last=new T.Vector3(Infinity,0,0)
 let prev
 function build(a,b){
  const items=[]
  let seed=((a+512)*1013+b+512)*19
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<220;i++){
   const x=(a+rand())*16,z=(b+rand())*16
   if(x>600&&x<1550&&z<40&&z>-1100||shore(x,z)<1.02||z>coast(x)-10||nearby(x,z,.68)||x< -410&&Math.abs(z-1060)<60)continue
   const h=land(x,z),edge=nearby(x,z,6),wet=Math.sin(x*.068+z*.073)+Math.cos(z*.096)+Math.max(0,1.3-shore(x,z))*3
   const patch=.59+.26*Math.sin(x*.45+z*.14)+.25*Math.cos(z*.32-x*.29)
   if(edge||rand()<patch+.25)items.push([x,h-.073,z,7,.65+.65*patch+rand()*.34,rand()*6.28])
   if(i>82||!edge&&rand()>.36+.15*wet)continue
   const kind=!edge&&i%19===0?6:i%17===0&&wet>.35?2:i%7===0&&wet<.8?3:i%13===0?4:1
   const size=(kind===6?.79:kind===2?.73:kind===3?.67:.46)*(.72+rand()*.82)
   items.push([x,h-.095,z,kind,size,rand()*6.28])
   if(kind===3&&patch>.64){
    for(let j=0;j<3;j++){
     const u=x+Math.sin(j*2.39+x)*.43,v=z+Math.cos(j*2.39+x)*.43
     if(!nearby(u,v,.56))items.push([u,land(u,v)-.08,v,3,size*(.71+.1*j),j*1.12])
    }
   }
  }
  return items
 }
 function add(x,y,z,k,s,r){
  tmp.position.set(x,y,z);tmp.rotation.set(0,r,0);tmp.scale.setScalar(s)
  if(k===7){
   const field=.5+.5*Math.sin(.28*x+.12*z)*Math.cos(.16*z)
   const shade=art.shade.image,dim=shade.width
   const occlusion=shade.data[Math.floor((z+2000)*dim/4000)*dim+Math.floor((x+2000)*dim/4000)]/255||0
   const straw=field*(1-occlusion)
   tmp.scale.set(s*1.14,s*(.53+.54*straw),s*1.14)
   if(grass.count<grass.instanceMatrix.count)grass.setColorAt(grass.count,tint.setRGB(.32+1.29*straw,.81+.32*straw,.59+.38*straw).multiplyScalar(1-.84*occlusion))
  }
  tmp.updateMatrix()
  for(const m of pools[k])if(m.count<m.instanceMatrix.count)m.setMatrixAt(m.count++,tmp.matrix)
 }
 const look=new T.Vector3(),old=new T.Vector3()
 return (p,time,q,visible,camera)=>{
  camera?.getWorldDirection(look)
  art.breeze.value=time
  if(prev===q&&last.distanceToSquared(p)<4&&old.distanceToSquared(look)<.004)return
  old.copy(look)
  last.copy(p);prev=q
  for(const list of pools)for(const m of list)m.count=0
  const X=Math.floor(p.x/16),Z=Math.floor(p.z/16),range=[20,29,36][q],active=new Set()
  const cells=[]
  for(let a=X-3;a<=X+3;a++)for(let b=Z-3;b<=Z+3;b++){
   const d=Math.hypot(a*16+8-p.x,b*16+8-p.z)
   if(d<range+12)cells.push([d,a,b])
  }
  for(const [,a,b] of cells.sort((u,v)=>u[0]-v[0])){
   const id=a*1000+b;active.add(id)
   if(!tile.has(id))tile.set(id,build(a,b))
   for(const [x,y,z,k,s,r] of tile.get(id)){
    const d=Math.hypot(p.x-x,p.z-z)
    if(d<range&&visible(x,y,z,4)&&(k===7||r<(k===1?[.31,.81,1.6][q]:[1.9,3.8,5.9][q])))add(x,y,z,k,s*T.MathUtils.smoothstep(range-d,0,range*.32),r)
   }
  }
  for(const id of tile.keys())if(!active.has(id))tile.delete(id)
  const close=[]
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)for(const site of saplings.get((X+i)*1000+Z+j)||[])close.push(site)
  close.sort((a,b)=>(a[0]-p.x)**2+(a[1]-p.z)**2-(b[0]-p.x)**2-(b[1]-p.z)**2)
  for(const [x,z,h] of close){
   const d=(x-p.x)**2+(z-p.z)**2
   if(d<39**2&&visible(x,land(x,z)+3,z,9)&&h>8&&Math.sin(x+z)>.1&&!nearby(x,z,4)){
    const size=Math.min(1,(39-Math.sqrt(d))/9)
    add(x+1.6,land(x+1.6,z)-.23,z,5,(2.2+h*.14)*size,x)
    if(pools[5][0].count>=[1,2,4][q])break
   }
  }
  for(const list of pools)for(const m of list){m.visible=m.count>0
   if(m.visible){
    if(m.instanceColor)m.instanceColor.needsUpdate=true
    m.instanceMatrix.clearUpdateRanges()
    m.instanceMatrix.addUpdateRange(0,m.count*16)
    m.instanceMatrix.needsUpdate=true
   }}
 }
}

export function landmarks(scene,art){
 const tmp=new T.Object3D(),props=[],wires=[]
 for(let i=7;i<=10;i++)for(const part of art.sets[i]){
  const m=new T.InstancedMesh(part.geometry,part.material,256)
  m.castShadow=true;m.receiveShadow=true;m.count=0;m.frustumCulled=false;scene.add(m)
  props.push({m,i,cap:part.name.includes('connection')})
 }
 const items=[]
 for(let x=970;x<=1320;x+=70)for(let j=0;j<20;j++)items.push([9,x,-2.74,coast(x)-34+j*3.55,4.35,0])
 for(let x=700;x<1450;x+=86)for(const z of [-410,-390]){
  if(!nearby(x,z,2))items.push([7,x,land(x,z),z,1,z<-400?0:Math.PI])
 }
 const turnouts=[]
 for(const r of [fields,pass,roads.find(r=>r.name==='Долина')]){
  let last
  for(let i=5;i<r.points.length-2;i+=10){
   const p=r.points[i],q=r.points[i+1],angle=Math.atan2(q.x-p.x,q.z-p.z)
   const pos=d=>[p.x+Math.cos(angle)*d,p.z-Math.sin(angle)*d]
   if(r!==pass){
    const [x,z]=pos(13.5),y=land(x,z)
    if(nearby(x,z,4)){last=null;continue}
    items.push([10,x,y-.26,z,9,angle])
    const ends=[-1,1].map(s=>new T.Vector3(x+s*Math.cos(angle)*.78,y+8.54,z-s*Math.sin(angle)*.78))
    if(last)ends.forEach((v,k)=>{
     for(let j=0;j<8;j++)for(const u of [j/8,(j+1)/8]){
      const pt=last[k].clone().lerp(v,u);wires.push(pt.x,pt.y-4.8*u*(1-u),pt.z)
     }
    })
    last=ends
   }
   if(i%90!==45)continue
   const [x,z]=pos(-13)
   if(nearby(x,z,4)||shore(x,z)<1.07)continue
   const g=new T.PlaneGeometry(10,25,8,16).rotateX(-Math.PI/2),v=g.attributes.position
   for(let j=0;j<v.count;j++){
    const u=v.getX(j)*(1-.003*v.getZ(j)**2)-11.2,l=v.getZ(j)
    const X=p.x+u*Math.cos(angle)+l*Math.sin(angle),Z=p.z-u*Math.sin(angle)+l*Math.cos(angle)
    v.setXYZ(j,X,land(X,Z)+.012,Z);g.attributes.uv.setXY(j,X/4,-Z/4)
   }
   g.computeVertexNormals()
   const verge=new T.Mesh(g,new T.MeshStandardMaterial({...art.grit,roughnessMap:null,color:0xbdb6a1}))
   verge.receiveShadow=true;scene.add(verge);turnouts.push({x,z,verge})
   items.push([r===pass?7:8,x,land(x,z)-.06,z,r===pass?1:.8,angle+Math.PI/2])
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(wires,3))
 scene.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x383430,transparent:true,opacity:.66})))
 return (p,q)=>{
  for(const a of props)a.m.count=0
  for(const {x,z,verge} of turnouts)verge.visible=Math.hypot(p.x-x,p.z-z)<280
  for(const [kind,x,y,z,h,a] of items){
   if(Math.hypot(p.x-x,p.z-z)>(kind===10?640:kind===9?310:130)*(q===0?.65:1))continue
   for(const {m,i,cap} of props)if(i===kind&&m.count<256){
    tmp.position.set(x,y+(cap?8.05:0),z);tmp.rotation.set(0,a,0)
    tmp.scale.setScalar(cap?.93:h);tmp.updateMatrix();m.setMatrixAt(m.count++,tmp.matrix)
   }
  }
  for(const {m} of props){m.visible=m.count>0
   if(m.visible){
    if(m.instanceColor)m.instanceColor.needsUpdate=true
    m.instanceMatrix.clearUpdateRanges()
    m.instanceMatrix.addUpdateRange(0,m.count*16)
    m.instanceMatrix.needsUpdate=true
   }}
 }
}
