import * as T from 'three'

// Original two-seat coupe for installations without a local SLK. Dimensions
// and node names follow the existing steering, lamp and wheel-pivot contract.
// All static parts of each finish are combined before they enter the scene.
export function coupeModel(parked=false){
  const shell=new T.Group(),parts=new Map(),tmp=new T.Object3D()
  const {sin,cos,PI,abs,sqrt}=Math
  const paint='body_carpaint',black='body_plastic',dark='graphite',silver='body_chrome'
  const lamp='headlight_emitter',stop='taillight_emitter'
  const colors={graphite:0x363840,cabin:0x282424,disc:0x777779,amber:0xf09832,
    leather:0x814729,badge:0xe9e3ca,reflector:0x8e1117}
  function add(name,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    if(!parts.has(name))parts.set(name,{pos:[],normal:[]})
    const part=parts.get(name)
    tmp.position.set(x,y-.15,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.updateMatrix()
    if(!g.attributes.normal)g.computeVertexNormals()
    const flat=g.index?g.toNonIndexed():g
    flat.applyMatrix4(tmp.matrix)
    for(const n of flat.attributes.position.array)part.pos.push(n)
    for(const n of flat.attributes.normal.array)part.normal.push(n)
    flat.dispose()
    if(flat!==g)g.dispose()
  }
  function block(name,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    add(name,new T.BoxGeometry(w,h,d),x,y,z,rx,ry,rz)
  }
  function oval(name,x,y,z,w,h,d){
    const g=new T.SphereGeometry(1,parked?8:20,parked?5:10)
    add(name,g.scale(w,h,d),x,y,z)
  }
  function skin(name,rows,flip=false){
    const g=new T.BufferGeometry(),index=[]
    const w=rows[0].length
    g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<w-1;j++){
      const a=i*w+j,b=a+w
      index.push(a,b,a+1,a+1,b,b+1)
    }
    if(flip)index.reverse()
    g.setIndex(index);add(name,g)
  }
  // Loft the flanks through the wheel arches. The arch lips and sills
  // are integral parts of the skin so that no part floats over the tyre.
  const stations=[
    [-2.13,.718,.715,.782],[-2.10,.823,.795,.847],[-2.04,.9,.863,.888],
    [-1.89,.938,.91,.919],[-1.60,.965,.93,.933],[-1.235,.969,.956,.923],
    [-.72,.925,.943,.909],[-.12,.905,.91,.882],[.58,.93,.868,.828],
    [1.19,.965,.868,.786],[1.56,.943,.828,.733],[1.92,.887,.751,.662],
    [2.087,.823,.678,.615],[2.15,.725,.594,.584]
  ]
  function shape(z,k){
    let j=1
    while(stations[j][0]<z&&j+1<stations.length)j++
    const a=stations[j-1],b=stations[j]
    return a[k]+(b[k]-a[k])*(z-a[0])/(b[0]-a[0])
  }
  const zs=new Set(stations.map(v=>v[0]))
  for(const z of [-1.235,1.19]){
    const steps=parked?10:24
    for(let i=0;i<=steps;i++)zs.add(z-.383*cos(i*PI/steps))
    zs.add(z-.386);zs.add(z+.386)
  }
  const rows=Array.from(zs).concat([-.9,-.35,.04,.72,-1.49]).sort((a,b)=>a-b)
  const half=(z,d)=>{
    const w=shape(z,1),y=shape(z,2),top=shape(z,3)
    const gap=Math.min(abs(z+1.235),abs(z-1.19))

    const sweep=Math.max(0,-z-1.6)*.092+Math.max(0,z-1.64)*.045
    const rise=gap<.384?.342+sqrt(Math.max(0,.383**2-gap**2)):.142+sweep
    // Keep every ring above the arch, even at full suspension bump.
    const ledge=Math.max(rise+.034,y-.115)
    const middle=t=>rise+.031+(ledge-rise-.031)*t
    const x=(Math.min(1,gap/.43)**2)*.048
    const sill=Math.max(0,1-Math.abs(z+.05)*1.3)
    return [[w-.108,rise+.016],[w-.025-x,rise],[w-x,rise+.031],[w-.009-x*.6-sill*.033,middle(.32)],
      [w-.011-x*.23-sill*.016,middle(.74)],[w-.008,ledge],[w,y-.079],[w-.012,y-.043],
      [w-.053,y-.012],[w-.115,y],[w-.158,top-.003]]
      .map(([u,v])=>[d*u,v,z])
  }
  for(const d of [-1,1]){
    skin(paint,rows.map(z=>half(z,d)),d===1)
    skin(black,rows.map(z=>{
      const [x,y]=half(z,d)[0]
      return [[x,y,z],[x*.86,.153,z]]
    }),d===-1)
  }
  for(const strip of [rows.filter(z=>z<=-1.49),rows.filter(z=>z>=.72)]){
    skin(paint,strip.map(z=>{
      const w=shape(z,1)-.158,y=shape(z,3)
      return [-1,-.82,-.48,0,.48,.82,1].map(t=>[w*t,y+.036*(1-t*t)-.003,z])
    }))
  }
  for(const z of [-2.13,2.15]){
    const face=new T.Shape()
    const points=[...half(z,-1).slice(1),[0,shape(z,3)+.033],...half(z,1).slice(1).reverse()]
    points.forEach(([x,y],i)=>{if(!i)face.moveTo(x,y);else face.lineTo(x,y)})
    face.closePath()
    add(paint,new T.ShapeGeometry(face),0,0,z,0,z<0?PI:0)
  }
  block(black,0,.16,0,1.52,.052,3.66)
  // Cabin sections: base half-width, roof half-width, crown height.
  const cabin=[[-1.49,.761,.68,.957],[-1.25,.78,.649,1.093],[-.92,.797,.619,1.282],
    [-.805,.802,.61,1.322],[-.65,.811,.624,1.348],[-.4,.813,.634,1.358],[-.19,.815,.634,1.349],
    [-.042,.817,.629,1.319],[.012,.817,.632,1.296],[.29,.819,.666,1.128],[.62,.819,.719,.924],[.72,.809,.745,.856]]
  const arch=([z,w,r,y])=>[-1,-.933,-.78,-.46,0,.46,.78,.933,1].map(t=>[t*r,y-.045*t*t,z])
  function glazing(profile){
    const glass=profile.map(arch)
    skin(profile[0][0]<-.5?'glassR_window':'glassF_window',glass)
    // Ceramic edging follows the curvature of each screen. No overlays
    // on the driver view, only a shallow reveal around the glass.
    const inset=([x,y,z],[u,v,w],t)=>[x+(u-x)*t,y+(v-y)*t+.003,z+(w-z)*t]
    for(const i of [0,8]){
      const j=i?7:1
      skin(black,glass.map(row=>[inset(row[i],row[j],0),inset(row[i],row[j],.56)]),i===8)
    }
    for(const i of [0,glass.length-1]){
      const j=i?i-1:1,t=.024/abs(glass[i][4][2]-glass[j][4][2])
      skin(black,[0,t].map(f=>glass[i].map((p,k)=>inset(p,glass[j][k],f))),i!==0)
    }
  }
  glazing(cabin.slice(0,4))
  skin(paint,cabin.slice(3,8).map(arch))
  glazing(cabin.slice(7))
  // Follow the bumper profile around both quarters. Each sample stores
  // lateral distance, longitudinal distance, lamp height and lens width.
  function fascia(name,side,front,samples,offset=0,dy=0,scale=1){
    const rim=samples.map(([x,z,y,h])=>{
      const gap=h*.5*scale
      return [[side*x,y+dy-gap,front*(z+offset)],[side*x,y+dy+gap,front*(z+offset)]]
    })
    skin(name,rim,side!==front)
    for(let i=0;i<2;i++)skin(name,rim.map(row=>{
      const [x,y,z]=row[i]
      return [[x,y,z],[x*.985,y,z-front*.055]]
    }),i===0?side!==front:side===front)
  }
  const headlights=[[.363,2.156,.548,.008],[.411,2.156,.557,.071],[.58,2.156,.574,.093],
    [.683,2.15,.59,.117],[.791,2.119,.621,.119],[.853,2.04,.662,.095],[.903,1.923,.69,.01]]
  const tails=[[0,2.155,.715,.075],[.185,2.155,.715,.076],[.319,2.155,.701,.103],
    [.42,2.155,.701,.121],[.602,2.151,.71,.136],[.702,2.145,.719,.143],
    [.789,2.123,.723,.135],[.854,2.085,.735,.118],[.901,2.025,.754,.083],
    [.927,1.958,.768,.052],[.936,1.887,.78,.002]]
  const valance=[[0,2.153,.266,.165],[.263,2.153,.26,.176],[.342,2.153,.267,.207],
    [.45,2.153,.284,.227],[.565,2.15,.282,.235],[.688,2.144,.28,.229],
    [.78,2.122,.278,.215],[.84,2.09,.284,.166],[.879,2.046,.283,.08],[.9,1.998,.285,.001]]
  const lip=valance.map(([x,z,y,h])=>[x,z+.004,y-h/2,Math.min(.022,h)])
  for(const d of [-1,1]){
    const side=cabin.map(([z,w,r,y])=>{
      const bottom=shape(z,3)-.021
      return [[d*(shape(z,1)-.156),bottom+.015,z],[d*w,bottom+.042,z],[d*(w-.016),bottom+.062,z],
        [d*(r+.062),y-.098,z],[d*(r+.04),y-.066,z],[d*r,y-.045,z]]
    })
    skin(paint,side.slice(0,5),d===1)
    skin(paint,side.slice(4).map(r=>r.slice(0,2)),d===1)
    skin(black,side.slice(4).map(r=>r.slice(1,3)),d===1)
    skin(d>0?'glassLF_window':'glassRF_window',side.slice(4).map(r=>r.slice(2,4)),d===1)
    skin(paint,side.slice(4).map(r=>r.slice(3)),d===1)
    const x=d*.711
    block(black,x,1.091,-.63,.051,.343,.06,0,0,.39*d)
    block(black,d*.881,.944,.36,.22,.036,.047,0,0,.29*d)
    oval(paint,d*.991,.994,.334,.14,.064,.092)
    oval(silver,d*.988,.993,.269,.111,.042,.034)
    block(black,d*.884,.191,-.034,.058,.108,1.62)
    block(paint,d*.909,.216,-.034,.031,.034,1.62)
    block(dark,d*.915,.719,-.524,.022,.032,.144)
    skin(black,[[.438,.723,.733],[.45,.672,.736],[.646,.619,.709],[.672,.584,.701]].map(([y,l,r])=>
      [[d*(shape(l,1)-.008),y,l],[d*(shape(r,1)-.002),y,r]]),d<0)
    for(let i=0;i<3;i++)block(dark,d*(.938-.002*i),.507+i*.049,.702-i*.013,.009,.01,.067+i*.007,-.12,-.05*d)
    // Recessed front lighting, side intakes and tapered rear light blades.
    fascia(black,d,1,headlights)
    fascia(lamp,d,1,headlights,.009,.023,.18)
    for(const x of [.548,.637])oval(lamp,d*x,.563,2.164,.036,.023,.01)
    const vent=[[.51,2.157,.295,.118],[.565,2.157,.34,.225],[.686,2.157,.346,.239],
      [.788,2.135,.351,.246],[.849,2.074,.368,.136],[.882,1.978,.39,.005]]
    fascia(black,d,1,vent)
    for(let j=0;j<3;j++)fascia(dark,d,1,vent,.012,j*.049-.049,.064)
    fascia(black,d,-1,tails)
    const blade=(level,width,minX)=>tails.map(([x,z,y,h])=>
      [x,z+.005,y+level*h,x<=minX?0:Math.min(.019,h*width)]).filter(row=>row[0]>=minX)
    fascia(stop,d,-1,blade(.21,.158,-1))
    fascia(stop,d,-1,blade(-.229,.115,.319))
    fascia('reflector',d,-1,[[.574,2.138,.436,.002],[.693,2.135,.44,.023],[.801,2.114,.456,.016],[.849,2.072,.48,.002]])
    fascia(black,d,-1,valance)
    fascia(dark,d,-1,lip)
    if(!parked){
      for(const x of [.13,.314]){
        const fin=new T.Shape()
        fin.moveTo(0,.057);fin.lineTo(.018,-.028);fin.lineTo(-.002,-.071)
        fin.lineTo(-.086,-.066);fin.lineTo(-.221,-.026);fin.closePath()
        add(dark,new T.ExtrudeGeometry(fin,{depth:.014,bevelEnabled:false}),d*x-.007,.213,-2.18,0,PI/2)
      }
    }
    for(const j of [-1,1]){
      const x=d*(.604+.069*j),z=-2.185+.009*j,n=parked?12:24
      // An annular bevel and dark recessed bore, flush with the diffuser.
      add(silver,new T.CylinderGeometry(.063,.057,.085,n,1,true),x,.279,z+.04,-PI/2)
      add(silver,new T.RingGeometry(.053,.063,n),x,.279,z-.0025,0,PI)
      add(black,new T.CylinderGeometry(.053,.053,.044,n),x,.279,z+.026,-PI/2)
    }
    if(parked)continue
    // Contoured bucket seats and head rests.
    block('cabin',d*.365,.523,-.422,.485,.163,.514)
    block('cabin',d*.365,.778,-.704,.471,.586,.143,-.14)
    block('leather',d*.365,.787,-.629,.328,.476,.044,-.14)
    oval('cabin',d*.365,1.095,-.741,.151,.142,.094)
  }
  for(const d of [-1,1]){
    const inlet=[[0,2.16,.362,.322],[.36,2.16,.359,.307],[.429,2.16,.34,.212],[.498,2.16,.244,.041]]
    fascia(black,d,1,inlet)
    for(let j=0;j<6;j++)block(dark,d*.201,.242+j*.046,2.165,.428-j*.012,.009,.013)
    fascia(black,d,1,[[0,2.18,.164,.058],[.68,2.18,.154,.052],[.819,2.135,.162,.048],[.901,2.004,.184,.023]])
  }
  block(black,0,.479,-2.15,.545,.133,.043)
  block('badge',0,.477,-2.172,.45,.102,.004)
  for(let i=-2;i<=2;i++)block(dark,i*.063,.473,-2.175,.028,.066,.002,0,0,-.42)
  for(let i=-1;i<=1;i++)block(silver,i*.035,.62,-2.142,.022,.053,.015,0,0,.41)
  // Upturned trailing edge fades smoothly into both rear shoulders.
  const stationsX=[-1,-.95,-.81,-.44,0,.44,.81,.95,1]
  skin(paint,[[.824,-2.105],[.907,-2.113],[.93,-2.104],[.936,-2.076],[.927,-2.052],[.913,-1.962],[.897,-1.85]]
    .map(([y,z])=>stationsX.map(t=>[t*.812,y-(y-.883)*t*t-.018*t*t,z+.091*t*t])))
  for(const d of [-1,1])fascia(stop,d,-1,[[0,2.119,.886,.012],[.173,2.115,.886,.012],[.236,2.112,.886,.001]])
  if(!parked){
    block(black,0,.62,.443,1.591,.332,.735)
    block(dark,0,.76,.438,1.605,.146,.707)
    block('cabin',0,.774,.125,1.564,.092,.219)
    block('cabin',0,.815,-1.207,1.545,.151,.748)
    block(stop,0,.947,-1.437,.427,.02,.027)
    oval(black,.367,.809,.195,.242,.11,.135)
    for(const d of [-1,1]){
      add(silver,new T.TorusGeometry(.081,.005,7,30),.367+d*.087,.805,.014,.11)
      add(black,new T.CylinderGeometry(.079,.079,.014,30),.367+d*.087,.805,.022,1.68)
      for(let i=0;i<=10;i++){
        const a=i*.45-2.25
        block('badge',.367+d*.087+.066*sin(a),.805+.066*cos(a),.005,.003,.009,.006,0,0,-a)
      }
      block('reflector',.367+d*.087-.023,.804,.002,.048,.005,.006,0,0,.25*d)
      block(black,d*.777,.58,-.33,.083,.557,1.719)
      block('cabin',d*.653,1.109,-.651,.107,.316,.071,0,0,.37*d)
    }
    block('cabin',0,.485,-.225,.222,.274,1.12)
    add('steeringWheel_a_rubber',new T.TorusGeometry(.164,.019,9,36),.367,.753,-.025,.18)
    block('steeringWheel_a_plastic',.367,.748,-.023,.298,.047,.054)
    block('steeringWheel_a_plastic',.367,.696,-.023,.064,.175,.038)
    oval('steeringWheel_a_plastic',.367,.744,-.042,.078,.073,.043)
    block('steeringWheel_a_chrome',.367,.748,-.086,.034,.024,.004,0,0,-.34)
  }
  for(const [code,x,z] of [['LF',.77,1.19],['RF',-.77,1.19],['LR',.77,-1.235],['RR',-.77,-1.235]]){
    const dir=Math.sign(x),y=z>0?.34:.33
    const rim='rim_'+code+'_chrome',tire='tyre_'+code
    function ring(name,r,d,off){
      add(name,new T.TorusGeometry(r,d,parked?3:9,parked?16:40),x+dir*off,y,z,0,PI/2)
    }
    add(tire,new T.CylinderGeometry(.333,.333,.16,parked?16:40),x,y,z,0,0,PI/2)
    for(const offset of [-.072,.072])ring(tire,.288,.046,offset)
    add('rim_'+code+'_hub',new T.CylinderGeometry(.244,.244,.017,32),x+dir*.092,y,z,0,0,PI/2)
    ring(rim,.233,.008,.109)
    ring(rim,.045,.006,.121)
    if(!parked){
      // A recessed annulus and machined centre share the chrome draw.
      add(rim,new T.RingGeometry(.094,.175,30),x+dir*.102,y,z,0,dir*PI/2)
      add('rim_'+code+'_hub',new T.CylinderGeometry(.038,.038,.045,20),x+dir*.112,y,z,0,0,PI/2)
      for(let i=0;i<5;i++){
        const a=i*2*PI/5
        add(rim,new T.CylinderGeometry(.006,.006,.011,6),x+dir*.132,y+.029*cos(a),z+.029*sin(a),0,0,PI/2)
      }
    }
    for(let i=0;i<5;i++)for(const b of [-1,1]){
      const angle=i*2*PI/5+b*.129
      block(rim,x+dir*.116,y+.137*cos(angle),z+.137*sin(angle),.018,.198,.018,angle+b*.163)
    }
  }
  for(const [name,part] of parts){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(part.pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(part.normal,3))
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:colors[name]??0x292f34,roughness:.48,metalness:.14}))
    mesh.name=name;shell.add(mesh)
  }
  shell.userData.label='RIVA GT'
  return {scene:shell}
}
