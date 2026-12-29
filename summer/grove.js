import {LENGTH,SECTORS} from './route.js'
import {sun} from './daylight.js'
import {orientCard,treeLevels} from './canopy.js'
import {sward} from './sward.js'
import {applyGround} from './ground.js'
import {pastures} from './pastures.js'
import * as T from 'three'
const V=T.Vector3,TAU=Math.PI*2
const {cos,sin}=Math

function geometry(){
 const pos=[],uv=[],colors=[],idx=[]
 let ring,level=0
 function vertex(p,u,v,c){pos.push(p.x,p.y,p.z);uv.push(u,v);colors.push(c,c,c)}
 function branch(a,b,r,s,n=5){
  // Weld consecutive trunk sections and keep bark UVs continuous.
  if(n>=8){
   const count=10
   function section(p,radius){
    const first=pos.length/3
    for(let i=0;i<=count;i++){
     const a=TAU*i/count
     const flare=Math.max(0,1-p.y*12)
     const r=radius*(1+.055*sin(3*a+level)+.28*flare*cos(5*a))
     vertex(p.clone().add(new V(r*cos(a),0,r*sin(a))),i/count,level,.41+.57*Math.min(1,p.y*7))
     if(ring!==undefined&&i<count)idx.push(ring+i,first+i,ring+i+1,ring+i+1,first+i,first+i+1)
    }
    ring=first
   }
   if(ring===undefined)section(a,r)
   level+=a.distanceTo(b)*6
   section(b,s)
   return
  }
  const axis=b.clone().sub(a).normalize()
  // Sink each fork slightly into its parent to close gaps at acute angles.
  a=a.clone().addScaledVector(axis,-r*.55)
  b=b.clone().addScaledVector(axis,s*.45)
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
  const k=pos.length/3,w=new V(-sin(angle),0,cos(angle)).multiplyScalar(size*.52)
  w.applyAxisAngle(new V(cos(angle)*cos(lift),sin(lift),sin(angle)*cos(lift)),.86*sin(k*.73+angle))
  const tip=p.clone().add(new V(cos(angle)*cos(lift),sin(lift),sin(angle)*cos(lift)).multiplyScalar(size))
  const mid=p.clone().lerp(tip,.51)
  const curl=w.clone().applyAxisAngle(tip.clone().sub(p).normalize(),.35*cos(k*1.72+angle))
  tip.addScaledVector(w,.22*sin(k*.81))
  mid.y+=size*(.042+.045*sin(angle*13.))
  const foot=w.clone().multiplyScalar(.39)
  vertex(p.clone().sub(foot),.305,0,tint*.56);vertex(p.clone().add(foot),.695,0,tint*.56)
  vertex(mid.clone().sub(w),0,.5,tint*.78);vertex(mid.clone().add(w),1,.5,tint*.78)
  vertex(tip.clone().sub(curl),0,1,tint);vertex(tip.clone().add(curl),1,1,tint)
  idx.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4,k+4,k+3,k+5)
 }
 function build(){
  const g=new T.BufferGeometry()
  for(const [name,arr,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])g.setAttribute(name,new T.Float32BufferAttribute(arr,n))
  g.setIndex(idx);g.computeVertexNormals();return g
 }
 return {branch,fan,build}
}


import {point} from './road.js'
// Seed at the start of planting, independent of geometry generation.
let seed=348604048
export const rand=()=> (seed=seed*16807%2147483647)/2147483647
export function oak(variant){
 const wood=geometry(),leaf=geometry()
 // Separate random stream so baking any one silhouette gives the same tree.
 let state=1727+variant*104729
 const rng=()=> (state=state*16807%2147483647)/2147483647
 const span=[.37,.28,.21,.39,.33][variant],fork=[.21,.29,.36,.25,.32][variant]
 const offset=(p,a,r,h)=>p.clone().add(new V(cos(a)*r,h,sin(a)*r))
 let base=new V(),a=variant
 for(let i=0;i<13;i++){
  const t=i/12,y=fork+(.86-fork)*t
  const p=new V(.039*sin(y*8+variant)+.038*t*cos(variant*5),y,.033*cos(y*7+variant))
  if(i===0){
   const foot=base.clone().lerp(p,.24)
   for(let j=0;j<5;j++){
    const bearing=j*TAU/5+variant
    wood.branch(foot,offset(base,bearing,.048+.014*sin(j+variant),.006),.012,.003,5)
   }
   wood.branch(base,foot,.034,.023,10)
   wood.branch(foot,p,.023,.019,10)
  }else wood.branch(base,p,.019-.016*(i-1)/12,.019-.016*t,10)
  base=p
  a+=2.4+(rng()-.5)*.8
  const length=span*(.77+.34*rng())*Math.sqrt(1-.91*t*t)
  const joint=offset(p,a,length*.37,.005+.11*rng())
  const radius=.013-.009*t
  const crook=offset(p.clone().lerp(joint,.46),a+1.57,.013*sin(i*7+variant),-.009)
  wood.branch(p,crook,radius,radius*.91,6)
  wood.branch(crook,joint,radius*.92,radius*.73,5)
  if(i<8){
   const side=a+1.3*cos(i+variant)
   const twig=offset(crook,side,.056,.042)
   wood.branch(crook,twig,radius*.37,.0014,4)
   leaf.fan(twig,side,.09,.19+.42*sin(a),.75)
  }
  for(const sign of [-1,1]){
   const b=a+sign*(.26+.48*rng())
   const elbow=offset(joint,b,length*.31,-.034+rng()*.16)
   wood.branch(joint,elbow,radius*.72,radius*.38,5)
   for(let j=0;j<3;j++){
    const c=b+(j-1)*.86+.33*rng()
    const tip=offset(elbow,c,length*(.2+.22*rng()),(rng()-.23)*.115)
    wood.branch(elbow,tip,radius*.39,.0009,3)
    const size=(.124+.093*rng())*(1-.25*t)
    const tint=.61+.42*t+.27*rng()
    leaf.fan(tip,c,size,-.54+.98*rng(),tint)
    leaf.fan(tip,c+sign*(.65+rng()),size*.98,.48+.83*rng(),tint)
    leaf.fan(elbow,c-sign*.59,size*(.71+.25*rng()),-.33+1.65*rng(),tint*.81)
    if(j===1){
     const reach=offset(tip,c+.67,length*.17,-.017)
     wood.branch(tip,reach,.0015,.0006,3)
     leaf.fan(reach,c+.67,size*.62,-.69+.38*cos(b),tint*.92)
    }
   }
  }
 }
 return [wood.build(),leaf.build()]
}
export function batch(scene,g,m,list,cast=true){
 const o=new T.InstancedMesh(g,m,list.length),tmp=new T.Object3D()
 list.forEach(({p,h,w=h,a=0,t=0,c=0xffffff},i)=>{
  tmp.position.copy(p);tmp.rotation.set(t,a,t*.4,'YXZ');tmp.scale.set(w,h,w);tmp.updateMatrix()
  o.setMatrixAt(i,tmp.matrix);o.setColorAt(i,new T.Color(c))
 })
 o.renderOrder=m.isMeshBasicMaterial?4:m.alphaTest?3:1
 o.castShadow=cast;o.receiveShadow=true;scene.add(o);return o
}
export async function grove(scene,art,field,ultra,eco){
 const [bark,normalMap]=await Promise.all(['diff','nor_gl'].map(n=>new T.TextureLoader().loadAsync('nature/bark_willow_02_'+n+'_1k.jpg')))
 normalMap.wrapS=normalMap.wrapT=T.RepeatWrapping
 bark.colorSpace=T.SRGBColorSpace;bark.wrapS=bark.wrapT=T.RepeatWrapping
 const {wood,leaves,windy}=treeMaterials(art,bark,normalMap)
 const types=Array.from({length:5},(_,i)=>oak(i))
 const trees=types.map(()=>[]),far=[],hedge=[],young=[],roots=[]
 function plant(s,x,h){
  if(x>0&&x<20&&s>89&&s<109)x+=14
  const row={p:point(s,x,-.16),h,w:h*(.69+rand()*.53),a:rand()*TAU,t:.11*(rand()-.5),c:[0xfff8d3,0xb5cdb5,0xe9d8aa,0xb6c4be,0xd8efa8][Math.floor(rand()*5)]}
  if(Math.abs(x)>39)far.push(row)
  else{
   trees[Math.floor(rand()*5)].push(row)
   roots.push({p:point(s,x,.012),w:h*.81,h:1,a:row.a})
  }
 }
 for(const side of [-1,1]){
  for(let s=0;s<250;s+=4+rand()*6){
   if(side===-1&&s>64&&s<142)continue
   if((s<55||s>174)&&rand()<.52)continue
   plant(s,side*(5.6+rand()*3.2),10+rand()*8)
   for(let j=0;j<3;j++)plant(s+rand()*6,side*(11+rand()*19),7+rand()*11)
  }
  for(let i=0;i<70;i++){
   const s=rand()*250
   if(side===1||s<65||s>139)young.push({p:point(s,side*(5+rand()*8),-.08),h:2+rand()*5,a:rand()*6,t:.08*rand()})
  }
  for(let s=0;s<250;s+=.7+rand()*.43){
   if((side===1&&s<56)||(side===-1&&s>130&&s<194))continue
   if(Math.sin(s*.42+side)<-.81)continue;const h=.89+.31*sin(s*.27)+rand()*.55
   hedge.push({p:point(s,side*(4.97+rand()*.45),-.09),h,w:h*1.12,a:rand()*6,c:rand()<.5?0xbaa96c:0x95a586})
  }
  for(let i=0;i<3500;i++){
   const s=rand()*604-182,x=side*(42+rand()*306)
   if(sin(x*.07+s*.038)+cos(x*.021-s*.085)>.88){
    const height=5+rand()*10
    plant(s,x,height)
    for(let k=0;k<3;k++)plant(s+rand()*13-5,x+rand()*11-5,height*(.46+.63*rand()))
   }
  }
 }
 for(let i=0;i<80;i++)plant(i%2?-1-rand()*12:LENGTH+1+rand()*12,rand()*36-18,8+rand()*9)
 // Open the left bank at the crest and enclose the downhill bends.
 for(const side of [-1,1]){
  for(let s=250;s<LENGTH;s+=4+rand()*5){
   if(side<0&&s>295&&s<399)continue
   if(s<310&&rand()<.42)continue
   plant(s,side*(5.9+rand()*3.2),9+rand()*8)
   for(let j=0;j<3;j++)plant(s+rand()*6,side*(11+rand()*18),7+rand()*10)
   young.push({p:point(s,side*(5+rand()*7),-.08),h:2+rand()*5,a:rand()*6,t:.08*rand()})
  }
  for(let s=250;s<LENGTH;s+=.72+.48*rand()){
   if((side<0&&s>298&&s<396)||sin(.31*s+side)<-.74)continue
   const h=.91+rand()*.63
   hedge.push({p:point(s,side*(5+rand()*.5),-.09),h,w:h*1.14,a:rand()*6,c:0xa9b379})
  }
  for(let i=0;i<850;i++){
   const s=422+rand()*204,x=side*(43+rand()*233)
   if(sin(x*.07+s*.038)+cos(x*.021-s*.085)>.23)plant(s,x,6+rand()*10)
  }
 }
 plant(88,5.5,16)
 plant(96,6.6,13)
 plant(100,9.3,17)
 plant(99,8.7,12)
 plant(112,6.1,14)
 plant(116,7.5,16)
 for(let i=0;i<22;i++)plant(56+rand()*43,-14-rand()*23,5+rand()*8)
 // Coppice under taller stands, with gaps at the meadow and low banks.
 const coppice=[]
 for(const {p,w} of roots){
  const n=2+Math.floor(rand()*5)
  for(let i=0;i<n;i++){
   const s=-p.z+rand()*5-2.5
   const x=p.x-point(s).x+(rand()-.5)*w
   if(Math.abs(x)<6.1||Math.abs(x)>39)continue
   const h=.53+rand()**2*2.46
   coppice.push({p:point(s,x,-.18),h,w:h*(.83+rand()*.57),a:rand()*6,c:rand()<.4?0xadb386:0xb8ae83})
  }
 }
 // Cluster low flowering stems on the brighter edges of the hedge.
 const flowers=[]
 for(let i=0;i<164*LENGTH/250;i++){
  const s=rand()*LENGTH,x=(rand()<.5?1:-1)*(3.55+rand()*.38)
  for(let k=0;k<8;k++){
   const h=.21+.23*rand()
   flowers.push({p:point(s+rand()*1.3,x+rand()*.23,-.025),h,w:h*.82,a:rand()*6,t:rand()*.22})
  }
 }
 const {banks,mask,occlusion}=pastures(roots,far,rand)
 applyGround(field,art,mask,occlusion,eco)
 const loader=new T.TextureLoader()
 const {distant,card}=await treeCards(loader,types.length)
 const skyline=[...far,...banks].filter(({p})=>Math.hypot(p.x+65,p.z+55)>12&&Math.hypot(p.x-49,p.z+178)>10)
 for(const [i,material] of distant.entries()){
  const rows=skyline.filter((_,k)=>k%5===i)
  // One camera-facing silhouette per remote tree, including cubemap views.
  const skylineMat=orientCard(material.clone())
  batch(scene,card,skylineMat,rows,false)
 }
 // Vary branch angles while retaining a soft irregular edge on the hedge.
 const brush=geometry()
 for(let j=0;j<20;j++){
  const angle=j*2.4,radius=.15+rand()*.21
  brush.fan(new V(cos(angle)*radius,.05+rand()*.3,sin(angle)*radius),angle,.49+rand()*.46,.46+rand()*1.4,.74+rand()*.44)
 }
 const shrub=brush.build()
 if(eco)shrub.setDrawRange(0,108)
 for(let i=-1;i<LENGTH/50+1;i++){
  const group=coppice.filter(o=>Math.floor(-o.p.z/50)===i)
  if(group.length)batch(scene,shrub,leaves,group,false)
 }
 batch(scene,shrub,leaves,hedge,true)
 const updateLevels=treeLevels(scene,trees,types,wood,windy(leaves.clone()),card,distant,batch,eco?38:ultra?67:53)
 const meadow=sward(art.breeze,eco,ultra)
 const groups=[]
 for(let i=0;i<SECTORS;i++){
  const rows=meadow.patch(i),wild=[[],[],[],[]]
  for(let j=0;j<96;j++){
   const s=25*i+rand()*25,x=(rand()<.5?-1:1)*(3.58+rand()**1.65*5.2)
   const h=(.19+rand()*.45)*(.82+.24*sin(s*1.2))
   wild[j%4].push({p:point(s,x,-.04),h:Math.min(.44,h*[.91,.54,1.1,.68][j%4]),a:rand()*6})
  }
  wild[2].push(...flowers.filter((r,k)=>(!eco||k%3===0)&&Math.floor(-r.p.z/25)===i))
  const fine=wild.map((list,j)=>{
   const part=art.sets[j+1][0]
   const visible=eco?list.filter((_,k)=>k%2===0):list
   return batch(scene,part.geometry,part.material,visible,false)
  })
  const grass=batch(scene,meadow.geometry,meadow.material,rows,false)
  const bounds=new T.Box3()
  for(const row of rows)bounds.expandByPoint(row.p)
  groups.push({p:point(i*25+12),fine,grass,bounds,clip:meadow.clip(grass)})
 }
 for(const group of groups){
  group.bush=[]
  if(!eco){
   const id=5,list=young.filter((_,i)=>i%3===0)
   const rows=list.filter(r=>Math.abs(r.p.z-group.p.z)<12.5)
   if(rows.length)for(const {geometry,material} of art.sets[id])group.bush.push(batch(scene,geometry,material,rows))
  }
 }
 const previous=new V(Infinity,0,0)
 return camera=>{
  if(previous.distanceToSquared(camera.position)<.09)return
  previous.copy(camera.position)
  updateLevels(camera.position)
  for(const group of groups){
   const d=camera.position.distanceTo(group.p)
   for(const b of group.bush)b.visible=d<(eco?29:ultra?99:68)
   group.grass.visible=group.bounds.distanceToPoint(camera.position)<meadow.reach+1
   if(group.grass.visible)group.clip(camera.position)
   for(const o of group.fine)o.visible=d<(eco?21:ultra?57:37)
  }
 }
}


export function treeMaterials(art,bark,normalMap){
 const wood=new T.MeshStandardMaterial({map:bark,normalMap,color:0xc2b7a3,side:T.DoubleSide,vertexColors:true})
 const leaves=new T.MeshLambertMaterial({map:art.crown,side:T.DoubleSide,alphaTest:.34,vertexColors:true})
 function windy(m){
  m.onBeforeCompile=sh=>{
   sh.uniforms.clock=art.breeze
   sh.uniforms.sunWS={value:sun}
   sh.vertexShader='uniform float clock;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float phase=1.65*clock+dot(instanceMatrix[3].xz,vec2(.52,.91));
    transformed.x+=uv.y*(.004*sin(phase)+.002*sin(phase*2.16+position.z*18.));
   `)
   // Thin grazing sprays where texture filtering fuses several leaves into a line.
   sh.fragmentShader='uniform vec3 sunWS;\n'+sh.fragmentShader.replace('#include <alphatest_fragment>',`
    float facing=abs(dot(normalize(vNormal),normalize(vViewPosition)));
    diffuseColor.a*=mix(.24,1.,smoothstep(.015,.23,facing));
    #include <alphatest_fragment>
   `).replace('#include <normal_fragment_begin>',`
    #include <normal_fragment_begin>
    normal=normalize(normal*.39+viewMatrix[1].xyz*.69);
   `).replace('#include <opaque_fragment>',`
    outgoingLight+=diffuseColor.rgb*vec3(.135,.16,.14);
    float backlight=max(0.,dot(normalize(vViewPosition),mat3(viewMatrix)*(-sunWS)));
    outgoingLight+=(reflectedLight.directDiffuse+.09*diffuseColor.rgb)*vec3(1.45,1.34,.53)*backlight*backlight;
    #include <opaque_fragment>
   `)
  }
  return m
 }
 windy(leaves)
 return {wood,leaves,windy}
}

export async function treeCards(loader,count){
 const distant=await Promise.all(Array.from({length:count},async(_,i)=>{
  const map=await loader.loadAsync('summer/oak-'+i+'.webp')
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshBasicMaterial({map,alphaTest:.27,side:T.DoubleSide})
 }))
 // Avoid shading the transparent margins in every forest and reflection.
 const card=new T.PlaneGeometry(1.24,1.28).translate(0,.62,0)
 const uv=card.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)*1.24+.11)/1.46,(uv.getY(i)*1.28+.07)/1.46)
 return {distant,card}
}
