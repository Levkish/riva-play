import {atmosphere} from './atmosphere.js'
import {skyDefines} from './daylight.js'
import {shafts} from './shafts.js'
import * as T from 'three'
import {FullScreenQuad} from './postprocessing/Pass.js'
import {antialias} from './antialias.js'
export function finish(renderer,camera,sun,ultra,eco,csm,scene,clock){
 const climate=atmosphere(scene,clock)
 const hdr=new T.WebGLRenderTarget(renderer.domElement.width,renderer.domElement.height,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(renderer.domElement.width,renderer.domElement.height)})
 const aa=antialias(camera,hdr.depthTexture,eco)
 const air=eco||scene.userData.light==='mist'?null:shafts(camera,hdr.depthTexture,csm,ultra)
 const uniforms={
  density:climate.density,wind:climate.wind,meter:climate.meter,
  cameraLimit:{value:camera.far*.99},lightVolume:{value:air?.texture},
  exposure:{value:renderer.toneMappingExposure},frame:{value:hdr.texture},proj:{value:camera.projectionMatrix},depth:{value:hdr.depthTexture},pixel:{value:new T.Vector2()},
  inverseProjection:{value:camera.projectionMatrixInverse},world:{value:camera.matrixWorld},sun:{value:sun}
 }
 const pass=new FullScreenQuad(new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
 defines:skyDefines(scene),
 vertexShader:`varying vec2 v;varying float gain;uniform sampler2D meter;
 void main(){gain=mix(.94,1.14,texture2D(meter,vec2(.5)).r);v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 ${T.ShaderChunk.tonemapping_pars_fragment.replaceAll("toneMappingExposure","exposure")}
 uniform float cameraLimit;
 uniform sampler2D lightVolume,density;
 varying float gain;
 uniform vec2 wind;
 uniform sampler2D frame,depth;uniform mat4 proj;
 uniform vec2 pixel;
 uniform mat4 inverseProjection,world;
 uniform vec3 sun;

 varying vec2 v;
 vec3 unproject(vec2 uv){
  vec4 p=inverseProjection*vec4(uv*2.-1.,texture2D(depth,uv).r*2.-1.,1.);
  return p.xyz/p.w;
 }
 void main(){
  vec3 p=unproject(v),c=texture2D(frame,v).rgb;
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  vec4 wp=world*vec4(p,1.);
  // The paint shader tags its pixels in the opaque HDR target's alpha channel.
  #if ${ultra?1:0}
  if(texture2D(frame,v).a<.26 && -p.z<16.){
   vec3 incident=normalize(p);
   vec3 reflected=reflect(incident,n);
   for(int i=1;i<=26;i++){
    float stepLen=.032*float(i)+.009*float(i*i);
    vec3 probe=p+n*.026+reflected*stepLen;
    vec4 clip=proj*vec4(probe,1.);
    vec2 sampleUV=clip.xy/clip.w*.5+.5;
    if(clip.w<=0.||any(lessThan(sampleUV,vec2(0.)))||any(greaterThan(sampleUV,vec2(1.))))break;
    float delta=unproject(sampleUV).z-probe.z;
    if(delta>=0.&&delta<.08+stepLen*.057){
     float f=pow(1.-clamp(dot(n,-incident),0.,1.),4.);
     float fade=1.-smoothstep(.38,.5,max(abs(sampleUV.x-.5),abs(sampleUV.y-.5)));
     c+=texture2D(frame,sampleUV).rgb*fade*(.033+.18*f);
     break;
    }
   }
  }
  #endif
  if(p.z > -cameraLimit){
   float occ=0.;
   vec3 glow=vec3(0.),bounce=vec3(0.);
   const int count=${eco?6:ultra?20:12};
   vec2 dir=vec2(.837,.547);
   for(int i=0;i<count;i++){
    float t=(float(i)+1.)/float(count);
    dir=mat2(-.737,.675,-.675,-.737)*dir;
    vec3 q=unproject(v+dir*pixel*max(1.5,t*min(38.,.14/(-p.z*pixel.y))))-p;
    float d=length(q);
    occ+=max(dot(n,q)/max(.001,d)-.12,0.)*(1.-smoothstep(.06,.53,d));
    vec3 neighbour=texture2D(frame,v+dir*pixel*(1.+t*t*13.)).rgb;
    glow+=max(neighbour-1.6,0.)/(1.+t);
    // Limit colour bleeding to nearby surfaces using the existing depth taps.
    bounce+=min(neighbour,vec3(.86))*(1.-smoothstep(.08,.47,d));
   }
   float contact=min(.53,2.5*occ/float(count));
   c*=1.-contact*vec3(1.,.96,.89);
   c+=(glow*.105+bounce*contact*vec3(.26,.22,.16))/float(count);
  }
  vec3 ray=normalize(wp.xyz-world[3].xyz);
  float mu=clamp(dot(ray,sun),-1.,1.);
  if(p.z > -cameraLimit){
   vec2 field=(wp.xz+sun.xz*((${scene.userData.pass?'640.':'260.'}-wp.y)/sun.y)-wind)/720.;
   float cloud=smoothstep(.53,.71,texture2D(density,field).r);
   float direct=smoothstep(.055,.34,dot(c,vec3(.21,.72,.07)));
   #ifndef RIVA_MIST
    c*=1.-cloud*direct*vec3(.26,.22,.15);
   #endif
   float dist=length(p);
   float valley=exp(-.054*max(-6.,mix(world[3].y,wp.y,.62)));
   float mist=1.-exp(-max(0.,dist-9.)*(${scene.userData.pass?'.000111+.00024':'.00048+.00123'}*valley));
   float mie=.33/pow(1.64-1.6*mu,1.5);
   ${scene.userData.pass?`
   // Forward scattering rolls off as the line of sight crosses a solid
   // ridge. The solar disc and shafts are added separately for open sky.
   mie=mie/(1.+.21*mie);`:''}
   vec3 haze=vec3(.29,.50,.84)*(.83+.32*mu*mu)+vec3(.11,.092,.063)*mie;
   #ifdef RIVA_DUSK
    haze=mix(vec3(.40,.35,.48),vec3(1.18,.49,.21),smoothstep(.26,1.,mu))+vec3(.13,.072,.022)*mie;
   #elif defined(RIVA_MIST)
    // Let the mist collect at the shore rather than flattening every
    // layer of the mountain. Preserve contrast for the next turn.
    mist=1.-exp(-max(0.,dist-13.)*(.00097+.0026*valley));
    haze=vec3(.49,.6,.72)*(.96+.09*mu);
   #endif
   ${scene.userData.pass?`
   #if !defined(RIVA_MIST) && !defined(RIVA_DUSK)
    haze=mix(vec3(.24,.34,.50),haze,.63);
   #endif`:''}
   c=mix(c,haze,mist);
  }
  // Cool distant skylight without tinting white clouds or the nearby car.
  if(p.z<=-cameraLimit){
   #ifdef RIVA_DUSK
    vec3 horizon=mix(vec3(.64,.39,.39),vec3(1.65,.63,.24),smoothstep(-.4,.95,mu));
    c=mix(horizon,c,smoothstep(-.03,.15,ray.y));
   #elif defined(RIVA_MIST)
    c=mix(vec3(.49,.6,.72)*(.96+.09*mu),c,smoothstep(-.025,.32,ray.y));
   #else
   float blue=smoothstep(.03,.46,c.b-c.r);
   c*=mix(vec3(1.),vec3(.34,.85,1.39),blue);
   float altitude=ray.y;
   c=mix(vec3(.59,.88,1.36),c,smoothstep(-.035,.165,altitude));
   #endif
  }
  #ifndef RIVA_MIST
  vec3 warm=vec3(1.,.813,.508);
  #ifdef RIVA_DUSK
   warm=vec3(1.35,.61,.215);
  #endif
  if(p.z<=-cameraLimit){
   c+=warm*(12.*smoothstep(.99995,.999992,mu)+.00092/(1.00065-mu));
  }
  #if ${eco?0:1}
   float lit=texture2D(lightVolume,v).r;
   float scatter=.009+.008/(1.045-mu);
   c+=warm*lit*scatter*smoothstep(2.,16.,length(p));
  #else
   c+=warm*(.0028/(1.068-mu))*smoothstep(5.,46.,length(p));
  #endif
  #endif
  // Filmic shoulder first, then split tone in display-linear light.
  c=ACESFilmicToneMapping(c*gain);
  float y=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(y),c,1.035);
  c*=mix(vec3(.975,1.,1.055),vec3(1.025,1.008,.979),smoothstep(.055,.75,y));
  c+=.072*c*(1.-c)*(2.*y-1.);
  vec2 edge=(v-.5)*vec2(1.55,1.22);
  c*=1.-.145*dot(edge,edge)*(1.-.65*y);
  gl_FragColor=sRGBTransferOETF(vec4(clamp(c,0.,1.),log2(1.-p.z)/13.));
 }`}))
 // Render targets survive the reset as JS objects. Drop their old disposal
 // handlers now, or a later resize will delete handles from the lost context.
 let lost=false
 renderer.domElement.addEventListener('webglcontextlost',()=>{
  lost=true
  hdr.dispose()
  aa.releaseTargets()
  air?.releaseTargets()
  climate.releaseTargets()
 })
 renderer.domElement.addEventListener('webglcontextrestored',()=>{lost=false})
 function resize(){
  const w=renderer.domElement.width,h=renderer.domElement.height
  air?.resize(w,h);hdr.setSize(w,h);aa.resize(w,h);uniforms.pixel.value.set(1/w,1/h)
 }
 resize()
 return {resize,draw(scene,shutter,relight,cut,parked=false){
  if(lost)return [0,0]
  climate.update()
  aa.begin(cut,relight&&!cut,parked)
  renderer.setRenderTarget(hdr);renderer.render(scene,camera)
  const {triangles,calls}=renderer.info.render
  climate.adapt(renderer,hdr.texture,cut)
  if(relight)air?.render(renderer)
  renderer.setRenderTarget(aa.current);pass.render(renderer)
  aa.end(renderer,shutter)
  return [triangles,calls]
 }}
}

