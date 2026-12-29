import * as T from 'three'
import {points,nearby,project,width} from './trail.js'
import {overlook} from './massif.js'
import {grove} from '../pass-ridges.js'
import {stoneKit} from './stone.js'
import {coverAt} from './irradiance.js'

const {sin,cos,abs,min,max,floor,sqrt}=Math

// A small spray of stems is reused with per-instance variations in tint,
// height and direction. Transparent pixels are discarded, with depth writes.
function flowering(){
  const sheet=document.createElement('canvas')
  sheet.width=768;sheet.height=384
  const c=sheet.getContext('2d')
  let seed=245
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  // Bell heather, dried fronds, gorse, and ling. Short spikes of flower
  // bells near the tips, a dark tangle of leaves at the crown's centre.
  const buds=[
    ['#794863','#a56283','#cd98ba','#d999b3'],
    ['#8c6b36','#998660','#b49f66','#d3c59a'],
    ['#877226','#b38b22','#e6bc3f','#ffd872'],
    ['#693e66','#845474','#ac77a6','#c491bf']
  ]
  function branch(x,y,u,v,w,color){
    c.lineWidth=w;c.strokeStyle=color
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  for(let id=0;id<4;id++){
    c.save()
    c.translate(384*(id%2),192*floor(id/2))
    c.beginPath();c.rect(4,4,376,187);c.clip()
    c.lineCap='round'
    for(let i=0;i<320;i++){
      const a=rand()*2-1,wave=.95+.12*sin(6.7*a+id*3)+.09*cos(14*a-id)
      const h=(81+78*rand())*sqrt(1-.8*a*a)*wave
      const root=192+114*a,tip=192+164*a+14*(rand()-.5)
      const y=193-h
      branch(root,193,tip,y,1.8,'#393821')
      const flower=rand()<[.43,.2,.17,.62][id]
      for(let j=0;j<17;j++){
        const s=(j+rand())/17
        const by=193-h*s,bx=root+(tip-root)*s
        const reach=(3+rand()*11)*(1-s*.61)*(j%2?1:-1)
        const r=rand()
        const color=s<.25?'#323426':r<.28?'#545531':r<.69?'#646731':id===1?'#99854e':'#888545'
        branch(bx,by,bx+reach,by-6-rand()*6,1.3+rand()*2.2,color)
        if(flower&&j>=13){
          for(let k=0;k<4;k++){
            c.fillStyle=buds[id][floor(rand()*4)]
            c.beginPath()
            c.ellipse(bx+rand()*8-4,by-rand()*9,1.35+rand()*.95,1.95+rand()*1.28,rand()*2-1,0,Math.PI*2)
            c.fill()
          }
        }
      }
    }
    c.restore()
  }
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  const p=[],uv=[],idx=[],normal=[],rgb=[]
  for(let i=0;i<5;i++){
    const a=i*2.4,x=.29*cos(a),z=.29*sin(a),h=.67+rand()*.36
    const w=2.24,dx=sin(a)*w*.41,dz=-cos(a)*w*.41
    p.push(x-dx,-.12,z-dz,x+dx,-.12,z+dz,x*1.48+dx,h,z*1.48+dz,x*1.48-dx,h,z*1.48-dz)
    uv.push(0,0,1,0,1,1,0,1)
    const k=4*i
    idx.push(k,k+1,k+2,k,k+2,k+3)
    for(let j=0;j<4;j++){
      const light=j>1?1.32:.51
      rgb.push(light,light,light);normal.push(.28*cos(a),.96,.28*sin(a))
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,data,size] of [['position',p,3],['uv',uv,2],['normal',normal,3],['color',rgb,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  g.setIndex(idx)
  const material=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.39,vertexColors:true})
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec2 site=instanceMatrix[3].xz;
      vec2 cluster=sin(mat2(.18,-.21,.26,.092)*site);
      vec2 pick=step(vec2(0.),cluster+instanceMatrix[0].xz*.36);
      vMapUv=(vMapUv*.986+.007+pick)*.5;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal=normalize(viewMatrix[1].xyz+normal*.2);')
  }
  return {g,material}
}

// Compact a local neighbourhood into one draw per LOD. Cells stay on the CPU,
// including the tint. The full mountain never enters an instance buffer.
function field(scene,geometry,material,range,drop,fine,cut){
  const cells=new Map(),tmp=new T.Object3D(),color=new T.Color()
  function place(x,y,z,w,h,d,yaw,roll,tint,bright){
    const address=floor(x/80)*1000+floor(z/80)
    if(!cells.has(address))cells.set(address,[])
    tmp.position.set(x,y,z)
    tmp.scale.set(w,h,d);tmp.rotation.set(roll,yaw,0,'YXZ')
    tmp.updateMatrix();color.set(tint).multiplyScalar(bright)
    cells.get(address).push(...tmp.matrix.elements,color.r,color.g,color.b)
  }
  function bake(){
    const radius=Math.ceil(range/80)
    const counts=new Map()
    let capacity=1
    for(const [key,data] of cells){
      cells.set(key,new Float32Array(data))
      for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
        const q=key+i*1000+j
        counts.set(q,(counts.get(q)||0)+data.length/19)
        capacity=max(capacity,counts.get(q))
      }
    }
    function batch(g){
      const mesh=new T.InstancedMesh(g,material,capacity)
      mesh.setColorAt(0,color)
      mesh.frustumCulled=false;mesh.receiveShadow=true
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      scene.add(mesh)
      return mesh
    }
    function upload(mesh){
      mesh.visible=mesh.count>0
      if(mesh.count)for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,mesh.count*attr.itemSize);attr.needsUpdate=true
      }
    }
    const coarse=batch(geometry),detail=fine?batch(fine):null
    const last=new T.Vector3(Infinity,0,0),look=new T.Vector3(),prior=new T.Vector3()
    let fov,aspect
    return (camera,visible)=>{
      const eye=camera.position
      camera.getWorldDirection(look)
      if(last.distanceToSquared(eye)<9&&prior.distanceToSquared(look)<.0025&&
         abs(camera.fov-fov)<1&&aspect===camera.aspect)return
      last.copy(eye);prior.copy(look);fov=camera.fov;aspect=camera.aspect
      const u=floor(eye.x/80),v=floor(eye.z/80)
      coarse.count=0
      if(detail)detail.count=0
      for(let i=u-radius;i<=u+radius;i++)for(let j=v-radius;j<=v+radius;j++){
        const a=cells.get(i*1000+j)
        if(!a)continue
        for(let k=0;k<a.length;k+=19){
          const d=(a[k+12]-eye.x)**2+(a[k+13]-eye.y)**2+(a[k+14]-eye.z)**2
          const reach=detail&&abs(a[k+5])<1.07?129:range
          if(d>=reach*reach)continue
          if(d>22**2&&!visible(a[k+12],a[k+13],a[k+14],(detail?16:4)+sqrt(d)*.063))continue
          const mesh=detail&&d<cut*cut?detail:coarse
          const n=mesh.count++,m=mesh.instanceMatrix.array,t=mesh.instanceColor.array
          for(let l=0;l<16;l++)m[n*16+l]=a[k+l]
          for(let l=0;l<3;l++)t[n*3+l]=a[k+16+l]
          m[n*16+13]-=T.MathUtils.smoothstep(sqrt(d)/reach,.77,1)*drop*abs(a[k+5])
        }
      }
      upload(coarse)
      if(detail)upload(detail)
    }
  }
  return {place,bake}
}

export function moor(scene,art,ground,tier,clear,solid,light){
  let seed=6103
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const cut=[58,87,126][tier],kit=stoneKit(art,true,cut)
  const stone=field(scene,kit.geometry,kit.material,[375,509,635][tier],1.7,kit.detail,cut)
  const {g,material}=flowering()
  const heather=field(scene,g,material,[127,181,209][tier],1.26)
  function rock(x,z,w,h,d,angle){
    if(clear(x,z)||overlook(x,z)>.1||nearby(x,z,max(w,d)*1.32+2.35))return
    const y=ground(x,z)
    if(y<3)return
    light.rock(x,y-.36*h,z,w,h,d,angle)
    stone.place(x,y-.36*h,z,w,h,d,angle,.04+rand()*.37,rand()<.48?0xd3cdbf:0xb8bec3,.82+rand()*.53)
    if(nearby(x,z,w+8))solid(x,z,min(w,d)*.93+.97)
  }
  // Jointed outcrops run across the hillside. Break up long bare slopes
  // with groups of boulders; the road cut itself is checked at every site.
  for(let i=0;i<610;i++){
    const cx=392+rand()*1070,cz=-1215+rand()*1060
    const h=ground(cx,cz)
    if(h<138||grove(cz*.44,cx*.63)<.35)continue
    const a=.1+.46*sin(cz*.033)+.36*rand(),s=.49+rand()**2*1.42
    const pieces=5+floor(rand()*9)
    for(let j=0;j<pieces;j++){
      const d=(j-pieces*.5)*s*3.1
      const x=cx+sin(a)*d+rand()*4,z=cz+cos(a)*d+rand()*4
      rock(x,z,s*(2+3*rand()),s*(2.5+4.4*rand()),s*(3+3*rand()),a+rand()*.47)
    }
  }
  // Steeper cuttings on the uphill side of the open traverse. Retain the
  // uninterrupted view from the outer lane, especially at the turn-ins.
  for(let i=2160;i<5980;i+=4){
    const p=points[i]
    if(abs(p.rx)<.54||sin(i*.042)+.55*cos(i*.073)<-.32)continue
    const side=Math.sign(p.rx)
    const big=i<3280?1.32:.87
    const d=side*(width(p.s)+11+rand()*4)
    const x=p.x+p.rx*d,z=p.z+p.rz*d
    rock(x,z,big*(2.7+rand()*1.8),big*(3+rand()*4.6),big*(3+rand()*2.4),Math.atan2(-p.rz,p.rx)+.42*rand())
  }
  function bloom(x,z,s){
    if(clear(x,z)||nearby(x,z,1.58+s*.67))return
    const y=ground(x,z)
    if(y<10)return
    const dx=ground(x+.5,z)-ground(x-.5,z),dz=ground(x,z+.5)-ground(x,z-.5)
    if(dx*dx+dz*dz>.82)return
    const h=.44+rand()*.46
    light.plant(x,z,.97*s)
    heather.place(x,y-.08*s,z,s,h*s,s,rand()*6.28,0,rand()<.38?0xdedacc:0xf5ebd7,.91+rand()*.47)
  }
  for(let i=980;i<6000;i+=5){
    const p=points[i],side=rand()<.5?1:-1
    if(p.y<148&&rand()<.72||sin(i*.108)+cos(i*.045)<-.36)continue
    const d=side*(width(p.s)+2.7+rand()*7)
    for(let j=0;j<9;j++){
      const x=p.x+p.rx*d+rand()*5-2.5,z=p.z+p.rz*d+rand()*6-3
      bloom(x,z,.51+rand()*.89)
    }
  }
  for(let i=0;i<1520;i++){
    const x=568+rand()*804,z=-933+rand()*718
    if(grove(x*1.2,z*1.6)<.52||!project(x,z))continue
    for(let j=0;j<9;j++)bloom(x+rand()*9,z+rand()*7,.99+rand()*1.28)
  }
  // Fragments below the outcrops and small scrub islands on the upland
  // benches share the existing batches. Keep them out of the driveable cut.
  for(let i=0;i<1570;i++){
    const px=590+rand()*785,pz=-1100+rand()*899
    if(ground(px,pz)<211||coverAt(px,pz)>.51)continue
    for(let j=0;j<9;j++){
      const x=px+rand()*23,z=pz+rand()*14
      if(nearby(x,z,10)||clear(x,z)||overlook(x,z)>.21)continue
      if(rand()<.83)bloom(x,z,1.08+rand()*1.61)
      else{
        const y=ground(x,z),w=.41+.9*rand()
        stone.place(x,y-.16*w,z,1.18*w,.69*w,w,rand()*6.28,rand()*.61,0xc3c6b6,1.1+rand()*.53)
        light.plant(x,z,w*1.24)
      }
    }
  }
  const rockUpdate=stone.bake(),bloomUpdate=heather.bake()
  return (camera,visible)=>{rockUpdate(camera,visible);bloomUpdate(camera,visible)}
}
