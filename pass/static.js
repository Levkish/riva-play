import * as T from 'three'

// Bake the small, immobile parts of a landmark into one indexed buffer per
// material. Keep each landmark separate so Three can cull it in both passes.
const unit=new T.BoxGeometry()
export function geometryBatch() {
  const pos=[],uv=[],rgb=[],idx=[]
  const temp=new T.Object3D(),v=new T.Vector3(),c=new T.Color()
  function vertex(x,y,z,u,t,color){
    pos.push(x,y,z)
    uv.push(u,t)
    c.set(color)
    rgb.push(c.r,c.g,c.b)
  }
  // Coordinates run counterclockwise from the lower left, viewed from +Z.
  function quad(a,b,d,e,color=0xffffff,rect=[0,0,1,1]){
    const i=pos.length/3, [s,t,u,w]=rect
    vertex(...a,s,t,color);vertex(...b,u,t,color)
    vertex(...d,u,w,color);vertex(...e,s,w,color)
    idx.push(i,i+1,i+2,i,i+2,i+3)
  }
  function box(x,y,z,w,h,d,color,rz=0,rx=0,ry=0,textureSize=0){
    const first=pos.length/3
    temp.position.set(x,y,z);temp.scale.set(w,h,d)
    temp.rotation.set(rx,ry,rz,'YXZ')
    temp.updateMatrix()
    for(let i=0;i<24;i++){
      v.fromBufferAttribute(unit.attributes.position,i).applyMatrix4(temp.matrix)
      // Map exposed timber along the grain, in the unrotated local frame.
      if(textureSize==='timber'){
        const coord=unit.attributes.position
        const local=i<8?coord.getZ(i)*d:coord.getX(i)*w
        const cross=i>=8&&i<16?coord.getZ(i)*d:coord.getY(i)*h
        const along=d>h
        vertex(v.x,v.y,v.z,-3+(along?cross:local)*1.76,(along?local:cross)*.49+(x+z)*.072,color)
        continue
      }
      const u=textureSize?(i<8?v.z:v.x)/textureSize:.98
      const t=textureSize?(i>=8&&i<16?v.z:v.y)/textureSize:.02
      vertex(v.x,v.y,v.z,u,t,color)
    }
    for(const n of unit.index.array)idx.push(first+n)
  }
  function mesh(parent,material,shadow=true){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(idx)
    geometry.computeVertexNormals()
    const result=new T.Mesh(geometry,material)
    result.castShadow=shadow;result.receiveShadow=true
    parent.add(result)
    return result
  }
  return {quad,box,mesh}
}
