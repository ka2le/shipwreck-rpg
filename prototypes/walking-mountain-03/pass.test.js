import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crossing,mountains,shift} from './pass.js';
import {falls} from './falls.js';

test('one continuous passage between fixed endpoints',()=>{
  assert.equal(shift(0),shift(1));
  assert.equal(shift(38),shift(600));
  assert.ok(shift(38)-shift(0)>500);
  for(let i=1;i<=390;i++) {
    const dx=shift(i/10)-shift((i-1)/10);
    assert.ok(dx>=0 && dx<2);
    if(i>60 && i<310) assert.ok(dx>1.5);
  }
});

test('the entire moving ridge touches only the snowfield, with or without erosion',()=>{
  const surfaces=[mountains(false),mountains(true)];
  const west=shift(0),east=shift(38);
  const cliff=()=>900;
  for(const quality of ['phone','low','high']) {
    const sky={quality,shared:{},tex:{}};
    const {mountain,edge}=crossing(sky);
    falls(mountain,edge,sky);
    let low=Infinity,high=-Infinity,contact=0;
    for(const mesh of mountain.children) {
      const p=mesh.geometry.attributes.position;
      const s=mountain.scale;
      for(let i=0;i<p.count;i++) {
        const x=s.x*p.getX(i),z=s.z*p.getZ(i),y=mountain.position.y+s.y*p.getY(i);
        low=Math.min(low,y);
        high=Math.max(high,y);
        if(y===112) contact++;
        // The pass is convex. Test the farther endpoint for each vertex.
        // Include 24 m each way for any terrain triangle or morph sample
        // (two 12 m steps), plus 3 m for wind on the waterfall ribbons.
        const outerX=x<0 ? west+x-27 : east+x+27;
        const outerZ=mountain.position.z+z+(z<0?-24:24);
        for(const surface of surfaces) {
          assert.equal(surface(outerX,outerZ,900,cliff),112);
        }
      }
    }
    assert.equal(low,112);
    assert.ok(contact>=200);
    assert.ok(high>480 && high<570);
  }
});
