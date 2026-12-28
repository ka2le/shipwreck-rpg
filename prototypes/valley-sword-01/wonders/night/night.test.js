import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Noise } from '../../../valley-01/util.js';
import { shore } from '../../../night-cave-03/grove.js';
import { colonies } from '../../../night-cave-03/mushrooms.js';
import { foot, sites } from './place.js';
import { block, passage } from './walk.js';
import { boulder, outcrops } from './stone.js';

const [rock]=sites;
const noise=Noise(17653);
const scene=new T.Group();
const cave={scene,height:shore(noise),mats:{rock:new T.MeshBasicMaterial()},solids:[],Q:{name:'phone'},shared:{},water:-4.8};
const wall=boulder(cave,noise);
outcrops(cave);
colonies(cave,{},()=>{});
const height=(x,z)=>{
  const p={y:foot};
  rock.shape(x,z,p);
  return p.y;
};

function visit() {
  const p={x:rock.x,z:rock.z+6,y:foot+1.62,yaw:0,vx:0,vz:0,walked:0,bob:0};
  const ctx={player:p,world:{height},footing:{state:()=>({mode:'walk'})},sky:{left:0,leave(){this.left++}}};
  const walk=passage(ctx,()=>({...wall,height:cave.height}));
  function steps(side,forward,n) {
    for(let i=0;i<n;i++) {
      const {x,y,z}=p;
      if(!walk.move(p,side,forward,1/30,false,true)) return false;
      assert.ok(Math.hypot(x-p.x,z-p.z)<.25 && Math.abs(y-p.y)<.2,'one continuous step');
      assert.equal(p.steady,false);
    }
    return true;
  }
  return {p,walk,steps,sky:ctx.sky};
}

test('only the mouth gives access, with no gaps in the exposed back or shoulders',()=>{
  const circles=[];
  block({solid:(x,z,r,tree)=>circles.push({x:x-rock.x,z:z-rock.z,r:r+.3,tree})});
  const {geometry:g}=scene.children[0], p=g.attributes.position;
  const row=g.index.getX(2);
  for(let i=p.count-row;i<p.count;i++) {
    assert.ok(Math.abs(p.getX(i))<.001 && p.getZ(i)<-4);
  }
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
    if(g.attributes.aStone.getX(i)>0 || y<1.3 || y>2.65 || Math.abs(x)<2.13 && z>4.2) continue;
    assert.ok(circles.some(c=>c.tree && Math.hypot(x-c.x,z-c.z)<c.r),'exposed stone blocks a walker');
  }
  const {walk,p:player,steps}=visit();
  player.z=rock.z-8;
  assert.equal(steps(0,-1,1),false);
  assert.equal(walk.inside,false);
  player.x+=3;
  player.z=rock.z+5;
  assert.equal(steps(-1,0,1),false);
});

test('pressing sideways against either tunnel wall cannot leave the passage',()=>{
  for(const direction of [-1,1]) {
    const {p,walk,steps}=visit();
    steps(0,1,29);
    assert.ok(walk.inside);
    steps(direction,0,36);
    assert.ok(Math.abs(p.x-rock.x)<1.17);
    assert.ok(walk.inside);
    assert.equal(walk.jump(),true);
    steps(0,0,20);
    assert.equal(steps(0,-1,60),false);
    assert.ok(!walk.inside && p.z>rock.z+6);
  }
});

test('a forty metre chamber allows wading, a return and a clean start elsewhere',()=>{
  const {p,walk,steps,sky}=visit();
  assert.ok(steps(0,1,153));
  assert.ok(walk.inside && p.y<foot-3 && p.z<rock.z-15);
  assert.deepEqual(walk.outside(),rock.start);
  assert.equal(sky.left,1);
  assert.equal(steps(0,-1,250),false);
  assert.ok(!walk.inside && p.z>rock.z+6);
  p.z=rock.z+6;
  assert.ok(steps(0,1,360));
  assert.equal(sky.left,2);
  assert.ok(p.z<rock.z-38 && p.z>rock.z-39.8);
  Object.assign(p,{x:2,z:5});
  walk.reset();
  assert.equal(walk.outside(),undefined);
  assert.equal(steps(0,1,1),false);
  assert.ok(!walk.inside && p.x===2 && p.z===5);
});
