import * as T from 'three'
import {FullScreenQuad} from './postprocessing/Pass.js'

// Balanced eight-sample pattern in pixel units, one sample per displayed frame.
const offsets=[[-7,1],[1,-3],[-1,7],[5,3],[-3,-5],[-5,5],[3,-7],[7,-1]]
const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
function quad(uniforms,fragmentShader){
 return new FullScreenQuad(new T.ShaderMaterial({
  uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false
 }))
}

export function antialias(camera,depth,eco){
 // RGB is display-encoded after lighting, A holds logarithmic camera distance.
 const target=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const current=target()
 let history=target(),next=target(),samples=0,index=0
 const baseProjection=new T.Matrix4(),lastVP=new T.Matrix4(),inverse=new T.Matrix4()
 const previousEye=new T.Vector3(),previousRotation=new T.Quaternion()
 let prevFov=0,settled=0
 const uniforms={
  colour:{value:current.texture},past:{value:null},depth:{value:depth},
  reprojection:{value:new T.Matrix4()},pixel:{value:new T.Vector2()},
  weight:{value:0},moving:{value:false}
 }
 const resolve=quad(uniforms,`
  uniform sampler2D colour,past,depth;
  uniform mat4 reprojection;
  uniform float weight;
  uniform bool moving;
  uniform vec2 pixel;
  varying vec2 v;
  void main(){
   vec4 center=texture2D(colour,v);
   vec3 c=center.rgb;
   if(!moving && weight>0.){
    // Accumulate true subpixel coverage, including narrow transparent cutouts.
    vec3 old=texture2D(past,v).rgb;
    gl_FragColor=vec4(mix(c,old,weight),center.a);
    return;
   }
   vec3 l=texture2D(colour,v-vec2(pixel.x,0.)).rgb;
   vec3 r=texture2D(colour,v+vec2(pixel.x,0.)).rgb;
   vec3 u=texture2D(colour,v+vec2(0.,pixel.y)).rgb;
   vec3 d=texture2D(colour,v-vec2(0.,pixel.y)).rgb;
   vec3 lowRing=min(min(l,r),min(u,d));
   vec3 highRing=max(max(l,r),max(u,d));
   vec3 lo=min(c,lowRing),hi=max(c,highRing);
   // Fallback on cuts and disocclusions. Blend along the edge, never across it.
   vec3 Y=vec3(.299,.587,.114);
   // Isolated highlights on thin trim can alternate white/black in motion.
   // Preserve continuous bright lines and suppress only local outliers.
   float peak=dot(c-highRing,Y);
   c=mix(c,highRing,.72*smoothstep(.11,.48,peak));
   vec2 gradient=vec2(dot(r-l,Y),dot(u-d,Y));
   vec2 tangent=vec2(-gradient.y,gradient.x);
   float contrast=dot(hi-lo,Y);
   vec2 stepUV=pixel*.78*tangent/max(.001,length(tangent));
   vec3 along=.5*(texture2D(colour,v+stepUV).rgb+texture2D(colour,v-stepUV).rgb);
   float stair=smoothstep(.045,.22,contrast);
   c=mix(c,along,.68*stair);
   // A narrow line can have zero gradient at its centre.
   float subpixel=abs(dot(c-.25*(l+r+u+d),Y))/max(.05,contrast);
   c=mix(c,.25*(l+r+u+d),.28*stair*smoothstep(.26,.86,subpixel));
   if(weight>0.){
    vec4 prev=reprojection*vec4(v*2.-1.,texture2D(depth,v).r*2.-1.,1.);
    vec2 uv=prev.xy/max(.001,prev.w)*.5+.5;
    if(prev.w>0. && all(lessThan(abs(uv-.5),vec2(.5)))){
     vec4 old=texture2D(past,uv);
     float delta=abs(old.a-log2(1.+prev.w)/13.);
     float trust=1.-smoothstep(.0035,.013,delta);
     float motion=length((uv-v)/pixel);
     trust*=1.-.72*smoothstep(2.,28.,motion);
     c=mix(c,clamp(old.rgb,lo,hi),trust*weight);
    }
   }
   gl_FragColor=vec4(c,center.a);
  }`)
 // Apply the shutter to the resolved image only. Never accumulate its trail.
 const show=quad({result:{value:null},shutter:{value:0},pixel:uniforms.pixel,
  depth:uniforms.depth,reprojection:uniforms.reprojection},`
  uniform sampler2D result,depth;
  uniform mat4 reprojection;
  uniform vec2 pixel;
  uniform float shutter;
  varying vec2 v;
  void main(){
   vec4 center=texture2D(result,v);
   vec3 c=center.rgb;
   if(shutter>0.){
    vec4 prev=reprojection*vec4(v*2.-1.,texture2D(depth,v).r*2.-1.,1.);
    vec2 shift=(prev.xy/max(.001,prev.w)*.5+.5-v)*shutter;
    float span=length(shift/pixel);
    if(span>1.3 && prev.w>0.){
     shift*=min(1.,${eco?'6.':'13.'}/span);
     const int taps=${eco?2:4};
     float sum=1.;
     vec3 trail=c;
     for(int i=1;i<=taps;i++){
      vec4 tap=texture2D(result,v+shift*(float(i)/float(taps)));
      float w=1.-smoothstep(.013,.05,abs(tap.a-center.a));
      trail+=tap.rgb*w;
      sum+=w;
     }
     c=mix(c,trail/sum,smoothstep(1.3,4.,span)*.88);
    }
   }
   gl_FragColor=vec4(c,1.);
  }
 `)
 return {
  current,
  releaseTargets(){
   for(const t of [current,history,next])t.dispose()
   samples=index=0
  },
  resize(w,h){
   for(const t of [current,history,next])t.setSize(w,h)
   uniforms.pixel.value.set(1/w,1/h)
   samples=index=0
  },
  begin(cut,moving,parked=false){
   // During play a stopped car can still have a moving chase or orbit
   // camera. Accumulate coverage only after all three transforms settle.
   const steady=parked&&!cut&&previousEye.distanceToSquared(camera.position)<2.5e-9&&
    1.-Math.abs(previousRotation.dot(camera.quaternion))<2.e-10&&Math.abs(prevFov-camera.fov)<.0008
   settled=steady?Math.min(4,settled+1):0
   prevFov=camera.fov;previousEye.copy(camera.position);previousRotation.copy(camera.quaternion)
   if(settled===4)moving=false
   if(cut)samples=index=0
   if(moving)samples=Math.min(samples,3)
   uniforms.moving.value=moving
   uniforms.weight.value=Math.min(samples/(samples+1),moving ? .69 : eco ? .81 : .875)
   baseProjection.copy(camera.projectionMatrix)
   const [x,y]=offsets[index]
   const spread=moving ? .65 : 1
   camera.projectionMatrix.elements[8]+=x*spread/(8*current.width)
   camera.projectionMatrix.elements[9]+=y*spread/(8*current.height)
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   inverse.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
   uniforms.reprojection.value.multiplyMatrices(lastVP,inverse)
   lastVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   index=(index+1)%offsets.length
  },
  end(renderer,shutter){
   show.material.uniforms.shutter.value=samples?shutter:0
   camera.projectionMatrix.copy(baseProjection)
   camera.projectionMatrixInverse.copy(baseProjection).invert()
   uniforms.past.value=history.texture
   renderer.setRenderTarget(next);resolve.render(renderer)
   show.material.uniforms.result.value=next.texture
   renderer.setRenderTarget(null);show.render(renderer)
   const tmp=history;history=next;next=tmp
   samples=Math.min(8,samples+1)
  }
 }
}
