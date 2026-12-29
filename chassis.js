export const step=1/120
export const coupe={
 mass:1450,front:.52,base:2.7,track:1.6,cg:.5,inertia:2460,rollI:710,pitchI:2440,
 radius:.34,wheelI:1.75,air:.41,downforce:.14,spring:36500,damper:3800,
 bar:9800,travel:.106,bumpStop:180000,steerRate:8.5,relaxation:.34,lock:40,
 steering:[[0,38],[20,35],[60,22],[100,14],[150,8],[200,5]],
 drive:'RWD',final:5,ratios:[-3.1,3.54,2.25,1.58,1.19,.96,.78],
 torque:[[0,240],[1000,350],[2600,476],[4000,520],[5000,514],[6000,490],[6600,450],[7100,380]],
 idle:900,limit:7050,efficiency:.91,engineBrake:48,lsd:24,
 brake:2350,bias:.62,handTorque:3600,grip:1,stiffX:12,stiffY:11.4,
 loadSensitivity:.12,slideLoss:.105,substeps:6,manual:false
}
// mu and rolling resistance
export const surfaces={dry:[1.19,.013],wet:[.78,.018],gravel:[.66,.038],dirt:[.62,.047],grass:[.51,.06],sand:[.44,.107]}
export const modes={
 NORMAL:{counter:.79,steering:.85,yaw:.62,tcs:.94,esc:.95,abs:true},
 SPORT:{counter:.8,steering:.54,yaw:.52,tcs:.42,esc:.43,abs:true},
 DRIFT:{counter:.86,steering:.62,yaw:.84,tcs:0,esc:.04,abs:true},
 ARCADE:{counter:.79,steering:.54,yaw:.85,tcs:.84,esc:.55,abs:true},
 OFF:{counter:0,steering:0,yaw:0,tcs:0,esc:0,abs:false}
}

export const passSetup={drive:'RWD',manual:false,steerRate:8.5,grip:1.11,lsd:24,
 handTorque:2500,spring:35500,damper:2800}
export const passDrift={counter:.47,steering:.62,yaw:.84,tcs:.53,esc:0,abs:true}
