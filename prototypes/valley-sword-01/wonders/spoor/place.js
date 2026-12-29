// Stand on the far side of the sign, facing the feeding ground or nest.
// These are only viewpoints. Keep the actual trees and the walk between them.
function view(id,label,tags,x,z,yaw,pitch) {
  return {id,label,tags:'wildlife signs '+tags,x,z,r:0,start:{x,z,yaw,pitch}};
}

export const sites=[
  view('gnawed-bark','Barkjaw · stripped trunks','gnawing gnawed trees bark shavings teeth',
    111.54,-326.92,-.61,-.19),
  view('shed-scales','Ventback · shed scales','scutes plates nest whiteback',
    -64.3,-1287.85,-.942,-.283),
  view('stag-tracks','Rime Antler · snow tracks','stag spoor tracks footprints hoofprints',
    192.97,-388.34,-1.885,-.45),
  view('bull-tracks','Cuphorn · tracks at the lake','bull spoor tracks mud footprints hoofprints',
    169.46,-480.83,-1.728,-.407)
];
