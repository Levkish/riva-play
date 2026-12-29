import {LENGTH} from './route.js'
import * as T from 'three'

// One non-repeating survey of the full strip. R = broad weathering,
// G = worn aggregate, B = lateral drift of the wheel paths, A = repairs.
// Only fine-scale grain needs to be sampled from the tiling scan.
function survey(){
 const w=128,h=4096,data=new Uint8ClampedArray(w*h*4)
 let seed=1273
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 function layer(nx,ny){
  const n=nx+1,grid=Float32Array.from({length:n*(ny+1)},rand)
  return (u,v)=>{
   const x=u*nx,y=v*ny,i=Math.floor(x)+Math.floor(y)*n
   const fx=x%1,fy=y%1,a=fx*fx*(3-2*fx),b=fy*fy*(3-2*fy)
   return (grid[i]*(1-a)+grid[i+1]*a)*(1-b)+(grid[i+n]*(1-a)+grid[i+n+1]*a)*b
  }
 }
 const field=layer(4,46),stain=layer(17,LENGTH),chips=layer(96,2960),drift=layer(2,40)
 const repairs=[[19,-.75,.41,1.9],[48,1.66,1.2,3.8],[73,-2.36,.54,1.15],
  [92,.43,.33,.79],[116,1.84,.93,2.4],[139,-1.47,1.37,5.1],
  [175,2.41,.4,1.8],[201,-.81,.68,1.4],[236,1.1,.76,2.7],
  [268,-1.7,.58,2.6],[296,.63,.79,1.5],[327,2.21,.56,2.3],[369,-1.52,1.07,4.3],
  [401,.86,.54,1.3],[427,-2.14,.47,1.7],[462,1.62,.92,3.1],[487,-.71,.56,2.4]]
 for(let j=0;j<h;j++){
  const v=(j+.5)/h,s=v*LENGTH,repair=repairs.find(r=>Math.abs(s-r[0])<r[3]+.28)
  for(let i=0;i<w;i++){
   const k=(j*w+i)*4,u=(i+.5)/w,x=u*8-4
   const m=stain(u,v),f=chips(u,v)
   data[k]=255*(field(u,v)*.74+.26*m)
   data[k+1]=255*(.49*m+.51*f)
   data[k+2]=255*drift(u,v)
   if(repair){
    const [y,c,rx,ry]=repair
    const dist=Math.max(Math.abs(x-c+(s-y)*.036)-rx,Math.abs(s-y)-ry)
    data[k+3]=255*(.5-3.5*dist+.37*(m-.5)+.26*(f-.5))
   }
  }
 }
 const t=new T.DataTexture(new Uint8Array(data.buffer),w,h)
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}

export function pavement(art,eco,network=false){
 const map=art.asphalt
 map.anisotropy=eco?4:8
 const m=new T.MeshStandardMaterial({map,normalMap:map})
 if(eco)m.defines={PAVE_ECO:1}
 const roadData=survey()
 if(network){
  roadData.wrapS=roadData.wrapT=T.MirroredRepeatWrapping
  m.defines={...m.defines,ROAD_NETWORK:1}
  if(network==='pass')m.defines.HEATHER_PASS=1
 }
 m.onBeforeCompile=shader=>{
  if(network){
   shader.vertexShader='attribute vec2 laneCoord;varying vec2 lane;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlane=laneCoord;')
   shader.fragmentShader='varying vec2 lane;\n'+shader.fragmentShader
   if(network==='pass'){
    shader.vertexShader='attribute vec4 bendData;varying vec4 bend;\n'+shader.vertexShader
     .replace('#include <begin_vertex>', '#include <begin_vertex>\nbend=bendData;')
    shader.fragmentShader='varying vec4 bend;\n'+shader.fragmentShader
   }
  }
  for(const [name,value] of Object.entries({roadData,gravel:art.grit.map,pebble:art.grit.normalMap,grass:art.meadow.map,turf:art.meadow.normalMap}))
   shader.uniforms[name]={value}
  shader.fragmentShader='uniform sampler2D roadData,gravel,pebble,grass,turf;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',surface)
   .replace('#include <roughnessmap_fragment>',`
    #ifdef HEATHER_PASS
     // Dry aggregate has a broad highlight, polished tracks a narrower one.
     float roughnessFactor=clamp(mix(mix(aggregate.a+.071,.77,paint)-.063*rut-.044*repair-.052*rubber,.91,bank),.608,.972);
    #else
     float roughnessFactor=clamp(mix(mix(aggregate.a,.66,paint)-.105*rut-.064*repair,.88,bank),.47,.97);
    #endif
   `)
   .replace('#include <normal_fragment_maps>',`
    vec2 slope=(aggregate.rg-.5)*(1.02-.39*paint-.14*rut);
    if(bank>0.){
     vec2 gritSlope=textureGrad(pebble,bankUV,uvDx*4.63,uvDy*4.63).rg-.5;
     vec2 grassSlope=textureGrad(turf,vMapUv,uvDx,uvDy).rg-.5;
     slope=mix(slope,mix(gritSlope*1.72,grassSlope*1.66,green),bank);
    }
    normal=normalize(tbn*vec3(slope,sqrt(max(.05,1.-dot(slope,slope)))));
   `)
 }
 return m
}

const surface=`
 vec2 p=vMapUv*4.5;
 #ifdef ROAD_NETWORK
  p=lane;
 #endif
 float x=abs(p.x);
 vec4 survey=texture2D(roadData,vec2(p.x*.125+.5,p.y/${LENGTH}.));
 float weather=survey.r-.5,chip=survey.g-.5;
 vec2 drift=vec2(survey.b-.5,weather);
 vec2 aUV=vMapUv+drift*vec2(.31,.072);
 vec4 first=texture2D(map,aUV);
 // Rotate the second scan and transform its slopes back into road space.
 mat2 rot=mat2(.8,.6,-.6,.8);
 // Fold only the clean section of the scan for the filler and repair mix.
 // Explicit gradients stop mip seams where the local tangent reverses.
 vec2 cleanUV=rot*vMapUv*1.21+vec2(.27,.39)+.16*drift.yx;
 float u=fract(cleanUV.x/.64)-.5;
 vec4 second=textureGrad(map,vec2(.205+abs(u)*.64,cleanUV.y),dFdx(cleanUV),dFdy(cleanUV));
 second.r=.5+sign(u)*(second.r-.5);
 second.rg=.5+(second.rg-.5)*rot;
 float repair=smoothstep(.35,.64,survey.a+chip*.19);
 float blendScan=mix(smoothstep(-.144,.131,weather+.19*chip),1.,repair);
 vec4 aggregate=mix(first,second,blendScan);
 // Preserve intermittent fissures without crossing two full crack networks.
 float intact=max(first.b,second.b);
 float fissure=(1.-smoothstep(.115,.258,aggregate.b))*smoothstep(-.16,.14,chip+drift.x*.58);
 float grain=mix(aggregate.b,max(aggregate.b,intact*.81),fissure*.82)-.35;
 #ifndef PAVE_ECO
  vec2 tiny=vMapUv*3.47;
  float micro=fract(tiny.x/.64)-.5;
  vec4 detail=textureGrad(map,vec2(.205+abs(micro)*.64,tiny.y),dFdx(tiny),dFdy(tiny));
  detail.r=.5+sign(micro)*(detail.r-.5);
  grain+=.48*(detail.b-.35);
  aggregate.rg+=.28*(detail.rg-.5);
 #endif
 float rut=1.-smoothstep(.055,.435,abs(abs(x-1.49-drift.x*.21)-.785));
 rut*=clamp(.8+.39*weather+.31*chip,.35,1.);
 float seam=1.-smoothstep(.02,.155,abs(survey.a-.5));
 float tone=max(.019,.073+grain*.295+.031*weather+.013*chip);
 vec3 road=vec3(1.,.992,.957)*tone*(1.-.245*rut-.24*repair-.29*seam);
 // Filter both sides of each paint stroke in projected pixel space.
 float dx=clamp(fwidth(p.x)*.55,.002,.2),dy=clamp(fwidth(p.y)*.55,.005,1.6);
 float dash=1.-smoothstep(1.-dy,1.+dy,abs(mod(p.y+2.5,7.)-3.5));
 float jitter=.017*chip+.022*grain;
 float outline=1.-smoothstep(.049-dx,.049+dx,abs(x-2.835+jitter));
 float line=max(outline,dash*(1.-smoothstep(.054-dx,.054+dx,x+jitter)));
 float paint=line*smoothstep(-.225,-.022,grain+chip*.47+weather*.18)*(.72+.18*weather);
 #ifdef HEATHER_PASS
  // Integrate the stripes into the same depth sample. Width is in metres,
  // independent of ribbon width. Attenuate sub-pixel coverage in the distance.
  float across=abs(bend.x),fw=max(.002,.57*fwidth(bend.x));
  float soft=min(.2,fw),cover=min(1.,.092/fw);
  float vergeLine=abs(across-bend.y+.28+jitter);
  outline=1.-smoothstep(.068-soft,.068+soft,vergeLine);
  dash=1.-smoothstep(1.53-dy,1.53+dy,abs(mod(p.y+3.,9.)-4.5));
  dash*=1.-smoothstep(5.36,5.51,bend.y);
  line=max(outline,dash*(1.-smoothstep(.067-soft,.067+soft,across+jitter)));
  float abrasion=clamp(grain*1.31+chip*.58+.31*weather,-.5,.5);
  paint=line*cover*mix(.19,.89,smoothstep(-.26,.084,abrasion))*(.96-.19*bend.w);
  // A pair of overlapping drift lines follow this bend and decay on exit.
  // The secondary, wider run cuts in later. No extra decal geometry.
  float deviation=bend.x-bend.z;
  float t1=abs(abs(deviation+.137*drift.x)-.786);
  float t2=abs(abs(deviation-.48+.21*drift.y+.29*bend.z)-.773);
  float run=1.-smoothstep(.044,.144+soft,t1+chip*.033);
  float faint=1.-smoothstep(.01,.183+soft,t2+grain*.027);
  float polish=1.-smoothstep(.068,.58,t1);
  float rubber=(.57*run+.31*faint+.29*polish)*bend.w*clamp(.65+chip*.81+weather*.48,.18,1.);
  rubber*=min(1.,.22/fw);
  road*=vec3(.923,.953,.994)*(1.-.52*rubber);
  paint*=1.-.4*rubber;
 #elif defined(ROAD_NETWORK)
  paint=0.;
 #endif
 road=mix(road,vec3(.58,.559,.505)*(1.+grain*1.06),paint);
 float erosion=chip*.39+.32*weather+.39*grain;
 float edge=x+clamp(erosion,-.16,.145);
 float bank=smoothstep(2.992,3.071,edge);
 float green=smoothstep(3.22,3.72,edge);
 vec2 bankUV=vMapUv*4.63;
 vec2 uvDx=dFdx(vMapUv),uvDy=dFdy(vMapUv);
 if(x>2.37){
  vec3 stones=textureGrad(gravel,bankUV,uvDx*4.63,uvDy*4.63).rgb;
  vec3 verge=textureGrad(grass,vMapUv,uvDx,uvDy).rgb*vec3(.58,.73,.45);
  float dust=smoothstep(2.55,3.13,edge)*(.42+.47*chip);
  #ifdef HEATHER_PASS
   dust*=1.-.92*paint;
  #endif
  road=mix(road,vec3(.178,.152,.108)*(1.+grain),dust);
  vec3 shingle=mix(stones,vec3(dot(stones,vec3(.30,.59,.11))),.51)*(.46+.36*chip+.18*weather)*clamp(1.+grain*2.7,.49,1.56);
  shingle*=1.-.28*smoothstep(3.12,3.5,edge);
  road=mix(road,mix(shingle,verge,green),bank);
 }
 diffuseColor.rgb=road;
`


