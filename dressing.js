import * as T from 'three'
import {roads,height,land,coast,nearby,shore,pass,forest,strip,highway} from './region.js'
const {abs,sin,cos,atan2,PI,floor}=Math
const white=0xe6e1d2,black=0x242c2c,red=0xb62924,steel=0x849090,gold=0xf8ba39
const box=new T.BoxGeometry(),pole=new T.CylinderGeometry(.5,.52,1,8)
const barrel=new T.CylinderGeometry(.5,.5,1,14).rotateZ(PI/2)
const boulder=new T.DodecahedronGeometry(.55,0)

export function dressing(scene,block,obstacles,shops){
 let state=5572
 const rng=()=> (state=state*16807%2147483647)/2147483647
 const signs=new Map(),moving=[],verges=[]
 function placard(x,y,z,w,h,angle,text,base='#183b37',ink='#fff4d6',banner=false){
  const key=text+base
  if(!signs.has(key)){
   const canvas=document.createElement('canvas')
   canvas.width=banner?192:512;canvas.height=banner?768:128
   const f=canvas.getContext('2d')
   f.fillStyle=base;f.fillRect(0,0,canvas.width,canvas.height)
   if(banner){f.translate(0,768);f.rotate(-PI/2);f.fillStyle=ink;f.fillRect(38,28,21,136);f.fillRect(72,28,10,136)}
   else {f.strokeStyle=ink;f.lineWidth=4;f.strokeRect(7,7,498,114)}
   f.fillStyle=ink;f.textAlign='center';f.textBaseline='middle'
   f.font=banner?'italic 900 126px Arial':'bold 60px Arial'
   f.fillText(text,banner?424:256,banner?102:66,banner?548:458)
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   signs.set(key,{map,items:[]})
  }
  signs.get(key).items.push([x,y,z,w,h,angle])
 }
 function flag(x,y,z,angle,n){
  block(x,y+3.8,z,.093,7.6,.093,black,pole)
  const colour=n%2?'#e6532d':'#163337'
  for(const a of [angle,angle+PI])placard(x,y+5.1,z,1.3,4.76,a,'RIVA',colour,'#fff6d5',true)
 }
 // Shop fronts and timber frames on both sides of the high street.
 const names=['HARBOUR','FOX & FIR','MUIR','WEST BAKERY','BRAE','LOCH COFFEE','NORTH BANK','RIVA GARAGE']
 const tones=['#27473e','#763831','#21465b','#8b542c','#34383b']
 function shop(x,z,w,d,y){
  for(const side of [-1,1]){
   const Z=z+side*(d/2+.24),angle=side>0?0:PI
   const theme=tones[floor(rng()*tones.length)],col=new T.Color(theme)
   block(x,y+1.93,Z,w-.24,3.98,.49,col)
   const name=names[floor(rng()*names.length)]
   placard(x,y+3.38,Z+side*.27,5.1,1.01,angle,name,theme)
   for(const hand of [-1,1]){
    const X=x+hand*w*.27,W=w*.39
    block(X,y+1.58,Z+side*.29,W,2.24,.14,0x243b43)
    block(X,y+.46,Z+side*.37,W+.16,.17,.27,white)
    for(let i=-1;i<=1;i++)block(X+i*W*.25,y+1.58,Z+side*.38,.065,2.22,.075,0xb7ad8a)
    block(X,y+2.25,Z+side*.39,W,.056,.075,0xb7ad8a)
    if(rng()<.72){
     block(X,y+2.72,Z+side*.91,W+.26,.16,1.42,col)
     for(let i=0;i<11;i++)block(X+(i-5)*W/11,y+2.52,Z+side*1.56,W/11,.32,.13,i%2?white:col)
    }
   }
   block(x,y+1.35,Z+side*.29,1.8,2.67,.17,0x18272c)
   block(x,y+1.86,Z+side*.4,1.37,1.25,.1,0x607880)
  }
 }
 for(const args of shops)shop(...args)
 // Bridge lamp standards, festival pennants, race staging.
 for(let x=-595,i=0;x<160;x+=40,i++)for(const side of [-1,1]){
  const z=-400+side*6.86
  block(x,28.46,z,.16,7.1,.16,black,pole)
  block(x,31.9,z-side*.78,.15,.13,1.73,black)
  block(x,31.8,z-side*1.45,.42,.19,.91,white)
  if(i%2===1||x>-100)flag(x+1.4,24,z,.5*PI,i)
 }
 for(const x of [13,-545]){
  for(const s of [-1,1]){
   block(x,27.34,-400+6.32*s,.64,6.65,.72,black)
   for(let j=0;j<4;j++)block(x,24.62+j*.62,-400+6.32*s,.7,.24,.8,j%2?white:red)
  }
  block(x,30.23,-400,1,1.4,13.8,black)
  for(const a of [-1,1])placard(x+.51*a,30.23,-400,7.8,1.24,PI*.5*a,x>0?'RIVA   /   HIGHLANDS':'LOCH   BRIDGE','#172c30','#d3ff63')
 }
 // Navigation boards, brake markers, drystone verges, heather and scree.
 for(const r of roads){
  const urban=['Улица','Ратушная улица','Северный тракт'].includes(r.name)
  const pts=r.points
  if(r===strip)continue
  for(let i=2;i<pts.length-3;i+=2){
   const p=pts[i],q=pts[i+1],a=atan2(q.x-p.x,q.z-p.z)
   const point=(d,l=0)=>[p.x+cos(a)*d+sin(a)*l,p.z-sin(a)*d+cos(a)*l]
   for(const side of [-1,1]){
    const edge=r.width*.5
    const [x,z]=point(side*(edge+1.45)),y=land(x,z)
    if(nearby(x,z,.85)||shore(x,z)<1.07)continue
    if(urban){
     if(i%16===2){
      block(x,y+.38,z,.74,.85,.74,0x5b554c,pole)
      verges.push([x,y+.77,z,.87])
      for(let j=0;j<6;j++)block(x+sin(j)*.42,y+1.17,z+cos(j)*.42,.32,.28,.32,j%2?0xa03959:0xe79858,boulder)
     }
     if(i%34===0){
      const [u,v]=point(side*(edge+4.4))
      block(u,y+1.31,v,1.13,2.64,1.13,red,box,a)
      for(let j=0;j<3;j++)for(let k=0;k<5;k++){
       const l=(j-1)*.31
       block(u+cos(a)*1.13*.501+sin(a)*l,y+.57+k*.337,v-sin(a)*1.13*.501+cos(a)*l,.021,.274,.25,0x354956,box,a)
       block(u-cos(a)*1.13*.501+sin(a)*l,y+.57+k*.337,v+sin(a)*1.13*.501+cos(a)*l,.021,.274,.25,0x354956,box,a)
      }
      block(u,y+2.34,v,1.16,.22,1.16,white,box,a)
      block(u,y+2.68,v,1.25,.18,1.25,red,box,a)
     }
     continue
    }
    if(i%80===4&&side===1){
     const text=r===pass?'↑   HIGH PASS':r===highway?'A7   /   COAST':p.z>0?'A4   /   VALE':'LOCH   ROAD'
     block(x,y+1.4,z,.1,3,.1,steel,pole)
     placard(x,y+2.64,z,3.64,.96,a+PI,text,r===highway?'#1a4779':'#184e42')
    }
    if(r===pass||r===forest||r.name==='Горный въезд'){
     const prev=pts[i-2],turn=Math.sin(a-atan2(p.x-prev.x,p.z-prev.z))
     if(turn*side<-.09){
      block(x,y+1,z,.1,2.2,.1,black)
      placard(x,y+1.57,z,2.5,.9,a+PI,turn<0?'❯ ❯ ❯':'❮ ❮ ❮','#161c21','#ffe347')
     }
     for(let n=0;n<3;n++){
      const [u,v]=point(side*(edge+4+rng()*24),rng()*8-4)
      if(nearby(u,v,3))continue
      const scale=1+rng()**2*(r===pass?7:4)
      if(nearby(u,v,scale*.65+1))continue
      block(u,land(u,v)-.28,v,scale,.32*scale+rng()*scale*.42,.87*scale,[0x777469,0x6a6862,0x545646][n],boulder,rng()*5)
     }
    }
    if(r===highway){
     block(x,24.68,z,.21,.33,8.15,steel,box,a);block(x,24.4,z,.16,.8,.16,black)
    }else if(rng()<.58){
     for(let j=0;j<4;j++){
      const [u,v]=point(side*(edge+2.6+rng()*2.2),rng()*8-4)
      if(!nearby(u,v,1.2))verges.push([u,land(u,v)-.11,v,1.05+rng()*1.35])
     }
    }
   }
  }
 }
 // Zebra crossings and signal heads.
 for(const x of [680,880,1080,1280])for(const z of [-820,-610,-400,-200]){
  for(const side of [-1,1]){
   for(let j=-5;j<=5;j++)block(x+side*12,height(x+side*12,z+j)+.055,z+j,3,.018,.52,white)
   const u=x+side*8.6,v=z+8.9*side,h=land(u,v)
   block(u,h+1.69,v,.115,3.4,.115,black,pole)
   block(u,h+3,v,.47,1.26,.39,black)
   for(let j=-1;j<2;j++)block(u+side*.209,h+3+j*.37,v,.12,.25,.25,j===-1?0x55e795:0x161b18,boulder)
  }
 }
 // Highway portals and two drag timing arches.
 for(const x of [-1570,-1110,345,1390]){
  for(const s of [-1,1]){
   block(x,28,50+s*14,.39,8,.39,steel)
   block(x,32,50+s*7,.45,.45,14,steel)
   placard(x+s*.32,31.8,50+s*6.8,10,2.4,s*PI/2,s===1?'←   LOCH   /   A7':'M6   /   EAST   →','#174574')
  }
 }
 for(const x of [-1505,-1118]){
  for(const s of [-1,1]){
   block(x,21,1060+s*6,.68,6,.68,black)
   for(let j=0;j<4;j++)block(x,18.86+j*.74,1060+s*6,.75,.3,.75,j%2?white:red)
  }
  block(x,23.76,1060,.79,1.52,12.7,black)
  placard(x-.41,23.76,1060,6.6,1.3,-PI/2,x===-1505?'RIVA   DRAG':'FINISH   /   402','#172c30','#d3ff63')
 }
 for(let x=-1520;x<-1080;x+=20){
  for(const side of [-1,1]){
   flag(x,18,1060+side*14.5,-1,x/20)
   for(let i=0;i<5;i++){
    block(x+i*4,18.49,1060+side*12.7,3.98,.97,.56,i%2?white:red)
   }
  }
 }
 for(let i=0;i<5;i++){
  const x=-1470+i*88,z=986
  block(x,23,z,68,12,43,steel)
  block(x,29.52,z,70,1.2,45,black)
  block(x,23,z+21.64,55,10,.4,0x293941)
  for(let j=0;j<5;j++)block(x-24+j*12,23,z+21.9,.2,10,.38,steel)
  placard(x,28,z+22.1,10,2,0,'HANGAR   0'+(i+1),'#293942')
  obstacles.push([x,z,35,23])
 }
 block(-1330,32,1108,10,30,10,0xa39b89)
 block(-1330,47,1108,16,5,16,0x244155)
 block(-1330,50,1108,17,1,17,black)
 block(-1330,56,1108,.15,12,.15,red)
 obstacles.push([-1330,1108,9,9])
 // Country airfield, runway thresholds and parked prop planes.
 for(let i=0;i<4;i++){
  const x=-1440+i*165,z=1017
  block(x,18.55,z,.9,1,5,white)
  block(x,19.05,z,1.48,1.5,8,white)
  block(x,20,z,1.34,.9,2,0x223f51)
  block(x,19.33,z,12,.21,1.76,white)
  block(x,20,z-3.5,.26,2,1.45,red)
  block(x,19.66,z-3.2,4.3,.16,1.3,white)
  block(x,19.14,z+4.1,.14,2.84,.12,black)
  for(const s of [-1,1])block(x+s*5.73,19.35,z,.6,.24,1.8,red)
  obstacles.push([x,z,6,4])
 }
 for(let i=0;i<6;i++)for(const s of [-1,1])block(-1470,18.09,1060+s*(2+i*2),28,.025,1.28,white)
 for(let i=0;i<7;i++){
  const x=-1380+i*235,z=720+sin(i*4)*110
  if(nearby(x,z,38))continue
  const y=land(x,z)
  block(x,y+27,z,3,56,3,white,pole)
  const rotor=new T.Group()
  rotor.position.set(x,y+55,z+2.5)
  for(let k=0;k<3;k++){
   const blade=new T.Mesh(new T.BoxGeometry(1.38,29,.47).translate(0,14.4,0),new T.MeshStandardMaterial({color:white}))
   blade.rotation.z=k*PI*2/3;rotor.add(blade)
  }
  scene.add(rotor);moving.push(rotor)
 }
 for(let i=0;i<640;i++){
  const x=rng()*3470-1740,z=200+rng()*1060
  if(nearby(x,z,16)||abs(z-1060)<115&&x< -375||x>910&&z>1040)continue
  block(x,land(x,z)+.77,z,1.85,1.74,1.74,0xb08a4a,barrel,rng()*PI)
 }
 // Masts, cabins and hulls at the sea piers and on the loch.
 for(let i=0;i<25;i++){
  const lake=i<12,x=lake?-400+rng()*385:985+floor((i-12)/2)*70,z=lake?-560-rng()*700:coast(x-15)+35+i%2*28
  if(lake&&shore(x,z)>.94)continue
  const y=lake?12:0
  block(x,y+.83,z,5,2.06,13,i%3===0?red:0x263e53)
  block(x,y+1.88,z,5.2,.37,13.2,white)
  block(x,y+2.9,z,3.4,2.3,5,white)
  block(x,y+3.45,z,3.46,.74,5.06,0x29434e)
  block(x,y+9,z,.14,17,.14,steel,pole)
  block(x+1.22,y+16,z,2.41,1.23,.1,i%2?red:gold)
 }
 for(const {map,items} of signs.values()){
  const m=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map}),items.length),o=new T.Object3D()
  items.forEach(([x,y,z,w,h,a],i)=>{o.position.set(x,y,z);o.rotation.y=a;o.scale.set(w,h,1);o.updateMatrix();m.setMatrixAt(i,o.matrix)})
  scene.add(m)
 }
 return {verges,boulder,update(dt){for(const rotor of moving)rotor.rotation.z+=dt*.67}}
}

