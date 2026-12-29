// The walker and nearby feet, once per frame after both wildlife streams have moved.
// The portal's second view shares the same sample and never moves these bodies.
const aloft=new Set(['air','leap','jump','spring','fly','flight','dive','buried','swim']);
function onFoot(t) {
  if (!(t.hp>0 && t.bodyRadius>0) || t.prop || aloft.has(t.state)) return false;
  if (t.kind==='singlewing' || t.kind==='alarmcaller') return false;
  return t.state!=='lunge' || (t.kind!=='rival' && t.kind!=='veilspinner');
}

export function createContacts(phone=false) {
  const limit=phone ? 5 : 10, animals=[], impacts=[], walker={ id:'walker', kind:'walker' };
  const tracks=new WeakMap(), falling=new WeakMap(), pending=[];
  let frame=0, next=0;
  const contacts={walker:null,animals,impacts,epoch:0,sample,fall,reset};
  function reset() {
    contacts.walker=null;
    animals.length=impacts.length=pending.length=0;
    contacts.epoch++;
    frame++;
  }

  // Successive simulation steps of the same descending piece make one segment.
  // Keep the segment for the water surface without changing the piece's course.
  function fall(piece,from,x,y,z,radius) {
    if (y>=from.y) return;
    let hit=falling.get(piece);
    if (!hit) {
      hit={id:++next};
      falling.set(piece,hit);
    }
    if (hit.frame!==frame) {
      if (pending.length>=48) return;
      hit.frame=frame;
      hit.fromX=from.x; hit.fromY=from.y; hit.fromZ=from.z;
      pending.push(hit);
    }
    hit.x=x; hit.y=y; hit.z=z; hit.radius=radius;
  }

  function sample({player:p,footing,targets,height,wonders,bites},dt) {
    frame++;
    impacts.length=0;
    for (const hit of pending) impacts.push(hit);
    pending.length=animals.length=0;
    contacts.walker=null;
    if (wonders.inside || p.debugFlight) return;
    if (p.hp>0 && !bites?.captured) {
      const {mode,feet}=footing.state();
      walker.x=p.x; walker.z=p.z; walker.y=feet;
      walker.vx=p.vx; walker.vz=p.vz; walker.yaw=p.yaw;
      walker.walked=p.walked; walker.radius=.3*p.scale; walker.mode=mode;
      walker.grounded=mode==='walk' || mode==='slide';
      if (Number.isFinite(feet)) contacts.walker=walker;
    }

    for (const t of targets) {
      if (!onFoot(t)) continue;
      const d2=(t.x-p.x)**2+(t.z-p.z)**2;
      if (!(d2<24*24) || animals.length===limit && d2>=animals[limit-1].d2) continue;
      const y=height(t.x,t.z);
      // Some hunters hang from a branch or make a spring while their rig is live.
      if (!(t.y>y-.35 && t.y<y+Math.max(1.6,2.1*t.bodyRadius))) continue;
      let a=tracks.get(t);
      if (!a) { a={grounded:true}; tracks.set(t,a); }
      const moving=dt>0 && a.frame===frame-1 && t.id===a.id &&
        (t.x-a.x)**2+(t.z-a.z)**2<(dt*32)**2;
      a.vx=moving ? (t.x-a.x)/dt : 0;
      a.vz=moving ? (t.z-a.z)/dt : 0;
      a.x=t.x; a.y=y; a.z=t.z; a.d2=d2; a.radius=t.bodyRadius;
      a.id=t.id; a.kind=t.kind; a.frame=frame;
      let i=animals.length;
      if (i===limit) i--;
      while (i && d2<animals[i-1].d2) { animals[i]=animals[i-1]; i--; }
      animals[i]=a;
    }
  }
  return contacts;
}
