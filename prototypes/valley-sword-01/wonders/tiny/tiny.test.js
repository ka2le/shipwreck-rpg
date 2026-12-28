import test from 'node:test';
import assert from 'node:assert/strict';
import { startPose } from '../../../../shared/walk.js';
import { tiny, sizeAt } from '../../../root-door-02/scale.js';
import { sites, scaleAt, beetles, distance, door, gem, inRoom } from './place.js';
import { gardenWalk, constrain } from './walk.js';

const [approach,meadow,room]=sites;
const {x,z}=door;

function visit(start,targets=[]) {
  const world={height:()=>96};
  const player=startPose(world,start);
  const walk=gardenWalk({world,player,targets,obstacles:[],footing:{state:()=>({})}},[]);
  walk.reset();
  function move(side=0,forward=0,seconds=1) {
    for(let i=0;i<seconds*60;i++) if(!walk.move(player,side,forward,1/60,false,true)) return false;
    return true;
  }
  return {player,walk,move};
}

test('a longer approach to the tiny patch, with a complete human-sized circuit',()=>{
  assert.equal(scaleAt(x,approach.start.z),1);
  assert.equal(sizeAt(0,8),1);
  assert.ok(scaleAt(x,z+8)<.9);
  for(let i=0;i<360;i+=3) {
    const a=i*Math.PI/180;
    const scale=d=>scaleAt(x+d*Math.cos(a),z+.34+d*Math.sin(a));
    assert.equal(scale(10.3),1);
    assert.equal(scale(2.58),tiny);
    let before=scale(2.58);
    for(let d=2.7;d<=9.6;d+=.1) {
      const current=scale(d);
      assert.ok(current>before && current-before<.02);
      before=current;
    }
  }
});

test('the floor is level for all four beetles, the threshold and Spring',()=>{
  for(const at of [door,gem,...beetles]) {
    const p={y:103};
    approach.shape(at.x,at.z,p);
    assert.equal(p.y,96);
    assert.equal(scaleAt(at.x,at.z),tiny);
  }
  const p={y:103};
  approach.shape(x+approach.shapeRadius,z,p);
  assert.equal(p.y,103);
  assert.ok(inRoom(gem.x,gem.z));
  assert.ok(inRoom(room.start.x,room.start.z));
  assert.ok(Math.abs(gem.z-room.start.z)>3*tiny);
  assert.ok(beetles.every(b=>Math.hypot(meadow.start.x-b.x,meadow.start.z-b.z)>1.3));
});

test('walk through the opening, stop at the stand, back out and hand movement back at full height',()=>{
  const {player:p,move}=visit(meadow.start);
  const pitch=p.pitch;
  assert.equal(p.scale,tiny);
  assert.ok(move(0,1,7.5));
  assert.ok(inRoom(p.x,p.z));
  assert.ok(Math.abs(p.z-gem.z-.106)<1e-8);
  assert.equal(p.yaw,0);
  assert.equal(p.pitch,pitch);
  assert.ok(move(0,-1,2.4));
  assert.ok(!inRoom(p.x,p.z));
  assert.ok(p.z>z+.43);
  assert.equal(p.scale,tiny);
  assert.ok(!move(0,-1,17));
  assert.ok(distance(p.x,p.z)>9.6);
  assert.equal(p.scale,1);
  assert.ok(Math.abs(p.y-97.62)<1e-6);
});

test('walk sideways into grass, jump and keep looking the same way, then leave by the side',()=>{
  const {player:p,move,walk}=visit({x,z:z+1.12,yaw:.03,pitch:.1});
  const y=p.y;
  assert.ok(move(1,0,4));
  assert.ok(p.x>x+1.5);
  assert.equal(p.scale,tiny);
  assert.ok(walk.jump());
  move(0,0,.4);
  assert.ok(p.y>y+.06 && p.y<y+.09);
  move(0,0,.6);
  assert.equal(p.y,y);
  assert.equal(p.yaw,.03);
  assert.ok(!move(1,0,10));
  assert.equal(p.scale,1);
});

test('the jambs and open door are solid, while the central lane works in either direction',()=>{
  assert.ok(constrain(.1,.04,.1,.049,.017,[]).z>=.046);
  assert.equal(constrain(-.06,-.164,-.06,-.171,.017,[]).z,-.169);
  assert.ok(constrain(0,-.004,0,.003,.017,[]).z<0);
  assert.ok(constrain(0,.003,0,-.004,.017,[]).z>0);
  const {player:p,move}=visit(room.start);
  move(1,0,.45);
  move(0,-1,.7);
  assert.ok(inRoom(p.x,p.z));
});

test('only live bodies block the way and they cannot push a visitor inside the room',()=>{
  const bug={x,z:z+.5,hp:3,bodyRadius:.09};
  const {player:p,move}=visit({x,z:z+.81},[bug]);
  move(0,1,1);
  assert.ok(p.z>=bug.z+bug.bodyRadius);
  bug.hp=0;
  move(0,1,1.8);
  assert.ok(inRoom(p.x,p.z));
  bug.hp=3;
  bug.z=p.z;
  move(0,0,.2);
  assert.equal(p.x,x);
  assert.ok(inRoom(p.x,p.z));
});

test('a visitor can go behind the stand, come back to the door and re-enter from the path',()=>{
  const {player:p,move}=visit(room.start);
  move(1,0,.5);
  move(0,1,1.3);
  assert.ok(p.x>x+.12 && p.z<gem.z-.11);
  move(-1,0,.42);
  assert.ok(p.x<x+.04 && p.z<gem.z);
  move(1,0,.65);
  move(0,-1,.91);
  move(0,0,.3);
  move(-1,0,.32);
  move(0,-1,1);
  assert.ok(!inRoom(p.x,p.z));
  move(0,1,1.6);
  assert.ok(inRoom(p.x,p.z));
});

test('flight and travel release motion and reset the eye to the new ground and scale',()=>{
  const {player:p,move,walk}=visit(room.start);
  move(0,0,.15);
  walk.jump();
  move(0,0,.15);
  p.debugFlight=true;
  walk.flight();
  assert.equal(p.scale,1);
  p.debugFlight=false;
  walk.flight();
  assert.equal(p.scale,tiny);
  assert.ok(!inRoom(p.x,p.z) && p.z>z+.15);
  assert.ok(p.y<96.14);
  Object.assign(p,approach.start);
  walk.reset();
  assert.equal(p.scale,1);
  assert.ok(!move(0,1,.1));
});
