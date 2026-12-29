import { Vector4 } from 'three';
import { LAKE } from './geography.js';

const CAP=10, LIFE=1.65;
const { max, min, hypot, floor }=Math;

// Each wave carries a slope for reflection and a little broken light on
// the crest. The whole valley shares the same short list in world metres.
export const CONTACT_WAVES=/* glsl */`
  #ifdef CONTACT_WATER
    uniform vec4 uRipples[${CAP}], uWaveBounds;
    uniform int uWaveCount;
    vec3 contactWaves(vec2 p,vec2 chop,float light) {
      vec3 sum=vec3(0.);
      if(uWaveCount==0 || any(lessThan(p,uWaveBounds.xy)) || any(greaterThan(p,uWaveBounds.zw))) return sum;
      // Across the shallows a hoof print can be less than one pixel
      // thick. Widen the highlights without moving their leading edge.
      float across=smoothstep(4.,16.,distance(cameraPosition.xz,p));
      p+=.072*chop;
      for(int i=0;i<uWaveCount;i++) {
        vec4 wave=uRipples[i];
        vec2 delta=p-wave.xy;
        float r=length(delta), d=(r-wave.z)*(1.-.6*across);
        if(d<-.36 || d>.11) continue;
        // A steep leading front, a trough and a smaller following crest.
        vec3 bands=1.-smoothstep(vec3(0.),vec3(.046,.070,.057)+wave.z*.016,abs(d+vec3(0.,.08,.206)));
        float slope=dot(bands,vec3(1.,-.84,.46));
        sum+=wave.w*vec3(delta/max(r,.06)*slope*.38,bands.x+.47*bands.z);
      }
      sum.z*=.34+.17*across+.79*smoothstep(.22,.74,light);
      return sum;
    }
  #endif
`;

export function createRipples(land,contacts) {
  const ice=land.tarns.find(t=>t.id==='ice');
  const tracks=new Map(), splashed=new Map();
  const pool=Array.from({length:CAP},()=>({time:-Infinity}));
  const uRipples={value:pool.map(()=>new Vector4())}, uWaveCount={value:0}, uWaveBounds={value:new Vector4()};
  let epoch, time, next=0, frame=0;

  function level(p) {
    if(p.dryBed || (ice && p.level===ice.y && p.pool<1.05)) return -Infinity;
    return max(LAKE,p.level);
  }
  function wet(x,z,feet=-Infinity) {
    const p=land.probe(x,z);
    return level(p)>max(feet+.012,p.y+.006);
  }
  function stamp(x,z,strength) {
    const ring=pool[next];
    next=(next+1)%CAP;
    ring.x=x; ring.z=z; ring.time=time; ring.strength=strength;
  }

  function tread(body,dt) {
    const {id,x,z,y,radius,grounded}=body, walker=body===contacts.walker;
    const step=walker ? floor((body.walked+.38)/.88) : 0;
    let track=tracks.get(id);
    if(!track) {
      track={x,z,step,grounded,side:1,way:0};
      tracks.set(id,track);
    }
    const dx=x-track.x, dz=z-track.z, d=hypot(dx,dz);
    const landed=grounded && !track.grounded, stride=min(1.05,.34+radius*.79);
    const onFoot=grounded && track.grounded && d<32*dt;
    track.way=onFoot ? track.way+d : 0;
    const plant=onFoot && (walker ? step!==track.step : track.way>=stride);
    track.x=x; track.z=z; track.step=step; track.grounded=grounded; track.frame=frame;
    if(!plant && !landed) return;
    track.way%=stride;
    track.side=-track.side;
    const side=track.side*radius*.43;
    const u=x+side*(walker ? Math.cos(body.yaw) : dz/max(d,.01));
    const v=z-side*(walker ? Math.sin(body.yaw) : dx/max(d,.01));
    if(wet(u,v,y)) stamp(u,v,landed ? 1.4 : min(1.45,.65+.98*radius));
  }

  function impact(hit) {
    const {id,fromX,fromY,fromZ,x,y,z}=hit;
    if(y>=fromY || splashed.has(id)) return;
    // Measure both ends against the sloping river. A descending piece
    // can travel well past the surface within one rendered frame.
    const above=fromY-level(land.probe(fromX,fromZ)), below=level(land.probe(x,z))-y;
    if(!(above>=0 && below>=0 && above+below>0 && Number.isFinite(above))) return;
    const t=above/(above+below), u=fromX+(x-fromX)*t, v=fromZ+(z-fromZ)*t;
    if(!wet(u,v)) return;
    stamp(u,v,min(1.8,.87+hit.radius*1.35));
    splashed.set(id,time);
  }

  function update(now,dt) {
    if(!contacts) return;
    if(epoch!==contacts.epoch) {
      epoch=contacts.epoch; time=undefined;
      tracks.clear(); splashed.clear();
      for(const ring of pool) ring.time=-Infinity;
      uWaveCount.value=0;
    }
    // A portal also visits this material before the regular view.
    if(!(dt>0) || now===time) return;
    time=now; frame++;
    if(contacts.walker) tread(contacts.walker,dt);
    for(const animal of contacts.animals) tread(animal,dt);
    for(const [id,t] of tracks) if(t.frame!==frame) tracks.delete(id);
    for(const [id,when] of splashed) if(time-when>LIFE) splashed.delete(id);
    for(const hit of contacts.impacts) impact(hit);

    let count=0, left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
    for(const ring of pool) {
      const age=time-ring.time;
      if(age>=LIFE) continue;
      const {x,z,strength}=ring, a=age/LIFE;
      const r=.07*strength+age*(1.46+.39*strength-.29*a);
      uRipples.value[count++].set(x,z,r,strength*(1-a*a)*(1-.67*a));
      left=min(left,x-r); right=max(right,x+r); top=min(top,z-r); bottom=max(bottom,z+r);
    }
    uWaveCount.value=count;
    if(count) uWaveBounds.value.set(left-.35,top-.35,right+.35,bottom+.35);
  }
  return {update, uniforms:{uRipples,uWaveCount,uWaveBounds}};
}
