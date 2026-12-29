import * as T from 'three'

// Map the LCDs and mirrors onto the existing curved surfaces. The SLK file
// combines several unrelated parts into one mesh per material, so identify
// faces by local position and normal instead of depending on triangle order.
function surface(model,parts,texture,brightness){
 const pos=[],uv=[],p=new T.Vector3(),normal=new T.Vector3()
 model.traverse(o=>{
  if(!o.isMesh)return
  const match=parts.find(([pattern])=>pattern.test(o.name))
  if(!match)return
  const {index,attributes:a}=o.geometry
  const faces=index?.array
  const n=faces?.length??a.position.count
  for(let i=0;i<n;i+=3){
   const start=pos.length
   for(let j=0;j<3;j++){
    const id=faces?faces[i+j]:i+j
    p.fromBufferAttribute(a.position,id)
    normal.fromBufferAttribute(a.normal,id)
    const coords=match[1](p.x,p.y,p.z,normal)
    if(!coords){pos.length=start;uv.length=start/3*2;break}
    pos.push(p.x,p.y,p.z)
    uv.push(...coords)
   }
  }
 })
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const material=new T.MeshBasicMaterial({map:texture,color:new T.Color().setScalar(brightness),
  side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 const mesh=new T.Mesh(geometry,material)
 model.add(mesh)
 return mesh
}
function instruments(model,route){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=256
 const ctx=canvas.getContext('2d')
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.generateMipmaps=false
 map.minFilter=T.LinearFilter
 const panel=surface(model,[
  [/^gaugeCluster/, (x,y)=>[(x>.35?.25:0)+(.5+((x>.35?.4608:.2487)-x)/.112)*.25,.25+(y-.706)/.224]],
  [/^body_a_3_/, (x,y,z)=>{
    if(z>.166&&z<.192&&x>-.101&&x<.051&&y>.634&&y<.718)return [(.049-x)/.148*.5,.5+(y-.635)/.082*.5]
    if(x>.312&&x<.395&&y>.669&&y<.752&&z>.231&&z<.245)return [.5+(.392-x)/.075*.25,(y-.67)/.081*.5]
   }]
 ],map,.98)
 const routePath=new Path2D()
 for(let i=0;i<route.length;i+=4)routePath.lineTo(route[i].x,route[i].z)
 function dial(cx,rpm){
  ctx.save();ctx.translate(cx,192)
  ctx.strokeStyle='#c9d8e6';ctx.lineWidth=2
  ctx.beginPath();ctx.arc(0,0,60,0,2*Math.PI);ctx.stroke()
  ctx.fillStyle='#e7e9f2'
  ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
  for(let i=0;i<=32;i++){
   const a=(i/32*1.48+.76)*Math.PI
   const c=Math.cos(a),s=Math.sin(a)
   ctx.strokeStyle=rpm&&i>26?'#ff3e22':'#f6fcff'
   ctx.beginPath();ctx.moveTo(c*55,s*55);ctx.lineTo(c*(i%4?51:45),s*(i%4?51:45));ctx.stroke()
   if(!(i%4))ctx.fillText(String(i*(rpm?.25:7.5)),c*35,s*35)
  }
  ctx.restore()
 }
 ctx.fillStyle='#0b131e';ctx.fillRect(0,0,512,256)
 dial(64,false);dial(192,true)
 const base=document.createElement('canvas')
 base.width=256;base.height=128
 base.getContext('2d').drawImage(canvas,0,128,256,128,0,0,256,128)
 function pointer(x,value){
  ctx.save()
  ctx.translate(x,192);ctx.rotate((.76+Math.min(1,value)*1.48)*Math.PI)
  ctx.fillStyle='#ff4026';ctx.fillRect(-9,-2,61,4)
  ctx.fillStyle='#d2e0eb';ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fill()
  ctx.restore()
 }
 function paint(state,car){
  const speed=Math.hypot(state.u,state.v)*3.6
  ctx.drawImage(base,0,128)
  pointer(64,speed/240);pointer(192,state.rpm/8000)
  ctx.fillStyle='#07121b';ctx.fillRect(256,128,128,128)
  ctx.textAlign='center';ctx.fillStyle='white'
  ctx.font='bold 50px Arial';ctx.fillText(String(Math.round(speed)),320,204)
  ctx.font='bold 22px Arial';ctx.fillStyle='#d4ff49'
  ctx.fillText(state.gear?'D'+state.gear:'R',320,160)
  ctx.font='bold 17px Arial';ctx.fillStyle='#b8ccda';ctx.fillText('km/h',320,231)
  ctx.fillStyle='#132832';ctx.fillRect(0,0,256,128)
  ctx.save()
  ctx.beginPath();ctx.rect(1,1,254,126);ctx.clip()
  ctx.translate(130,87);ctx.rotate(car.rotation.y)
  ctx.translate(-car.position.x,-car.position.z)
  ctx.lineWidth=14;ctx.strokeStyle='#0a141b';ctx.stroke(routePath)
  ctx.lineWidth=7;ctx.strokeStyle='#d4ff49';ctx.stroke(routePath)
  ctx.restore()
  ctx.beginPath();ctx.moveTo(130,70);ctx.lineTo(142,99);ctx.lineTo(130,94);ctx.lineTo(118,99);ctx.closePath()
  ctx.fillStyle='#ffffff';ctx.lineWidth=3;ctx.strokeStyle='#0b1521';ctx.stroke();ctx.fill()
  ctx.fillStyle='#e6edfe';ctx.font='italic bold 20px Arial';ctx.textAlign='left';ctx.fillText('RIVA',11,25)
  map.needsUpdate=true
 }
 return {panel,paint}
}

// A single, horizontally reversed view feeds all three mirrors. Only refresh
// it in cockpit view, at a lower cadence than the main camera. Never recompute
// the directional shadow map from the mirror pass.
function rearView(scene,renderer,car,model,tier){
 const size=[288,448,640][tier]
 const target=new T.WebGLRenderTarget(size,size/4,{depthBuffer:true})
 const rear=new T.PerspectiveCamera(26,4,.21,1490)
 const glass=surface(model,[
  [/^body_a_3_/,(x,y,z)=>{
   if(Math.abs(x)<.115&&y>.953&&y<1.017&&z>-.014&&z<.051)return [.5+(x-.006)*3.02,.52+(y-.985)*11.5]
  }],
  [/^bumperFDiamond.*chrome/,(x,y,z,n)=>{
   if(Math.abs(x)>.824&&y>.75&&y<.873&&z>-.006&&z<.074&&n.z<-.88&&Math.abs(n.y)<.13){
    return [(x>0?.83:.17)+(x-Math.sign(x)*.905)*2,.49+(y-.813)*8.5]
   }
  }]
 ],target.texture,.71)
 function draw(){
  rear.position.set(0,1.13,.37).applyQuaternion(car.quaternion).add(car.position)
  rear.rotation.set(-car.rotation.x-.054,car.rotation.y+Math.PI,0,'YXZ')
  const last=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
  const visible=model.visible
  try{
   renderer.shadowMap.autoUpdate=false
   model.visible=false
   renderer.setRenderTarget(target)
   renderer.render(scene,rear)
  }finally{
   renderer.setRenderTarget(last)
   renderer.shadowMap.autoUpdate=shadows
   model.visible=visible
  }
 }
 return {glass,draw}
}

export function cockpitDisplay(scene,renderer,car,model,points,tier){
 if(model.userData.label)return ()=>{}
 let dials,mirror,nextDials=0,nextMirror=0,live=false
 return function update(active,now,state){
  if(!active&&!live)return
  if(!active){
   dials.panel.visible=mirror.glass.visible=live=false
   return
  }
  dials??=instruments(model,points)
  mirror??=rearView(scene,renderer,car,model,tier)
  dials.panel.visible=mirror.glass.visible=true
  if(!live||now>=nextDials){
   dials.paint(state,car)
   nextDials=now+(tier?40:67)
  }
  if(!live||now>=nextMirror){
   mirror.draw()
   nextMirror=now+[100,55,33][tier]
  }
  live=true
 }
}
