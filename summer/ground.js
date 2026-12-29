import {LENGTH,MAP_TOP} from './route.js'
// The terrain is static, untransformed and uses road-relative UVs in metres / 4.5.
// All strata share the existing MeshStandardMaterial, lights, fog and CSM pass.
export function applyGround(field,art,parcels,shade,eco){
 const [duff,stone,moss]=art.ground
 field.defines={...field.defines,...(eco?{GROUND_ECO:1}:{})}
 field.onBeforeCompile=shader=>{
  for(const [key,value] of Object.entries({parcels,shade,duff,stone,moss,shingle:art.grit.map})){
   if(value)shader.uniforms[key]={value}
  }
  shader.vertexShader='attribute float hollow; varying vec4 land;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   land=vec4(position.xz,length(normal.xz),hollow);
  `)
  shader.fragmentShader=declarations+shader.fragmentShader
   .replace('#include <map_fragment>',surface)
   .replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=clamp(mix(terrainARM.g,layerRoughness,exposed)-.115*damp,.51,.99);
   `)
   .replace('#include <normal_fragment_maps>',`
    vec2 slopes=mix(texture2D(normalMap,vNormalMapUv).xy-.5,layerSlope,exposed)*1.66;
    normal=normalize(tbn*vec3(slopes,sqrt(max(.05,1.-dot(slopes,slopes)))));
   `)
   .replace('#include <aomap_fragment>',`
    float terrainAO=mix(terrainARM.r,clamp(.65+relief,.6,1.),exposed);
    reflectedLight.indirectDiffuse*=mix(1.,terrainAO,aoMapIntensity);
   `)
 }
}
const declarations=`
 varying vec4 land;
 uniform sampler2D parcels,shade,duff,stone,shingle;
 #ifndef GROUND_ECO
 uniform sampler2D moss;
 #endif
`
const surface=`
 vec2 metres=vMapUv*4.5;
 float lateral=abs(metres.x);
 float outside=max(-metres.y,metres.y-${LENGTH}.);
 float border=length(vec2(lateral,max(0.,outside)));
 float slope=land.z;
 float basin=land.w;
 vec2 worldUV=(vec2(384.,${MAP_TOP}.)+land.xy*vec2(1.,-1.))/768.;
 vec3 crops=texture2D(parcels,worldUV).rgb;
 float cover=texture2D(shade,worldUV).a;
 vec3 grass=texture2D(map,vMapUv).rgb;
 vec2 terrainARM=texture2D(roughnessMap,vRoughnessMapUv).rg;

 // Several frequencies break up the transitions without an extra noise texture.
 vec3 patches=texture2D(map,land.xy*.028).rgb;
 float macro=smoothstep(.047,.19,patches.r);
 float speck=clamp(4.5*(grass.g-.087),-.35,.65);
 float nearDetail=1.-smoothstep(36.,109.,length(vViewPosition));
 float roadSide=1.-smoothstep(0.,3.,outside);
 float channel=roadSide*(1.-smoothstep(.15,.83,abs(lateral-4.49)));
 float damp=clamp(.56*channel+.42*max(basin,0.)+.24*cover,0.,1.);
 float farming=smoothstep(29.,53.,border);
 float disturbance=.35*(macro-.5)+.32*speck;
 #ifndef GROUND_ECO
  vec3 breaks=texture2D(map,land.xy*.157+patches.rb*.31).rgb;
  disturbance+=clamp((breaks.g-.092)*2.1,-.15,.17);
 #endif
 // This road crosses gentle chalk downs. Expose outcrops only where
 // a convex ridge meets a slope, not on every dry patch of meadow.
 float crest=max(0.,-basin);
 float rockMask=smoothstep(.173,.323,slope+.04*crest+.18*disturbance)
               *smoothstep(.06,.17,slope)*(1.-farming*.78);
 float litter=smoothstep(.13,.84,cover+.09*basin+disturbance*(.51+cover));
 float wetMoss=smoothstep(.25,.78,damp+.12*cover+disturbance);
 float gravel=roadSide*(1.-smoothstep(4.08,4.96,lateral+disturbance));
 float bare=1.-smoothstep(.08,.51,macro+.31*speck+.12);
 vec3 pasture=grass*diffuseColor.rgb*mix(vec3(.58,.68,.44),vec3(1.23,1.22,.84),macro);
 pasture=mix(pasture,grass*vec3(.69,.69,.38),bare*.71);
 float blades=.929+.071*sin(land.x*1.58+land.y*.36);
 float stripe=mix(1.,blades,1.-smoothstep(.35,1.3,fwidth(land.x)));
 pasture=mix(pasture,crops*(.31+1.6*patches.r)*stripe,farming*.92);

 // RG tangent slopes, B brightness, A local pigment or mineral roughness.
 vec4 earth=texture2D(duff,metres*.48);
 vec4 rock=texture2D(stone,metres*vec2(.31,.28)+.032*patches.rg);
 vec3 grit=texture2D(shingle,vMapUv*1.6).rgb;
 #ifdef GROUND_ECO
  vec4 pad=vec4(earth.rg,earth.b,.5+.28*speck);
 #else
  vec4 pad=texture2D(moss,metres*.386+.019*patches.gb);
 #endif
 // Break circular tree masks with the photographed voids and mineral edges.
 float pores=clamp(4.1*(earth.b-.38),-.62,.68);
 litter=smoothstep(.03,.94,litter+.32*pores);
 rockMask=smoothstep(.065,.98,rockMask+.64*(rock.b-.43));
 float rawSoil=earth.b*earth.b*.67;
 vec3 leafBed=rawSoil*mix(vec3(.85,.46,.24),vec3(.47,.42,.23),earth.a);
 vec3 mineral=rock.b*rock.b*mix(vec3(.39,.385,.35),vec3(.76,.71,.58),macro);
 vec3 cushion=pad.b*pad.b*mix(vec3(.29,.21,.095),vec3(.17,.39,.095),smoothstep(.25,.68,pad.a));
 vec3 substrate=mix(leafBed,cushion,wetMoss);
 vec2 grad=mix(earth.rg,pad.rg,wetMoss);
 float under=max(litter,.77*wetMoss);
 float dryBlades=clamp(.24+pores*.28+bare*.22,0.,.61)*(1.-farming);
 pasture=mix(pasture,vec3(.42,.51,.19)*pad.b*pad.b,dryBlades);
 float scatter=smoothstep(.08,.51,crest*.24+rockMask*.26+.22*channel+.14*speck);
 float stoneWeight=rockMask*(1.-.73*wetMoss);
 float sediment=max(gravel,.46*scatter)*(1.-.77*wetMoss);
 // Normalized weights, so overlapping masks cannot brighten the surface.
 float total=max(.001,under+stoneWeight+sediment);
 float exposed=min(1.,under+stoneWeight+sediment)*mix(.68,1.,nearDetail);
 vec3 layers=(substrate*under+mineral*stoneWeight+grit*.31*sediment)/total;
 vec2 layerSlope=((grad-.5)*under+(rock.rg-.5)*stoneWeight+(earth.rg-.5)*sediment)/total;
 float layerRoughness=(.91*under+rock.a*stoneWeight+.85*sediment)/total;
 float relief=(earth.b*under+rock.b*stoneWeight+earth.b*sediment)/total;
 vec3 soilColor=mix(pasture,layers,exposed);
 soilColor*=1.+nearDetail*(.27*pores+.21*speck)*(1.-farming);
 soilColor*=1.-.42*cover-.19*damp;
 // Match the exact colour of the outermost asphalt ribbon at four metres.
 float seam=roadSide*(1.-smoothstep(4.,4.33,lateral));
 diffuseColor.rgb=mix(soilColor,grass*vec3(.58,.73,.45),seam);
`

