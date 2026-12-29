import * as T from 'three'
import {points,width,finish} from './trail.js'
import {geometryBatch} from './static.js'

// Put a warning 100 m before the apex in each direction. The two
// approaches have opposite handedness and different physical locations.
export const bends=[755,1094,1591,1827,2268,3377,3934,4316,4761,5244,5640]
function warning(right){
  const c=document.createElement('canvas')
  c.width=256;c.height=384
  const g=c.getContext('2d')
  g.lineJoin='round'
  g.beginPath();g.moveTo(128,24);g.lineTo(239,217);g.lineTo(17,217);g.closePath()
  g.fillStyle='#fffcf0';g.fill()
  g.lineWidth=28;g.strokeStyle='#fff9ed';g.stroke()
  g.lineWidth=20;g.strokeStyle='#ba2925';g.stroke()
  g.save()
  if(!right){g.translate(256,0);g.scale(-1,1)}
  g.beginPath();g.moveTo(96,194);g.lineTo(96,153)
  g.bezierCurveTo(96,113,153,113,153,152)
  g.lineWidth=15;g.strokeStyle='#191f22';g.stroke()
  g.beginPath();g.moveTo(131,149);g.lineTo(176,149);g.lineTo(153,185);g.fillStyle='#191f22';g.fill()
  g.restore()
  g.fillStyle='#fff9ed';g.fillRect(22,236,212,87)
  g.lineWidth=5;g.strokeStyle='#191f22';g.strokeRect(28,242,200,75)
  g.fillStyle='#191f22';g.textAlign='center';g.font='bold 54px Arial';g.fillText('100 m',128,298)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
export function approachSigns(scene,solid,postsAt){
  const maps=[warning(false),warning(true)],faces=[[],[]]
  const dummy=new T.Object3D()
  for(const s of bends){
    const a=points[s-24],b=points[s+24],turn=a.rx*b.rz-a.rz*b.rx
    for(const dir of [1,-1]){
      const i=s-dir*100,p=points[i],off=dir*(width(p.s)+1.51)
      const x=p.x+p.rx*off,z=p.z+p.rz*off
      const angle=Math.atan2(-p.rz,p.rx)+(dir<0?Math.PI:0)-.16
      const side=Number(turn*dir>0)
      dummy.rotation.set(0,angle,0)
      dummy.position.set(x,p.y+1.79,z)
      dummy.updateMatrix()
      faces[side].push(dummy.matrix.clone())
      postsAt(i).box(x-.06*Math.sin(angle),p.y+.99,z-.06*Math.cos(angle),.086,2.38,.086,0x959995,0,0,angle)
      solid(x,z,1.02)
    }
  }
  for(const [side,matrices] of faces.entries()){
    const m=new T.MeshLambertMaterial({map:maps[side],alphaTest:.47,side:T.DoubleSide})
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.23,.25,.24);')
    }
    const sign=new T.InstancedMesh(new T.PlaneGeometry(1.34,2.01),m,matrices.length)
    matrices.forEach((v,i)=>sign.setMatrixAt(i,v))
    sign.receiveShadow=true;scene.add(sign)
  }
}

function summitMap(){
  const c=document.createElement('canvas')
  c.width=768;c.height=448
  const g=c.getContext('2d')
  g.fillStyle='#173939';g.fillRect(0,0,768,448)
  g.strokeStyle='#f0e2b9';g.lineWidth=5;g.strokeRect(13,13,742,422)
  g.fillStyle='#fff7e2';g.font='bold 46px Georgia';g.fillText('HEATHER PASS',51,83)
  g.fillStyle='#ebcc87';g.font='bold 34px Arial';g.fillText('403 m',593,81)
  g.fillStyle='#62958d';g.beginPath();g.moveTo(30,111)
  for(let i=0;i<305;i++)g.lineTo(100+12*Math.sin(i*.065),111+i)
  g.lineTo(30,415);g.fill()
  g.strokeStyle='#f6d164';g.lineWidth=7;g.beginPath()
  for(const p of points)g.lineTo(140+p.x*.44,393+p.z*.22)
  g.stroke()
  g.font='bold 27px Arial';g.fillStyle='#fff7e2'
  g.fillText('LOCH',178,389);g.fillText('YOU ARE HERE',474,390)
  g.beginPath();g.arc(668,323,11,0,Math.PI*2);g.fill()
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function belvedere(scene,art,segment){
  const terrace=new T.Group()
  terrace.position.copy(finish)
  const paving=geometryBatch(),wood=geometryBatch(),stone=geometryBatch()
  // The sheltered side of the viewpoint has a dry stone edge and a
  // recessed walk with two seats. Keep the centre of the turning bay free.
  for(let j=0;j<20;j++){
    paving.box(-15.72,.016,-3.6-j*1.17,3.98,.15,1.166,0xb7ae9c,0,0,0,2.4)
    stone.box(-17.63,-.42,-3.6-j*1.17,.54,1.96,1.18,0x9a948a,0,0,0,2.53)
    paving.box(-17.63,.61,-3.6-j*1.17,.62,.113,1.163,0xa69b85,0,0,0,2.7)
  }
  for(const z of [-3,-26.44]){
    stone.box(-15.87,-.42,z,3.98,1.96,.5,0x9a948a,0,0,0,2.53)
    paving.box(-15.87,.61,z,4.14,.11,.58,0xa69b85,0,0,0,2.7)
  }
  const timber=0x77523b,steel=0x343d3a
  for(const z of [-8,-21]){
    for(const dz of [-.88,.88]){
      wood.box(-14.76,.354,z+dz,.47,.53,.069,steel)
      wood.box(-14.48,.65,z+dz,.069,.94,.068,steel)
    }
    for(let i=0;i<4;i++){
      wood.box(-14.53-i*.132,.62,z,.126,.069,2.08,timber)
      wood.box(-14.541,.76+i*.112,z,.059,.102,2.08,timber)
    }
  }
  for(const x of [-16.98,-14.78]){
    wood.box(x,1.26,-25.5,.133,2.62,.13,timber)
    wood.box(x,2.58,-25.5,.17,.12,.17,steel)
  }
  wood.box(-15.88,1.73,-25.5,2.2,1.36,.1,timber)
  wood.box(-15.88,2.48,-25.5,2.63,.108,.54,steel,0,.24)
  const sign=new T.Mesh(new T.PlaneGeometry(2.07,1.21),new T.MeshStandardMaterial({map:summitMap()}))
  sign.position.set(-15.88,1.73,-25.435);terrace.add(sign)
  // Wayfinding fingerpost visible on the final approach.
  wood.box(-15,.98,-3,.142,2.89,.142,timber)
  for(const dir of [1,-1]){
    wood.box(-15+.37*dir,2+.276*dir,-3,1.08,.22,.11,0x927752,0,0,dir*.14)
    wood.box(-15+.75*dir,2+.276*dir,-3-dir*.06,.102,.205,.117,0xeccf86,0,0,dir*.14)
  }
  segment(finish.x-14,finish.z-2.5,finish.x-14,finish.z-26.55,1.07)
  paving.mesh(terrace,new T.MeshStandardMaterial({...art.shale,vertexColors:true}))
  stone.mesh(terrace,new T.MeshStandardMaterial({...art.masonry,vertexColors:true}))
  wood.mesh(terrace,new T.MeshLambertMaterial({vertexColors:true}))
  scene.add(terrace)
  return p=>terrace.visible=p.distanceToSquared(finish)<240**2
}
