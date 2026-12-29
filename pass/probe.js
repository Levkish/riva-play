import * as T from '../three.module.min.js'
import {west,north,extent} from './irradiance.js'

// Reuse the pre-shadow heights. Two metres per sample, two bytes of
// elevation (including the submerged bank), plus rocks and canopy in dm.
// Decoding is linear so even a bilinear sample across a byte carry is valid.
export function reflectPass(tier,panorama,branch){
  const heights={value:null}
  function capture(ground,rocks,trees,n){
    const data=new Uint8Array(n*n)
    for(let j=0,k=0;j<n;j+=2){
      for(let i=0;i<n;i+=2,k+=4){
        const q=j*n+i,r=q+n
        const base=(ground[q]+ground[q+1]+ground[r]+ground[r+1])*.25
        const y=Math.round((base+64)*80)
        data[k]=y>>8;data[k+1]=y&255
        data[k+2]=Math.max(rocks[q],rocks[q+1],rocks[r],rocks[r+1])
        data[k+3]=Math.max(trees[q],trees[q+1],trees[r],trees[r+1])
      }
    }
    const texture=new T.DataTexture(data,n/2,n/2,T.RGBAFormat)
    texture.magFilter=texture.minFilter=T.LinearFilter
    texture.needsUpdate=true
    heights.value=texture
  }

  // Follow the reflected ray through a few fixed, overlapping ranges. This
  // modulates just the environment light. Headlamps, direct highlights and
  // the existing Ultra screen reflection still use the original normals.
  const distances=tier?[4,7,10,14,19,25,33,45,63,90]:[5,9,14,21,32,51]
  const taps=distances.map(d=>`sky=min(sky,localCover(site,ray,${d}.));`).join('\n')
  // The PMREM supplies rough reflection lobes. Recover fine sky contrast
  // only on lacquer and windows, and break up the tree line with the same
  // twig atlas that shades the roadside. Eco needs only the height field.
  const fine=tier&&panorama&&branch
  function adjust(material,paint){
    const before=material.onBeforeCompile
    material.customProgramCacheKey=()=>`pass-probe-${tier}-${paint}`
    material.onBeforeCompile=shader=>{
      before.call(material,shader)
      shader.uniforms.reflectHeights=heights
      if(fine){
        shader.uniforms.reflectSky={value:panorama}
        shader.uniforms.reflectLeaf={value:branch}
      }
      shader.fragmentShader=`
        ${fine?'uniform sampler2D reflectSky,reflectLeaf;':''}
        uniform sampler2D reflectHeights;
        vec3 localCover(vec3 site,vec3 ray,float travel){
          vec3 p=site+travel*ray;
          vec4 profile=texture2D(reflectHeights,p.xz);
          float ground=dot(profile.rg,vec2(256.,1.))*(255./80.)-64.;
          float y=p.y-ground;
          float width=.23+travel*.031;
          float crag=1.-smoothstep(-width,width,y-profile.b*25.5);
          float tree=(1.-smoothstep(-width,width,y-profile.a*25.5))*smoothstep(.05,.24,profile.a);
          vec3 cliff=mix(vec3(1.),vec3(.26,.29,.315),crag);
          return min(cliff,mix(vec3(1.),vec3(.08,.15,.09),tree));
        }
      `+shader.fragmentShader.replace('#include <lights_fragment_maps>',`
        #include <lights_fragment_maps>
        #ifdef USE_ENVMAP
          vec3 site=cameraPosition-vViewPosition*mat3(viewMatrix);
          vec3 ray=reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix);
          float horizon=smoothstep(-.31,-.015,ray.y);
          ${fine?`
          float latitude=asin(clamp(ray.y,-1.,1.));
          vec2 uv=vec2(atan(ray.z,ray.x)*.15915494,latitude*.31830989)+.5;
          vec3 cloud=texture2D(reflectSky,uv).rgb*.74;
          vec2 canopy=(site.xz+ray.xz*(8.4/max(.23,ray.y)))*.151;
          float leaf=textureGrad(reflectLeaf,fract(canopy),dFdx(canopy),dFdy(canopy)).a;
          `:''}
          site.xz=(site.xz-vec2(${west}.,${north}.))/${extent}.;
          ray.xz*=(1./${extent}.);
          vec3 sky=vec3(1.);
          if(horizon>0.){
            ${taps}
          }
          ${fine?`
          float trees=smoothstep(.011,.063,sky.g-sky.r);
          float breaks=smoothstep(.12,.79,ray.y)*trees*(1.-smoothstep(.06,.68,leaf));
          sky=mix(sky,vec3(.69,.75,.70),breaks*.76);
          float above=smoothstep(-.08,.14,ray.y);
          #ifdef USE_CLEARCOAT
            clearcoatRadiance=mix(clearcoatRadiance,cloud,.67*above);
          #else
            radiance=mix(radiance,cloud,.63*above);
          #endif
          `:''}
          sky=mix(vec3(1.),sky,horizon);
          radiance*=mix(vec3(1.),sky,${paint?'.68':'.93'})*${paint?'1.06':'1.38'};
          #ifdef USE_CLEARCOAT
            clearcoatRadiance*=sky*1.27;
          #endif
        #endif
      `)
    }
  }
  function apply(model,paint){
    paint.metalness=.54
    paint.clearcoatRoughness=.072
    adjust(paint,true)
    const windows=new Set()
    model.traverse(o=>{
      if(!o.isMesh)return
      if(/^(glass(F|LF|RF|R)|windshield)/i.test(o.name)&&o.material.transparent)windows.add(o.material)
    })
    for(const material of windows){
      material.roughness=.094
      adjust(material,false)
    }
  }
  return {capture,apply}
}
