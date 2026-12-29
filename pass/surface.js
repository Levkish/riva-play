import * as T from 'three'
import {extent,west,north} from './irradiance.js'

// R: ground contact, G: the rock horizon, B: canopy cover, A: ground cover.
// The same metre grid drives the lighting of the verge, tarmac and lane paint.
export function lightMap(field,ground,sun,art,capture){
 const raster=field.bake(ground,sun,art.shade.image.data,capture)
 const texture=new T.DataTexture(raster,extent,extent,T.RGBAFormat)
 texture.generateMipmaps=true
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.needsUpdate=true
 art.shade.dispose()
 art.shade=texture
 return texture
}

export function lightSurface(material,atlas,tier,mist,kind,art,footprint){
 const turf=kind==='grass'
 const previous=turf?null:material.onBeforeCompile
 const near=[25,40,58][tier]
 material.customProgramCacheKey=()=>`pass-${kind}-${tier}-${mist}`
 material.onBeforeCompile=shader=>{
  previous?.call(material,shader)
  shader.uniforms.landLight={value:atlas}
  shader.uniforms.carFrame=footprint
  shader.vertexShader='varying vec3 landPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   landPoint=position;
   #ifdef USE_INSTANCING
    landPoint=(instanceMatrix*vec4(transformed,1.)).xyz;
   #endif
  `)
  shader.fragmentShader='varying vec3 landPoint;uniform sampler2D landLight;uniform mat4 carFrame;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 gridUV=(landPoint.xz-vec2(${west}.,${north}.))/${extent}.;
    vec2 border=min(gridUV,1.-gridUV);
    vec4 bentLight=texture2D(landLight,gridUV)*smoothstep(.0,.015,min(border.x,border.y));
    // The local shadow map already resolves the individual branches. The
    // horizon of the crags is present at all distances, even on Eco.
    float outer=smoothstep(${(near*.53).toFixed(2)},${(near*1.35).toFixed(2)},length(landPoint-cameraPosition));
    float shelter=max(.92*bentLight.g,bentLight.b*(.09+.79*outer));
    float occlusion=bentLight.r*.79;
    diffuseColor.rgb*=1.-occlusion;
    ${turf?`
    float patchiness=mix(.5,bentLight.a,smoothstep(.0,.015,min(border.x,border.y)));
    float cover=smoothstep(.31,.77,patchiness+(macro.g-.2)*.75+.48*(moss.g-.2));
    float lowland=1.-smoothstep(.13,.41,slope);
    // Cool damp pastures, dry bracken and exposed slate with no new sample.
    vec3 loam=mix(vec3(.53,.71,.50),vec3(1.11,1.08,.94),cover);
    loam=mix(loam,vec3(.69,.46,.39),high*lowland*(1.-smoothstep(.13,.41,patchiness))*.59);
    diffuseColor.rgb*=mix(vec3(.75,.89,.98),loam,.6+.4*lowland);
    `:''}
   `)
   .replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    float sunlight=1.-shelter*${mist?'.32':'.96'};
    reflectedLight.directDiffuse*=sunlight;
    reflectedLight.directSpecular*=sunlight;
    reflectedLight.indirectDiffuse*=1.-.19*bentLight.b;
    reflectedLight.indirectSpecular*=1.-max(occlusion,bentLight.b*.5);
    // Evaluate on the actual receiver. A plane under the vehicle can clip
    // through the grade or detach from a tyre close to the crest.
    vec3 deltaCar=landPoint-carFrame[3].xyz;
    if(dot(deltaCar,deltaCar)<10.){
     vec3 under=abs(deltaCar*mat3(carFrame));
     vec2 body=max(under.xz-vec2(.55,1.56),vec2(0.));
     vec2 wheel=(under.xz-vec2(.766,1.22))*vec2(1.19,.88);
     float close=1.-smoothstep(.10,.51,under.y);
     float floorShade=1.-smoothstep(.004,.39,dot(body,body));
     float tread=1.-smoothstep(.008,.113,dot(wheel,wheel));
     float shade=1.-close*max(.77*floorShade,.965*tread);
     reflectedLight.indirectDiffuse*=shade;
     reflectedLight.indirectSpecular*=shade;
     reflectedLight.directDiffuse*=shade;
     reflectedLight.directSpecular*=shade;
    }
   `)
  if(turf)hillside(shader,art,tier)
 }
 return material
}

function hillside(shader,art,tier){
 shader.uniforms.crag={value:art.shale.map}
 shader.uniforms.cragNormal={value:art.shale.normalMap}
 shader.vertexShader='varying vec3 hillNormal;\n'+shader.vertexShader.replace('landPoint=position;','landPoint=position;hillNormal=normal;')
 shader.fragmentShader='varying vec3 hillNormal;uniform sampler2D crag,cragNormal;\n'+shader.fragmentShader
  .replace('#include <map_fragment>',`
   vec2 st=vMapUv;
   vec3 moss=texture2D(map,st).rgb;
   vec3 macro=texture2D(map,st*.083+vec2(.21,-.37)).rgb;
   // Keep the projection near vertical. A large Y offset cancels the Z
   // gradient on north-facing slopes and smears the rock into long bands.
   vec2 rockUV=st*vec2(.49,.46)+landPoint.y*vec2(.006,-.007);
   vec3 stone=texture2D(crag,rockUV).rgb;
   // Break up a continuous band of stone into exposed ledges and turf.
   float slope=1.-normalize(hillNormal).y;
   float high=smoothstep(144.,393.,landPoint.y);
   float crags=smoothstep(.084,.335,slope+clamp(.38*(macro.g-.16)+.26*(stone.g-.21),-.08,.101));
   float pasture=clamp((macro.g-.145)*3.2+.49,.02,.98);
   vec3 grazed=moss*mix(vec3(.72,1.16,.71),vec3(.61,1.26,.78),pasture);
   grazed*=mix(vec3(.74,.82,.86),vec3(1.25,1.19,1.1),pasture);
   grazed*=mix(vec3(1.),vec3(1.13,.97,.94),high*(1.-pasture));
   stone*=mix(vec3(.63,.78,.85),vec3(.8,.83,.88),pasture);
   diffuseColor.rgb*=mix(grazed,stone,crags);
  `)
  .replace('#include <normal_fragment_maps>',`
   vec3 blade=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
   ${tier?`vec3 cliff=texture2D(cragNormal,rockUV).xyz*2.-1.;
   blade=mix(blade,cliff,crags);`:''}
   blade.xy*=mix(.53,.87,crags);
   normal=normalize(tbn*blade);
  `)
}
