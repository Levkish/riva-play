// One texel per metre. The outer border falls back to the unshadowed
// material so clamped UVs cannot drag a tree across the distant mountains.
export const extent=1536, west=-96, north=-1440
const {floor,ceil,min,max,sqrt,cos,sin}=Math
const clip=x=>min(1,max(0,x))

// Coherent ground cover for the whole pass. Displace the broad strips
// before adding smaller tussocks so they never read as straight contours.
function noise(x,z){
 const a=floor(x),b=floor(z),u=x-a,v=z-b
 const t=u*u*(3-2*u),w=v*v*(3-2*v)
 const seed=(a+311*b)|0
 function hash(n){
  let h=Math.imul(n^89343,0x9e3779b1)
  h=Math.imul(h^(h>>>16),0x21f0aaad)
  return ((h^(h>>>15))>>>0)/4294967296
 }
 return ((1-t)*hash(seed)+t*hash(seed+1))*(1-w)+((1-t)*hash(seed+311)+t*hash(seed+312))*w
}

export function coverAt(x,z){
 const bend=29*(noise(x*.023,z*.019)-.5)
 const u=x+bend+.31*z,v=z-bend*.41-x*.22
 return clip(.52+1.12*(noise(u/38,v/73)-.5)+.57*(noise(u/13,v/19)-.5)+.25*(noise(u/6,v/8)-.5))
}

function paintGround(data,n){
 const row=n/4+1,wet=new Float32Array(row*row)
 for(let j=0;j<row;j++)for(let i=0;i<row;i++)
  wet[j*row+i]=255*coverAt(west+4*i,north+4*j)
 for(let j=0;j<n;j++){
  const y=(j&3)*.25
  for(let i=0,k=n*j;i<n;i++,k++){
   const x=(i&3)*.25,q=(j>>2)*row+(i>>2)
   const a=wet[q]*(1-x)+wet[q+1]*x,b=wet[q+row]*(1-x)+wet[q+row+1]*x
   data[4*k+3]=a*(1-y)+b*y
  }
 }
}

// All three light presets point towards negative Z. Walk parallel rays from
// that edge. An integer carry avoids blurring the horizon at every step.
// Solid ground and permeable foliage have separate horizons. Values are
// heights in metres above the receiving surface, not camera depths.
export function castHeights(data,ground,solid,leaves,width,height,sun){
 const dx=sun.x/-sun.z,loss=sun.y/-sun.z
 const stone=new Float32Array(width),tree=new Float32Array(width)
 stone.fill(-1e4);tree.fill(-1e4)
 for(let row=0;row<height;row++){
  const shift=Math.round(row*dx)-Math.round((row-1)*dx)
  const step=shift<0?-1:1
  for(let i=0,x=step<0?width-1:0;i<width;i++,x+=step){
   const source=x+shift,k=row*width+x,h=ground[k],outside=source<0||source>=width
   let top=outside?-1e4:stone[source]-loss
   let crown=outside?-1e4:tree[source]-loss
   top=max(top,h+solid[k]*.1)
   if(leaves[k])crown=max(crown,h+leaves[k]*.1)
   stone[x]=top;tree[x]=crown
   data[4*k+1]=Math.round(255*clip((top-h-.32)*.65))
   data[4*k+2]=Math.round(255*clip((crown-h-.35)*.34))
  }
 }
}

// Keep a compact list during world construction. The temporary raster and
// both height envelopes can be collected once the texture has been uploaded.
export function landscapeLight(){
 let mass=[],crowns=[],cover=[]
 function rock(x,y,z,w,h,d,angle){
  mass.push(x,y,z,w,h,d,angle)
 }
 function tree(x,z,h,w){
  if(x>west-10&&x<west+extent+10&&z>north-10&&z<north+extent+10)crowns.push(x,z,h,w)
 }
 function plant(x,z,w){cover.push(x,z,w)}
 function bake(ground,sun,roots,capture){
  const n=extent,size=n*n
  const grid=new Float32Array(size),solid=new Uint8Array(size),leaves=new Uint8Array(size)
  const data=new Uint8Array(size*4)
  for(let j=0,k=0;j<n;j++){
   const z=j+north+.5,row=(j+north+1600)*2048+west+256
   for(let i=0;i<n;i++,k++){
    grid[k]=ground(i+west+.5,z)
    data[k*4]=roots[row+i]
   }
  }
  paintGround(data,n)
  // Diffuse sky exposure in gullies. Use opposite pairs so a uniform
  // gradient is neutral and the darkening collects at the foot of a bank.
  for(let j=20;j<n-20;j++){
   for(let i=20,k=n*j+20;i<n-20;i++,k++){
    const q=2*grid[k]
    const local=max(0,grid[k-5]+grid[k+5]-q)+max(0,grid[k-5*n]+grid[k+5*n]-q)
    const field=max(0,grid[k-20]+grid[k+20]-q)+max(0,grid[k-20*n]+grid[k+20*n]-q)
    data[k*4]=min(242,data[k*4]+min(105,local*10+field*2.7))
   }
  }
  function stamp(x,z,w,d,angle,y,h,opacity,type){
   x-=west+.5;z-=north+.5
   const c=cos(angle),s=sin(angle),r=ceil(max(w,d)*1.32)
   for(let j=max(0,floor(z)-r);j<=min(n-1,ceil(z)+r);j++){
    for(let i=max(0,floor(x)-r);i<=min(n-1,ceil(x)+r);i++){
     const a=((i-x)*c-(j-z)*s)/w,b=((i-x)*s+(j-z)*c)/d
     const f=a*a+b*b
     if(f>=1.72)continue
     const k=n*j+i
     const fade=min(1,(1.72-f)*.73)
     data[4*k]=max(data[4*k],opacity*fade*fade)
     if(!type||f>=1)continue
     // Vary the edge of the crown so a grove leaves broken patches of sun.
     if(type===2){
      const noise=(Math.imul(i,15485863)^Math.imul(j,32452843))&255
      if(f>.53+noise*.0018)continue
      const value=y+h*(.6+.4*sqrt(1-f))-grid[k]
      leaves[k]=min(255,max(leaves[k],value*10))
     }else{
      const value=y+h*(1.-f*.56)-grid[k]
      solid[k]=min(255,max(solid[k],value*10))
     }
    }
   }
  }
  for(let i=0;i<mass.length;i+=7)
   stamp(mass[i],mass[i+2],mass[i+3]*1.09,mass[i+5]*1.09,mass[i+6],mass[i+1],mass[i+4],211,1)
  for(let i=0;i<crowns.length;i+=4){
   const x=crowns[i],z=crowns[i+1],h=crowns[i+2],r=max(1,crowns[i+3])
   stamp(x,z,r,r*.91,x+z,ground(x,z),h,105,2)
  }
  for(let i=0;i<cover.length;i+=3)stamp(cover[i],cover[i+1],cover[i+2],cover[i+2],0,0,0,141,0)
  capture?.(grid,solid,leaves,n)
  castHeights(data,grid,solid,leaves,n,n,sun)
  mass=crowns=cover=null
  return data
 }
 return {tree,rock,plant,bake}
}
