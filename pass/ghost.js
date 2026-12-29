import * as T from 'three'
import {sampleEvery,stride} from './stage.js'
import {step} from '../chassis.js'

// Collapse just the exterior of the player's car into one static shell. No
// additional GLB, wheel simulation, lighting or shadow pass for a replay.
export function raceGhost(scene, car, model) {
  let shell
  car.updateMatrixWorld(true)
  const inverse = car.matrixWorld.clone().invert(), parts=[]
  model.traverse(o=>{
    if(o.isMesh && /carpaint|tyre|rim_|glass|windshield|taillight|headlight|undercarriage|body_a_1_.*plastic_smooth/i.test(o.name)){
      parts.push([o.geometry, new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld)])
    }
  })
  function build() {
    const point = new T.Vector3()
    // At playback distances small trim and individual wheel spokes are
    // sub-pixel. Weld to 4 cm cells, averaging each cluster before normals.
    const vertices=[], indices=[], cells=new Map(), samples=[]
    for (const [g,part] of parts) {
      const a=g.attributes.position, id=new Uint32Array(a.count)
      for(let j=0;j<a.count;j++){
        point.fromBufferAttribute(a,j).applyMatrix4(part)
        const key=Math.round(point.x*25)+256*(Math.round(point.y*25)+256*Math.round(point.z*25))
        let n=cells.get(key)
        if(n===undefined){
          n=samples.length
          cells.set(key,n)
          samples.push(0)
          vertices.push(0,0,0)
        }
        id[j]=n
        samples[n]++
        vertices[3*n]+=point.x
        vertices[3*n+1]+=point.y
        vertices[3*n+2]+=point.z
      }
      const src=g.index?.array
      for(let j=0;j<(src?.length??a.count);j+=3){
        const a0=id[src?src[j]:j],b=id[src?src[j+1]:j+1],c=id[src?src[j+2]:j+2]
        if(a0!==b&&a0!==c&&b!==c)indices.push(a0,b,c)
      }
    }
    for(let i=0;i<vertices.length;i++)vertices[i]/=samples[Math.floor(i/3)]
    parts.length=0
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{fade:{value:0}},
      vertexShader:`
        varying float rim;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          vec3 n=normalize(normalMatrix*normal);
          float facing=clamp(1.-abs(dot(n,normalize(p.xyz))),0.,1.);
          rim=facing*facing;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        varying float rim;
        uniform float fade;
        void main(){
          gl_FragColor=vec4(vec3(.26,1.,1.24)*(.68+rim*1.5),fade*(.16+.47*rim));
        }`
    })
    shell=new T.Mesh(g,material)
    shell.visible=false
    scene.add(shell)
  }
  return function update(run,enabled) {
    if(shell)shell.visible=false
    const frames=run.best.ghost
    if(!enabled || !frames.length)return
    if(!shell && run.phase==='countdown')build()
    if(!run.active)return
    const t=run.elapsed/(sampleEvery*step),i=Math.floor(t)*stride
    if(i+stride>=frames.length)return
    if(!shell)build()
    const a=t-Math.floor(t)
    const sample=k=>frames[i+k]+(frames[i+k+stride]-frames[i+k])*a
    shell.position.set(sample(0)/100,sample(1)/100,sample(2)/100)
    const distance=shell.position.distanceTo(car.position)
    if(distance<=3.5 || distance>=165)return
    shell.rotation.set(sample(4)/10000,sample(3)/10000,sample(5)/10000,'YXZ')
    shell.material.uniforms.fade.value=T.MathUtils.smoothstep(distance,3.5,8)*(1-T.MathUtils.smoothstep(distance,110,165))
    shell.visible=true
  }
}
