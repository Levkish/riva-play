import * as T from 'three'
import {extent,west,north} from './irradiance.js'

const {sin,cos,PI,floor}=Math
function seed(value){
  return ()=>((value=Math.imul(value,1664525)+1013904223>>>0)/4294967296)
}

// Real blades rather than intersecting textured quads. Each point of growth
// has its own direction, blade height and shade. One draw for the whole verge.
function clump(tier){
  const pos=[],rgb=[],normals=[],tip=[],rand=seed(81327)
  function vertex(x,y,z,shade,weight){
    pos.push(x,y,z)
    rgb.push(shade*(.91+.32*weight),shade,shade*(1.-.26*weight))
    normals.push(0,1,0)
    tip.push(weight)
  }
  for(let i=0;i<[6,8,9][tier];i++){
    const phi=2.4*i,r=Math.sqrt(rand())*.61
    const px=cos(phi)*r,pz=sin(phi)*r,scale=.51+.49*rand()
    for(let j=0;j<(tier===2?6:5);j++){
      const a=PI*2*rand(),x=px+.12*(rand()-.5),z=pz+.12*(rand()-.5)
      const h=scale*(.44+.56*rand()),w=.013+.026*rand(),s=.76+.37*rand()
      const dx=cos(a)*w,dz=sin(a)*w,lean=.07+.14*rand()
      vertex(x-dx,0,z-dz,.5*s,0)
      vertex(x+dx,0,z+dz,.55*s,0)
      vertex(x-sin(a)*lean,h,z+cos(a)*lean,1.4*s,1)
    }
  }
  const geo=new T.BufferGeometry()
  for(const [name,values,n] of [['position',pos,3],['color',rgb,3],['normal',normals,3],['growth',tip,1]])
    geo.setAttribute(name,new T.Float32BufferAttribute(values,n))
  return geo
}

export function verge(scene,clock,tier,points,width,ground,nearby,clear,light){
  const reach=[56,76,92][tier],rand=seed(5089)
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.uniforms.windTime=clock
    shader.uniforms.reach={value:reach}
    shader.vertexShader='attribute float growth;uniform float windTime,reach;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 base=instanceMatrix[3].xyz;
      float fade=1.-smoothstep(.7*reach,reach,distance(base,cameraPosition));
      float gust=.105*sin(dot(base.xz,vec2(.52,.91))+windTime*1.65);
      transformed.y*=fade;
      transformed.xz+=vec2(instanceMatrix[0].x,instanceMatrix[2].x)*gust*growth*fade;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(viewMatrix[1].xyz+normal*.17);
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.17,.20,.13);
      #include <opaque_fragment>
    `)
  }
  const cells=new Map(),dummy=new T.Object3D(),color=new T.Color()
  const green=new T.Color(0x425f2c),straw=new T.Color(0x958546)

  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1]
    for(let j=0;j<[17,23,29][tier];j++){
      const t=rand(),far=j%3===0,edge=far?4.7+rand()*17:1.24+rand()**1.4*4.85
      const d=((j+i)&1?1:-1)*(width(a.s+t*(b.s-a.s))+edge)
      const x=a.x+(b.x-a.x)*t+d*a.rx,z=a.z+(b.z-a.z)*t+d*a.rz
      if(far&&nearby(x,z,2)||clear(x,z))continue
      const y=ground(x,z)
      if(y<.09)continue
      const dx=ground(x+.5,z)-ground(x-.5,z),dz=ground(x,z+.5)-ground(x,z-.5)
      const patch=.5+.24*sin(.46*x+.16*z)+.27*sin(z*.79-.22*x)
      const size=(far?1.64:.78+.43*rand())/(1+dx*dx+dz*dz)
      const h=(.18+.31*rand()+.17*patch)*(far?1.13:T.MathUtils.smoothstep(edge,.6,2.1))
      dummy.position.set(x,y-.035,z)
      dummy.rotation.y=rand()*2*PI
      dummy.scale.set(size,h,size)
      dummy.updateMatrix()
      // Shear the foot of the clump, keeping growth vertical on the slope.
      const m=dummy.matrix.elements
      m[1]=dx*m[0]+dz*m[2]
      m[9]=dx*m[8]+dz*m[10]
      color.copy(green).lerp(straw,.16*rand()+.48*patch**2).multiplyScalar(.66+rand()*.5)
      // Tint once at the roots instead of sampling per blade or per pixel.
      const k=((floor(z)-north)*extent+floor(x)-west)*4
      const shade=(.73+.39*light[k+3]/255)*(1.-(.41*light[k]+.39*light[k+1]+.17*light[k+2])/255)
      color.multiplyScalar(shade)
      const key=floor(x/24)*1000+floor(z/24)
      if(!cells.has(key))cells.set(key,[])
      cells.get(key).push(...m,color.r,color.g,color.b)
    }
  }
  for(const [key,data] of cells)cells.set(key,new Float32Array(data))
  // Bound GPU capacity by the densest neighbourhood the camera can ever
  // see, independent of how many kilometres are in the whole course.
  const limit=(reach+2)**2,radius=Math.ceil((reach+2)/24)
  const totals=new Map()
  let capacity=1
  for(const [key,data] of cells){
    for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
      const address=key+i*1000+j
      const count=(totals.get(address)||0)+data.length/19
      totals.set(address,count);capacity=Math.max(capacity,count)
    }
  }
  const mesh=new T.InstancedMesh(clump(tier),material,capacity)
  mesh.frustumCulled=false
  mesh.receiveShadow=true
  mesh.setColorAt(0,color)
  const transforms=mesh.instanceMatrix,tints=mesh.instanceColor
  for(const a of [transforms,tints])a.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const last=new T.Vector3(Infinity,0,0),look=new T.Vector3(),prior=new T.Vector3()
  let aspect,fov
  return function update(camera,visible){
    const p=camera.position
    camera.getWorldDirection(look)
    if(last.distanceToSquared(p)<1.8&&prior.distanceToSquared(look)<.0025&&
       Math.abs(fov-camera.fov)<1&&aspect===camera.aspect)return
    prior.copy(look);last.copy(p);aspect=camera.aspect;fov=camera.fov
    const x0=floor(p.x/24),z0=floor(p.z/24)
    let n=0
    for(let i=x0-radius;i<=x0+radius;i++)for(let j=z0-radius;j<=z0+radius;j++){
      const data=cells.get(i*1000+j)
      if(!data)continue
      for(let k=0;k<data.length;k+=19){
        const x=data[k+12],y=data[k+13],z=data[k+14]
        const d=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2
        if(d>limit||d>15**2&&!visible(x,y,z,3+Math.sqrt(d)*.075))continue
        for(let l=0;l<16;l++)transforms.array[n*16+l]=data[k+l]
        for(let l=0;l<3;l++)tints.array[n*3+l]=data[k+16+l]
        n++
      }
    }
    mesh.count=n
    mesh.visible=n>0
    if(n)for(const a of [transforms,tints]){
      a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
    }
  }
}
