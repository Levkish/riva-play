import * as T from 'three'

// Single instanced section, including the bevel and coping. Give the
// masonry its actual aspect ratio and use a separate scan on the cap.
export function parapet(art){
 const g=new T.BoxGeometry(1,1,1,1,2,1)
 const {position:p,uv,normal:n}=g.attributes
 for(let i=0;i<p.count;i++){
  const y=p.getY(i)===0?.437:p.getY(i),z=p.getZ(i)
  p.setY(i,y)
  if(y>.44)p.setX(i,p.getX(i)*.83)
  const x=p.getX(i),along=Math.abs(n.getX(i))>.5
  const top=Math.abs(n.getY(i))>.5
  uv.setXY(i,along?z+.5:(x+.5)*.24,top?z+.5:y*.49+.382)
 }
 g.computeVertexNormals()
 const material=new T.MeshStandardMaterial({...art.masonry,color:0xafb3b7,normalScale:new T.Vector2(.84,.84)})
 material.onBeforeCompile=shader=>{
  shader.uniforms.slate={value:art.shale.map}
  shader.vertexShader='varying vec3 coping;varying float patina;\n'+shader.vertexShader
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    coping=position;
    vec2 world=(instanceMatrix*vec4(position,1.)).xz;
    patina=.5+.5*sin(dot(world,vec2(.31,-.77))+.74*sin(world.x*.66));
   `)
  shader.fragmentShader='varying vec3 coping;varying float patina;uniform sampler2D slate;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`
    #include <map_fragment>
    // Lichen gathers on the lower side and below the projecting stones.
    float cap=smoothstep(.342,.365,coping.y);
    float base=smoothstep(-.286,.16,coping.y);
    vec3 surface=texture2D(slate,vec2(coping.z+.5,coping.x*.25+coping.y*.41)).rgb;
    float moss=(1.-base)*smoothstep(.15,.83,patina+surface.g*.53);
    vec3 stone=diffuseColor.rgb*vec3(.87,.98,1.12)*(.76+.31*patina);
    stone*=mix(vec3(1.),vec3(.47,.67,.29),moss);
    float shade=1.-.52*(1.-smoothstep(.004,.028,abs(coping.y-.348)));
    float course=(coping.z+.5)*4.;
    float seam=abs(fract(course+.024*(surface.r-.15)+.04*coping.x)-.5);
    float groove=smoothstep(.443,.493,seam)*(1.-smoothstep(.02,.22,fwidth(course)));
    vec3 capstone=surface*vec3(.54,.65,.73)*(.91+.14*patina)*(1.-.66*groove);
    diffuseColor.rgb=mix(stone,capstone,cap)*shade*(.68+.39*base);
   `)
 }
 return {geometry:g,material}
}

// Existing sign batches include the fence. Negative U identifies the
// boards and posts, leaving the lettering and reflective markers alone.
export function railFinish(art){
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.78})
 material.onBeforeCompile=shader=>{
  shader.uniforms.timber={value:art.firBark}
  shader.vertexShader='varying vec2 railUV;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nrailUV=uv;')
  shader.fragmentShader='varying vec2 railUV;uniform sampler2D timber;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 dx=dFdx(railUV),dy=dFdy(railUV);
    if(railUV.x<0.){
     vec3 grain=textureGrad(timber,railUV,dx,dy).rgb;
     float tone=clamp(.65+dot(grain,vec3(1.55,1.3,1.15)),.54,1.38);
     diffuseColor.rgb*=vec3(.91,.97,.99)*tone;
    }
   `)
 }
 return material
}
