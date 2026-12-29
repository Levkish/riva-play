import {ridges,grove} from './pass-ridges.js'
import * as T from 'three'
import {pavement} from './summer/pavement.js'
import {laneOaks} from './lane-grass.js'
import {parking} from './pass/paddock.js'
import {approachSigns,belvedere} from './pass/waymarks.js'
import {moor} from './pass/moor.js'
import {stoneKit} from './pass/stone.js'
import {passRibbon} from './pass/ribbon.js'
import {reflectPass} from './pass/probe.js'
import {parapet,railFinish} from './pass/verge.js'
import {verge} from './pass/meadow.js'
import {woodland} from './woodland.js'
import {highlandMaterials} from './landscape.js'
import {raceMarkers,roadside} from './pass/markers.js'
import {landscapeLight} from './pass/irradiance.js'
import {lightMap,lightSurface} from './pass/surface.js'
import {basin} from './pass/basin.js'
import {lodge} from './pass/lodge.js'
import {points,length,n,grade,width,finish,start,project,nearby} from './pass/trail.js'
import {height,onTerrace,overlook} from './pass/massif.js'
import {gateDistances} from './pass/stage.js'
export {project,roadHeight,nearby} from './pass/trail.js'
export {height} from './pass/massif.js'
import {contactField} from './pass/contact.js'
import {boatLanding} from './pass/loch.js'
const {sin,cos,hypot,min,max,abs,floor}=Math
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
export function spawn(car,reverse,metres){
 const i=reverse?n-10:10,p=points[Number.isFinite(metres)?T.MathUtils.clamp(Math.round(metres*n/length),0,n):i]
 car.position.set(p.x,p.y+.015,p.z)
 return Math.atan2(-p.rz,p.rx)+(reverse?Math.PI:0)
}
export async function buildPass(scene,sun,{grass,bark,norm,art,camera,tier,sunDirection}){
 let seed=341
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 function add(g,m){
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;scene.add(mesh);return mesh
 }
 const {water,turf,clock}=highlandMaterials(art,grass,norm)
 camera.far=Math.max(camera.far,3700);camera.updateProjectionMatrix()
 scene.userData.pass=true
 scene.fog.density=scene.userData.light==='mist'?.00245:scene.userData.light==='sunset'?.000245:.000197
 water.envMapIntensity=.14
 water.normalMap.repeat.set(162,231)
 // Opaque foreground first so early depth testing skips the expensive
 // shoreline reflection wherever the road or the hills hide the loch.
 const loch=add(new T.PlaneGeometry(5300,5200).rotateX(-Math.PI/2),water)
 loch.position.set(600,0,-600)
 loch.renderOrder=4
 const ground=basin(scene,turf,points,height,tier)
 const field=landscapeLight()
 const ridgeUpdate=await ridges(scene,sunDirection,art,tier,water,nearby,ground,field)
 boatLanding(scene)
 const line=new T.MeshStandardMaterial({color:0xd9d3bb,roughness:.92})
 const road=pavement(art,tier===0,'pass'),roadSurface=passRibbon()
 add(roadSurface,road).renderOrder=-3

 const dummy=new T.Object3D(),obstacles=[]
 const {solid,segment,blocked,move}=contactField(project)
 const walls=[],fixtures=new Map(),paint=[],rocks=[]
 const postsAt=i=>{
  const k=floor(i/260)
  if(!fixtures.has(k))fixtures.set(k,roadside())
  return fixtures.get(k)
 }
 const gates=gateDistances(length)
 const {x:topX,z:topZ}=finish
 function piece(list,x,y,z,w,h,d,angle=0,pitch=0){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(pitch,angle,0,'YXZ')
  dummy.updateMatrix();list.push(dummy.matrix.clone())
 }
 function batch(list,geo,mat){
  const m=new T.InstancedMesh(geo,mat,list.length)
  list.forEach((v,i)=>m.setMatrixAt(i,v));m.receiveShadow=true;m.castShadow=true;scene.add(m)
  return m
 }
 // Keep fine props in the two car parks out of one another's frusta.
 const details=[]
 parking(scene,segment,obstacles,details)
 function paddocks(list,geo,mat){
  for(const high of [false,true]){
   const group=list.filter(m=>(m.elements[13]>200)===high)
   if(group.length)details.push({mesh:batch(group,geo,mat),high})
  }
 }
 for(let i=0;i<n;i+=2){
  const p=points[i],b=points[min(i+2,n)],s=p.s
  for(const sign of [-1,1]){
   const off=sign*(width(s)+1.08)
   const x=p.x+p.rx*off,z=p.z+p.rz*off
   const X=b.x+b.rx*sign*(width(b.s)+1.08),Z=b.z+b.rz*sign*(width(b.s)+1.08)
   // The outside of a corner and the exposed edge of the traverse
   // get a low parapet. Leave gaps at the sheltered forest straights.
   const wall=sign<0
    ?s<115||s>167&&s<267||s>352&&s<471||s>575&&s<801||s>1180&&s<1420||
     s>1510&&s<1730||s>1960&&s<2300||s>3490&&s<4000||s>4460&&s<4790||s>5380&&s<5650
    :s>984&&s<1170||s>1740&&s<1890||s>2340&&s<3450||s>4040&&s<4390||
     s>4860&&s<5320||s>5700&&s<length-26||s>=length-3
   if(wall){
    const d=hypot(X-x,Z-z)
    const angle=Math.atan2(X-x,Z-z),pitch=-Math.atan2(b.y-p.y,d)
    const open=sign>0&&(s>=2450&&s<2610||s>=2820&&s<3050||s>=4940&&s<5080||s>=5800&&s<5950)
    if(open){
     const {box}=postsAt(i)
     box(x,p.y+.29,z,.18,.99,.18,0x645344,0,0,angle,'timber')
     box(x,p.y+.792,z,.2,.05,.2,0xa19881,0,0,angle)
     for(const h of [.31,.66]){
      box((x+X)/2,(p.y+b.y)/2+h,(z+Z)/2,.113,.13,d+.025,0x826b50,0,pitch,angle,'timber')
     }
     if(i%12===0)box(x,p.y+.77,z,.2,.08,.206,0xeee1bc,0,0,angle)
    }else{
     piece(walls,(x+X)/2,(p.y+b.y)/2+.31,(z+Z)/2,.48,1,d+.08,angle,pitch)
    }
    segment(x,z,X,Z,1.19);obstacles.push([x,z,.48,.48,.88])
   }else if(i%18===0&&s>52&&s<length-52){
    postsAt(i).delineator(x,p.y,z,Math.atan2(-p.rz,p.rx),sign)
   }
  }
 }
 for(const end of [start,finish]){
  const {x,z,y}=end,high=end===finish
  for(const sign of [-1,1])for(let i=0;i<(high?8:6);i++){
   piece(paint,x+sign*(high?10:8.6),y+.024,z-4-i*3,5,.008,.12)
  }
  // Local stops protect only the bays. The main climb crosses their
  // latitude several times, both east and west of the upper lodge.
  segment(x-14,z,x+14,z,1.23)
  for(let k=-14;k<14;k+=2)piece(walls,x+k+1,y+.29,z,.52,1,2.04,Math.PI/2)
 }
 const signs=new T.MeshStandardMaterial({color:0x212820})
 const markers=raceMarkers(scene,points,width,solid,obstacles)
 for(let i=18;i<n-55;i+=10){
  const a=points[i-16],b=points[i],c=points[i+16],curve=a.rx*c.rz-a.rz*c.rx
  if(abs(curve)<.59||gates.some(s=>abs(b.s-s)<6))continue
  const side=-Math.sign(curve),x=b.x+side*6.8*b.rx,z=b.z+side*6.8*b.rz
  postsAt(i).chevron(x,height(x,z),z,Math.atan2(-b.rz,b.rx),side)
 }
 const posts=postsAt(0)
 approachSigns(scene,solid,postsAt)
 const board=document.createElement('canvas');board.width=1024;board.height=384
 const ctx=board.getContext('2d')
 ctx.fillStyle='#153e37';ctx.fillRect(0,0,1024,384)
 ctx.lineWidth=10;ctx.strokeStyle='#eee6cc';ctx.strokeRect(16,16,992,352)
 ctx.fillStyle='#fff7e2';ctx.textAlign='center';ctx.font='bold 92px Arial'
 ctx.fillText('FELL SUMMIT',512,159)
 ctx.fillStyle='#f6d164';ctx.font='bold 66px Arial';ctx.fillText('↑   '+((length-34-points[10].s)/1000).toFixed(1)+' km    /    +'+Math.round(finish.y-start.y)+' m',512,290)
 const tex=new T.CanvasTexture(board);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const boardMesh=add(new T.PlaneGeometry(4.2,1.575),new T.MeshStandardMaterial({map:tex}))
 boardMesh.position.set(9.15,5,-11);boardMesh.rotation.y=-.44
 posts.box(9.17,5,-11.041,4.24,1.61,.067,0x737c7c,0,0,-.44)
 for(const d of [-1.52,1.52]){
  const x=9.21+d*cos(.44),z=-11+d*sin(.44)-.13
  posts.box(x,4.24,z,.118,3.05,.118,0x8a918f,0,0,-.44);solid(x,z,1)
 }
 const stoneWall=parapet(art)
 const wallMesh=batch(walls,stoneWall.geometry,stoneWall.material)
 wallMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const roadsideMeshes=[]
 const markerMaterial=railFinish(art)
 for(const group of fixtures.values()){
  const m=group.finish(scene,markerMaterial)
  m.geometry.computeBoundingSphere()
  roadsideMeshes.push(m)
 }
 for(const [id,x,z,angle] of [[7,-12.3,14,-1.57],[7,-12.3,20,-1.57],[8,14,17,0],[8,14,22,.6],[7,topX+11,topZ-16,-1.57]]){
  for(const part of art.sets[id]){
   const prop=new T.Mesh(part.geometry,part.material)
   prop.position.set(x,height(x,z)+.014,z);prop.rotation.y=angle
   prop.castShadow=prop.receiveShadow=true;scene.add(prop)
  }
  solid(x,z,1.9)
 }
 const oaks=[],trees=[],shrubs=[]
 // Broken tree line on the promontory behind the first bend.
 for(let i=0;i<120;i++){
  const z=-90-i*2.6,x=-11+9*sin(i*1.72)
  if(height(x,z)>2&&!nearby(x,z,7)){
   trees.push([x,z,6+3*cos(i*12)]);solid(x,z,1.15)
  }
 }
 // Lakeside turnout. Leave the centre clear for tandem starts.
 const timber=[],curbs=[],iron=[],lights=[],tops=[]
 for(const side of [-1,1]){
  for(let i=0;i<5;i++){
   const z=24.5-i*3
   piece(curbs,side*10.48,3.094,z,.23,.16,1.92)
   piece(paint,side*6.1,3.024,z,.12,.008,2.95)
  }
  for(let i=0;i<17;i++)piece(curbs,side*11.34,3.06,10.5+i,.31,.22,.98)
  for(const z of [25.8,7.8]){
   const x=side*10.88
   piece(iron,x,5.1,z,.105,4.2,.105)
   piece(iron,x,3.43,z,.19,.86,.19)
   piece(iron,x-side*.44,7.2,z,1.06,.1,.11)
   piece(iron,x-side*.86,7.13,z,.59,.12,.36)
   piece(lights,x-side*.86,7.048,z,.46,.05,.28)
   solid(x,z,1.16)
  }
  for(let j=0;j<4;j++){
   const z=6-j*2.35,x=side*(11.46-j*.68)
   piece(timber,x,3.44,z,.21,1,.21)
   piece(tops,x,3.8,z,.223,.09,.223)
   if(j<3)for(const h of [.32,.71])piece(timber,x-side*.34,3+h,z-1.175,.105,.13,2.55,side*.282)
   solid(x,z,1.12)
  }
  for(let j=0;j<3;j++){
   const x=side*(14.5+j*3),z=3-j*5
   oaks.push([x,z,10+j*1.6]);solid(x,z,1.3)
  }
  for(let j=0;j<67;j++){
   const x=side*(11.9+sin(j*3.13)*2.1+cos(j*1.51)*1.8),z=6-j*.35
   if(nearby(x,z,.94)||height(x,z)<.7)continue
   shrubs.push([x,height(x,z)-.1,z,.58+.7*abs(sin(j))])
  }
 }
 const beds=[],flowers=[],ferns=[]
 for(const side of [-1,1]){
  const x=side*12.7
  piece(beds,x,3.04,3,2.42,.28,5.9)
  for(const d of [-1,1]){
   piece(curbs,x+d*1.21,3.08,3,.18,.34,6.16)
   piece(curbs,x,3.08,3+d*3,2.26,.34,.18)
  }
  for(let i=0;i<(tier?32:12);i++){
   const h=.37+.33*abs(sin(i*7))
   piece(i%4?flowers:ferns,x+.91*cos(i*2.7),3.12,3+2.7*sin(i*1.13),h,h,h,i)
  }
  for(let j=0;j<6;j++)solid(x,1+j,1.98)
 }
 // The summit is a second usable paddock. Keep the centre wide enough to
 // turn the car around, with a walk and low fence against the drop.
 const panorama=belvedere(scene,art,segment)
 const summit=grade(length),visit=lodge(scene,art,summit,solid,obstacles)
 for(const side of [-1,1]){
  for(let i=0;i<7;i++){
   const z=topZ-5.5-i*3
   piece(paint,topX+side*7.5,summit+.027,z,.12,.008,2.96)
   piece(curbs,topX+side*12.51,summit+.087,z,.2,.17,1.94)
  }
  for(let i=0;i<28;i++)piece(curbs,topX+side*13.41,summit+.022,topZ-2.5-i,1.44,.14,.991)
  for(const z of [topZ-7,topZ-23]){
   const x=topX+side*13.05
   piece(iron,x,summit+2.35,z,.12,4.7,.12)
   piece(iron,x,summit+.46,z,.23,.92,.23)
   piece(iron,x-side*.55,summit+4.7,z,1.25,.12,.14)
   piece(iron,x-side*.98,summit+4.63,z,.62,.14,.4)
   piece(lights,x-side*.98,summit+4.54,z,.51,.06,.32)
   solid(x,z,1.12)
  }
  for(let i=0;i<5;i++){
   const z=topZ-29-i*2.7,x=topX+side*(12.45-i*.29)
   if(side>0&&i!==0)continue
   piece(timber,x,summit+.5,z,.2,1.15,.2)
   piece(tops,x,summit+1.07,z,.204,.085,.204)
   if(i<4&&side<0)for(const h of [.46,.91])piece(timber,x-side*.145,summit+h,z-1.35,.105,.14,2.77,side*.107)
   solid(x,z,1.1)
  }
  const x=topX+side*8.15
  for(const z of [topZ-25,topZ-10]){
   piece(curbs,x,summit+.21,z,1.18,.44,1.82)
   piece(beds,x,summit+.41,z,1.04,.08,1.67)
   for(let j=0;j<4;j++)piece(j%2?flowers:ferns,x+.23*sin(j*4),summit+.41,z-.59+j*.39,.79,.69,.79,j)
   solid(x,z,1.98)
  }
  for(let i=0;i<12;i++){
   const x=topX+side*(14.6+cos(i*13.4)*.65),z=topZ-28-i*1.03
   if(!onTerrace(x,z))shrubs.push([x,height(x,z)-.13,z,.85+sin(i*3.4)*.43])
  }
 }
 paddocks(beds,new T.BoxGeometry(),new T.MeshStandardMaterial({...art.meadow,color:0x626044}))
 for(const [id,list] of [[2,ferns],[3,flowers]])for(const part of art.sets[id])paddocks(list,part.geometry,part.material)
 // Flagstone footpath along the lake wall and a pair of launch boxes.
 for(let i=0;i<19;i++)piece(curbs,-12.68,3.013,10.5+i,2.38,.13,.99)
 for(const x of [-3.35,3.35]){
  piece(paint,x,3.026,7,2.8,.01,.14)
  for(const d of [-1.34,1.34])piece(paint,x+d,3.026,7.68,.12,.01,1.4)
 }
 paddocks(timber,new T.BoxGeometry(),new T.MeshStandardMaterial({...bark,color:0x9a7957}))
 paddocks(curbs,new T.BoxGeometry(),new T.MeshStandardMaterial({...art.shale,color:0xada697}))
 paddocks(iron,new T.BoxGeometry(),signs)
 paddocks(lights.concat(tops),new T.BoxGeometry(),new T.MeshStandardMaterial({color:0xffe6ac,emissive:0x99713b}))
 paddocks(paint,new T.BoxGeometry(),line)
 const lookout=(x,z)=>z> -699&&(z< -487&&x<195||z< -561&&x<255)
 // Clear sight-lines through both start gates. Sample the random seeds
 // even in the clearance so adjusting a building cannot move a whole forest.
 const clear=(x,z)=>onTerrace(x,z)||z<topZ+28&&z>topZ-84&&abs(x-topX)<25
 for(let i=0;i<12500;i++){
  const x=rand()*475-24,z=60-rand()*765
  if(lookout(x,z)||x< -7||nearby(x,z,6)||height(x,z)<1||x<35&&z>-68)continue
  if(rand()<.38+.23*sin(x*.047+z*.049))continue
  const size=6+rand()*12
  if(!clear(x,z)){trees.push([x,z,size]);solid(x,z,1.23)}
 }
 // Connected pine woods in the head of the valley, then islands of scrub
 // among the crags. Keep the downhill side of the corniche open to the loch.
 for(let i=0;i<35700;i++){
  const x=rand()*1320-14,z=64-rand()*1460
  if(x<451&&z> -705||clear(x,z)||nearby(x,z,7))continue
  const y=ground(x,z)
  const density=(.12+.78*grove(x,z))*(1-.82*smooth(180,368,y))
  if(y<3||y>414||rand()>density*(1-overlook(x,z))||y>144&&grove(z*.69,x*.58)<.29)continue
  const size=(6+rand()*12)*(1-.4*smooth(203,365,y))
  trees.push([x,z,size])
  if(nearby(x,z,11))solid(x,z,1.23)
 }
 for(let i=4;i<n;i+=3){
  const p=points[i],b=width(p.s)
  for(const sign of [-1,1]){
   if(i<38||sign<0&&i<122||i>n-43)continue
   const d=sign*(b+3+rand()*6),x=p.x+d*p.rx,z=p.z+d*p.rz
   const high=smooth(165,335,p.y)
   const exposed=p.s>2240&&p.s<3460&&sign>0||p.s>3500&&p.rx*sign<0
   const density=(.37-.27*high)*(exposed?.12:1)
   if(rand()<density*(1-overlook(x,z))&&!lookout(x,z)&&height(x,z)>1){
    const size=(9+rand()*7)*(1-.34*high)
    if(!clear(x,z)&&!nearby(x,z,2.1)){oaks.push([x,z,size]);solid(x,z,1.36)}
   }
   for(let j=0;j<4;j++){
    const a=sign*(b+3.1+rand()*6.2),X=p.x+p.rx*a+rand()-.5,Z=p.z+p.rz*a+rand()-.5
    const h=.38+rand()*1.14
    if(!clear(X,Z)&&(j===0||sin(i*.088+sign)>.04))shrubs.push([X,ground(X,Z)-.12,Z,h*(exposed?.73:1)])
   }
   if((p.s<1450?sign>0:p.rx*sign>=0)&&i>30&&rand()<.57-.4*high){
    const off=sign*(b+5+rand()*6),X=p.x+p.rx*off,Z=p.z+p.rz*off
    piece(rocks,X,ground(X,Z)-.65,Z,1.4+rand()*2,1.3+rand()*3,2+rand()*2,rand()*6)
    if(clear(X,Z))rocks.pop()
    else solid(X,Z,2.4)
   }
  }
 }
 // Break up the upper meadow, keeping the view across the hairpin open.
 for(let i=0;i<1150;i++){
  const x=rand()*255,z=-487-rand()*160
  if(!lookout(x,z)||nearby(x,z,12)||x<160&&x>109&&z< -540||grove(x,z)<.52)continue
  if(x<126&&z> -579&&x>86)continue
  trees.push([x,z,5+rand()*8]);solid(x,z,1.22)
 }
 // Frame the keep with stands on either side of the saddle.
 for(const [cx,cz,count] of [[109,-632,32],[151,-633,17],[95,-604,24],[86,-571,23],[119,-602,9],[177,-623,20]]){
  for(let i=0;i<count;i++){
   const x=cx+rand()*22-11,z=cz+rand()*21-10
   if(nearby(x,z,10))continue
   trees.push([x,z,7+rand()*10])
  }
 }
 for(let i=625;i<794;i++){
  const p=points[i],off=7+rand()*1.4,x=p.x-p.rx*off,z=p.z-p.rz*off
  if(sin(i*.23)+rand()>.32)shrubs.push([x,height(x,z)-.13,z,1.25+rand()*.78])
 }
 const slabs=[]
 for(let i=0;i<39;i++){
  const X=rand()*262,Z=-599-rand()*138
  for(let j=0;j<7;j++){
   const x=X+rand()*21,z=Z+rand()*10+.4*(x-X)
   if(nearby(x,z,9)||hypot(x-135,z+658)<11)continue
   piece(slabs,x,height(x,z)-1,z,3+rand()*4,1.4+rand()*3,2+rand()*2,-.4+rand()*.45,.28)
  }
 }
 const cliff=new T.InstancedMesh(new T.IcosahedronGeometry(1,tier?1:0),new T.MeshLambertMaterial({map:art.shale.map,color:0xb1aa98,emissive:0x252327}),slabs.length)
 slabs.forEach((v,i)=>cliff.setMatrixAt(i,v));scene.add(cliff)
 // Roofless keep with narrow lights, a collapsed corner and a short curtain wall.
 const ruin=[],base=height(135,-658)
 for(let face=0;face<4;face++){
  const a=face*Math.PI/2+.24
  function block(u,y,w,h,d=1.3,v=4.5){
   piece(ruin,135+u*cos(a)+v*sin(a),base+y,-658-u*sin(a)+v*cos(a),w,h,d,a)
  }
  block(0,.5,10,7,1.6)
  block(0,5.6,9.95,3.2)
  for(let i=-5;i<5;i++){
   const h=7.6-((face===0&&i>0)||(face===1&&i<0)?abs(i)*.97:0)-rand()*.77
   const gap=(i===-2||i===2)?2.4:0
   if(gap)block(i+.5,8.4,.48,2.4)
   block(i+.5,7.2+(h+gap)/2,1.012,h-gap)
   if(i%2===0&&h>6.8)block(i+.5,7.62+h,1.04,.9)
  }
  if(face%2===0)for(let i=0;i<9;i++){
   const u=i*2+6
   const ground=height(135+u*cos(a)+4.5*sin(a),-658-u*sin(a)+4.5*cos(a))-base
   const h=3+rand()*2-i*.22
   block(u,ground+h/2-2,2.06,h+4)
  }
 }
 // World-scale masonry keeps the courses continuous across broken sections.
 const positions=[],keepUV=[],box=new T.BoxGeometry().toNonIndexed(),v=new T.Vector3()
 for(const transform of ruin){
  const n=new T.Vector3()
  for(let i=0;i<box.attributes.position.count;i++){
   v.fromBufferAttribute(box.attributes.position,i).applyMatrix4(transform)
   n.fromBufferAttribute(box.attributes.normal,i).transformDirection(transform)
   positions.push(v.x,v.y,v.z)
   keepUV.push((abs(n.x)>.7?v.z:v.x)/7,(abs(n.y)>.7?v.z:v.y)/7)
  }
 }
 box.dispose()
 const keep=new T.BufferGeometry()
 keep.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 keep.setAttribute('uv',new T.Float32BufferAttribute(keepUV,2))
 add(keep,new T.MeshStandardMaterial({...art.masonry,color:0xb8ab96}))
 // The road-side seedlings stop at the retaining wall. Plant the spit
 // behind it separately, keeping sightlines to the moorings open.
 for(const pos of [[-16,29,12],[12,35,13],[-5,42,10],[21,18,14],[26,28,12]])oaks.push(pos)
 for(let i=0;i<320;i++){
  const x=rand()*88-22,z=35+rand()*138
  if(height(x,z)<.63||x>35&&z<60||sin(z*.093)+cos(x*.147)+.57*rand()<-.25)continue
  trees.push([x,z,4.8+rand()*11])
 }
 for(let i=0;i<178;i++){
  const x=i<116?rand()*48-19:15+rand()*10,z=i<116?31+rand()*9:8+rand()*25
  const y=height(x,z)
  if(y<.3)continue
  if(i%8===0)piece(rocks,x,y-.63,z,1.33+rand(),1.1+rand(),.74+rand(),rand()*6)
  else shrubs.push([x,y-.16,z,.57+rand()*1.28])
 }
 const loose=stoneKit(art,false)
 const rockMesh=batch(rocks,loose.geometry,loose.material)
 rockMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const lastRocks=new T.Vector3(Infinity,0,Infinity)
 function scenery(p){
  if(p.distanceToSquared(lastRocks)<36)return
  lastRocks.copy(p)
  const limit=[305,410,580][tier]
  // The full road stays visible from the summit. Only its faraway
  // longitudinal samples are decimated, with shared strip boundaries.
  const index=roadSurface.index
  let size=0
  for(let i=0;i<n;){
   const q=points[i],dist=(q.x-p.x)**2+(q.z-p.z)**2
   const stride=dist<(limit*.68)**2?1:dist<limit**2?2:4
   const j=min(n,i+stride)
   for(let c=0;c<4;c++){
    const a=5*i+c,b=5*j+c
    index.array[size++]=a;index.array[size++]=a+1;index.array[size++]=b
    index.array[size++]=b;index.array[size++]=a+1;index.array[size++]=b+1
   }
   i=j
  }
  roadSurface.setDrawRange(0,size)
  index.clearUpdateRanges();index.addUpdateRange(0,size);index.needsUpdate=true
  for(const mesh of roadsideMeshes)mesh.visible=mesh.geometry.boundingSphere.distanceToPoint(p)<limit
  let wallCount=0
  for(const m of walls){
   const a=m.elements
   if((a[12]-p.x)**2+(a[14]-p.z)**2<(limit+85)**2)wallMesh.setMatrixAt(wallCount++,m)
  }
  wallMesh.count=wallCount
  wallMesh.instanceMatrix.clearUpdateRanges()
  if(wallCount)wallMesh.instanceMatrix.addUpdateRange(0,wallCount*16)
  wallMesh.instanceMatrix.needsUpdate=!!wallCount
  wallMesh.computeBoundingSphere()
  for(const {mesh,high} of details)mesh.visible=high?(p.x-topX)**2+(p.z-topZ+19)**2<190**2:p.x*p.x+p.z*p.z<190**2
  const range=[148,196,265][tier]
  let count=0
  for(const m of rocks){
   const a=m.elements
   const d=(a[12]-p.x)**2+(a[14]-p.z)**2
   if(d>=range*range)continue
   dummy.matrix.copy(m)
   if(d>(range-44)**2)dummy.matrix.elements[13]-=smooth(range-44,range,Math.sqrt(d))*4.5
   rockMesh.setMatrixAt(count++,dummy.matrix)
  }
  rockMesh.count=count
  rockMesh.instanceMatrix.needsUpdate=true
  rockMesh.computeBoundingSphere()
 }
 const heath=moor(scene,art,ground,tier,clear,solid,field)
 const oakUpdate=await laneOaks(scene,art,bark,oaks,tier,ground)
 const forest=woodland(scene,trees,bark,points,ground,shrubs,nearby,null,art)
 for(const [x,z,h] of trees)field.tree(x,z,h,h*.255)
 for(const [x,z,h] of oaks)field.tree(x,z,h,h*.315)
 for(const [x,,z,h] of shrubs)field.plant(x,z,h*.78)
 for(const list of [rocks,slabs])for(const m of list){
  const a=m.elements
  field.rock(a[12],a[13],a[14],hypot(a[0],a[2]),a[5],hypot(a[8],a[10]),Math.atan2(-a[2],a[0]))
 }
 const probe=reflectPass(tier,scene.background,art.crown),footprint={value:new T.Matrix4().makeTranslation(0,-100,0)}
 function bindCar(car,model,paint){
  model.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.renderOrder=-4})
  footprint.value=car.matrixWorld
  probe.apply(model,paint)
 }
 const atlas=lightMap(field,ground,sunDirection,art,probe.capture)
 const grassUpdate=verge(scene,art.breeze,tier,points,width,ground,nearby,clear,atlas.image.data)
 for(const [material,kind] of [[turf,'grass'],[road,'tarmac'],[line,'line']])
  lightSurface(material,atlas,tier,scene.userData.light==='mist',kind,art,footprint)
 // Align the centre in the shadow camera's plane. Rounding world XYZ
 // moved the shadow grid by a fraction of a texel on every metre crossed.
 const across=new T.Vector3().crossVectors(sun.up,sunDirection).normalize()
 const vertical=new T.Vector3().crossVectors(sunDirection,across)
 const texel=2*sun.shadow.camera.right/sun.shadow.mapSize.x
 const snap=d=>Math.round(d/texel)*texel-d
 const frustum=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere()
 function visible(x,y,z,r){
  sphere.center.set(x,y,z);sphere.radius=r;return frustum.intersectsSphere(sphere)
 }
 function update(p,t){
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  sun.target.position.copy(p).addScaledVector(across,snap(across.dot(p))).addScaledVector(vertical,snap(vertical.dot(p)))
  sun.position.copy(sunDirection).multiplyScalar(155).add(sun.target.position)
  art.breeze.value=clock.value=t
  ground.update(camera.position,frustum);ridgeUpdate(frustum);heath(camera,visible)
  scenery(p);visit(p);panorama(p);oakUpdate(p);grassUpdate(camera,visible);forest(p,tier===2,visible,camera,tier)
 }
 return {obstacles,blocked,move,update,points,width,markers,bindCar}
}
