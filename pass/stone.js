import * as T from '../three.module.min.js'
const {abs,sin,cos}=Math

// Split each original triangle into four only in the close batch. Shared
// edge midpoints have the same offset on both faces. The offsets converge
// to zero before the batch is changed, leaving exactly the coarse hull.
function split(geometry){
  const next=new T.BufferGeometry(),indices=[]
  const count=geometry.attributes.position.count
  for(const [name,source] of Object.entries(geometry.attributes)){
    const size=source.itemSize,attr=new T.Float32BufferAttribute(new Float32Array(count*2*size),size)
    for(let i=0;i<count;i++){
      const j=i%3===2?i-2:i+1
      for(let d=0;d<size;d++){
        const a=source.getComponent(i,d),b=source.getComponent(j,d)
        attr.setComponent(i*2,d,a)
        attr.setComponent(i*2+1,d,(a+b)*.5)
      }
    }
    next.setAttribute(name,attr)
  }
  for(let i=0;i<count*2;i+=6)indices.push(i,i+1,i+5,i+1,i+2,i+3,i+5,i+3,i+4,i+1,i+3,i+5)
  next.setIndex(indices)
  const {relief,position}=next.attributes
  const p=new T.Vector3()
  for(let i=1;i<position.count;i+=2){
    p.fromBufferAttribute(position,i)
    const cut=.061+.075*sin(p.x*11-p.y*8+p.z*14)+.058*cos(p.x*19+p.y*6-p.z*7)
    relief.setX(i,cut)
  }
  return next
}

// Flat-topped, jointed outcrops and smaller, rounder loose boulders.
// Duplicate vertices share the same displacement, including UV seams.
// Local face normals keep the fractures, the radial component softens
// the eroded edges. Both batches share the rock scan and ARM texture.
export function stoneKit(art,ledge,range=0){
  const g=new T.IcosahedronGeometry(1,1)
  const {position:p,uv,normal:n}=g.attributes,rgb=[]
  const edge=x=>Math.sign(x)*abs(x)**(ledge?.83:.92)
  const v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),y=p.getY(i),w=p.getZ(i)
    const cut=.935+.09*sin(u*7.1+w*13.4+y*5)+.086*cos(14*u+y*7-w*9)
    const x=edge(u)*cut,z=edge(w)*cut
    const cap=.78+.12*sin(12*w+u*5)+.14*x-.07*z
    const h=ledge?Math.min(edge(y)*1.03,cap)+.13*z-.16*x:edge(y)*cut+.13*z
    p.setXYZ(i,x+.12*y-.095*w,h,z-.17*y)
  }
  g.computeVertexNormals()
  for(let i=0;i<p.count;i+=3){
    a.fromBufferAttribute(n,i)
    const top=abs(a.y)>.7,along=abs(a.x)>abs(a.z)
    for(let k=i;k<i+3;k++){
      v.fromBufferAttribute(p,k)
      uv.setXY(k,top||!along?v.x:v.z,top?v.z:v.y)
      b.copy(v).normalize().lerp(a,ledge?.71:.43).normalize()
      n.setXYZ(k,b.x,b.y,b.z)
      const tone=(.47+.45*T.MathUtils.smoothstep(v.y,-.35,.72))*(.94+.08*sin(5*v.z+v.y*8))
      rgb.push(tone*.81,tone*.96,tone*1.04)
    }
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  if(ledge)g.setAttribute('relief',new T.Float32BufferAttribute(new Float32Array(p.count),1))
  const material=new T.MeshStandardMaterial({...art.shale,vertexColors:true,
    normalScale:new T.Vector2(.74,.74),color:ledge?0xe1e7eb:0x9ca6ad})
  material.customProgramCacheKey=()=>ledge?'pass-ledges':'pass-stone'
  material.onBeforeCompile=shader=>{
    shader.vertexShader=(ledge?'attribute float relief;':'')+'varying vec3 rockSite;varying float faceUp;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 base=instanceMatrix[3].xyz;
        vec2 size=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        // Vary the exposed bed continuously, even between matching meshes.
        vec2 st=base.xz*.137+uv*clamp(size*.238,.32,1.9);
        vMapUv=st;
        vNormalMapUv=st;
        vRoughnessMapUv=st;
        vAoMapUv=st;
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        ${ledge?`float phase=dot(base.xz,vec2(.411,.722));
        transformed.xz+=position.y*vec2(sin(phase),cos(phase))*.18;
        transformed.y+=.14*position.z*sin(phase)+.17*position.y*cos(phase)+.07*position.x;
        transformed*=1.+relief*(1.-smoothstep(${(range*.48).toFixed(1)},${(range-5).toFixed(1)},distance(cameraPosition,base)));`:''}
        rockSite=(instanceMatrix*vec4(transformed,1.)).xyz;
        faceUp=dot(normalize(transformedNormal),viewMatrix[1].xyz);
      `)
    shader.fragmentShader='varying vec3 rockSite;varying float faceUp;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 lichen=texture2D(map,rockSite.xz*.18+rockSite.y*vec2(.08,.26)).rgb;
        float exposed=clamp(lichen.g*2.4+.12,0.,1.);
        float moss=smoothstep(.22,1.,faceUp+(exposed-.56)*.82);
        diffuseColor.rgb*=mix(vec3(.71,.75,.81),vec3(1.11,1.1,1.07),exposed);
        diffuseColor.rgb=mix(diffuseColor.rgb,lichen*vec3(.46,.64,.27),.47*moss);
      `)
  }
  return {geometry:g,material,detail:ledge?split(g):null}
}
