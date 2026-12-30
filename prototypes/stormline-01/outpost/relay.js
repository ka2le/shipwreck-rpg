import * as T from 'three';
import { workshop, iron, black, brass, bronze, steel, quarter } from './workshop.js';

// The pennon hangs from a short yardarm, with a folded hem and split tails.
function pennon() {
  const geo=new T.PlaneGeometry(1,1,16,12);
  const {position:p,uv}=geo.attributes;
  for(let i=0;i<p.count;i++) {
    const u=uv.getX(i),v=1-uv.getY(i);
    const fold=.038*Math.sin(u*11+v*1.5)+.018*Math.cos(u*15-v*3);
    const cut=.31*(1-Math.abs(2*u-1));
    p.setXYZ(i,.16+.64*u+.058*v*v,2.1-v*1.14+cut*v**4,fold*(.5+v)+.15*v*v);
  }
  geo.computeVertexNormals();
  return geo;
}

export function relay() {
  const {add,panel,pin,facing,finish}=workshop();
  const upright=(color,y,r,h)=>pin(color,0,y,0,r,h,'y',12);
  const taper=(coat,color,y,r0,r1,h)=>add(coat,color,new T.CylinderGeometry(r1,r0,h,10),0,y,0);
  upright(iron,.04,.252,.14);
  upright(bronze,.11,.21,.045);
  taper('fitting',black,.23,.192,.117,.2);
  upright(brass,.32,.151,.049);
  upright(iron,1.43,.074,2.26);
  for(let i=0;i<4;i++) {
    facing(i*quarter);
    pin(steel,0,.129,.19,.023,.04,'y',6);
    panel('fitting',bronze,0,.685,.069,.042,.62,.021,.015,.004);
  }
  facing(0);
  for(const y of [.39,.48,.96,1.04,2.09,2.23,2.46]) upright(bronze,y,.094,.053);
  pin(iron,.38,2.175,0,.04,1.02,'x');
  pin(brass,.88,2.175,0,.064,.089,'x');
  for(const x of [.21,.48,.75]) {
    add('fitting',brass,new T.TorusGeometry(.056,.013,5,12).rotateY(quarter),x,2.134,0);
  }
  add('cloth',0xffffff,pennon());

  // A cut stormglass spindle in a bronze cage. All of its facets share
  // one per-post signal colour, including the small watch light at the tip.
  const y=3.155;
  for(const s of [-1,1]) {
    upright(black,y+s*.512,.231,.063);
    upright(brass,y+s*.469,.21,.034);
    taper('fitting',iron,y+s*.627,s===1?.289:.093,s===1?.093:.289,.192);
    upright(bronze,y+s*.551,.279,.03);
    taper('lens',0xbfbfbf,y+s*.296,s===1?.177:.073,s===1?.073:.177,.326);
  }
  upright(bronze,y,.191,.031);
  taper('lens',0xffffff,y,.173,.173,.277);
  for(let i=0;i<4;i++) {
    facing((i+.5)*quarter);
    panel('fitting',bronze,0,y,.211,.024,.978,.033,0,.004);
    pin(brass,0,y,.215,.035,.038,'z',6);
  }
  facing(0);
  upright(iron,4.007,.056,.321);
  upright(brass,4.106,.102,.049);
  add('lens',0xffffff,new T.OctahedronGeometry(.098).scale(1,1.48,1),0,4.261,0);
  taper('fitting',brass,4.518,.067,.002,.362);
  return finish();
}
