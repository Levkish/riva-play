// Energy lost at a sliding contact, in kilowatts. Reconstruct the wheel's
// local velocity using the same body frame and low speed floor as handling.js.
// Neither particles nor audio modify the contact or apply forces to the car.
export function slidingPower(s,w){
  if(w.load<100)return 0
  const U=s.u-s.r*w.y,V=s.v+s.r*w.x
  const c=Math.cos(w.angle),d=Math.sin(w.angle)
  const along=w.ratio*Math.max(3.2,Math.abs(U*c+V*d))
  const across=V*c-U*d
  // Elastic slip at the peak of grip should not produce a burnout.
  const excess=Math.max(Math.abs(w.ratio),Math.abs(w.alpha)*.86)-.085
  return Math.max(0,Math.min(1,excess*9))*
    (Math.abs(along*w.fx)+Math.abs(across*w.fy))*.001
}
