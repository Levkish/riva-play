import {finish} from './slk-materials.mjs'
import * as T from 'three'
// The SLK shares one glass mesh between the front lenses, the rear cluster,
// mirrors and the instrument panel. Only the headlamps need clearer covers.
function clearLenses(mesh,glass){
 const {position}=mesh.geometry.attributes
 const tint=new Uint8Array(position.count*4).fill(255)
 for(let i=0;i<position.count;i++)if(position.getZ(i)>1.45)tint[i*4+3]=143
 mesh.geometry.setAttribute('color',new T.Uint8BufferAttribute(tint,4,true))
 mesh.material=glass.clone()
 mesh.material.vertexColors=true
}
export function detail(model,scene,renderer,car,bodyColor=0x00739b){
 const paint=new T.MeshPhysicalMaterial({color:bodyColor,metalness:.63,roughness:.22,clearcoat:1,clearcoatRoughness:.045})
 const glass=new T.MeshStandardMaterial({color:0x142232,transparent:true,opacity:.64,depthWrite:false,metalness:.4,roughness:.12})
 const rear=new T.MeshStandardMaterial({color:0x780008,emissive:0xff0811,roughness:.2})
 const gt=!!model.userData.label
 const front=new T.MeshStandardMaterial({color:gt?0xe5faff:0x858f99,emissive:0xfff1de})
 const running=new T.MeshStandardMaterial({color:0x878e98,metalness:.4,roughness:.36,emissive:0xe1f2ff})
 const splitter=new T.MeshStandardMaterial({color:0x434a51,metalness:.67,roughness:.36})
 const rubber=new T.MeshStandardMaterial({color:0x19191c,roughness:.91})
 const chrome=new T.MeshStandardMaterial({color:0xb1babc,metalness:.91,roughness:.2})
 const trim=new T.MeshStandardMaterial({color:0x20232b,roughness:.61})
 paint.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=.2;')
 }
 const rotor=new T.MeshStandardMaterial({color:0x77787a,roughness:.49,metalness:.59})
 const finishes={paint,rear,front,glass,rubber,chrome,trim,running,splitter,rotor}
 const wheels=[]
 for(const key of ['LF','RF','LR','RR']){
 const pivot=new T.Group()
 pivot.position.set(key[0]==='L'?.77:-.77,key[1]==='F'?.19:.18,key[1]==='F'?1.19:-1.235)
 model.add(pivot);wheels.push(pivot)
 }
 const parts=[],windows=[],wheelParts=[]
 model.traverse(o=>{
 if(!o.isMesh)return
 const n=o.name
 if(/^glass(F|LF|RF)/.test(n))windows.push(o)
 if(/^steeringWheel_a/.test(n))wheelParts.push(o)
 const wheel=n.match(/^(?:rim_|tyre_|MER_rotor)(LF|RF|LR|RR)/)
 if(wheel)parts.push([wheels[['LF','RF','LR','RR'].indexOf(wheel[1])],o])
 const replacement=finishes[finish(n)]
 if(replacement)o.material=replacement
 if(/^dashPad_a_7_glass/.test(n))clearLenses(o,glass)
 if(gt&&n==='glassR_window'){
  o.material=glass.clone()
  o.material.opacity=.88
 }
 o.receiveShadow=true
 o.castShadow=/carpaint|tyre|rim_|glass_window/.test(n)
 })
 const steering=new T.Group()
 steering.position.set(.367,model.userData.label ? .753 : .693,-.025);model.add(steering)
 model.updateMatrixWorld(true)
 for(const o of wheelParts)steering.attach(o)
 for(const [pivot,o] of parts)pivot.attach(o)
 // A daylight running light should not bleach a visible disc of tarmac.
 const beam={day:12,mist:56,sunset:48}[scene.userData.light]??95
 const lamp=new T.SpotLight(0xffefd9,beam,49,.55,.65,1.3)
 lamp.position.set(0,.68,-1.98);lamp.target.position.set(0,0,-13)
 car.add(lamp,lamp.target)
 let lights=true
 function toggle(){lights=!lights;lamp.visible=lights}
 function animate(state,dt){
 const steer=-state.steer/.51,brake=state.braking||state.hand>.1
 steering.rotation.z+=(steer*.88-steering.rotation.z)*Math.min(1,dt*9)
 rear.emissiveIntensity=brake?3.5:lights?.65:.03
 front.emissiveIntensity=lights?(gt?1.8:5.25):0
 running.emissiveIntensity=lights?1.25:0
 for(const [i,w] of wheels.entries()){
 w.rotation.order='YXZ'
 const t=state.wheels[i]
 w.rotation.x=t.spin
 w.rotation.y=-t.angle
 w.position.y=(i<2?.19:.18)+t.compression
 }
 }
 function interior(active){for(const o of windows)o.visible=!active}
 return {animate,toggle,interior,paint}
}
