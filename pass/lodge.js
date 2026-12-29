import * as T from 'three'
import {geometryBatch} from './static.js'

import {finish} from './trail.js'

function signBoard(){
  const image=document.createElement('canvas')
  image.width=768;image.height=128
  const c=image.getContext('2d')
  c.fillStyle='#153739';c.fillRect(0,0,768,128)
  c.strokeStyle='#d5bc83';c.lineWidth=4;c.strokeRect(7,7,754,114)
  c.fillStyle='#fbebc5';c.textAlign='center'
  c.font='bold 66px Georgia';c.fillText('THE BOTHY',384,88)
  for(const x of [63,705]){
    c.beginPath();c.moveTo(x,47);c.lineTo(x-16,77);c.lineTo(x+16,77);c.fill()
  }
  const map=new T.CanvasTexture(image)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
export function lodge(scene,art,level,solid,obstacles){
  const home=new T.Group()
  home.position.set(finish.x+17.6,level,finish.z-32.5)
  home.rotation.y=-.93
  scene.add(home)
  const stone=geometryBatch(),slate=geometryBatch(),wood=geometryBatch()
  const timber=0x594234,beam=0x302a25,cream=0xeee2c9,trim=0x254244
  const box=wood.box
  // Foundation steps down into the valley. The broken courses continue
  // around the chimney. World scale UVs avoid stretching the stones.
  stone.box(0,-1.96,0,10.48,6.18,5.88,0x9b9587,0,0,0,4)
  stone.box(0,2.24,0,10.32,2.68,5.72,0xe3dcc9,0,0,0,4)
  stone.box(3.71,4.59,-.84,.93,3.98,.97,0xb2a394,0,0,0,4)
  stone.box(3.71,6.51,-.84,1.08,.22,1.1,0x9c9485,0,0,0,4)
  for(const d of [-1,1]){
    box(3.71+.22*d,6.81,-.84,.31,.54,.31,0x854d36)
    box(3.71+.22*d,7.06,-.84,.36,.1,.36,0x6a4432)
    const x=5.13*d
    wood.quad([x,3.45,d*2.88],[x,3.45,-d*2.88],[x,5.52,0],[x,5.52,0],cream)
    const pitch=Math.atan(.64)
    slate.box(0,4.53,1.68*d,11.38,.19,4.11,0x544f4d,0,pitch*d,0,3.8)
    box(0,3.41,3.39*d,11.5,.25,.13,beam)
    for(const side of [-1,1]){
      box(5.69*side,4.49,1.68*d,.16,.29,4.12,timber,0,pitch*d)
      box(5.73*side,4.49,1.68*d,.11,.15,4.15,cream,0,pitch*d)
      box(4.99*side,1.97,d*2.89,.19,3.22,.19,timber)
    }
    for(let i=-5;i<=5;i++)box(i,4.61,d*1.67,.042,.083,4.03,beam,0,pitch*d)
    box(x+d*.038,2.24,0,.12,1.94,1.51,trim)
    box(x+d*.09,2.24,0,.055,1.63,1.22,0x344c50)
    for(const delta of [-.6,0,.6])box(x+d*.15,2.24,delta,.05,1.68,.06,cream)
    box(x+d*.15,2.24,0,.05,.06,1.22,cream)
  }
  box(0,5.665,0,11.62,.17,.23,beam)
  for(const x of [-3.61,-1.68,1.68,3.61]){
    box(x,1.95,2.88,1.42,1.88,.18,beam)
    box(x,1.95,2.99,1.24,1.73,.072,cream)
    for(const i of [-1,1])for(let j=0;j<3;j++){
      box(x+i*.291,1.417+j*.537,3.044,.536,.496,.046,j===0?0x354444:j===1?0x536869:0x9eb3b7)
    }
    box(x,1.03,3.04,1.58,.15,.39,0x857867)
    box(x,2.92,3.04,1.62,.15,.28,cream)
    box(x,.98,3.26,1.51,.27,.25,trim)
    for(let i=0;i<17;i++){
      const h=.11+.06*Math.sin(i*9)
      box(x+i*.085-.68,1.15+h*.45,3.29,.115,h,.21,i%4?0x536539:0xb88774)
    }
  }
  box(0,1.62,2.91,1.35,2.43,.27,beam)
  box(0,1.62,3.06,1.13,2.28,.13,trim)
  box(0,2.09,3.15,.88,.94,.06,0x80999d)
  box(0,2.09,3.2,.047,.94,.045,timber)
  box(0,2.09,3.2,.9,.047,.045,timber)
  box(.46,1.49,3.19,.084,.085,.12,0xcfac68)
  // Covered veranda. Narrow slats, lintels, edge posts, lamps and railings
  // are all part of one static vertex-colour mesh.
  stone.box(0,-2.62,3.9,10.61,6.04,2.65,0x827668,0,0,0,4)
  for(let i=0;i<11;i++)box(0,.43,3.04+i*.211,10.8,.083,.205,i%2?0x90735b:0x947963)
  for(let i=0;i<3;i++)box(0,.324-i*.15,5.36+i*.31,2.56,.25,.34,timber)
  for(const x of [-5,-2.66,-1.26,1.26,2.66,5]){
    box(x,1.625,4.92,.17,2.38,.18,timber)
    box(x,.62,4.92,.26,.4,.26,beam)
    box(x,2.64,4.44,.13,.14,1.21,timber,0,.56)
  }
  for(const d of [-1,1]){
    for(const y of [.68,1.33])box(3.1*d,y,4.92,3.82,.095,.105,timber)
    for(let i=0;i<20;i++)box(d*(1.46+i*.18),.97,4.92,.052,.63,.057,timber)
    box(d*.91,2.48,3.21,.17,.39,.2,0xe1b970)
    box(d*.91,2.69,3.21,.24,.082,.26,beam)
  }
  slate.box(0,3.13,4.15,11.05,.14,2.74,0x526561,0,.318,0,3)
  box(0,2.67,5.43,11.13,.23,.14,beam)
  const sign=new T.Mesh(new T.PlaneGeometry(3.54,.59),new T.MeshStandardMaterial({map:signBoard(),roughness:.65}))
  sign.position.set(0,2.78,5.52);home.add(sign)
  box(0,2.77,5.395,3.66,.68,.21,timber)
  stone.mesh(home,new T.MeshStandardMaterial({...art.masonry,vertexColors:true}))
  slate.mesh(home,new T.MeshStandardMaterial({...art.shale,vertexColors:true}))
  wood.mesh(home,new T.MeshLambertMaterial({vertexColors:true}))
  const local=new T.Vector3()
  for(let i=-5;i<=5;i++)for(let j=-3;j<=5;j++){
    local.set(i,0,j).applyQuaternion(home.quaternion).add(home.position)
    solid(local.x,local.z,1.19)
    if(i%2===0&&j%2!==0)obstacles.push([local.x,local.z,1.14,1.14,j>=3?3.4:5.5])
  }
  return p=>home.visible=home.position.distanceToSquared(p)<190**2
}
