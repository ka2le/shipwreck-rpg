// Both hands on the edge of a ledge while the walker gets up on it. They hold on to one place in the world, so
// they sink out of sight as the body rises past them. The open left glove is worked out as a right hand and
// then mirrored, like the one that holds the flask. The right one opens as well while there is no sword in it.
import { Group, MathUtils, Matrix4, Mesh, Vector3 } from 'three';
import { Sculpt } from './sculpt.js';

const V=(x,y,z)=>new Vector3(x,y,z), { smoothstep, clamp, lerp, degToRad }=MathUtils;
const AWAY=V(.45,-.72,-.42), DOWN=V(0,-1,0);

// Palm down, fingers along -Z and bent over the stone, thumb to the left, wrist towards +Z.
function openHand(fist) {
  const s=new Sculpt(), hide='#71442a', pad='#835739', wrist=V(.002,.014,.083);
  s.ball([0,.004,.004],[.046,.0195,.05],hide,.014);
  s.chain([[0,.006,.03,.025],[.001,.011,.058,.026],[...wrist.toArray(),.029]],hide,.016);
  for (const [x,l,r] of [[-.0315,.94,.0122],[-.0105,1.04,.0126],[.0115,1,.0122],[.032,.8,.0108]]) {
    s.chain([[x,.007,-.026,r*1.22],[x*1.1,.012,-.026-.036*l,r*1.06],[x*1.17,.004,-.026-.07*l,r],[x*1.18,-.017,-.026-.089*l,r*.93]],hide,.005);
    s.ball([x*1.06,.0165,-.036],[r*.95,.0062,.0125],pad,.007); // sewn guard over each knuckle
  }
  s.chain([[-.024,-.003,.032,.019],[-.052,-.002,.006,.0155],[-.066,-.006,-.022,.0135],[-.068,-.014,-.04,.0118]],pad,.009);
  s.limb([-.043,.013,.044],[.043,.014,.044],.0062,.0062,'#54341f',.006);
  const mesh=new Mesh(s.mesh({ cell:.003,margin:.006,occlusion:.018,paint(color,p,n,ao) {
    color.multiplyScalar((.9+.1*Math.sin(p.x*1390+p.z*465)*Math.cos(p.y*1125-p.z*318)+.24*Math.max(0,n.y))*ao);
  } }),fist.material);
  return { mesh,wrist };
}

export class Grip {
  constructor(arm) {
    this.arm=arm;
    const { mesh,wrist }=openHand(arm.hand);
    mesh.scale.setScalar(1.1);
    this.wrist=wrist.multiplyScalar(1.1);
    this.hands=[-1,1].map(side=>{
      const root=new Group(), palm=new Group(), forearm=arm.forearm.clone();
      root.scale.x=side;
      root.visible=false;
      palm.matrixAutoUpdate=false;
      palm.add(mesh.clone());
      root.add(palm,forearm);
      arm.scene.add(root);
      return { side,root,palm,forearm };
    });
    this.brace={ pose:[V(0,0,0),V(0,1,0),V(1,0,0)],weight:0 };
    this.of=null;
  }
  reset() { this.of=null; for (const { root } of this.hands) root.visible=false; if (this.arm.brace===this.brace) this.arm.brace=null; }
  get on() { return !!this.of; }

  // hoist: what the feet are doing, see footing.js. left tells whether that hand is free.
  update(hoist,player,camera,ground,left=true) {
    const arm=this.arm;
    if (!hoist || hoist.low) { if (this.of) this.reset(); return; }
    if (this.of!==hoist) {
      // Each hand finds its own hold, a shoulder's width apart where the picture is wide enough to show it.
      this.of=hoist;
      const dx=hoist.to.x-hoist.x, dz=hoist.to.z-hoist.z, l=Math.hypot(dx,dz) || 1, u=dx/l, v=dz/l, { edge }=hoist;
      const wide=lerp(.095,.2,smoothstep(camera.aspect,.5,1.35));
      this.way=V(u,0,v);
      this.holds=[-1,1].map(side=>{
        const x=edge.x-v*side*wide+u*.05, z=edge.z+u*side*wide+v*.05, y=ground.floor(x,z,edge.y-.2);
        return V(x,clamp(y,edge.y-.16,edge.y+.2)+.02,z);
      });
    }
    const { t }=hoist, on=smoothstep(t,.02,.2)*(1-smoothstep(t,.66,.95));
    // The arms have a longer lens than the world. Spread the hands so that they lie on the stone in the picture.
    const k=Math.tan(degToRad(arm.camera.fov/2))/Math.tan(degToRad(camera.fov/2)), turn=camera.quaternion.clone().invert();
    // An edge at the belt is below the picture. Keep the hands in its lower part until the body has passed them.
    const lowest=lerp(.33,1.5,smoothstep(t,.42,.8))*(1+.25*(1-smoothstep(camera.aspect,.5,1.35)));
    const near=lerp(-.62,-.46,smoothstep(camera.aspect,.5,1.35));
    const seen=p=>{
      const q=p.clone().sub(camera.position).applyQuaternion(turn);
      q.x*=k; q.y*=k; q.z=clamp(q.z,-.78,near);
      q.y=Math.max(q.y,q.z*lowest,-.8);
      return q;
    };
    const forward=this.way.clone().applyQuaternion(turn), up=V(0,1,0).applyQuaternion(turn), across=V(0,0,0).crossVectors(forward,up);

    if (arm.armed) {
      const right=seen(this.holds[1]), [at,blade,cut]=this.brace.pose;
      // The fist lies on its knuckles, with the blade flat over the stone and out of the way.
      at.copy(right).addScaledVector(up,.012).addScaledVector(forward,-.02);
      blade.copy(forward).multiplyScalar(.74).addScaledVector(across,-.62).addScaledVector(up,.17).normalize();
      cut.copy(up).multiplyScalar(-.35).addScaledVector(forward,-.6).addScaledVector(across,-.7);
      this.brace.weight=on;
      arm.brace=this.brace;
    }

    this.hands.forEach(({ side,root,palm,forearm },i)=>{
      root.visible=(side<0 ? left : !arm.armed) && on>.001;
      if (!root.visible) return;
      const flip=q=>{ q.x*=side; return q; }, p=flip(seen(this.holds[i])), z=flip(forward.clone()).negate(), y=flip(up.clone());
      p.lerp(V(AWAY.x*Math.min(1,.5+camera.aspect*.4),AWAY.y,AWAY.z),1-on);
      const x=V(0,0,0).crossVectors(y,z).normalize();
      palm.matrix.copy(new Matrix4().makeBasis(x,y,z)).setPosition(p);
      palm.matrixWorldNeedsUpdate=true;
      const wrist=forearm.position.copy(this.wrist).applyMatrix4(palm.matrix);
      forearm.quaternion.setFromUnitVectors(DOWN,V(.34+wrist.x*.5,-.8,.1).sub(wrist).normalize());
    });
  }
}
