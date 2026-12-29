import * as T from 'three'
import {point} from './road.js'

// Keep the meadow seed independent of the trees, flower beds and quality level.
export function sward(clock,eco,ultra,distanceLimit){
 let seed=97631
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const pos=[],uv=[],colors=[],indices=[]
 const {sin,cos}=Math
 // A single small atlas supplies three different sprays of fine blades.
 const atlas=document.createElement('canvas')
 atlas.width=768;atlas.height=256
 const ctx=atlas.getContext('2d')
 for(let j=0;j<3;j++){
  const center=128+256*j
  for(let i=0;i<106;i++){
   const off=(random()-.5)*178
   const x=center+off,lean=off*.26+(random()-.5)*42
   const y=248-(55+random()**1.8*184)*(1-.004*Math.abs(off))
   const shade=115+random()*140
   ctx.fillStyle='rgb('+shade+','+shade+','+shade+')'
   ctx.beginPath()
   ctx.moveTo(x-1.2,256)
   ctx.quadraticCurveTo(x-1.3,y+26,x+lean,y)
   ctx.quadraticCurveTo(x+1.3,y+31,x+1.2,256)
   ctx.fill()
   if(i%13===0){
    ctx.strokeStyle='#c6b476'
    ctx.lineWidth=2
    ctx.beginPath();ctx.moveTo(x+lean,y);ctx.lineTo(x+lean*1.13,y-17);ctx.stroke()
   }
  }
 }
 const map=new T.CanvasTexture(atlas)
 for(let i=0;i<3;i++){
  const a=i*2.094,dx=cos(a),dz=sin(a),k=pos.length/3
  // Bow each spray out from the centre, with twisted tips.
  for(const [t,bend,shade] of [[0,.09,.55],[1,.32,1.32]]){
   for(const side of [-1,1]){
    const radius=bend+side*t*.21
    pos.push(dx*radius-dz*side*.73,t, dz*radius+dx*side*.73)
    uv.push((i+(side+1)*.5)/3,t)
    colors.push(shade*(.91+.18*t),shade,shade)
   }
  }
  indices.push(k,k+1,k+2,k+2,k+1,k+3)
 }
 const geometry=new T.BufferGeometry()
 for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
  geometry.setAttribute(name,new T.Float32BufferAttribute(data,size))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 const material=new T.MeshLambertMaterial({map,alphaTest:.38,side:T.DoubleSide,vertexColors:true})
 const reach=distanceLimit??(eco?25:ultra?45:34)
 material.onBeforeCompile=shader=>{
  shader.uniforms.windTime=clock
  shader.uniforms.reach={value:reach}
  shader.vertexShader='uniform float windTime,reach;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec3 base=instanceMatrix[3].xyz;
   float d=distance(cameraPosition,base);
   float fade=1.-smoothstep(reach*.56,reach,d);
   float phase=dot(base.xz,vec2(.52,.91))+windTime*1.65;
   float gust=.12*sin(phase)+.055*sin(phase*2.16+uv.x*6.);
   transformed.y*=fade;
   transformed.xz*=smoothstep(0.,.31,fade);
   transformed.xz+=vec2(instanceMatrix[0].x,instanceMatrix[2].x)*gust*uv.y*fade;
  `)
  if(distanceLimit){
   shader.vertexShader=shader.vertexShader.replace('reach*.56','reach*.71')
   // Preserve the silhouette as the thin blades merge in the mip chain.
   shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
    float lodFade=smoothstep(12.,52.,length(vViewPosition));
    if(diffuseColor.a < mix(.47,.19,lodFade))discard;
   `)
  }
  // Blend the blade normals towards the sky to approximate scattered light.
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   normal=normalize(normal*.36+viewMatrix[1].xyz);
  `).replace('#include <opaque_fragment>',`
   outgoingLight+=diffuseColor.rgb*vec3(.21,.25,.13);
   #include <opaque_fragment>
  `)
 }
 function patch(i){
  const rows=[]
  const across=eco?27:ultra?36:30,along=eco?43:ultra?54:45
  const n=2*across*along
  for(let j=0;j<n;j++){
   const s=i*25+(Math.floor(j/(2*across))+random())*25/along,side=j%2?-1:1
   const r=3.31+((Math.floor(j/2)%across+random())/across)**1.21*22
   const x=r*side
   const wave=.5+.24*sin(.91*s+x*.55)+.18*cos(x*1.52-s*.29)+.08*sin(x*3+s*2)
   const verge=T.MathUtils.smoothstep(r,3.3,4.14)
   const h=(.17+.28*wave+random()**4*.21)*(.29+.71*verge)
   const w=Math.min((.73+.32*random())*(eco?1.17:1.04)*(.74+.26*verge),.18+(r-3.31)*.72)
   const c=new T.Color(0x59753c).lerp(new T.Color(0x969856),wave*.55+random()*.22)
   c.multiplyScalar(.72+random()*.56)
   rows.push({p:point(s,x,-.044),w,h,c,a:random()*6.28})
  }
  return rows
 }
 // Pack only visible instances. The extra 2 m covers camera travel between
 // updates, while the shader fades out the last fraction of each patch.
 function clip(mesh){
  const matrices=mesh.instanceMatrix.array.slice(),colors=mesh.instanceColor.array.slice()
  const count=mesh.count
  const previous=new T.Vector3(Infinity,0,0),radius2=(reach+2)**2
  mesh.computeBoundingSphere()
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  return position=>{
   if(previous.distanceToSquared(position)<2.25)return
   previous.copy(position)
   let n=0
   for(let i=0;i<count;i++){
    const dx=position.x-matrices[i*16+12],dy=position.y-matrices[i*16+13],dz=position.z-matrices[i*16+14]
    if(dx*dx+dy*dy+dz*dz>radius2)continue
    for(let k=0;k<16;k++)mesh.instanceMatrix.array[n*16+k]=matrices[i*16+k]
    for(let k=0;k<3;k++)mesh.instanceColor.array[n*3+k]=colors[i*3+k]
    n++
   }
   mesh.count=n
   for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
    a.clearUpdateRanges()
    if(n){a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}
   }
  }
 }
 return {geometry,material,patch,reach,clip}
}
