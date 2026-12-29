import * as T from 'three'
import {geometryBatch} from './static.js'

// Bake an elevation strip from the actual range, once, in linear space.
// A reflected ray meets a cylinder centred on the range. This preserves
// the parallax of the crags without a second scene render or a depth pass.
export function reflectRange(water,range,cols,rows,conditions,horizon){
 const {position:p,color:c}=range.attributes
 const size=128,{x,z,radius,inner,depth,ceiling}=horizon
 const sky=conditions==='sunset'?[239,131,82]:conditions==='mist'?[125,153,184]:[135,175,210]
 const texels=new Uint8Array(cols*size*4)
 for(let i=0;i<cols;i++){
  let last=0
  for(let j=0;j<=rows;j++){
   const k=i+(cols+1)*j
   const y=Math.min(size-1,Math.floor(p.getY(k)*radius/(inner+depth*j/rows)*size/ceiling))
   if(y<last)continue
   for(let h=last;h<=y;h++){
    const offset=(i+h*cols)*4
    const base=1-Math.exp(-h*.065)
    texels[offset]=Math.min(255,10+base*(12+c.getX(k)*93))
    texels[offset+1]=Math.min(255,22+base*(14+c.getY(k)*104))
    texels[offset+2]=Math.min(255,24+base*(31+c.getZ(k)*110))
    texels[offset+3]=255
   }
   last=y+1
  }
  for(let h=last;h<size;h++){
   const offset=(i+h*cols)*4
   texels[offset]=sky[0];texels[offset+1]=sky[1];texels[offset+2]=sky[2]
   texels[offset+3]=255
  }
 }
 const strip=new T.DataTexture(texels,cols,size)
 strip.magFilter=strip.minFilter=T.LinearFilter
 strip.wrapS=T.RepeatWrapping
 strip.needsUpdate=true
 const compose=water.onBeforeCompile
 water.onBeforeCompile=s=>{
  compose(s)
  s.uniforms.loch={value:strip}
  s.vertexShader='varying vec3 lochPosition;\n'+s.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   lochPosition=(modelMatrix*vec4(transformed,1.)).xyz;
  `)
  s.fragmentShader='varying vec3 lochPosition;\nuniform sampler2D loch;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 look=normalize(lochPosition-cameraPosition);
   vec2 center=lochPosition.xz-vec2(${x}.,${z}.);
   vec2 ray=look.xz/max(.001,length(look.xz));
   float parallel=dot(center,ray);
   float path=max(0.,sqrt(max(0.,parallel*parallel+${radius*radius}.-dot(center,center)))-parallel);
   vec2 endPoint=center+ray*path;
   float wobble=(swell*.006+ripple.x*.142)*(.46+.54*fade);
   float h=path*(abs(look.y)+wobble)/max(.001,length(look.xz));
   vec2 st=vec2(atan(endPoint.x,endPoint.y)*.15915494+ripple.y*.007,h/${ceiling}.);
   vec3 reflection=texture2D(loch,st).rgb;
   float fresnel=pow(max(0.,1.-abs(look.y)),4.);
   outgoingLight=mix(outgoingLight*.66+vec3(.001,.024,.039),reflection*vec3(.73,.88,.96),.11+.69*fresnel);
   outgoingLight+=vec3(.44,.67,.82)*(.015+.022*swell)*fade;
   #include <opaque_fragment>
  `)
 }
}

// Small sailing club below the car park. One combined mesh for the jetty,
// hulls, rigging and painted buoys. Far enough from the road to skip shadows.
export function boatLanding(scene){
 const g=geometryBatch(),{box,quad}=g
 const wood=0x6a4835,ivory=0xe7dec6,iron=0x303d43
 for(let i=0;i<62;i++){
  const x=-17-i*.261
  box(x,.62,20,.245,.21,2.4,i%5===1?0x9d8161:0x90745a)
  if(i%10===0)for(const d of [-1,1]){
   box(x,.11,20+d*1.14,.24,2.69,.24,wood)
   box(x,1.42,20+d*1.14,.258,.12,.258,ivory)
  }
 }
 for(const d of [-1,1]){
  box(-25,.38,20+d*.83,16,.25,.16,wood)
  box(-32.8,.51,20+d*2.35,2.62,.31,2.74,0x806344)
  box(-33.8,.22,20+d*3.46,.22,2.34,.22,wood)
 }
 function sailboat(cx,cz,angle,stripe,scale){
  const u=Math.cos(angle),v=Math.sin(angle)
  const pt=(x,y,z)=>[cx+scale*(x*u+z*v),scale*y,cz+scale*(z*u-x*v)]
  const beam=(x,y,z,w,h,d,color,rz=0,rx=0)=>box(...pt(x,y,z),scale*w,scale*h,scale*d,color,rz,rx,angle)
  const sections=[[-3.45,.03,1.02],[-2.06,1.04,.83],[-.4,1.33,.79],[1.6,1.21,.82],[2.99,.88,.93]]
  for(let i=1;i<sections.length;i++){
   const [z0,w0,h0]=sections[i-1],[z1,w1,h1]=sections[i]
   for(const d of [-1,1]){
    const a=pt(d*w0,h0,z0),b=pt(d*w1,h1,z1)
    const lo=pt(d*w0*.64,-.25,z0*.86),hi=pt(d*w1*.64,-.25,z1*.86)
    quad(lo,hi,b,a,ivory)
    quad(pt(d*w0*1.01,h0-.12,z0),pt(d*w1*1.01,h1-.12,z1),b,a,stripe)
   }
   quad(pt(-w0,h0,z0),pt(-w1,h1,z1),pt(w1,h1,z1),pt(w0,h0,z0),wood)
  }
  quad(pt(-.88,.93,2.99),pt(.88,.93,2.99),pt(.51,-.22,2.57),pt(-.51,-.22,2.57),ivory)
  beam(0,1.01,-.33,1.89,.44,2.3,ivory)
  beam(0,1.17,-.41,1.93,.19,1.96,iron)
  beam(0,1.28,-.44,2.05,.08,2.22,ivory)
  beam(0,4.76,-.77,.092,7.17,.092,iron)
  beam(0,2.14,.47,.16,.17,2.75,stripe)
  beam(0,4.37,-2.07,.028,7.27,.028,iron,0,.37)
  beam(0,4.5,1.07,.028,8.05,.028,iron,0,-.477)
  quad(pt(0,8.31,-.77),pt(0,8.1,-.77),pt(0,8.08,.32),pt(0,8.13,.32),stripe)
 }
 sailboat(-40,16,.85,0xad3524,.94)
 sailboat(-73,-26,-.64,0x234878,1.18)
 sailboat(-98,62,1.34,0xb43823,.83)
 for(const [x,z] of [[-45,3],[-59,43],[-91,-9],[-65,-39]]){
  box(x,.24,z,.48,.72,.48,0xca4e23,.18)
  box(x,.52,z,.51,.1,.51,ivory,.18)
 }
 g.mesh(scene,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.79}),false)
}
