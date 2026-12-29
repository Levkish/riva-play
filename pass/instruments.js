const {PI, sin, cos, round, max, min, atan2, hypot} = Math
const TAU=2*PI
const accent='#d4ff49'
function circle(ctx,x,y,r,color) {
  ctx.fillStyle=color
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()
}
function tip(c,x,y,rotation,size) {
  c.save()
  c.translate(x,y)
  c.rotate(rotation)
  c.scale(size,size)
  c.lineJoin='round'
  c.beginPath()
  c.moveTo(0,-1.16);c.lineTo(.79,.88);c.lineTo(0,.52);c.lineTo(-.79,.88);c.closePath()
  c.strokeStyle='#101d1c';c.lineWidth=.25;c.stroke()
  c.fillStyle='white';c.fill()
  c.restore()
}
function routePath(points,scale=1){
  const path=new Path2D()
  for(let i=0;i<points.length;i+=3)path.lineTo(points[i].x*scale,points[i].z*scale)
  return path
}
// Relief, contours and coastline are drawn just once from the same elevation
// function used under the tyres, then rotated under the fixed position arrow.
const charts=new WeakMap()
function relief(points,height) {
  const view={x:Infinity,z:Infinity,right:-Infinity,bottom:-Infinity}
  for(const p of points){
    view.x=min(view.x,p.x);view.z=min(view.z,p.z)
    view.right=max(view.right,p.x);view.bottom=max(view.bottom,p.z)
  }
  const pad=210,grid=6
  const west=Math.floor(view.x-pad),north=Math.floor(view.z-pad)
  const tile=document.createElement('canvas'),c=tile.getContext('2d')
  const cols=Math.ceil((view.right+pad-west)/grid),rows=Math.ceil((view.bottom+pad-north)/grid)
  tile.width=cols*grid;tile.height=rows*grid
  const data=new Float32Array(cols*rows)
  c.fillStyle='#153644';c.fillRect(0,0,tile.width,tile.height)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const x=i*grid,z=j*grid, h=height(x+west,z+north)
    const ix=j*cols+i
    data[ix]=h
    if(h<=0)continue
    const light=min(8,max(-6,(h-data[ix-1])*.86+(h-data[ix-cols])*.42))||0
    c.fillStyle='hsl('+(164-min(1,h/420)*74)+' 19% '+(19+light+h*.034)+'%)'
    c.fillRect(x,z,grid,grid)
  }
  c.beginPath()
  for(let i=1;i<cols;i++)for(let j=1;j<rows;j++){
    const ix=j*cols+i,h=data[ix],x=i*grid,z=j*grid
    for(let k=Math.ceil(h/12)*12;k>h-24 && k>=0;k-=12){
      const cross=(a,b)=>a>b?(a>=k&&b<k):(b>=k&&a<k)
      const u=data[ix-1],v=data[ix-cols],w=data[ix-1-cols]
      const cuts=[]
      if(cross(h,u))cuts.push([x-grid*(h-k)/(h-u),z])
      if(cross(h,v))cuts.push([x,z-grid*(h-k)/(h-v)])
      if(cross(u,w))cuts.push([x-grid,z-grid*(u-k)/(u-w)])
      if(cross(v,w))cuts.push([x-grid*(v-k)/(v-w),z-grid])
      if(cuts.length>=2){c.moveTo(...cuts[0]);c.lineTo(...cuts[1])}
    }
  }
  c.strokeStyle='rgba(226,243,216,.18)';c.lineWidth=.9;c.stroke()
  const chart={tile,west,north,view}
  charts.set(points,chart)
  return chart
}
export function instruments(root,points,height){
  const map=root.querySelector('.route-map'), c=map.getContext('2d')
  const road=routePath(points), {tile,west,north}=relief(points,height)
  const dial=root.querySelector('.tach'), d=dial.getContext('2d')
  const scale=map.width/200
  function rotateMap(p,yaw,speed,run){
    c.setTransform(scale,0,0,scale,100*scale,100*scale)
    c.save()
    c.clearRect(-100,-100,200,200)
    c.beginPath();c.arc(0,0,98,0,TAU);c.clip()
    c.translate(0,21)
    c.rotate(yaw)
    const zoom=1.04-min(.36,speed*.012)
    c.scale(zoom,zoom)
    c.translate(-p.x,-p.z)
    c.drawImage(tile,west,north)
    c.lineJoin='round';c.lineCap='round'
    c.strokeStyle='#0c191f';c.lineWidth=9/zoom;c.stroke(road)
    c.strokeStyle=accent;c.lineWidth=5/zoom;c.stroke(road)
    for(const s of run.gates) {
      const q=points[round(s)]
      if(hypot(q.x-p.x,q.z-p.z)*zoom>124)continue
      const end=s===run.marks.at(-1),start=!run.marks.includes(s)
      if(start)continue
      const size=(end?8:4)/zoom
      circle(c,q.x,q.z,size+2/zoom,'#142527')
      circle(c,q.x,q.z,size,'white')
      if(end){
        c.fillStyle='#192426'
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(!((i+j)%2))c.fillRect(q.x+(i-.5)*size*.6,q.z+(j-.5)*size*.6,size*.6,size*.6)
      }
    }
    c.restore()
    c.beginPath()
    c.moveTo(0,21);c.lineTo(-25,-26);c.lineTo(25,-26);c.closePath()
    const vision=c.createLinearGradient(0,21,0,-26)
    vision.addColorStop(0,'#fff9');vision.addColorStop(1,'#fff0')
    c.fillStyle=vision;c.fill()
    tip(c,0,21,0,11)
    c.strokeStyle='#f4ffe4af';c.lineWidth=1.5
    c.beginPath();c.arc(0,0,97.5,0,TAU);c.stroke()
    const bearing=atan2(21-91*cos(yaw),91*sin(yaw))
    const x=cos(bearing)*85,y=sin(bearing)*85
    circle(c,x,y,9,'#122420')
    c.font='900 11px Arial';c.fillStyle='#fff';c.textAlign='center';c.fillText('N',x,y+4)
  }
  // Draw the static face once. RPM and needle are refreshed separately.
  const face=document.createElement('canvas')
  face.width=face.height=dial.width
  const f=face.getContext('2d'), k=dial.width/240
  const start=PI*.81,sweep=PI*1.38
  f.setTransform(k,0,0,k,k*120,k*120)
  f.textAlign='center';f.textBaseline='middle'
  for(let i=0;i<=40;i++){
    const a=start+sweep*i/40
    const major=i%5===0
    f.beginPath()
    f.moveTo(cos(a)*102,sin(a)*102)
    f.lineTo(cos(a)*(major?92:98),sin(a)*(major?92:98))
    f.lineWidth=major?2:1
    f.strokeStyle=i>32?'#ff6864':major?'#ffffffdd':'#ffffff81'
    f.stroke()
    if(major){
      f.fillStyle=i>32?'#ff8b76':'#ffffffda'
      f.font='bold 11px Arial';f.fillText(i/5,cos(a)*82,sin(a)*82)
    }
  }
  function tach(rpm) {
    d.resetTransform();d.clearRect(0,0,dial.width,dial.height)
    d.drawImage(face,0,0)
    d.setTransform(k,0,0,k,k*120,k*120)
    const end=start+sweep*min(1,rpm/8000)
    function arc(a,b,color,width){
      d.beginPath();d.lineWidth=width;d.strokeStyle=color
      d.arc(0,0,109,a,b);d.stroke()
    }
    arc(start,start+sweep,'#ffffff3b',5)
    arc(start+sweep*.82,start+sweep,'#ff5451',5)
    arc(start,end,rpm>6500?'#ff6458':accent,6)
    d.rotate(end)
    d.beginPath();d.moveTo(114,-3);d.lineTo(114,3);d.lineTo(77,0);d.closePath()
    d.fillStyle='white';d.fill()
  }
  let prev=-1, last=-1,x=Infinity,z=Infinity,angle=0,kph=0,reverse
  return (now,p,yaw,s,run)=>{
    if(now-last<33 && now>last)return
    last=now
    const speed=hypot(s.u,s.v)
    if(Math.abs(x-p.x)+Math.abs(z-p.z)>.08||Math.abs(angle-yaw)>.001||Math.abs(speed-kph)>.1||reverse!==run.reverse){
      rotateMap(p,yaw,speed,run)
      x=p.x;z=p.z;angle=yaw;kph=speed;reverse=run.reverse
    }
    if(Math.abs(s.rpm-prev)>12){tach(s.rpm);prev=s.rpm}
  }
}

export function overview(canvas,points,p,yaw,run) {
  const c=canvas.getContext('2d')
  const {tile,west,north,view}=charts.get(points)
  const w=canvas.width,h=canvas.height
  const scale=min((w-190)/(view.right-view.x),(h-172)/(view.bottom-view.z))
  const ox=w/2-(view.x+view.right)*.5*scale,oz=h/2-(view.z+view.bottom)*.5*scale
  const x=q=>ox+q.x*scale,y=q=>oz+q.z*scale
  c.resetTransform()
  c.fillStyle='#153644';c.fillRect(0,0,w,h)
  c.save()
  c.translate(ox,oz);c.scale(scale,scale)
  c.drawImage(tile,west,north)
  c.restore()
  const shade=c.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,'#0c192944');shade.addColorStop(.68,'#07162538');shade.addColorStop(1,'#0c1a21d9')
  c.fillStyle=shade;c.fillRect(0,0,w,h)
  c.lineJoin='round';c.lineCap='round'
  const road=new Path2D()
  for(const q of points)road.lineTo(x(q),y(q))
  c.strokeStyle='#0a1a1e';c.lineWidth=24;c.stroke(road)
  c.strokeStyle=run.drill?'#94a9a2':accent;c.lineWidth=12;c.stroke(road)
  if(run.drill){
    const active=new Path2D()
    for(const q of points){
      const d=run.along(q.s)
      if(d>=run.drill.start&&d<=run.drill.end)active.lineTo(x(q),y(q))
    }
    c.strokeStyle=accent;c.stroke(active)
  }
  c.textAlign='center';c.textBaseline='middle'
  c.font='900 33px Arial'
  for(const [i,s] of run.marks.slice(0,2).entries()){
    const q=points[round(s)]
    circle(c,x(q),y(q),29,'#142527')
    circle(c,x(q),y(q),23,'#f9fcf6')
    c.fillStyle='#142527';c.fillText(String(i+1),x(q),y(q)+2)
  }
  for(const [i,label] of ['ОЗЕРО','ВЕРШИНА'].entries()){
    const q=points[i?points.length-1:0]
    const end=Boolean(i)!==run.reverse
    circle(c,x(q),y(q),19,'#101d23')
    circle(c,x(q),y(q),12,end?'#fff':accent)
    const tx=min(w-113,max(97,x(q))),ty=y(q)+48
    const width=c.measureText(label).width+29
    c.fillStyle='#13262d';c.fillRect(tx-width/2,ty-22,width,45)
    c.fillStyle=end?'white':accent;c.fillText(label,tx,ty+1)
  }
  c.fillStyle='#f0f3e7';c.font='bold 27px Arial'
  c.fillRect(w-48-200*scale,h-43,200*scale,5)
  c.fillText('200 м',w-48-100*scale,h-71)
  c.fillText('N',53,94);tip(c,53,49,0,19)
  tip(c,x(p),y(p),-yaw,28)
}
