import {MAP_TOP} from './route.js'
import * as T from 'three'
import {point} from './road.js'

// One mask for both the field boundaries and the terrain below their tree lines.
export function pastures(roots,far,random){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1536
 const ctx=canvas.getContext('2d')
 ctx.setTransform(2,0,0,-2,768,MAP_TOP*2)
 ctx.fillStyle='#809868';ctx.fillRect(-384,MAP_TOP-768,768,768)
 const banks=[]
 for(const side of [-1,1]){
  const corners=[]
  for(let i=0;i<8;i++){
   corners.push(Array.from({length:14},(_,j)=>[j*62-152+random()*32+i*4,side*(36+i*54+random()*21)]))
  }
  for(let i=0;i<7;i++)for(let j=0;j<13;j++){
   const loop=[corners[i][j],corners[i+1][j],corners[i+1][j+1],corners[i][j+1]]
   ctx.beginPath()
   for(let a=0;a<4;a++){
    const [s,x]=loop[a],[u,y]=loop[(a+1)%4]
    const n=Math.ceil(Math.hypot(u-s,x-y)/2.4)
    for(let k=0;k<n;k++){
     const t=k/n,p=point(s+(u-s)*t,x+(y-x)*t,-.36)
     ctx.lineTo(p.x,p.z)
     if(a<2&&Math.abs(p.x)<285&&random()>.13){
      const large=random()<.046,h=large?6+random()*8:1.25+random()*1.7
      banks.push({p,h,w:large?h*.91:h*1.92,a:random()*6,c:large?0xb7bd86:0x848659})
     }
    }
   }
   ctx.closePath()
   const colors=['#829c58','#688552','#9f9e48','#839c56','#547948','#719851','#97a45a']
   ctx.fillStyle=(i===0&&j===4)||(i===2&&j===5)||random()<.071?'#ecc009':colors[Math.floor(random()*colors.length)]
   ctx.fill()
   ctx.strokeStyle='#395132';ctx.lineWidth=1.55;ctx.stroke()
  }
 }
 // The crofts have a grass margin and a narrow gravel yard between buildings.
 for(const [s,x] of [[57,-74],[181,54],[351,-53],[421,69]]){
  const p=point(s,x)
  ctx.save();ctx.translate(p.x,p.z);ctx.rotate(-.27)
  ctx.fillStyle='#678442';ctx.fillRect(-18,-16,36,32)
  ctx.strokeStyle='#364626';ctx.lineWidth=1.6;ctx.strokeRect(-18,-16,36,32)
  ctx.fillStyle='#aa936e';ctx.beginPath();ctx.ellipse(0,0,13,7,.21,0,Math.PI*2);ctx.fill()
  ctx.restore()
  const target=point(s+52,x*1.35)
  ctx.beginPath();ctx.moveTo(p.x,p.z)
  ctx.bezierCurveTo(p.x-8,p.z-14,target.x+12,target.z+8,target.x,target.z)
  ctx.lineWidth=2.65;ctx.strokeStyle='#ac946a';ctx.stroke()
  ctx.lineWidth=.85;ctx.strokeStyle='#83834b';ctx.stroke()
  for(let i=0;i<31;i++){
   const a=2*Math.PI*i/31
   if(Math.sin(a)<-.83)continue
   const h=i%7===0?6.4:2.1
   banks.push({p:point(s+Math.sin(a)*16,x+Math.cos(a)*18,-.22),h,w:h*1.32,a,c:0x99a671})
  }
 }
 const shade=document.createElement('canvas')
 shade.width=shade.height=1536
 const c=shade.getContext('2d')
 const g=c.createRadialGradient(32,32,1,32,32,32)
 const stamp=document.createElement('canvas');stamp.width=stamp.height=64
 const brush=stamp.getContext('2d')
 g.addColorStop(0,'#000f');g.addColorStop(.28,'#0009');g.addColorStop(1,'#0000')
 brush.fillStyle=g;brush.fillRect(0,0,64,64)
 for(const {p,w} of [...far,...roots,...banks]){
  const r=w*1.16
  c.drawImage(stamp,768+p.x*2-r,MAP_TOP*2-p.z*2-r,r*2,r*2)
 }
 const mask=new T.CanvasTexture(canvas),occlusion=new T.CanvasTexture(shade)
 mask.flipY=occlusion.flipY=false
 mask.colorSpace=T.SRGBColorSpace
 return {banks,mask,occlusion}
}
