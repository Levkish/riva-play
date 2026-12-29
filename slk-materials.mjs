export function finish(n){
 if(/^MER_rotor/i.test(n))return 'rotor'
 if(/^body_a_.*frame|speaker_00|seat_belt_/i.test(n))return 'trim'
 if(/^bumperF_a_.*painted_metal_rgh|^headlight.*rad_glm|^steeringWheel.*metal_rough/i.test(n))return 'splitter'
 if(/^bumperFSideMarkers.*emitter/i.test(n))return 'running'
 if(/carpaint/i.test(n))return 'paint'
 else if(/taill?ight.*(emitter|Bulbs|rad_ch1|plastic)|glassTaillight|lbk_led/i.test(n))return 'rear'
 else if(/headlight.*emitter/i.test(n))return 'front'
 else if(/glass|windshield/i.test(n))return 'glass'
 else if(/tyre|rubber/i.test(n))return 'rubber'
 else if(/chrome|aluminum|mirror_left|mirror_right/i.test(n))return 'chrome'
 else if(/plastic|fabric|leather|carpet|backfacing|matteblack|carbonfiber/i.test(n))return 'trim'
}
