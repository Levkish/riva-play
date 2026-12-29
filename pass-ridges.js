import * as T from 'three'
import {overlook} from './pass/massif.js'
import {reflectRange} from './pass/loch.js'
import {coverAt} from './pass/irradiance.js'
import {ravines} from './pass/ravines.js'
const {sin,cos,abs,max}=Math
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)

// Static relief. Sample the same continuous field at the seam of the range.
function noise(x,z){
 const i=Math.floor(x),j=Math.floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j)
 function hash(a,b){
  const n=sin(a*127.1+b*311.7)*43758.5453
  return n-Math.floor(n)
 }
 return T.MathUtils.lerp(T.MathUtils.lerp(hash(i,j),hash(i+1,j),u),
                         T.MathUtils.lerp(hash(i,j+1),hash(i+1,j+1),u),v)
}

export function grove(x,z){
 return smooth(.33,.68,noise(x/43,z/49)+.31*noise(z/16,x/13)-.15)
}

// Sample the actual triangles' height field along the solar vector at load.
// The radial grid wraps in azimuth, so the two ends of the skyline agree.
function mountainSun(pos,cols,rows,light,horizon){
 const stride=cols+1,scale=cols/(2*Math.PI),steps=rows/horizon.depth
 const {x:ox,z:oz,inner}=horizon
 const h=pos.array
 function height(x,z){
  const v=(Math.sqrt(x*x+z*z)-inner)*steps
  if(v<0||v>=rows)return -18
  const phi=Math.atan2(x,z)*scale,u=phi<0?phi+cols:phi
  const i=Math.floor(u),j=Math.floor(v),k=3*(i+j*stride)+1
  const a=u-i,b=v-j
  const n=k+3*stride
  return (h[k]*(1-a)+h[k+3]*a)*(1-b)+(h[n]*(1-a)+h[n+3]*a)*b
 }
 return (x,y,z)=>{
  x-=ox;z-=oz
  let lit=1
  for(let d=38;d<1670;d=d*1.14+20){
   const delta=y+light.y*d-height(x+light.x*d,z+light.z*d)
   lit=Math.min(lit,smooth(-13-d*.018,11+d*.025,delta))
   if(lit===0)break
  }
  return lit
 }
}

export async function ridges(scene,light,art,tier,water,nearby,ground,field){
 const horizon={x:600,z:-600,inner:1030,depth:1450,radius:1800,ceiling:820}
 const map=art.shale.map
 const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true})
 const cols=tier?576:376,rows=tier?60:38
 const range=new T.PlaneGeometry(1,1,cols,rows),pos=range.attributes.position
 const rgb=[],normalDir=new T.Vector3(),color=new T.Color()
 const stone=new T.Color(0x817e78),grass=new T.Color(0x777e47),pine=new T.Color(0x233d32)
 const conditions=scene.userData.light
 const warm=new T.Color(0xffbf93),cool=new T.Color(0xa2b9ec),skyTint=new T.Color()
 for(let i=0;i<=cols;i++){
  const a=i/cols*Math.PI*2
  for(let j=0;j<=rows;j++){
   const k=j*(cols+1)+i,r=horizon.inner+j/rows*horizon.depth
   const x=r*sin(a),z=r*cos(a)
   const u=x+116*noise(z/205,x/315),v=z+122*noise(x/324,z/190)
   // Divide the range into unequal ridges with eroded lateral spurs.
   const cross=x*cos(.64)+z*sin(.64)+noise(u/318,v/241)*124
   const gully=Math.abs(noise(cross/126,r/451)*2-1)
   const scree=noise((cross+28*noise(v/96,u/120))/54,r/130)
   const ravine=(.41-gully)*68+30*(scree-.53)
   const crest=1930+198*sin(5*a)+127*cos(9*a)+101*(noise(u/313,v/252)-.5)
   const spine=1-Math.hypot(r-crest,49)/865
   const shoulder=1-Math.hypot(r-1360-138*cos(7*a)-47*sin(11*a),38)/420
   let folds=0
   for(const size of [415,195,95,45,24]){
    folds+=(.53-Math.hypot(2*noise(u/size,v/size)-1,.13))*size*.61
   }
   const peak=226+332*noise(u/449,v/475)+folds+ravine+52*noise(u/164,v/179)+58*sin(3*a+.4)
   const h=-18+smooth(0,.26,j/rows)*max(0,peak*spine,shoulder*(163+folds*.6+ravine*.67+110*noise(v/245,u/227)))
   pos.setXYZ(k,horizon.x+x,h,horizon.z+z)
   range.attributes.uv.setXY(k,i/cols*205,(r*.43+h*1.24)/89)
  }
 }
 range.computeVertexNormals()
 const normals=range.attributes.normal
 for(let j=0;j<=rows;j++){
  const a=j*(cols+1),b=a+cols
  normalDir.fromBufferAttribute(normals,a).add(new T.Vector3().fromBufferAttribute(normals,b)).normalize()
  for(const k of [a,b])normals.setXYZ(k,normalDir.x,normalDir.y,normalDir.z)
 }
 const {texels,w,h}=ravines(pos.array,cols,rows,light,horizon)
 const relief=new T.DataTexture(texels,w,h,T.RGFormat)
 relief.wrapS=T.RepeatWrapping
 relief.generateMipmaps=true
 relief.minFilter=T.LinearMipmapLinearFilter;relief.magFilter=T.LinearFilter;relief.needsUpdate=true
 const ridge=new T.Float32BufferAttribute(new Float32Array(pos.count*3),3)
 range.setAttribute('ridge',ridge)
 material.onBeforeCompile=shader=>{
  shader.uniforms.relief={value:relief}
  shader.vertexShader='attribute vec3 ridge;varying vec3 fold;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nfold=ridge;')
  shader.fragmentShader='uniform sampler2D relief;varying vec3 fold;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`
    vec3 detail=texture2D(map,vMapUv).rgb;
    vec2 facets=texture2D(relief,fold.xy).rg;
    vec3 tone=mix(vec3(.84,.99,.73),vec3(.91,.945,1.08),facets.y);
    diffuseColor.rgb*=clamp(.24+detail*3.94,.39,1.91);
    diffuseColor.rgb*=mix(vec3(1.),tone*(1.992*facets.r),fold.z);
   `)
 }
 const litAt=mountainSun(pos,cols,rows,light,horizon)
 const shadow=new T.Color(0x93afdf),sunlit=new T.Color(0xffeed9)
 for(let k=0;k<pos.count;k++){
  normalDir.fromBufferAttribute(range.attributes.normal,k)
  if(normalDir.y<0)normalDir.negate()
  const x=pos.getX(k),z=pos.getZ(k),y=pos.getY(k)
  const m=noise(x/46,z/51),slope=1-normalDir.y
  const forest=(1-smooth(153,266,y))*(grove(x,z)*.52+noise(x/150,z/120)*.68)
  color.copy(grass).lerp(pine,smooth(.21,.76,forest))
  color.lerp(stone,smooth(.17,.48,slope*.88+y*.00081+m*.23-.18)*(1-.7*forest))
  const sunVisible=conditions==='mist'?1:litAt(x,y,z)
  const lit=max(0,normalDir.dot(light))*sunVisible
  const reliefGain=(conditions==='mist'?.31:.58+sunVisible*.36)*smooth(16,202,y)
  ridge.setXYZ(k,((k%(cols+1))*4+.5)/w,(Math.floor(k/(cols+1))*4+.5)/h,reliefGain)
  const ambient=.42+.17*normalDir.y
  const irradiance=conditions==='mist'?.66+lit*.37:ambient+lit*1.67
  color.multiplyScalar((1-.36*forest)*irradiance*(.67+m*.65))
  if(conditions==='sunset')color.multiply(skyTint.copy(cool).lerp(warm,smooth(.01,.34,lit)))
  else if(conditions!=='mist')color.multiply(skyTint.copy(shadow).lerp(sunlit,smooth(.02,.58,lit)))
  rgb.push(color.r,color.g,color.b)
 }
 range.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 reflectRange(water,range,cols,rows,conditions,horizon)
 // Shoreline strips can run behind the player and continue several
 // kilometres ahead. Keep the vertex data shared, cull per strip.
 const scenery=[]
 function visiblePart(mesh,box){
  mesh.renderOrder=mesh.isInstancedMesh?3:2
  mesh.frustumCulled=false
  scene.add(mesh);scenery.push({mesh,box})
 }
 function strips(source,cols,rows,parts){
  const pos=source.attributes.position
  for(let sector=0;sector<parts;sector++){
   const g=new T.BufferGeometry(),indices=[],bounds=new T.Box3()
   for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr)
   for(let j=0;j<rows;j++){
    const first=(j*cols+sector*cols/parts)*6
    for(let i=first;i<first+6*cols/parts;i++){
     const id=source.index.getX(i)
     indices.push(id)
     bounds.expandByPoint(normalDir.fromBufferAttribute(pos,id))
    }
   }
   g.setIndex(indices)
   g.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
   visiblePart(new T.Mesh(g,material),bounds)
  }
 }
 strips(range,cols,rows,8)

 let seed=827
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const matrix=new T.Object3D(),tint=new T.Color()
 const leaves=await new T.TextureLoader().loadAsync('./summer/oak-1.webp')
 leaves.colorSpace=T.SRGBColorSpace
 const stands=new Map()
 function tree(x,y,z,w,h,color,exposure=1){
  const angle=Math.atan2(horizon.x-x,horizon.z-z)
  const id=Math.floor(x/720)*100+Math.floor(z/720)
  if(!stands.has(id))stands.set(id,[])
  const bucket=stands.get(id)
  matrix.position.set(x,y+h*.294,z)
  matrix.rotation.y=angle+(rand()-.5)*1.1
  matrix.scale.set(w*.76,h*.76,1);matrix.updateMatrix()
  matrix.matrix.toArray(bucket,bucket.length)
  tint.setHex(color).multiplyScalar(exposure*(.64+.6*rand())).toArray(bucket,bucket.length)
 }
 // Scatter within triangles so trunks follow steep gullies without tracing the grid.
 const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),site=new T.Vector3()
 for(let k=0;k<range.index.count;k+=3){
  A.fromBufferAttribute(pos,range.index.getX(k))
  if(A.y<0||A.y>230||Math.hypot(A.x-horizon.x,A.z-horizon.z)>1570)continue
  B.fromBufferAttribute(pos,range.index.getX(k+1)).sub(A)
  C.fromBufferAttribute(pos,range.index.getX(k+2)).sub(A)
  for(let i=0;i<(tier?2:4);i++){
   const u=Math.sqrt(rand()),v=rand()
   site.copy(A).addScaledVector(B,u*v).addScaledVector(C,u*(1-v))
   const {x,y,z}=site
   const shade=grove(x,z)
   if(y<3||y>150+rand()*54||shade<.3||rand()>shade)continue
   const size=(5+rand()*9)*(.78+shade*.34)
   const lit=conditions==='mist'?.57:litAt(x,y+size*.45,z)
   tree(x,y,z,size*1.22,size,0x82936d,.37+.6*lit)
  }
 }
 const stones=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshLambertMaterial(),600)
 stones.count=0;scene.add(stones)
 function instance(mesh,x,y,z,w,h,color){
  if(mesh.count>=mesh.instanceMatrix.count)return
  matrix.position.set(x,y,z);matrix.rotation.y=rand()*6.28
  matrix.scale.set(w,h,w*.85);matrix.updateMatrix()
  mesh.setMatrixAt(mesh.count,matrix.matrix)
  mesh.setColorAt(mesh.count++,tint.setHex(color).multiplyScalar(.64+.6*rand()))
 }
 const earth=new T.Color(),normal=new T.Vector3(),crag=new T.Color(0x88796b)
 for(let layer=0;layer<2;layer++){
  const cols=layer?240:380,rows=layer?17:28
  const g=new T.PlaneGeometry(1,1,cols,rows),p=g.attributes.position
  const colors=[]
  g.setAttribute('ridge',new T.Float32BufferAttribute(new Float32Array(p.count*3),3))
  for(let i=0;i<=cols;i++){
   const z=-2130+3180*i/cols
   const coast=415+72*sin(z*.014)+39*sin(z*.036+.8)+14*cos(z*.083)+6*sin(z*.21)
   const start=layer?580+60*sin(z*.019):coast
   for(let j=0;j<=rows;j++){
    const k=j*(cols+1)+i,f=j/rows,d=310*f**1.46,x=-start-d
    const q=z+layer*431+d*.39
    const folds=sin(.022*q)+.48*cos(.051*q+d*.019)+.22*sin(q*.138)
    const peak=(layer?63:25)+11*cos(q*.011)+8*folds
    const h=-5+smooth(0,.08,Math.min(i/cols,1-i/cols))*(2+smooth(0,20,d)*5+max(8,peak)*sin(Math.PI*f)**1.55+rand()*2.2)
    p.setXYZ(k,x,h,z)
    g.attributes.uv.setXY(k,z/53,(d+h)/51)
    if(!layer&&j===1&&rand()<.35+.32*sin(z*.049))instance(stones,x+rand()*3,.02,z,1+rand()*2.9,.45+rand()*1.27,0x423e34)
    if(h>1&&h<48&&j<21&&(!layer||j%3===0)&&cos(q*.058)+sin(x*.081)+rand()*1.7>.05){
     for(let m=0;m<2;m++){
      const size=7+rand()*8
      tree(x+rand()*6-3,h,z+rand()*8-4,size*1.1,size,rand()<.7?0x93a482:0xaeb779)
     }
    }
   }
  }
  g.computeVertexNormals()
  for(let i=0;i<p.count;i++){
   normal.fromBufferAttribute(g.attributes.normal,i)
   if(normal.y<0)normal.negate()
   const y=p.getY(i)
   earth.setHex(layer?0x6a7046:0x62723f)
   earth.lerp(crag,Math.max(1-smooth(1,5,y),smooth(.1,.49,1-normal.y+y*.002)))
   earth.multiplyScalar((.35+max(0,normal.dot(light))*1.36)*(.72+rand()*.45))
   colors.push(earth.r,earth.g,earth.b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  strips(g,cols,rows,5)
 }
 // Distant stands above the playable valley share the shoreline tree atlas.
 for(let i=0;i<(tier?44000:31000);i++){
  const x=-31+rand()*1440,z=160-rand()*1790
  if(Math.hypot(x-135,z+658)<39||rand()>.93*grove(x,z)||nearby(x,z,54))continue
  const y=ground(x,z)
  if(y<3||rand()<max(overlook(x,z),smooth(203,385,y)))continue
  const size=6+rand()*11
  field.tree(x,z,size*.68,size*.2)
  tree(x,y,z,size*(.68+rand()*.45),size,rand()<.72?0x718264:0x9b994e)
 }
 // Wind-pruned birch pockets extend up the sheltered gullies, leaving
 // the exposed crests, the hairpin sight lines and the camps clear.
 for(let i=0;i<560;i++){
  const cx=620+rand()*805,cz=-1080+rand()*840
  const site=ground(cx,cz)
  if(site<245||site>450||coverAt(cx,cz)>.51||nearby(cx,cz,38))continue
  const angle=rand()*.78,scale=(.74+rand()*.6)*(1-.32*smooth(355,455,site))
  for(let j=0;j<(tier?22:16);j++){
   const off=rand()*65-32
   const x=cx+off*angle+rand()*22-11,z=cz+off
   if(nearby(x,z,38)||overlook(x,z)>.14||coverAt(x,z)>.67)continue
   const y=ground(x,z),slope=abs(ground(x+2,z)-ground(x-2,z))
   if(y<234||y>465||slope>2.65)continue
   const size=(5.5+rand()*7)*scale
   field.tree(x,z,size*.67,size*.24)
   tree(x,y,z,size*(.83+rand()*.36),size,rand()<.72?0x799472:0x9ca669)
  }
 }
 const plane=new T.PlaneGeometry(1,1)
 const foliage=new T.MeshBasicMaterial({map:leaves,alphaTest:.29,side:T.DoubleSide})
 foliage.onBeforeCompile=shader=>{
  // The climb passes both sides of the same stand. Turn the distant oak
  // cards towards the eye on the horizontal plane so they never go edge-on.
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
   vec3 base=instanceMatrix[3].xyz;
   vec2 crossView=vec2(cameraPosition.z-base.z,base.x-cameraPosition.x);
   crossView*=inversesqrt(max(1.,dot(crossView,crossView)));
   vec2 axis=instanceMatrix[0].xz;
   // oak-1 is a 2 by 2 atlas. One trunk per ground sample, with a
   // stable variation from the planted rotation and a small mip inset.
   vMapUv=(vMapUv*.986+.007+step(vec2(0.),axis))*.5;
   float spread=length(axis);
   vec2 offset=crossView*spread*transformed.x;
   vec4 mvPosition=modelViewMatrix*vec4(base+vec3(offset.x,transformed.y*instanceMatrix[1].y,offset.y),1.);
   gl_Position=projectionMatrix*mvPosition;
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec4 leaf=texture2D(map,vMapUv);
   float crown=smoothstep(.22,.97,fract(vMapUv.y*2.));
   diffuseColor.rgb=(diffuseColor.rgb*leaf.rgb*1.33+vec3(.015,.023,.015))*(.54+.8*crown);
   diffuseColor.a*=leaf.a;
  `)
 }
 for(const bucket of stands.values()){
  if(!bucket.length)continue
  const mesh=new T.InstancedMesh(plane,foliage,bucket.length/19)
  for(let i=0;i<mesh.count;i++){
   mesh.setMatrixAt(i,matrix.matrix.fromArray(bucket,i*19))
   mesh.setColorAt(i,tint.fromArray(bucket,i*19+16))
  }
  mesh.computeBoundingBox()
  mesh.boundingBox.expandByVector(new T.Vector3(13,0,13))
  visiblePart(mesh,mesh.boundingBox)
 }
 return frustum=>{
  for(const {mesh,box} of scenery)mesh.visible=frustum.intersectsBox(box)
 }
}
