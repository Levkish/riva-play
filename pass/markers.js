import * as T from 'three'
import {gateDistances} from './stage.js'
import {geometryBatch} from './static.js'

const lime=0xd4ff49, ink=0x172630, steel=0x737d80

// Each pair of sign faces shares the road tangent at its own station.
// The same physical chevron points the other way on the return stage.
export function roadside(){
  const g=geometryBatch()
  function local(x,y,z,theta){
    const s=Math.sin(theta),c=Math.cos(theta)
    return (u,h,v)=>[x+c*u+s*v,y+h,z-s*u+c*v]
  }
  function delineator(x,y,z,theta,side){
    const at=local(x,y,z,theta)
    g.box(x,y+.21,z,.116,.75,.093,0xd3cfc2,0,0,theta)
    g.box(x,y+.707,z,.118,.244,.095,0x202428,0,0,theta)
    g.box(x,y+.858,z,.116,.058,.093,0xe6e1d6,0,0,theta)
    for(const dir of [-1,1]){
      const d=.049*dir,w=.039*dir
      g.quad(at(-w,.639,d),at(w,.639,d),at(w,.782,d),at(-w,.782,d),side===dir?0xe9ebd9:0xee3d28)
    }
  }
  function chevron(x,y,z,theta,side){
    g.box(x,y+.47,z,.077,1.33,.079,0x868880,0,0,theta)
    g.box(x,y+1.49,z,1.22,.81,.065,0x7f847d,0,0,theta)
    const at=local(x,y+1.49,z,theta)
    for(const dir of [-1,1]){
      const d=.037*dir,w=.594*dir
      g.quad(at(-w,-.39,d),at(w,-.39,d),at(w,.39,d),at(-w,.39,d),0x11151a)
      const tip=(u,h)=>at(-side*u,h,.044*dir)
      const shape=(...v)=>g.quad(...(side===dir?v.reverse():v),0xffcf39)
      shape(tip(-.285,-.316),tip(-.046,-.316),tip(.29,0),tip(.051,0))
      shape(tip(.051,0),tip(.29,0),tip(-.046,.316),tip(-.285,.316))
    }
  }
  function finish(scene,material){
    return g.mesh(scene,material)
  }
  return {delineator,chevron,box:g.box,finish}
}
const W=1536,H=768
const rect=(x,y,w,h)=>[(x+1)/W,1-(y+h-1)/H,(x+w-1)/W,1-(y+1)/H]
const crest=rect(0,0,W,162), stripe=rect(0,178,W,64)
function signage(){
  const image=document.createElement('canvas')
  image.width=W; image.height=H
  const c=image.getContext('2d')
  const dark='#10212a',green='#d4ff49',white='#f6f7ee'
  const draw=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  draw('white',0,0,W,H)
  draw(dark,0,0,W,162)
  const logo=new Path2D('M0 29 24 2h10L10 29zM15 29 39 2h21L48 15h-9l7-7h-5L23 29zm16-9h16l6 9H41l-3-5-4 5H23z')
  c.save();c.translate(300,36);c.scale(2.84,2.84)
  c.fillStyle=green;c.fill(logo);c.restore()
  c.font='italic 900 106px Arial';c.fillStyle=white
  c.fillText('HEATHER PASS',519,119,728)
  for(const sign of [-1,1]){
    c.save();c.translate(sign>0?0:W,0);c.scale(sign,1);c.transform(1,0,-.55,1,0,0)
    draw(green,0,0,198,162);draw(green,212,0,22,162);draw(green,248,0,8,162)
    c.restore()
  }
  draw('#dedfcd',0,178,W,64)
  for(let i=0;i<48;i++)draw('#1a2327',i*32,178+(i%2)*32,32,32)
  for(let n=0;n<3;n++){
    c.save();c.translate(n*148,264)
    draw(n===0?dark:green,0,0,128,488)
    c.fillStyle=n===0?green:dark
    c.save();c.translate(14,32);c.scale(1.7,1.7);c.fill(logo);c.restore()
    c.save();c.translate(96,391);c.rotate(-Math.PI/2)
    c.font='italic 900 99px Arial'
    c.fillText(n===0?'RIVA':'0'+n,n===0?0:65,0,266)
    c.restore()
    c.transform(1,-.38,0,1,0,0)
    draw(n===0?green:dark,0,463,128,11)
    draw(n===0?green:dark,0,483,128,40)
    c.restore()
  }
  const map=new T.CanvasTexture(image)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

// Banners are double-faced, including on the descent. The numbers always
// count from the current starting bay. There is no full-scene lighting pass.
export function raceMarkers(scene,points,width,solid,obstacles) {
  const end=points.at(-1).s
  const all=[], signals=[]
  const material=new T.MeshStandardMaterial({map:signage(),vertexColors:true,roughness:.73,envMapIntensity:.35})
  function frame(s){
    const t=s*(points.length-1)/end, i=Math.floor(t),a=points[i],b=points[i+1]
    const group=new T.Group()
    group.position.lerpVectors(a,b,t-i)
    group.rotation.y=Math.atan2(-a.rz,a.rx)
    const register=(x,r,h)=>{
      const X=group.position.x+x*a.rx,Z=group.position.z+x*a.rz
      solid(X,Z,r)
      if(h)obstacles.push([X,Z,.52,.52,h])
    }
    scene.add(group);all.push(group)
    return {group,register}
  }
  for(const s of [53,end-65]){
    const {group,register}=frame(s)
    const g=geometryBatch(), box=g.box
    const x=width(s)+1.08, y=5.56
    // Aluminium triangular trusses, footings and impact sleeves.
    for(const sign of [-1,1]){
      const u=sign*x
      register(u,1.48,6.5)
      box(u,.42,0,.95,1.7,.98,ink)
      box(u,1.21,0,.96,.08,.99,lime)
      for(const d of [-1,1]){
        for(const z of [-.3,.3])box(u+.29*d,y*.5,z,.083,y+.9,.083,steel)
        for(let i=0;i<7;i++){
          box(u,1.56+i*.59,d*.3,.057,.84,.057,steel,i%2?.78:-.78)
          box(u+.29*d,1.56+i*.59,0,.057,.84,.057,steel,0,i%2?.78:-.78)
        }
      }
      box(u,5.79,0,.82,1.25,.84,ink)
      box(u,6.35,0,.86,.09,.87,lime)
      box(0,y+.34*sign,0,x*2,.1,.62,steel)
    }
    box(0,y,0,2*x,.69,.36,ink)
    for(const d of [-1,1]){
      const w=d*(x-.44), z=d*.44
      g.quad([-w,y-.47,z],[w,y-.47,z],[w,y+.74,z],[-w,y+.74,z],0xffffff,crest)
    }
    box(0,4.84,0,2.27,.52,.6,0x0b1216)
    for(const dir of [-1,1])box(0,5.07,dir*.41,2.46,.06,.37,ink)
    g.mesh(group,material)
    // Only the start facing the driver has lit lamps.
    const facing=s<end/2?1:-1
    const lamp=new T.InstancedMesh(new T.CircleGeometry(.17,16),new T.MeshBasicMaterial({toneMapped:false}),3)
    const m=new T.Matrix4().makeRotationY(facing===1?0:Math.PI)
    for(let i=0;i<3;i++)lamp.setMatrixAt(i,m.setPosition((i-1)*.65*facing,4.827,.31*facing))
    group.add(lamp)
    signals.push({lamp,reverse:facing<0,step:-1})
  }
  for(const [k,s] of gateDistances(end).entries()){
    const {group,register}=frame(s)
    const g=geometryBatch(), bay=k===0||k===3
    const size=bay?4.6:3.72
    const span=k===3?9.15:width(s)+(bay?.15:.75)
    for(const side of [-1,1]){
      const x=side*span
      register(x,1.02,0)
      g.box(x,.45,0,.27,1.15,.28,ink)
      g.box(x,size*.5,0,.058,size+.64,.058,0x434d52)
      g.box(x,.92,0,.28,.13,.29,lime)
      // A curved sail with a sewn, tapered upper edge.
      for(const d of [-1,1]){
        const number=bay?0:d>0?k:3-k
        const point=(u,v)=>[x+side*(.015+u*size*.217*(1-.18*v*v)),
          1.24+(size-.94)*v-.36*u*v**4,.09*Math.sin(v*9+.42)*u]
        for(let i=0;i<10;i++){
          const a=i/10,b=(i+1)/10,l=side*d>0?0:1,r=1-l
          const tex=rect(number*148,264,128,488)
          const dv=tex[3]-tex[1]
          g.quad(point(l,a),point(r,a),point(r,b),point(l,b),0xffffff,
            [tex[0],tex[1]+a*dv,tex[2],tex[1]+b*dv])
        }
      }
    }
    if(bay){
      const w=span-.41,h=.032,d=w/24
      g.quad([-w,h,d],[w,h,d],[w,h,-d],[-w,h,-d],0xdfded5,stripe)
    }
    g.mesh(group,material)
  }
  const color=new T.Color()
  return function update(run,p){
    for(const group of all)group.visible=group.position.distanceToSquared(p)<240*240
    for(const entry of signals){
      const step=run.reverse!==entry.reverse?0:run.phase==='countdown'?4-Math.ceil(run.countdown):run.active&&run.elapsed<3?4:0
      if(step===entry.step)continue
      entry.step=step
      for(let i=0;i<3;i++)entry.lamp.setColorAt(i,color.set(step===4?0x89ff56:step>i?0xff3820:0x394147))
      entry.lamp.instanceColor.needsUpdate=true
    }
  }
}
