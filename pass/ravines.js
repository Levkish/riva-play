// The outer massif is a radial mesh. Subdivide its height field in memory,
// trace short downhill paths and store the resulting rock relief in two
// channels. Nothing is tessellated at draw time. The azimuth wraps, the
// inner and outer banks do not.
export function ravines(position,cols,rows,sun,{inner,depth}){
 const {abs,cos,sin,min,max,sqrt,floor,round}=Math
 const w=4*cols,h=4*rows+1,count=w*h
 const base=new Float32Array(count),rough=new Float32Array(count)
 const lightX=new Float32Array(w),lightZ=new Float32Array(w)
 for(let i=0;i<w;i++){
  const phi=i*2*Math.PI/w
  lightX[i]=sun.x*cos(phi)-sun.z*sin(phi)
  lightZ[i]=sun.x*sin(phi)+sun.z*cos(phi)
 }
 for(let j=0,k=0;j<h;j++){
  const row=min(rows-1,j>>2),v=j*.25-row
  for(let i=0;i<w;i++,k++){
   const a=3*(row*(cols+1)+(i>>2))+1,b=a+3*(cols+1),u=(i&3)*.25
   const low=position[a]*(1-u)+position[a+3]*u
   const high=position[b]*(1-u)+position[b+3]*u
   rough[k]=base[k]=low*(1-v)+high*v
  }
 }
 let seed=9439
 const rand=()=> (seed=seed*16807%2147483647)/2147483647-.5
 // Narrow cross-slope folds, with a different scale on each octave.
 for(const size of [32,16,8,4,2]){
  const nx=round(w/size),ny=Math.ceil(h/(size*1.72))
  const lattice=Float32Array.from({length:(ny+1)*nx},rand)
  const amount=depth/(h-1)*size*.21
  for(let j=0,k=0;j<h;j++){
   const y=j*ny/h,row=floor(y),v=y-row,t=v*v*(3-2*v)
   for(let i=0;i<w;i++,k++){
    const x=i*nx/w,r=floor(x),u=x-r,s=u*u*(3-2*u)
    const a=nx*row+r,b=r===nx-1?a-r:a+1
    const f=lattice[a]*(1-s)+lattice[b]*s
    const g=lattice[a+nx]*(1-s)+lattice[b+nx]*s
    rough[k]+=amount*(.19-abs(f*(1-t)+g*t))
   }
  }
 }
 const next=new Int32Array(count),flow=new Uint16Array(count)
 for(let j=1;j<h-1;j++){
  for(let i=0,k=j*w;i<w;i++,k++){
   const l=i?k-1:k+w-1,r=i<w-1?k+1:k-w+1
   let q=rough[l]<rough[r]?l:r
   if(rough[k-w]<rough[q])q=k-w
   if(rough[k+w]<rough[q])q=k+w
   let d=rough[l-w]<rough[r-w]?l-w:r-w
   if(rough[l+w]<rough[d])d=l+w
   if(rough[r+w]<rough[d])d=r+w
   if((rough[k]-rough[d])*.707>rough[k]-rough[q])q=d
   if(rough[q]<rough[k])next[k]=q
  }
 }
 for(let k=w;k<count-w;k++){
  let q=k
  for(let j=0;j<18;j++){
   q=next[q]
   if(q===0)break
   flow[q]++
  }
 }
 const dy=depth/(h-1)
 for(let k=0;k<count;k++)rough[k]-=dy*.176*sqrt(min(57,flow[k]))
 const texels=new Uint8Array(count*2)
 for(let j=0;j<h;j++){
  const dx=(inner+dy*j)*2*Math.PI/w
  const down=max(0,j-1),up=min(h-1,j+1)
  for(let i=0,k=j*w;i<w;i++,k++){
   const l=i?k-1:k+w-1,r=i<w-1?k+1:k-w+1
   const a=down*w+i,b=up*w+i
   const x=(rough[r]-rough[l])/(2*dx),z=(rough[b]-rough[a])/(2*dy)
   const sx=(base[r]-base[l])/(2*dx),sz=(base[b]-base[a])/(2*dy)
   const lit=(sun.y-x*lightX[i]-z*lightZ[i])/sqrt(1+x*x+z*z)
   const smooth=(sun.y-sx*lightX[i]-sz*lightZ[i])/sqrt(1+sx*sx+sz*sz)
   const hollow=(rough[l]+rough[r]+rough[a]+rough[b]-4*rough[k])/(2*(dx+dy))
   const shade=1+.98*(lit-smooth)-.21*max(0,hollow)-.041*sqrt(min(42,flow[k]))
   texels[2*k]=max(29,min(242,shade*128))
   texels[2*k+1]=max(0,min(255,235*(.18+x*x+z*z+flow[k]*.009)))
  }
 }
 return {texels,w,h}
}
