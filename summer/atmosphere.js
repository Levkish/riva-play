import {sun,skyDefines} from './daylight.js'
import * as T from 'three'
import {FullScreenQuad} from './postprocessing/Pass.js'

// Periodic cloud density, generated once. The same plane is sampled along
// camera rays for the sky and along the sun direction for ground shadows.
function weather(){
 const data=new Uint8Array(128*128)
 let seed=381
 const layers=[4,8,16,32,64].map(n=>{
  const grid=Float32Array.from({length:n*n},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
  const at=(x,y)=>grid[x%n+n*(y%n)]
  return (u,v)=>{
   const x=Math.floor(u*n),y=Math.floor(v*n)
   const a=T.MathUtils.smoothstep(u*n-x,0,1),b=T.MathUtils.smoothstep(v*n-y,0,1)
   return (1-b)*((1-a)*at(x,y)+a*at(x+1,y))+b*((1-a)*at(x,y+1)+a*at(x+1,y+1))
  }
 })
 for(let i=0;i<data.length;i++){
  const d=layers.reduce((v,f,k)=>v+f((i%128)/128,(i>>7)/128)*.55**k,0)
  data[i]=Math.round(255*d/2.11038125)
 }
 const map=new T.DataTexture(data,128,128,T.RedFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
export function atmosphere(scene,clock){
 const wind={value:new T.Vector2()},density={value:weather()}
 const dome=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
  defines:skyDefines(scene),
  uniforms:{wind,density,sun:{value:sun},sky:{value:scene.background},time:clock},
  side:T.BackSide,depthWrite:false,
  vertexShader:`
   varying vec3 direction;
   void main(){
    direction=position;
    gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
   }`,
  fragmentShader:`
   varying vec3 direction;
   uniform sampler2D sky,density;
   uniform float time;
   uniform vec3 sun;
   uniform vec2 wind;
   void main(){
    vec3 d=normalize(direction);
    // Keep the horizon fixed and limit deformation of the distant HDR layer.
    vec3 r=normalize(d-vec3(.26,0.,.075)*sin(time*.023)*max(d.y,0.)*(1.-smoothstep(.85,.995,dot(d,sun))));
    vec2 uv=vec2(atan(r.z,r.x)*.15915494,asin(clamp(r.y,-1.,1.))*.31830989)+.5;
    vec3 c=texture2D(sky,uv).rgb*1.18;
    vec2 field=(cameraPosition.xz+d.xz*(${scene.userData.pass?'640.':'260.'}-cameraPosition.y)/max(.035,d.y)-wind)/720.;
    float mass=texture2D(density,field).r;
    float detail=texture2D(density,field*5.).r-.5;
    detail+=.48*(texture2D(density,field*17.).r-.5);
    float cover=smoothstep(.545,.705,mass+.29*detail)*smoothstep(.055,.32,d.y);
    #ifdef RIVA_DUSK
     vec3 cloud=mix(vec3(.38,.34,.47),vec3(1.95,.89,.45),smoothstep(.2,.97,dot(sun,d)));
     c=mix(c,cloud*(.93+.49*detail),cover*.72);
    #elif defined(RIVA_MIST)
     cover=smoothstep(.35,.68,mass+.29*detail)*smoothstep(.035,.22,d.y);
     c=mix(c,vec3(.78,.89,1.02)*(.9+.42*detail),cover*.72);
    #else
     c=mix(c,vec3(1.57,1.67,1.84)*(.96+.52*detail),cover*.67);
    #endif
    gl_FragColor=vec4(c,1.);
   }`
 }))
 dome.frustumCulled=false
 dome.renderOrder=100
 scene.background=null
 scene.add(dome)
 // Meter midtones without a CPU readback. Two single pixels hold exposure
 // history. Ignore the brightest reflections and keep the range narrow.
 const targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false}))
 const meter={value:targets[0].texture},frame={value:null},rate={value:1}
 const pass=new FullScreenQuad(new T.ShaderMaterial({
  depthTest:false,depthWrite:false,uniforms:{meter,frame,rate},
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   uniform sampler2D meter,frame;
   uniform float rate;
   void main(){
    float total=0.;
    for(int i=0;i<8;i++)for(int j=0;j<6;j++){
     vec2 uv=vec2(.115+.11*float(i),.29+.082*float(j));
     float l=dot(texture2D(frame,uv).rgb,vec3(.2126,.7152,.0722));
     total+=log2(clamp(l,.045,.58));
    }
    float target=1.-smoothstep(-3.65,-1.85,total/48.);
    gl_FragColor=vec4(mix(texture2D(meter,vec2(.5)).r,target,rate),0.,0.,1.);
   }`
 }))
 let last=-1,index=0
 return {wind,density,meter,
  releaseTargets(){for(const t of targets)t.dispose()},
  update(){wind.value.set(3.2,1.05).multiplyScalar(clock.value%14400)},
  adapt(renderer,texture,cut){
   const dt=clock.value-last
   if(!cut&&dt<.08)return
   rate.value=cut?1:1-Math.exp(-dt*1.65)
   last=clock.value
   frame.value=texture
   index=1-index
   renderer.setRenderTarget(targets[index])
   pass.render(renderer)
   meter.value=targets[index].texture
  }
 }
}
