import * as T from 'three'
import {FullScreenQuad} from './postprocessing/Pass.js'

// Integrate light along the camera ray at quarter resolution. Reuse an existing
// cascade, including off-screen occluders. No extra scene or shadow rendering.
export function shafts(camera,depth,csm,ultra){
 const shadow=(csm.lights[1]??csm.lights[0]).shadow
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false,format:T.RedFormat})
 const uniforms={
  depth:{value:depth},occluders:{value:null},toLight:{value:new T.Matrix4()},
  inverseProjection:{value:camera.projectionMatrixInverse}
 }
 const draw=new FullScreenQuad(new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   #include <packing>
   varying vec2 v;
   uniform sampler2D depth,occluders;
   uniform mat4 inverseProjection,toLight;
   void main(){
    vec4 q=inverseProjection*vec4(v*2.-1.,texture2D(depth,v).r*2.-1.,1.);
    vec3 ray=q.xyz/q.w;
    float extent=min(44.,length(ray));
    vec3 delta=(toLight*vec4(normalize(ray)*extent,0.)).xyz;
    vec3 start=toLight[3].xyz;
    const int steps=${ultra?20:12};
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float lit=0.;
    for(int i=0;i<steps;i++){
     float t=(float(i)+jitter)/float(steps);
     vec3 p=start+t*delta;
     float z=unpackRGBAToDepth(texture2D(occluders,p.xy));
     float visible=smoothstep(-.00024,.00015,z-p.z);
     vec2 edge=min(p.xy,1.-p.xy);
     lit+=mix(.4,visible,smoothstep(.0,.035,min(edge.x,edge.y)));
    }
    gl_FragColor=vec4(lit*extent/(44.*float(steps)),0.,0.,1.);
   }`
 }))
 return {
  texture:target.texture,
  releaseTargets(){target.dispose()},
  resize(w,h){target.setSize(Math.ceil(w/4),Math.ceil(h/4))},
  render(renderer){
   uniforms.occluders.value=shadow.map.texture
   uniforms.toLight.value.multiplyMatrices(shadow.matrix,camera.matrixWorld)
   renderer.setRenderTarget(target);draw.render(renderer)
  }
 }
}
