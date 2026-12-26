// The left hand raises a flask and drains it. Everything is worked out as if for the right hand and then
// mirrored, so the glove, the bracer and the way they bend come straight from the sword arm.
import { Group, MathUtils, Vector3 } from 'three';

const V=(x,y,z)=>new Vector3(x,y,z);
const time=1.32;
// When, where the hand is, which way the mouth of the flask points, and from the elbow to the hand.
const KEYS=[
  [0,   V(.44,-.66,-.5), V(-.25,.95,-.1), V(-.8,.5,-.3)],
  [.26, V(.16,-.23,-.5), V(-.42,.86,.2),  V(-.62,.72,-.2)],
  [.46, V(.11,-.17,-.47),V(-.78,.36,.5),  V(-.36,.9,-.1)],
  [.68, V(.1,-.135,-.46),V(-.8,-.06,.58), V(-.2,.96,0)],
  [.95, V(.095,-.12,-.45),V(-.78,-.28,.56),V(-.14,.98,.1)],
  [time,V(.46,-.72,-.5), V(-.25,.93,.1),  V(-.8,.5,-.3)]
];

export class Draught {
  constructor(arm,stock) {
    this.arm=arm;
    this.root=new Group();
    this.root.scale.x=-1;
    this.root.visible=false;
    this.held=new Group();
    this.held.matrixAutoUpdate=false;
    const flask=stock.piece('draught'), size=.2;
    flask.scale.setScalar(size);
    flask.position.y=.024-.33*size;
    this.forearm=arm.forearm.clone();
    this.held.add(flask,arm.hand.clone());
    this.root.add(this.held,this.forearm);
    arm.scene.add(this.root);
    this.pose=[V(0,0,0),V(0,1,0),V(1,0,0)];
    this.t=time;
  }
  get busy() { return this.t<time*.8; }
  start() { this.t=0; }
  reset() { this.t=time; this.root.visible=false; }
  update(dt,aspect) {
    if(this.t>=time) { this.root.visible=false; return; }
    this.t=Math.min(time,this.t+dt);
    this.root.visible=true;
    let i=0;
    while(i<KEYS.length-2 && this.t>KEYS[i+1][0]) i++;
    const [a,b]=KEYS.slice(i), k=MathUtils.smoothstep(this.t,a[0],b[0]);
    this.pose.forEach((v,j)=>v.copy(a[j+1]).lerp(b[j+1],k));
    const [at,mouth]=this.pose;
    at.x*=Math.min(1,.45+aspect*.5); // an upright phone sees less to the sides
    at.y+=.008*Math.sin(this.t*33)*MathUtils.smoothstep(this.t,.45,.6)*(1-MathUtils.smoothstep(this.t,.9,1));
    mouth.normalize();
    this.arm.matrixFor(this.pose,this.held.matrix);
    this.held.matrixWorldNeedsUpdate=true;
    const wrist=this.forearm.position.copy(this.arm.wrist).applyMatrix4(this.held.matrix);
    this.forearm.quaternion.setFromUnitVectors(V(0,-1,0),V(.5+wrist.x*.4,-.78,.12).sub(wrist).normalize());
    this.root.position.copy(this.arm.arm.position).multiplyScalar(.6);
  }
}
