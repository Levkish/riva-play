import * as T from 'three'
import {FullScreenQuad} from './postprocessing/Pass.js'

// Sun direction is shared by the panorama, cascades, foliage and aerial light.
export const sun=new T.Vector3(-.40,.51,-.82).normalize()

// Specialise the existing passes, leaving the daytime shader unchanged.
export function skyDefines(scene){
 return {RIVA_DUSK:scene.userData.light==='sunset',RIVA_MIST:scene.userData.light==='mist'}
}

// The source panorama peaks at longitude 0.595 and elevation 0.838 radians.
// Reproject once on load. Latitude stays pinned at the horizon and the poles.
// Limit the solar hotspot in the probe: the directional source already shades
// geometry and is the only one that can be occluded by local tree branches.
export function daylight(renderer,scene,source){
 const {width,height}=source.image
 const sky=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:false})
 sky.texture.mapping=T.EquirectangularReflectionMapping
 sky.texture.wrapS=source.wrapS=T.RepeatWrapping
 const quad=new FullScreenQuad(new T.ShaderMaterial({
  defines:skyDefines(scene),
  uniforms:{source:{value:source},shift:{value:(.595-Math.atan2(sun.z,sun.x))/(2*Math.PI)},
   altitude:{value:Math.asin(sun.y)/Math.PI}},
  depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 v;
   uniform sampler2D source;
   uniform float shift,altitude;
   void main(){
    float t=v.y-.5;
    #ifdef RIVA_DUSK
     // Monotone latitude mapping. A sine offset at low sun folds the sky
     // back over itself near the zenith, giving a second band of clouds.
     float k=.2666*(.5-altitude)/(altitude*(.5-.2666));
     float latitude=t*k/(1.+2.*(k-1.)*max(0.,t));
     if(t<0.)latitude=t;
    #else
     float latitude=t+(.2666-altitude)*sin(6.2831853*max(t,0.))/sin(6.2831853*altitude);
    #endif
    vec3 radiance=texture2D(source,vec2(v.x+shift,.5+latitude)).rgb;
    #ifdef RIVA_DUSK
     float band=1.-smoothstep(.007,.19,t);
     float sunward=.5+.5*cos(6.2831853*(v.x+shift-.595/6.2831853-.5));
     float brightness=dot(radiance,vec3(.21,.72,.07));
     vec3 amber=mix(vec3(.94,.56,.45),vec3(1.48,.57,.21),sunward*sunward);
     radiance=mix(radiance*vec3(.48,.57,.8),amber*brightness,band*.94);
    #elif defined(RIVA_MIST)
     float brightness=dot(radiance,vec3(.21,.72,.07));
     radiance=mix(radiance,vec3(.86,.95,1.04)*brightness,.88);
     radiance=min(radiance*.82+.13,vec3(1.75));
    #endif
    float peak=max(max(radiance.r,radiance.g),radiance.b);
    gl_FragColor=vec4(radiance*min(1.,5.5/max(peak,.001)),1.);
   }`
 }))
 let probe
 // Detach the old renderer's disposal listeners before it rebuilds its
 // WebGL state. Materials keep the same sky texture across restores.
 renderer.domElement.addEventListener('webglcontextlost',()=>{
  sky.dispose()
  probe?.dispose()
  probe=null
  scene.environment=null
 })
 return ()=>{
  const previous=renderer.getRenderTarget()
  const pm=new T.PMREMGenerator(renderer)
  try{
   renderer.setRenderTarget(sky)
   quad.render(renderer)
   renderer.setRenderTarget(previous)
   probe?.dispose()
   probe=pm.fromEquirectangular(sky.texture)
   scene.background=sky.texture
   scene.environment=probe.texture
  }finally{
   renderer.setRenderTarget(previous)
   // Keep CPU pixels for recovery, but release the GPU source and blur buffer.
   source.dispose()
   pm.dispose()
  }
 }
}

