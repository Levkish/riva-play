import * as T from 'three'
import {slidingPower} from './tyre-work.js'

const {min,max,hypot,sin,cos,exp}=Math
const sat=x=>min(1,max(0,x))
const attribute=(n,k,instanced=false)=>{
  const Type=instanced?T.InstancedBufferAttribute:T.BufferAttribute
  return new Type(new Float32Array(n*k),k).setUsage(T.DynamicDrawUsage)
}

// All four contact patches share one bounded strip buffer. The stride is in
// metres so high refresh displays do not use up a skid trail any faster.
function rubber(scene,capacity){
  const g=new T.BufferGeometry(),indices=[]
  const pos=attribute(capacity*4,3),data=attribute(capacity*4,4)
  g.setAttribute('position',pos);g.setAttribute('stamp',data)
  for(let i=0;i<capacity*4;i+=4)indices.push(i,i+1,i+2,i+1,i+3,i+2)
  g.setIndex(indices);g.setDrawRange(0,0)
  const time={value:0},recall={value:0}
  const marks=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{time,recall},transparent:true,side:T.DoubleSide,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec4 stamp;
      varying vec3 trail;
      uniform float time,recall;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        trail=stamp.xyz;
        float age=time+recall-stamp.w;
        trail.z*=step(0.,age)*(1.-smoothstep(27.,39.,age))*(1.-smoothstep(80.,160.,-p.z));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 trail;
      void main(){
        float x=abs(trail.x);
        float w=clamp(fwidth(x),.008,.5);
        float edge=1.-smoothstep(.72-w,1.,x);
        float line=smoothstep(.03,.07,abs(x-.37));
        float ridges=mix(.59+.41*line,1.,smoothstep(.07,.22,w));
        float tread=.93+.04*sin(trail.y*29.)+.03*sin(trail.y*53.+x*3.);
        gl_FragColor=vec4(.008,.009,.011,edge*ridges*tread*trail.z);
      }`
  }))
  marks.material.forceSinglePass=true
  marks.frustumCulled=false;marks.visible=false
  scene.add(marks)
  let written=0,last=0,dirty=0
  const ends=Array.from({length:4},()=>({set:false,x:0,z:0,dx:0,dz:0,d:0,left:0,right:0,strength:0}))
  function patch(i,p,strength,height) {
    const e=ends[i]
    if(strength<.01){e.set=false;return}
    const dx=p.x-e.x,dz=p.z-e.z,dist=hypot(dx,dz)
    if(!e.set||dist>7){
      e.set=true;e.x=p.x;e.z=p.z;e.d=e.strength=0
      return
    }
    const step=.24
    if(dist<step)return
    const a=dz/dist*.113,b=-dx/dist*.113
    if(!e.d){
      e.dx=a;e.dz=b
      e.left=height(e.x-a,e.z-b)+.036
      e.right=height(e.x+a,e.z+b)+.036
    }
    const pieces=Math.floor(dist/step)
    const vx=dx/dist*step,vz=dz/dist*step
    for(let n=0;n<pieces;n++){
      const x=e.x+vx,z=e.z+vz
      const l=height(x-a,z-b)+.036,r=height(x+a,z+b)+.036
      const k=written++%capacity*4
      pos.setXYZ(k,e.x-e.dx,e.left,e.z-e.dz)
      pos.setXYZ(k+1,e.x+e.dx,e.right,e.z+e.dz)
      pos.setXYZ(k+2,x-a,l,z-b);pos.setXYZ(k+3,x+a,r,z+b)
      data.setXYZW(k,-1,e.d,e.strength,time.value)
      data.setXYZW(k+1,1,e.d,e.strength,time.value)
      data.setXYZW(k+2,-1,e.d+step,strength,time.value)
      data.setXYZW(k+3,1,e.d+step,strength,time.value)
      e.left=l;e.right=r;e.x=x;e.z=z;e.dx=a;e.dz=b;e.d+=step;e.strength=strength
      dirty++
    }
  }
  function flush(dt){
    if(dirty){
      const offset=(written-dirty)%capacity
      const n=min(capacity-offset,dirty)
      for(const attr of [pos,data]){
        const count=attr.itemSize*4
        attr.addUpdateRange(offset*count,n*count)
        if(n<dirty)attr.addUpdateRange(0,(dirty-n)*count)
        attr.needsUpdate=true
      }
      last=time.value
      g.setDrawRange(0,min(capacity,written)*6)
      dirty=0
    }
    time.value+=dt
    marks.visible=written>0&&time.value-last<39
  }
  function reset(){
    for(const e of ends)e.set=false
    marks.visible=false;written=dirty=0
    recall.value=time.value=0;g.setDrawRange(0,0)
  }
  return {patch,flush,reset,seek(offset){
    recall.value=offset
    marks.visible=written>0&&time.value+offset-last<39
  }}
}

// Tileable turbulent density and its curled detail, built once. Even the Eco
// shader can advect the cloud edge with a single filtered texture lookup.
function mist(){
  const n=128,texels=new Uint8Array(2*n*n),grid=new Float32Array(n*n)
  let seed=78143
  for(let i=0;i<grid.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    grid[i]=seed/4294967296-.5
  }
  function noise(x,y,k){
    const i=Math.floor(x*k),j=Math.floor(y*k)
    let u=x*k-i,v=y*k-j
    u*=u*(3-2*u);v*=v*(3-2*v)
    const a=i&(k-1),b=(i+1)&(k-1),c=(j&(k-1))*n,d=((j+1)&(k-1))*n
    return (grid[c+a]*(1-u)+grid[c+b]*u)*(1-v)+(grid[d+a]*(1-u)+grid[d+b]*u)*v
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n
    const a=u+.125*noise(u,v,4)+.04*noise(v,u,16)
    const b=v+.135*noise(v+.4,u,4)+.036*noise(u,v,16)
    const bulk=noise(a,b,4)*.84+noise(b,a,8)*.46
    const curl=noise(a,b,16)*.46+noise(b,a,32)*.32+noise(a,b,64)*.18
    const i=(y*n+x)*2
    texels[i]=255*sat(.53+bulk+curl*.52)
    texels[i+1]=255*sat(.48+curl*1.35+.32*noise(b,a,8))
  }
  const map=new T.DataTexture(texels,n,n,T.RGFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
function haze(scene,eco){
  const count=eco?124:232
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  const center=attribute(count,4,true),parameters=attribute(count,4,true),flow=attribute(count,4,true)
  const span=attribute(count,4,true),slope=attribute(count,2,true)
  g.setAttribute('span',span);g.setAttribute('slope',slope)
  g.setAttribute('centerSize',center);g.setAttribute('parameters',parameters);g.setAttribute('flow',flow)
  g.instanceCount=0
  const dusk=scene.userData.light==='sunset',fog=scene.userData.light==='mist'
  const subject={value:new T.Vector3()}
  const cloud=new T.Mesh(g,new T.ShaderMaterial({
    defines:eco?{ECONOMY:1}:{},
    uniforms:{subject,mist:{value:mist()},sky:{value:new T.Vector3(...(dusk?[.73,.54,.42]:fog?[.54,.6,.67]:[.67,.745,.84]))}},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 centerSize,parameters,flow,span;
      attribute vec2 slope;
      varying vec4 tint,swirl;
      varying vec2 local;
      varying float ground;
      uniform vec3 sky,subject;
      void main(){
        vec4 eye=modelViewMatrix*vec4(centerSize.xyz,1.);
        float d=-eye.z;
        // Don't fill the screen with a billboard as the chase arm passes
        // through a plume. The same guard works with a free replay camera.
        float visible=smoothstep(.35+.25*centerSize.w,2.4+.42*centerSize.w,d);
        if(visible<=0.){gl_Position=vec4(0.,0.,2.,1.);return;}
        // Reduce accumulated opacity only in the sight line to the body.
        // A broad, soft falloff preserves the smoke outside the chase arm.
        vec3 car=(modelViewMatrix*vec4(subject,1.)).xyz;
        car.y+=.69;
        float between=smoothstep(.35,2.4,eye.z-car.z);
        float clearance=length(eye.xy-car.xy*d/max(.2,-car.z));
        visible*=1.-.81*between*(1.-smoothstep(.45,1.9+.3*centerSize.w,clearance));
        local=position.xy*2.;
        mat2 turn=mat2(parameters.x,parameters.y,-parameters.y,parameters.x);
        swirl.xy=flow.xy+turn*local*.32;
        swirl.zw=flow.zw;
        // Stretch the fresh core along the wake in screen space. A fast
        // slide remains connected even if a frame spans several births.
        vec2 axis=(mat3(viewMatrix)*span.xyz).xy;
        vec2 delta=position.xy*centerSize.w*vec2(1.12,.93);
        delta+=axis*dot(position.xy,axis)/max(.01,length(axis));
        vec3 surface=mat3(viewMatrix)*vec3(slope.x,1.,slope.y);
        ground=span.w+dot(delta,surface.xy);
        eye.xy+=delta;
        tint=vec4(mix(sky,vec3(.44,.298,.175),parameters.z),visible*parameters.w);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec4 tint,swirl;
      varying vec2 local;
      varying float ground;
      uniform sampler2D mist;
      void main(){
        vec2 f=texture2D(mist,swirl.xy).rg;
        #ifndef ECONOMY
          vec2 detail=texture2D(mist,swirl.yx*1.57+vec2(.13,-.09)*swirl.z+f*.08).rg;
          f=mix(f,detail,.32);
        #endif
        float r=dot(local,local);
        float body=1.-r+(f.x-.5)*.83+(f.y-.5)*.39;
        float density=smoothstep(.1,.94,body)*(1.-smoothstep(.62,1.,r));
        density*=smoothstep(.04,.27+.16*swirl.z,ground+.093*(f.y-.56));
        float scatter=.55+.47*f.x+.23*(f.y-.5)+.33*local.y;
        gl_FragColor=vec4(tint.rgb*scatter*swirl.w,tint.a*density*(.29+1.01*f.x+.28*f.y));
      }`
  }))
  cloud.name='Tyre plumes'
  cloud.visible=false;cloud.frustumCulled=false;cloud.renderOrder=3;scene.add(cloud)
  // 12 seconds of rewind + four seconds of drift at most 34 puffs/s/tyre.
  // Record birth properties only. A paused or scrubbed cloud is deterministic.
  const pool=[],capacity=4*34*17
  let next=0,clock=0,enabled=true
  function emit(x,y,z,normal,side,dust,amount,dx,dz,age,interval,serial){
    const puff=pool[next%capacity]??={}
    const seed=++next*2.39996323
    const a=sin(seed*4.3),b=cos(seed*.76),c=sin(seed*1.67)
    puff.start=clock-age;puff.seed=seed;puff.serial=serial;puff.dust=+dust
    puff.x=x;puff.z=z;puff.y=y
    puff.nx=normal.x/normal.y;puff.nz=normal.z/normal.y
    puff.ax=dx*interval;puff.az=dz*interval
    // Initially entrained by the tyre wake, then separated by the
    // crosswind. With more wheelspin, hot smoke rises for much longer.
    puff.dx=dx*.088+.26*a;puff.dz=dz*.088+.26*b
    puff.spin=side*(.35+.32*b)
    puff.lift=dust?.32:.5+.31*amount+.21*a
    puff.life=dust?1.12+.25*b:1.75+1.65*amount+.35*c
    puff.scale=(.96+.23*a)*(eco?1.12:1)
    puff.alpha=(dust?.24:.41)*amount*min(1.5,interval*28)*(.89+.21*b)
    puff.light=.94+.09*c
  }
  function seek(offset){
    let n=0
    const at=clock+offset
    for(let i=next-1;i>=max(0,next-capacity)&&n<count;i--){
      const puff=pool[i%capacity]
      const age=at-puff.start
      if(age>4)break
      if(age<0||age>=puff.life)continue
      const t=age/puff.life
      // Thin only the large, overlapping tail, retaining its optical depth.
      const thinA=sat((age-(eco?.54:.9))*3),thinB=sat((age-(eco?1.5:2.1))*2)
      const weight=puff.serial%2?1-thinA:(1+thinA)*(1+(puff.serial%4?-thinB:thinB))
      if(weight<=0)continue
      const a=puff.seed+puff.spin*age
      const wake=1-exp(-age*3.2)
      const size=(.65+1.54*wake+age*(1.18+.41*puff.lift))*puff.scale
      const fresh=1-wake
      const x=puff.x+puff.dx*wake+age*(.49+.26*sin(a))+.16*puff.ax*fresh
      const z=puff.z+puff.dz*wake+age*(-.22+.33*cos(a))+.16*puff.az*fresh
      const y=.206+wake*.4+age*puff.lift*(.69+.28*t)
      const rise=(puff.x-x)*puff.nx+(puff.z-z)*puff.nz
      const fade=(1-t)*(1-t)*(.93+.21*wake)
      center.setXYZW(n,x,puff.y+y+rise,z,size)
      slope.setXY(n,puff.nx,puff.nz)
      span.setXYZW(n,puff.ax*fresh,0,puff.az*fresh,y)
      parameters.setXYZW(n,cos(a),sin(a),puff.dust,min(.78,puff.alpha*fade*weight))
      flow.setXYZW(n++,sin(puff.seed)+.064*age,cos(puff.seed)-.1*age,age,puff.light)
    }
    cloud.visible=enabled&&n>0;g.instanceCount=n
    if(n)for(const attr of [center,parameters,flow,span,slope]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true
    }
  }
  return {emit,seek,show(on){enabled=on;cloud.visible=on&&g.instanceCount>0},
    tick(dt,car){clock+=dt;subject.value=car.position},reset(){cloud.visible=false;next=clock=g.instanceCount=0}}
}

const flat=()=>0
export function makeEffects(scene,eco=false){
  const tracks=rubber(scene,eco?1120:2100),smoke=haze(scene,eco)
  const p=new T.Vector3(),out=new T.Vector3(),normal=new T.Vector3()
  const sources=Array.from({length:4},()=>({heat:0,volume:0,phase:0,serial:0,last:new T.Vector3(),active:false}))
  const legacy=Array.from({length:4},(_,i)=>({front:i<2,side:i%2?1:-1,load:1e3,surface:'dry',ratio:0,alpha:0}))
  function effects(car,dt,state,height=flat){
    const wheels=state?.wheels||legacy
    if(wheels===legacy)for(const w of wheels)w.ratio=state&&!w.front?.52:0
    const speed=wheels===legacy?12:hypot(state.u,state.v)
    normal.set(0,1,0).applyQuaternion(car.quaternion)
    smoke.tick(dt,car)
    for(let i=0;i<wheels.length;i++){
      const w=wheels[i],s=sources[i],dust=w.surface!=='wet'&&w.surface!=='dry'
      const contact=w.load>100,driven=wheels===legacy?!w.front:state.config.drive==='AWD'||w.front===(state.config.drive==='FWD')
      const power=wheels===legacy?w.ratio*60:slidingPower(state,w)
      const slip=max(Math.abs(w.ratio),Math.abs(w.alpha)*.84)
      const heat=w.surface==='dry'?sat((power-3.5)/27):0
      s.heat+=(heat-s.heat)*(1-exp(-dt*(heat>s.heat?3.8:.94)))
      const spin=driven||Math.abs(w.ratio)>.58
      const rubber=heat*(.15+.96*s.heat)*(spin?1:.45)
      const dirt=sat((speed-2)/14)*(.44+.52*sat(power/18))*(w.surface==='grass'?.52:1)
      const target=dust?dirt:rubber
      if(!contact||s.surface!==w.surface)s.volume=0
      s.surface=w.surface
      s.volume+=(target-s.volume)*(1-exp(-dt*(target>s.volume?18:10)))
      const mark=w.surface==='dry'&&contact&&power>1.3&&slip>.145
      const emitting=contact&&s.volume>.036&&dt>0
      if(!mark&&!emitting){tracks.patch(i,p,0,height);s.active=false;continue}
      p.set(w.side*.77,0,w.front?-1.19:1.235).applyQuaternion(car.quaternion).add(car.position)
      tracks.patch(i,p,mark?.14+sat((slip-.13)*3.27)*.48:0,height)
      if(!emitting){s.active=false;continue}
      p.y=height(p.x,p.z)
      const step=1/min(eco?23:34,(dust?8:11)+speed*(eco?.7:1.15))
      if(!s.active||s.last.distanceToSquared(p)>64){
        s.last.copy(p);s.phase=.99;s.active=true
      }
      const dx=p.x-s.last.x,dz=p.z-s.last.z
      out.set(w.side*(.53+s.volume*.48),0,.38).applyQuaternion(car.quaternion)
      // Interpolate births within a long render frame, including on slopes.
      // Emission spacing and heat are independent of the display refresh rate.
      s.phase+=dt/step
      while(s.phase>=1){
        s.phase--
        const age=s.phase*step,t=min(1,age/dt)
        smoke.emit(p.x-dx*t,p.y+(s.last.y-p.y)*t,p.z-dz*t,normal,w.side,dust,s.volume,
          dx/dt+out.x*10,dz/dt+out.z*10,age,step,s.serial++)
      }
      s.last.copy(p)
    }
    tracks.flush(dt);smoke.seek(0)
  }
  effects.reset=()=>{
    tracks.reset();smoke.reset()
    for(const s of sources){s.heat=s.volume=s.phase=s.serial=0;s.active=false}
  }
  effects.seek=seconds=>{tracks.seek(seconds);smoke.seek(seconds)}
  effects.showSmoke=smoke.show
  return effects
}
