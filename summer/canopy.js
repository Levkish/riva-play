import * as T from 'three'

// All four views share the same root and world scale. Depth cards face the
// light, not the driver, so a change of viewing angle cannot flatten a shadow.
export function orientCard(material){
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec3 eye=isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)
                           : cameraPosition-instanceMatrix[3].xyz;
   vec2 local=vec2(dot(eye,instanceMatrix[0].xyz),dot(eye,instanceMatrix[2].xyz));
   local=normalize(local+vec2(.00001));
   transformed.xz=vec2(local.y,-local.x)*position.x;
   // Four azimuths and their reverse views cover eight directions.
   float sector=mod(floor(atan(local.x,local.y)*1.27323954+.5),8.);
   if(sector>=4.)vMapUv.x=1.-vMapUv.x;
   float view=mod(sector,4.);
   vMapUv=(vMapUv+vec2(mod(view,2.),1.-floor(view*.5)))*.5;
  `)
 }
 return material
}

// Use complementary coverage rather than transparent sorting. The same
// threshold is evaluated for wood, twigs and the distant silhouette.
function dissolve(material,far){
 const setup=material.onBeforeCompile
 const key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'-canopy-'+far
 material.onBeforeCompile=function(shader,renderer){
  setup.call(this,shader,renderer)
  shader.vertexShader='attribute float canopyFade; varying float vFade;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n vFade=canopyFade;')
  shader.fragmentShader='varying float vFade;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
   #include <alphatest_fragment>
   if(vFade>0. && vFade<1.){
    float mask=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(mask ${far?'>=':'<'} vFade)discard;
   }
  `)
 }
 return material
}

export function treeLevels(scene,trees,types,wood,leaf,card,distant,batch,reach){
 const detailed=dissolve(leaf,false)
 dissolve(wood,false)
 const bands=trees.map((list,i)=>{
  const [stem,crown]=types[i]
  const full=[batch(scene,stem,wood,list),batch(scene,crown,detailed,list)]
  const low=batch(scene,card.clone(),dissolve(orientCard(distant[i]),true),list)
  for(const mesh of full)mesh.customDepthMaterial=dissolve(new T.MeshDepthMaterial({
   depthPacking:T.RGBADepthPacking,map:mesh===full[1]?leaf.map:null,
   alphaTest:mesh===full[1]?leaf.alphaTest:0,side:T.DoubleSide
  }),false)
  low.customDepthMaterial=dissolve(orientCard(new T.MeshDepthMaterial({
   depthPacking:T.RGBADepthPacking,map:distant[i].map,alphaTest:.27,side:T.DoubleSide
  })),true)
  const all=[...full,low]
  for(const mesh of all){
   mesh.geometry.setAttribute('canopyFade',new T.InstancedBufferAttribute(new Float32Array(list.length),1))
   mesh.computeBoundingSphere() // All transforms are static. Subsets stay inside.
  }
  list.forEach((row,i)=>{
   row.transform=new T.Matrix4()
   full[0].getMatrixAt(i,row.transform)
   row.tint=new T.Color(row.c)
  })
  return {list,all,low}
 })
 function write(mesh,slot,fade,row){
  mesh.setMatrixAt(slot,row.transform)
  mesh.setColorAt(slot,row.tint)
  mesh.geometry.attributes.canopyFade.setX(slot,fade)
 }
 return position=>{
  for(const {list,all,low} of bands){
   let a=0,b=0
   for(const row of list){
    const d=position.distanceTo(row.p)-row.a*1.35
    const fade=T.MathUtils.smoothstep(d,reach-6,reach+6)
    if(fade<1){write(all[0],a,fade,row);write(all[1],a++,fade,row)}
    if(fade>0)write(low,b++,fade,row)
   }
   for(const mesh of all){
    mesh.count=mesh===low?b:a
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    mesh.geometry.attributes.canopyFade.needsUpdate=true
   }
  }
 }
}
