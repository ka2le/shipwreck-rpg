import { MathUtils, Vector3 } from 'three';

const {sin,cos,hypot,atan2,PI,max,exp}=Math, {smoothstep,lerp}=MathUtils;
const ink=0x291e32, cream=0xffefbc, copper=0xe75a1e, honey=0xffb932;

// Millimetres. Orange panes stop short of the scalloped outline, leaving
// the veins and a broad dark margin. The eyes show on either face.
function model({tri,fan}) {
  const point=(x,y,z)=>[x*.001,y*.001,z*.001];
  function wing(pair,colour,outline,panes,dots) {
    const y=pair===1 ? .7 : -.7;
    function patch(hex,polygon,layer=0) {
      const paint=dy=>fan(hex,polygon.map(([x,z])=>point(x,y+dy,z)),pair);
      paint(layer);
      if(layer) paint(-layer);
    }
    patch(ink,outline);
    for(let i=0;i<panes.length;i++) patch(colour[i],panes[i],.36);
    for(const [x,z,r,hex=cream,depth=.38] of dots) {
      const ring=Array.from({length:8},(_,i)=>[x+r*cos(i*PI/4),z+.87*r*sin(i*PI/4)]);
      patch(hex,ring,depth);
    }
  }
  wing(1,[honey,0xff8426,0xff9931,copper],
    [[1,-10],[32,-37],[74,-58],[100,-60],[110,-49],[104,-32],[98,-30],[99,-20],[93,-14],[94,-6],[80,7],[39,13],[1,8]],
    [[[5,-9],[34,-34],[67,-50],[52,-28]],
     [[6,-7],[54,-26],[73,-26],[82,-18],[61,-9]],
     [[6,-5],[61,-7],[80,-15],[82,-6],[71,1],[9,4]],
     [[9,6],[66,3],[56,9],[22,10]]],
    [[82,-46,7],[96,-39,4],[90,-29,3.8],[89,-19,2.7],[87,-9,3],[78,1,3.2],[32,-17,3.2,ink,.68]]);
  wing(2,[copper,0xff8024,honey],
    [[3,4],[69,4],[79,17],[75,30],[69,31],[66,42],[57,46],[55,52],[39,55],[26,50],[18,56],[9,40],[5,18]],
    [[[8,9],[67,8],[72,18],[49,23],[27,19]],
     [[9,12],[32,22],[51,26],[47,40],[27,32]],
     [[8,14],[25,32],[35,43],[25,45],[14,38]]],
    [[57,31,11,ink,.68],[57,31,8,0x68e4ed,1],[58,30,4.4,ink,1.3],[65,20,2.4,cream,.7],
     [43,49,3],[32,45,2,cream,.72],[20,46,2]]);

  // Tapered abdomen, velvety thorax and a pair of clubbed feelers.
  const rings=[[-22,1],[-17,6],[-11,5],[-5,7],[4,6],[11,4],[26,2],[31,.5]];
  const section=(i,a)=>point(cos(a)*rings[i][1],sin(a)*rings[i][1],rings[i][0]);
  for(let i=1;i<rings.length;i++) for(let j=0;j<6;j++) {
    const a=PI*j/3,b=PI*(j+1)/3;
    fan(j===1 && i>2 ? 0x9c5e22 : ink,[section(i-1,a),section(i-1,b),section(i,b),section(i,a)]);
  }
  for(const s of [-1,1]) {
    fan(ink,[point(1*s,1,-17),point(4*s,2,-17),point(17*s,11,-43),point(16*s,11,-43)]);
    tri(ink,point(15*s,10,-41),point(20*s,12,-46),point(18*s,10,-40));
    for(let i=-1;i<2;i++) {
      const z=11*i;
      tri(ink,point(2*s,-1,z-2),point(3*s,-1,z+2),point(10*s,-13,z*1.3));
    }
  }
  tri(ink,point(-1,0,-20),point(1,0,-20),point(0,-16,-26));
}

// The tops of both spires are closed buds. Find the highest open flower
// on the thickets sheet, in the centre of a fireweed or on a foxglove lip.
const flowers=new WeakMap();
function nectar({geometry,name,matrix}) {
  if(!flowers.has(geometry)) {
    const {position,uv,aFx}=geometry.attributes;
    let best=-1;
    for(let i=0;i<position.count;i++) {
      const u=uv.getX(i)*8,v=uv.getY(i)*8;
      const petal=name==='fireweed' ? u===2.5 && v===7.5 : u>1 && u<2 && v>7 && v<7.01;
      if(petal && (best===-1 || position.getY(i)>position.getY(best))) best=i;
    }
    flowers.set(geometry,best<0 ? null : {
      local:new Vector3().fromBufferAttribute(position,best),flex:aFx.getX(best)
    });
  }
  const flower=flowers.get(geometry);
  if(!flower) return null;
  const {x,y,z}=flower.local.clone().applyMatrix4(matrix);
  return {x,y,z,flex:flower.flex};
}

function launch(b,t,angle,scatter) {
  const phase=b.seed*23+t*.7;
  b.flight={
    start:t,angle,scatter,cling:b.cling ?? 1,side:sin(phase)>0 ? 1 : -1,
    duration:scatter ? 4.1+b.seed : 3.2+1.6*b.seed,
    span:scatter ? 2.4+.6*cos(phase) : 1.55+.47*sin(phase),
    x:b.x,y:b.y,z:b.z
  };
}

export function species({player,world,height,quality}) {
  return {
    id:'butterflies',limit:quality==='phone' ? 7 : 12,range:15,spacing:1.04,
    plants:['fireweed','foxglove'],wind:[.055,1.05,.012,.002],field:.6,model,
    find(offer,plants) {
      for(const root of plants) {
        if(root.roll>.27 || root.scale<.72) continue;
        const p=world.land.probe(root.x,root.z);
        if(p.snow>.16 || p.y<p.level || p.y>74) continue;
        const flower=nectar(root);
        if(flower) offer({...flower,key:root.key,root});
      }
    },
    pose(b,t,dt) {
      const {home:h,seed}=b, phase=seed*39, rest=phase+sin(phase*2);
      b.scale=1.03+.23*seed;
      const x=h.x+.023*sin(rest), y=h.y+.015, z=h.z+.023*cos(rest);
      if(!b.mode) {
        b.x=x; b.y=y; b.z=z; b.yaw=rest;
        b.lift=t+4.1-7.2*seed;
      }
      const startled=hypot(player.x-b.x,player.z-b.z)<1.16+.42*seed && Math.abs(player.y-b.y)<2.1;
      if(startled && !b.flight?.scatter) {
        launch(b,t,atan2(player.x-b.x,player.z-b.z)+.68*sin(phase),true);
      } else if(!b.flight && t>=b.lift) {
        launch(b,b.lift,rest+sin(phase+t)*1.6,false);
      }
      const f=b.flight;
      const drink=.57+.46*sin(t*2.7+phase)+.1*sin(t*6+phase);
      if(!f || t>=f.start+f.duration) {
        if(f) { b.lift=t+3.7+2.1*sin(t+phase); b.flight=null; }
        b.mode='feeding';
        b.x=x; b.y=y; b.z=z; b.yaw=rest;
        b.pitch=-.1+.08*sin(t*4+phase);
        b.roll=0; b.wing=drink; b.cling=1;
        return;
      }
      // Take off steeply, keep clear of the walker, then bank around
      // the far end of the loop and bleed off speed above the flower.
      if(f.scatter && t-f.start>f.duration*.5 && hypot(player.x-x,player.z-z)<1.7) f.start+=dt;
      const u=(t-f.start)/f.duration;
      const up=smoothstep(u,0,.24), land=smoothstep(u,.7,1);
      const air=up*(1-land), lift=sin(PI*u)**.74;
      const out=f.span*lift+.19*air*sin(t*5+phase);
      const side=f.side*.75*sin(2*PI*u)*lift+.14*air*sin(t*3.8+phase);
      const nx=lerp(f.x,x,up)-sin(f.angle)*out+cos(f.angle)*side;
      const nz=lerp(f.z,z,up)-cos(f.angle)*out-sin(f.angle)*side;
      const ny=lerp(f.y,y,up)+(.84+.25*sin(t*2.6+phase)+.09*sin(t*11+phase))*lift;
      const yaw=atan2(b.x-nx,b.z-nz);
      const delta=atan2(sin(yaw-b.yaw),cos(yaw-b.yaw));
      const turn=atan2(sin(rest-b.yaw),cos(rest-b.yaw));
      b.yaw+=lerp(delta,turn,land)*(1-exp(-dt*12));
      b.roll=-.51*air*sin(delta);
      b.pitch=.38*lift-.13*land;
      b.x=nx; b.y=max(ny,height(nx,nz)+.18); b.z=nz;
      b.cling=f.cling*(1-smoothstep(u,0,.065))+smoothstep(u,.93,1);
      const glide=smoothstep(sin(t*4.8+phase),.62,.94)*air;
      b.wing=lerp(.42+(1-glide*.95)*.98*sin(t*(30+7*seed)+phase),drink,b.cling);
      b.mode=u>.72 ? 'landing' : f.scatter && u<.36 ? 'scattering' : u>.5 ? 'returning' : 'fluttering';
    }
  };
}
