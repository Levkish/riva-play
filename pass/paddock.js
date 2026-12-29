import * as T from 'three'
import {coupeModel} from '../coupe.js'
import {start,finish} from './trail.js'

// The parked GTs share one reduced exterior, one paint mask and one draw
// per bay. They do not create vehicle simulations, probes or audio sources.
function exterior(){
  const {scene}=coupeModel(true)
  const pos=[],norm=[],rgb=[],coat=[]
  const colors={
    body_carpaint:0xffffff,body_chrome:0xbec5ce,body_plastic:0x151819,
    taillight_emitter:0xd62622,headlight_emitter:0xc8ddea,badge:0xf9cd3e
  }
  for(const part of scene.children){
    const {name,geometry:g}=part
    const base=colors[name]??(name.endsWith('chrome')?0x8a959b:name.endsWith('window')?0x213340:0x191b21)
    const color=new T.Color(base)
    const {position,normal}=g.attributes
    for(let i=0;i<position.count;i++){
      pos.push(position.getX(i),position.getY(i)+.176,position.getZ(i))
      norm.push(normal.getX(i),normal.getY(i),normal.getZ(i))
      rgb.push(color.r,color.g,color.b);coat.push(+(name==='body_carpaint'))
    }
    part.material.dispose();g.dispose()
  }
  const geo=new T.BufferGeometry()
  for(const [name,data,size] of [['position',pos,3],['normal',norm,3],['color',rgb,3],['coat',coat,1]])
    geo.setAttribute(name,new T.Float32BufferAttribute(data,size))
  return geo
}
export function parking(scene,segment,obstacles,details){
  const geo=exterior()
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.27,envMapIntensity:.85})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float coat;\n'+shader.vertexShader.replace('#include <color_vertex>',
      '#include <color_vertex>\nvColor.rgb=mix(color,instanceColor,coat);')
  }
  const quad=new T.PlaneGeometry(2.36,4.64).rotateX(-Math.PI/2)
  const shade=new T.MeshBasicMaterial({transparent:true,opacity:.66,color:0x090d11,depthWrite:false})
  shade.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 contactUv;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncontactUv=uv;')
    shader.fragmentShader='varying vec2 contactUv;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a*=1.-smoothstep(.33,.5,max(abs(contactUv.x-.5),abs(contactUv.y-.5)));\n#include <opaque_fragment>')
  }
  const matrix=new T.Matrix4(),color=new T.Color()
  for(const high of [false,true]){
    const p=high?finish:start
    const cars=new T.InstancedMesh(geo,mat,2),shadows=new T.InstancedMesh(quad,shade,2)
    cars.castShadow=true;cars.receiveShadow=true
    for(const mesh of [cars,shadows]){
      scene.add(mesh);details.push({mesh,high})
    }
    for(const [i,side] of [-1,1].entries()){
      const x=p.x+(high?9.97:8.36)*side,z=p.z-(high?[14.5,20.5]:[5.5,17.5])[i]
      const theta=(i===0?1.56:1.602)*(high?1:-1)
      matrix.makeRotationY(theta).setPosition(x,p.y,z)
      cars.setMatrixAt(i,matrix)
      cars.setColorAt(i,color.setHex((high?[0xd4cab0,0x245574]:[0x31564f,0xdd8c36])[i]))
      shadows.setMatrixAt(i,matrix.setPosition(x,p.y+.036,z))
      segment(x-1.42,z,x+1.42,z,1.94)
      obstacles.push([x,z,2.1,1,1.46])
    }
  }
}
