import * as T from 'three'
const lanes=['wet','gravel','dirt','grass','sand']
export const strip=x=>x<104?'dry':lanes[Math.min(4,Math.floor((x-104)/18))]
export function course(scene,sun,direction,art){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=4096
 const c=canvas.getContext('2d')
 c.scale(1024/400,4096/1300);c.translate(200,650)
 c.fillStyle='#484a4d';c.fillRect(-200,-650,400,1300)
 c.lineWidth=.48;c.strokeStyle='#ecebe5';c.textAlign='center';c.font='bold 5px sans-serif'
 lanes.forEach((name,i)=>{
  const x=104+i*18
  c.fillStyle=['#35414c','#817972','#77503a','#506632','#caa671'][i]
  c.fillRect(x,-650,18,1300)
  c.fillStyle='white';c.fillText(name,x+9,528,17)
 })
 for(const x of [-6,6])c.fillRect(x,-450,.45,1000)
 for(let i=0;i<=10;i++){
  const z=550-i*100;c.fillRect(-6,z,12,.45);c.fillText(i*100,12,z)
 }
 for(const r of [25,50]){
  c.beginPath();c.arc(-87,445,r,0,Math.PI*2);c.stroke()
  c.fillText('R'+r,-87,443+r)
 }
 c.strokeStyle='#f9c747';c.setLineDash([4,3])
 c.beginPath();c.moveTo(-87,340);c.bezierCurveTo(-87,250,-170,280,-170,195)
 c.bezierCurveTo(-170,110,-87,140,-87,50);c.lineTo(-87,-70)
 c.arc(-122,-70,35,0,-Math.PI,true);c.lineTo(-157,30);c.stroke()
 const cone=new T.Mesh(new T.ConeGeometry(.34,1,12),new T.MeshStandardMaterial({color:0xff6011}))
 for(let i=0;i<15;i++){
  const m=cone.clone();m.position.set(50,.5,500-i*22);scene.add(m)
  c.beginPath();c.arc(50,500-i*22,1,0,7);c.stroke()
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const ground=new T.Mesh(new T.PlaneGeometry(400,1300),new T.MeshStandardMaterial({map}))
 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground)
 return {obstacles:[],blocked:(x,z)=>Math.abs(x)>198||Math.abs(z)>648,
 update(p,t){art.breeze.value=t;sun.target.position.copy(p);sun.position.copy(p).addScaledVector(direction,150)}}
}
