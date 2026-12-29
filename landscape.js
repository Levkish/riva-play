import {pavement as roadSurface} from './summer/pavement.js'
import {summerLane} from './region.js'
import {laneGrass,laneOaks} from './lane-grass.js'
import {understory,landmarks} from './countryside.js'
import {dressing} from './dressing.js'
import * as T from 'three'
import {land,height,roads,shore,bridge,nearby,clamp,coast,strip,highway,causeway,fields} from './region.js'
import {woodland} from './woodland.js'
const {cos,sin,abs,max,min,floor,hypot}=Math
const V=T.Vector3
let seed=621
const rand=()=> (seed=seed*16807%2147483647)/2147483647
export async function landscape(scene,renderer,sun,{grass,bark,tar,norm,models,art,camera,tier,sunDirection}){
 const buildings=[],batches=new Map()
 function batch(key){
  if(!batches.has(key)){
   const asset=models[key]
   const m=new T.InstancedMesh(asset.geometry,asset.material,buildings.length)
   m.castShadow=key.startsWith('home');m.receiveShadow=true;m.frustumCulled=false;m.count=0
   scene.add(m);batches.set(key,m)
  }
  return batches.get(key)
 }
 const street=new T.BoxGeometry(),buds=new T.IcosahedronGeometry(.54)
 const shops=[],walls=[],obstacles=[],chunks=[],groups=new Map(),tmp=new T.Object3D()
 const stone=0x9b9182,slate=0x423e3e,snow=0xdedbc7
 const pane=new T.BoxGeometry(),brick=new T.BoxGeometry(),box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.53,1,16),spire=new T.ConeGeometry(.58,1,12)
 const roof=new T.CylinderGeometry(0,.71,1,4).rotateY(Math.PI/4)
 function block(x,y,z,w,h,d,color,geo=box,angle=0){
  const k=geo.id+'_'+floor(x/180)+'_'+floor(z/180)
  if(!groups.has(k))groups.set(k,{geo,list:[]})
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,angle,0);tmp.updateMatrix()
  groups.get(k).list.push([tmp.matrix.clone(),new T.Color(color)])
 }
 function plane(w,h,x,y,z,material){
  const obj=new T.Mesh(new T.PlaneGeometry(w,h).rotateX(-Math.PI/2),material)
  obj.position.set(x,y,z);scene.add(obj)
 }
 const {water,turf,clock}=highlandMaterials(art,grass,norm)
 plane(9000,9000,0,0,0,water)
 plane(1020,1710,-220,12,-1010,water)
 // Coarse terrain stays resident. Only nearby tiles get a dense, road-conforming surface.
 function terrain(x,z,n){
  // Duplicated edge vertices form skirts between terrain resolutions.
  const g=new T.PlaneGeometry(250,250,n+2,n+2).rotateX(-Math.PI/2)
  const pos=g.attributes.position,col=[],uv=g.attributes.uv
  for(let i=0;i<pos.count;i++){
   const a=i%(n+3)-1,b=floor(i/(n+3))-1
   const X=x-125+250*clamp(a/n),Z=z-125+250*clamp(b/n),h=land(X,Z)
   pos.setXYZ(i,X-x,h-(n>25?.055:.34)-(a<0||b<0||a>n||b>n?5:0),Z-z)
   uv.setXY(i,X/5,-Z/5)
   const f=1.03+.16*sin(.033*X+.04*Z)+.13*cos(.072*Z-.02*X)
   const field=Z>180&&Z<1490&&sin(.012*X+.003*Z)+cos(.018*Z)>.46
   if(h>110)col.push(.65*f,.76*f,.39*f)
   else if(h<3)col.push(1.3,1,.65)
   else if(field)col.push(f*1.2,f*.91,f*.32)
   else col.push(f*.76,f*1.04,f*.45)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals()
  return g
 }
 const tiles=[]
 for(let i=-8;i<8;i++)for(let j=-8;j<8;j++){
  const x=i*250+125,z=j*250+125
  const low=terrain(x,z,25),obj=new T.Mesh(low,turf)
  obj.position.set(x,0,z);obj.receiveShadow=true;scene.add(obj);tiles.push({x,z,low,obj})
 }
 for(let layer=0;layer<2;layer++){
  const geo=new T.PlaneGeometry(7000,1400,320,36).rotateX(-Math.PI/2),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),q=x+layer*780
   p.setY(i,(235+78*sin(q*.005)+44*cos(q*.016)+15*rand()+31*sin(z*.014+q*.022))*cos(z/450)-45)
  }
  geo.computeVertexNormals()
  for(let i=0;i<p.count;i++)geo.attributes.uv.setXY(i,p.getX(i)/82,p.getZ(i)/68)
  const ridge=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x6a7165,...art?.shale}))
  ridge.rotation.y=layer*Math.PI/2;ridge.position.set(layer?-2620:0,0,layer?0:-2620);scene.add(ridge)
 }
 // Each cross section follows the same height function used at the wheels.
 function ribbon(r,offset,width,material,lift,repeat){
  const pts=r.points,cols=Math.ceil(width/2),g=new T.PlaneGeometry(1,1,cols,pts.length-1)
  const pos=g.attributes.position,uv=g.attributes.uv,wear=[],lane=[]
  for(let j=0;j<pts.length;j++){
   const a=pts[max(0,j-1)],b=pts[min(j+1,pts.length-1)],p=pts[j]
   const angle=Math.atan2(b.x-a.x,b.z-a.z)
   for(let i=0;i<=cols;i++){
    const d=offset+width*(i/cols-.5),x=p.x+d*cos(angle),z=p.z-d*sin(angle),k=j*(cols+1)+i
    const shoulder=material===gravel,outer=offset>0?i===cols:i===0
    const noise=sin(x*2+z)*.12+cos(z*2.7-x)*.12
    const edge=shoulder&&outer?Math.sign(offset)*noise:0
    pos.setXYZ(k,x+edge*cos(angle),height(x,z)+lift-(shoulder&&outer?.075:0),z-edge*sin(angle))
    if(material===asphalt)lane.push(d*6/width,p.s)
    if(shoulder)wear.push(...(outer?[.41,.63,.24]:[.86,.82,.77]))
    if(material===asphalt||material===gravel||material===pavement)uv.setXY(k,x/repeat,-z/repeat)
    else uv.setXY(k,d/repeat,-p.s/repeat)
   }
  }
  if(lane.length)g.setAttribute("laneCoord",new T.Float32BufferAttribute(lane,2))
  if(wear.length)g.setAttribute("color",new T.Float32BufferAttribute(wear,3))
  if(material!==asphalt){
   const indices=[]
   for(let j=0;j<pts.length-1;j++){
    const k=j*(cols+1)
    const x=(pos.getX(k)+pos.getX(k+2*cols+1))/2,z=(pos.getZ(k)+pos.getZ(k+2*cols+1))/2
    if(nearby(x,z,material===pavement?2:.65,r))continue
    for(let i=0;i<cols;i++){
     const a=k+i,b=a+cols+1
     indices.push(a,b,a+1,b,b+1,a+1)
    }
   }
   g.setIndex(indices)
  }
  g.computeVertexNormals()
  const m=new T.Mesh(g,material);m.receiveShadow=true;scene.add(m)
 }
 const asphalt=roadSurface(art,tier===0,true)
 Object.assign(asphalt,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const gravel=new T.MeshStandardMaterial({map:grass,color:0xb8b8ac,...art?.grit,roughnessMap:null,roughness:.99,vertexColors:true})
 const pavement=new T.MeshStandardMaterial({map:tar,color:0xffffff,roughness:.95,emissive:0x514b44})
 const line=new T.MeshStandardMaterial({color:0xcac6b7,roughness:.95,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
 const marks=document.createElement('canvas');marks.width=4;marks.height=64
 const brush=marks.getContext('2d');brush.fillStyle='white';brush.fillRect(0,0,4,26)
 const tex=new T.CanvasTexture(marks);tex.wrapT=T.RepeatWrapping
 const dash=line.clone();dash.map=tex;dash.alphaTest=.45
 const roadside=[]
 for(const r of roads){
  ribbon(r,0,r.width,asphalt,.014,4.5)
  const urban=['Улица','Ратушная улица','Северный тракт'].includes(r.name)
  if(!urban&&r!==causeway){
   for(const s of [-1,1])ribbon(r,s*(r.width*.5+.53),1.16,gravel,.001,3.8)
   if(r!==strip)roadside.push(...r.points)
  }
  for(const s of [-1,1])ribbon(r,s*(r.width*.5-.42),.17,line,.033,5)
  ribbon(r,0,r===strip?.52:.16,dash,.036,r===strip?25:10)
  if(r===highway)for(const d of [-8,-4,4,8])ribbon(r,d,.15,dash,.035,12)
 }
 for(const r of roads){
  const town=['Улица','Ратушная улица','Северный тракт'].includes(r.name)
  if(town){
   for(const sign of [-1,1])ribbon(r,sign*(r.width/2+3.1),6.2,pavement,.008,3.5)
  }
  for(let i=4;i<r.points.length-1;i+=town?10:5){
   const p=r.points[i],next=r.points[i+1],a=Math.atan2(next.x-p.x,next.z-p.z)
   for(const sign of [-1,1]){
    const off=(r.width/2+(town?1.9:2.9))*sign,x=p.x+off*cos(a),z=p.z-off*sin(a),y=land(x,z)
    if(nearby(x,z,1)||shore(x,z)<1.07)continue
    if(town){
     block(x,y+2.7,z,.14,5.5,.14,0x283336)
     block(x,y+5.52,z,.57,.79,.57,0xffedc4)
     block(x,y+6.04,z,.83,.33,.83,slate,roof)
    }else if(r.name==='Каменный перевал'||r.name==='Прибрежный тракт'){
     block(x,y+.34,z,.27,1.35,.27,stone)
     block(x,y+.76,z,.29,.26,.29,slate)
    }
   }
  }
 }
 // Short runs of dry stone wall between driveways.
 for(const r of roads){
  if(!['Долина','Вересковые поля','Восточный луг','Каменный перевал'].includes(r.name))continue
  for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i],t=Math.atan2(b.x-a.x,b.z-a.z)
   const side=r.name==='Каменный перевал'?1:-1
   const x=(a.x+b.x)/2+side*9.15*cos(t),z=(a.z+b.z)/2-side*9.15*sin(t)
   if(nearby(x,z,1.7)||i%100>74||abs(land(a.x,a.z)-land(b.x,b.z))>.66)continue
   walls.push([x,z,t,a.distanceTo(b)*.5])
   block(x,land(x,z)+.16,z,.57,1.27,a.distanceTo(b)+.03,0xeee5ce,brick,t)
  }
 }
 // Stone causeway with repeated open arches.
 for(let x=-600;x<160;x+=20){
  block(x+10,23,-400,20,1.96,14.4,stone)
  block(x,16,-400,3,14,14.4,stone)
  for(const side of [-1,1]){
   const z=-400+side*6.92
   for(let b=0;b<5;b++)block(x+2+b*4,24.51,z,4,1,.44,0xeee7db,brick)
   block(x+10,25.08,z,20,.16,.62,slate)
   block(x,24.76,z,.81,1.52,.83,0xd3cabe,brick)
   for(let i=0;i<12;i++){
    const angle=Math.PI*(i+.5)/12
    block(x+10+9*cos(angle),15+7*sin(angle),z,2.6,1.26,.9,stone)
    const list=groups.get(box.id+'_'+floor((x+10+9*cos(angle))/180)+'_'+floor(z/180)).list
    tmp.rotation.z=angle-Math.PI/2;tmp.updateMatrix();list.at(-1)[0].copy(tmp.matrix)
   }
  }
 }
 // Repeated window bays, lintels and chimneys on stone and brick houses.
 const pitched=new T.BoxGeometry(1,1,1,1,1,2),ridge=pitched.attributes.position
 for(let i=0;i<ridge.count;i++)if(ridge.getY(i)>0&&abs(ridge.getZ(i))>.4)ridge.setY(i,-.44)
 pitched.computeVertexNormals()
 const trim=new T.BoxGeometry()
 function house(x,z,w,d,h){
  const y=land(x,z),col=[0xa77559,0xb7a891,0xcabfaa,0x806f60,0x98725b][floor(rand()*5)]
  if(w>=15&&w<30&&(x>610&&z<0||x>885&&z>1000))shops.push([x,z,w,d,y])
  if(models){
   const key=String(clamp(Math.round(h/3.5),2,5))+String(abs(floor(x*3+z*7))%2)
   tmp.position.set(x,y,z);tmp.rotation.set(0,0,0);tmp.scale.set(w,h,d);tmp.updateMatrix()
   buildings.push({x,z,key,matrix:tmp.matrix.clone(),tint:new T.Color(col).lerp(new T.Color(0xffffff),.67)})
   obstacles.push([x,z,w*.5+1,d*.5+1])
   return
  }
  block(x,y+h/2-1,z,w,h+2,d,col,brick)
  const style=abs(floor(x*7+z*13))%4
  const cap=[0x414347,0x664334,0x393e43,0x564f49][style]
  block(x,y+h+1.8,z,w+1,3.8,d+1,cap,style===0?roof:pitched)
  for(const side of [-1,1]){
   const X=x+side*(w/2-.4)
   block(X,y+h*.5,z,.74,h,d+.24,0xb6a994,trim)
   block(X,y+h+3.1,z,1.18,3.1,1.36,0x855640)
   block(X,y+h+4.66,z,1.42,.24,1.58,stone)
   block(x,y+h-.23,z+side*d*.5,w+.52,.16,.96,slate)
   block(x+side*w*.5,y+h-.32,z,.62,.48,d+.38,snow)
   block(x+side*w*.5,y+1.43,z,.4,2.86,1.87,[0x233d39,0x73352f,0x35312b,0x334256][style])
   block(x+side*(w*.5+.35),y+3,z,1.2,.26,2.73,stone,trim)
   for(let level=3.64;level<h-.7;level+=3.5){
    block(x,y+level,z+side*d*.5,w+.13,.16,.46,stone,trim)
    block(x+side*w*.5,y+level,z,.46,.16,d+.13,stone,trim)
   }
  }
  block(x+w*.29,y+h+2,z,1.2,5,1.3,0x805a46)
  for(const side of [-1,1]){
   for(let level=1.8;level<h-1;level+=3.5){
    for(let i=-w/2+2;i<w/2-1;i+=3.5)if(level>2||abs(i)>1.65)block(x+i,y+level,z+side*d/2,1.4,1.95,.18,0xffffff,pane)
    for(let i=-d/2+2;i<d/2-1;i+=4)if(level>2||abs(i)>1.65)block(x+side*w/2,y+level,z+i,.18,1.95,1.3,0xffffff,pane)
   }
   block(x,y+h-.3,z+side*d/2,w+.5,.4,.7,snow)
   block(x,y+1.4,z+side*(d/2+.18),1.85,2.8,.26,slate)
  }
  obstacles.push([x,z,w*.5+1,d*.5+1])
 }
 for(const x of [680,880,1080,1280])for(const z of [-1040,-820,-610,-400]){
  for(let i=0;i<7;i++)for(const dz of [23,176]){
   const X=x+24+i*25,Z=z+dz
   if(!nearby(X,Z,14))house(X,Z,22,18,10.5+floor(rand()*3)*3.5)
  }
  for(const dx of [23,177])for(let i=0;i<4;i++)house(x+dx,z+60+26*i,18,23,14)
 }
 function tower(x,z,h,w,color,round=false){
  const y=land(x,z)
  block(x,y+h/2-2,z,w,h+4,w,color,round?cylinder:box)
  block(x,y+h,z,w+2,1.7,w+2,slate,round?cylinder:box)
  block(x,y+h+6,z,w+2,12,w+2,0x473d39,spire)
  obstacles.push([x,z,w*.5+1,w*.5+1])
 }
 for(const dx of [-26,26])for(const dz of [-21,21])tower(-1615+dx,-1500+dz,34+rand()*12,15,stone,true)
 block(-1615,land(-1615,-1500)+10,-1500,56,31,43,stone)
 obstacles.push([-1615,-1500,29,23])
 tower(980,-510,44,17,stone);house(1010,-510,40,25,20)
 for(let i=0;i<90;i++){
  const x=970+rand()*440,z=1130+rand()*215
  if(!nearby(x,z,19)&&land(x,z)>4&&!obstacles.some(([a,b])=>hypot(a-x,b-z)<31))house(x,z,18,14,7)
 }
 // Cottages share the existing stone house mesh and collision footprint.
 for(const r of roads.filter(r=>r===fields||r.name==='Фермерская дорога'||r.name==='Долина')){
  for(let i=72;i<r.points.length-2;i+=173){
   const a=r.points[i],b=r.points[i+1],theta=Math.atan2(b.x-a.x,b.z-a.z)
   for(const side of [-1,1])for(let j=-2;j<=2;j++){
    const x=a.x+side*29*cos(theta)+j*22*sin(theta),z=a.z-side*29*sin(theta)+j*22*cos(theta)
    if(nearby(x,z,13)||land(x,z)<4||abs(z-1060)<115&&x< -375||obstacles.some(([u,v])=>hypot(u-x,v-z)<22))continue
    house(x,z,14,11,7)
   }
  }
 }
 for(let i=0;i<85;i++){
  const x=rand()*3400-1700,z=rand()*930+230
  if(!nearby(x,z,34)&&abs(z-1060)>80)house(x,z,18,12,7)
 }

 for(let x=-1560;x<-480;x+=25)for(const s of [-1,1])block(x,18.22,1060+s*15,.8,.44,.8,snow)
 if(!art)for(let x=970;x<=1320;x+=70){
  const z=coast(x)
  block(x,1.3,z,9,2.2,94,0x735643)
 }
 for(const side of [-1,1])for(let i=0;i<6;i++){
  const x=1110+side*(28+rand()*6),z=1365+i*18
  if(!nearby(x,z,11)&&land(x,z)>3)house(x,z,15,14,7)
 }
 const lz=coast(1135)-66
 const ly=land(1135,lz)
 block(1135,ly+15,lz,10,32,10,snow,cylinder)
 for(const j of [31,35])block(1135,ly+j,lz,13,1.5,13,slate,cylinder)
 block(1135,ly+33,lz,8,4,8,0xffd675,cylinder)
 block(1135,ly+37,lz,10,4,10,0xa63829,spire)
 obstacles.push([1135,lz,6,6])
 block(1135,land(1135,lz)+25,lz,10.6,6,10.6,0xb33e2c,cylinder)
 const detail=dressing(scene,(x,y,z,w,h,d,c,g,a)=>{
  const small=Math.max(w,h,d)<5&&x>600&&z<0
  block(x,y,z,w,h,d,c,g?.type==="DodecahedronGeometry"&&w<.5?buds:small&&(!g||g.type==="BoxGeometry")?street:g,a)
 },obstacles,shops)
 const frame=document.createElement('canvas');frame.width=128;frame.height=192
 const ctx=frame.getContext('2d')
 ctx.fillStyle='#cec8b6';ctx.fillRect(0,0,128,192)
 for(let i=0;i<2;i++)for(let j=0;j<3;j++){
  ctx.fillStyle=['#48606a','#354b55','#243540'][j];ctx.fillRect(6+i*60,6+j*61,55,57)
  ctx.fillStyle='#738388';ctx.fillRect(6+i*60,6+j*61,5,57)
 }
 ctx.fillStyle='#242123';ctx.fillRect(0,0,128,9);ctx.fillRect(0,0,7,192)
 ctx.fillStyle='#efebd8';ctx.fillRect(0,178,128,14)
 ctx.fillStyle='#e8f4ff24'
 ctx.beginPath();ctx.moveTo(7,11);ctx.lineTo(120,11);ctx.lineTo(7,105);ctx.fill()
 const rockMat=new T.MeshStandardMaterial({map:grass,flatShading:true,roughness:.97,emissive:0x353330})
 const paneMap=new T.CanvasTexture(frame);paneMap.colorSpace=T.SRGBColorSpace
 const windowMat=new T.MeshStandardMaterial({map:paneMap,metalness:.27,roughness:.27})
 // Photometric variation in the masonry, with recessed looking panes.
 const facade=document.createElement('canvas');facade.width=512;facade.height=512
 const f=facade.getContext('2d')
 f.fillStyle='#938e85';f.fillRect(0,0,512,512)
 for(let row=0;row<48;row++)for(let col=-1;col<20;col++){
  const level=181+floor(rand()*71)
  f.fillStyle='rgb('+level+','+level+','+(level-5)+')'
  f.fillRect((col+(row%2)*.5)*25.6,row*512/48,24.8,9.95)
 }
 const masonry=new T.CanvasTexture(facade);masonry.colorSpace=T.SRGBColorSpace
 const brickMat=new T.MeshStandardMaterial({map:masonry,...art?.masonry})
 for(const {geo,list} of groups.values()){
  if(models&&geo===detail.boulder){
   for(let j=0;j<3;j++){
    const asset=art?.sets[0][j]||models['stone'+j],m=new T.InstancedMesh(asset.geometry,asset.material,Math.ceil(list.length/3))
    m.count=0
    for(let i=j;i<list.length;i+=3)m.setMatrixAt(m.count++,list[i][0])
    if(!m.count)continue
    m.userData.range=146;m.computeBoundingSphere();m.castShadow=true;m.receiveShadow=true;scene.add(m);chunks.push(m)
   }
   continue
  }
  const m=new T.InstancedMesh(geo,geo===detail.boulder?rockMat:geo===pane?windowMat:geo===brick?brickMat:new T.MeshStandardMaterial({roughness:.87}),list.length)
  list.forEach(([matrix,col],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,col)})
  m.userData.range=geo===street||geo===buds?165:geo===trim?190:geo===pane?345:geo===detail.boulder?480:geo===cylinder?460:0;m.computeBoundingSphere();m.castShadow=geo!==pane;m.receiveShadow=true;scene.add(m);chunks.push(m)
 }
 const sites=[]
 for(const r of roads){
  if(r.name==='Улица'||r.name==='Ратушная улица'){
   for(let i=6;i<r.points.length-1;i+=9){
    const p=r.points[i],q=r.points[i+1],a=Math.atan2(q.x-p.x,q.z-p.z)
    for(const side of [-1,1]){
     const x=p.x+side*10*cos(a),z=p.z-side*10*sin(a)
     if(!nearby(x,z,2)&&!obstacles.some(([u,v,w,d])=>abs(u-x)<w+2&&abs(v-z)<d+2))sites.push([x,z,6+rand()*4])
    }
   }
  }
 }
 
 for(let i=0;i<26500;i++){
  const x=rand()*3920-1960,z=rand()*3400-1950
  if(shore(x,z)<1.07||z>coast(x)-85||nearby(x,z,5)||x>615&&x<1550&&z<0&&z>-1100||abs(z-1060)<110&&x< -390)continue
  if(z>0&&rand()<.86||x< -1100&&rand()<.28)continue
  if(sin(x*.021)+cos(z*.018)+rand()*.85<.13&&!(x>600&&z< -1100))continue
  sites.push([x,z,7+rand()*12])
 }
 // Narrow belts of denser forest on both sides of the northern road.
 for(let i=0;i<1950;i++){
  const x=535+rand()*1380,z=-1940+rand()*815
  if(!nearby(x,z,4))sites.push([x,z,9+rand()*12])
 }
 // Small copses leave gaps for long views over fields.
 for(let i=0;i<roadside.length;i+=13){
  const a=roadside[i],b=roadside[i+1]
  if(!b||a.owner!==b.owner||a.owner===highway||rand()<.26)continue
  const t=Math.atan2(b.x-a.x,b.z-a.z),side=rand()<.5?1:-1
  for(let j=0;j<7;j++){
   const off=side*(11+rand()*22),l=rand()*36-18
   const x=a.x+off*cos(t)+l*sin(t),z=a.z-off*sin(t)+l*cos(t)
   if(shore(x,z)<1.07||z>coast(x)-35||nearby(x,z,5)||abs(z-1060)<90&&x< -390)continue
   if(!obstacles.some(([u,v,w,d])=>abs(u-x)<w+3&&abs(v-z)<d+3))sites.push([x,z,6+rand()*11])
  }
 }
 for(let i=0;i<3200;i++){
  const a=i*2.4,r=1.07+.16*rand()
  const x=-220+425*r*cos(a),z=-1010+774*r*sin(a)
  if(shore(x,z)>1.02&&shore(x,z)<1.17&&!nearby(x,z,5)&&abs(z+400)>19&&sin(.037*x)+cos(.027*z)>-.53)
   sites.push([x,z,4+rand()*11])
 }
 // Groups of roadside oaks frame the views across the fields.
 const oaks=[]
 for(let i=3;i<summerLane.points.length-4;i+=2){
  const p=summerLane.points[i],q=summerLane.points[i+1]
  const angle=Math.atan2(q.x-p.x,q.z-p.z)
  for(const side of [-1,1]){
   if((side>0&&p.s>225&&p.s<338)||rand()<.19)continue
   for(let j=0;j<3;j++){
    const d=side*(6.6+j*5+rand()*3)
    const x=p.x+cos(angle)*d,z=p.z-sin(angle)*d
    if(!nearby(x,z,2))(j===0?oaks:sites).push([x,z,9+rand()*8])
   }
  }
 }
 const updateOaks=await laneOaks(scene,art,bark,oaks,tier)
 const updateGrass=laneGrass(scene,art,tier)
 const trees=woodland(scene,sites,bark,roadside,land,detail.verges,nearby,models,art)
 sites.push(...oaks)
 const trunks=new Map()
 for(const [x,z] of sites){
  const k=Math.round(x/10)*1000+Math.round(z/10)
  if(!trunks.has(k))trunks.set(k,[])
  trunks.get(k).push([x,z])
 }
 // Index footprints once. Physics substeps only visit the current 32 m cell.
 const solids=new Map()
 function indexSolid(x,z,w,d,solid){
  for(let i=floor((x-w)/32);i<=floor((x+w)/32);i++){
   for(let j=floor((z-d)/32);j<=floor((z+d)/32);j++){
    const id=i*1000+j
    if(!solids.has(id))solids.set(id,[])
    solids.get(id).push(solid)
   }
  }
 }
 for(const [x,z,w,d] of obstacles)indexSolid(x,z,w,d,{x,z,w,d})
 for(const [x,z,t,l] of walls)indexSolid(x,z,4,4,{x,z,w:4,d:4,c:cos(t),s:sin(t),l:l+.55})
 function blocked(x,z){
  if(abs(x)>1975||abs(z)>1975||land(x,z)<.6&&!bridge(x,z))return true
  if(shore(x,z)<1.005&&!bridge(x,z)||abs(x+220)<380&&abs(z+400)>5.6&&abs(z+400)<8)return true
  const cell=solids.get(floor(x/32)*1000+floor(z/32))
  if(cell)for(const o of cell){
   const dx=x-o.x,dz=z-o.z
   if(abs(dx)>=o.w||abs(dz)>=o.d)continue
   if(o.l===undefined||abs(dx*o.c-dz*o.s)<1.17&&abs(dx*o.s+dz*o.c)<o.l)return true
  }
  const k=Math.round(x/10)*1000+Math.round(z/10)
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(trunks.get(k+a*1000+b)?.some(([u,v])=>hypot(u-x,v-z)<1.08))return true
  return false
 }
 const places=art&&landmarks(scene,art)
 const frustum=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere()
 function visible(x,y,z,r){
  if(!camera)return true
  sphere.center.set(x,y,z);sphere.radius=r
  return frustum.intersectsSphere(sphere)
 }
 const plants=art&&understory(scene,art,sites)
 const quality=tier,high=tier===2
 function update(p,t,dt){
  if(camera)frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(const m of batches.values())m.count=0
  for(const b of buildings){
   const d=(p.x-b.x)**2+(p.z-b.z)**2
   if(d>(high?750:385)**2||d>65**2&&!visible(b.x,b.matrix.elements[13]+8,b.z,32))continue
   const m=batch((d<(high?125:60)**2?'home':'low')+b.key)
   m.setColorAt(m.count,b.tint);m.setMatrixAt(m.count++,b.matrix)
  }
  for(const m of batches.values()){
   m.visible=m.count>0
   if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
  }
  places?.(p,quality)
  plants?.(p,t,quality,visible,camera)
  detail.update(dt)
  updateGrass(p);updateOaks(p)
  trees(p,high,visible,camera,quality)
  clock.value=t
  water.normalMap.offset.set(t*.023,t*.012)
  sun.target.position.copy(p).round();sun.position.copy(sunDirection).multiplyScalar(155).add(sun.target.position)
  for(const tile of tiles){
   const d=hypot(tile.x-p.x,tile.z-p.z)
   tile.obj.visible=d<(high?1850:1100)
   const n=[58,75,100][quality]
   if(d<(high?285:220)&&tile.obj.geometry.parameters.widthSegments!==n+2){
    if(tile.obj.geometry!==tile.low)tile.obj.geometry.dispose()
    tile.obj.geometry=terrain(tile.x,tile.z,n)
   }
   if(d>(high?378:275)&&tile.obj.geometry!==tile.low){tile.obj.geometry.dispose();tile.obj.geometry=tile.low}
  }
  for(const m of chunks)m.visible=m.boundingSphere.center.distanceTo(p)<m.boundingSphere.radius+Math.min(high?1050:650,(m.userData.range||1400)*(high?1:.64))
 }
 return {update,obstacles,blocked,high}
}

export function highlandMaterials(art,grass,norm){
 const water=new T.MeshStandardMaterial({color:0x164457,metalness:.36,roughness:.24,normalMap:norm.clone(),normalScale:new T.Vector2(.37,.26),envMapIntensity:.35})
 water.normalMap.repeat.set(130,320)
 const clock={value:0}
 water.onBeforeCompile=s=>{
  s.uniforms.secs=clock
  s.fragmentShader='uniform float secs;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
   vec2 waveUV=vNormalMapUv;
   float fade=1.-smoothstep(.2,2.,length(fwidth(waveUV)*vec2(22.,13.)));
   float swell=fade*sin(waveUV.x*22.+sin(waveUV.y*13.)+secs*1.6+sin(waveUV.y*3.+secs));
   vec2 ripple=texture2D(normalMap,waveUV*1.8).xy-texture2D(normalMap,waveUV.yx*.84+secs*.062).yx;
   normal=normalize(normal+vec3(ripple*.6+swell*.039,0.));
  `).replace('#include <opaque_fragment>',`
   float glint=pow(.5+.5*swell,6.)*.023;
   outgoingLight=mix(vec3(.016,.073,.092)+glint,outgoingLight,.43);
   #include <opaque_fragment>
  `)
 }

 
 const turf=new T.MeshStandardMaterial({map:grass,vertexColors:true,...art?.meadow})
 if(art)turf.onBeforeCompile=shader=>{
  shader.uniforms.crag={value:art.shale.map}
  shader.uniforms.roots={value:art.shade}
  shader.vertexShader='varying float bank;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbank=1.-normal.y;')
  shader.fragmentShader='varying float bank;uniform sampler2D crag,roots;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 st=vMapUv;
   diffuseColor.rgb*=1.-texture2D(roots,${art.shade?.userData.mountain?'(vec2(256.,1600.)+st*vec2(5.,-5.))/2048.':'vec2(.5)+st*vec2(.00125,-.00125)'}).r;
   vec3 moss=texture2D(map,st).rgb;
   vec3 stone=texture2D(crag,st*.51).rgb;
   float blend=smoothstep(.018,.138,bank+.035*(stone.g-.22));
   diffuseColor.rgb*=mix(moss*vec3(.69,1.35,.76)*(.85+texture2D(map,st*.151).g*2.1),stone,blend);
  `)
 }
 return {water,turf,clock}
}
