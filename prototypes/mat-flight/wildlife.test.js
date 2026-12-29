import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Texture, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {cast} from './animals/cast.js';
import {plan} from './animals/plan.js';
import {routes} from './routes.js';

// The rig without its actual horns skips the water simulation that used to
// crash the flight as soon as the Cuphorn came into view.
test('the Cuphorn carries water past the riders on both forest routes',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',async function(url) {
    const data=await readFile(new URL(url));
    this.register(()=>({name:'headless',loadTexture:async()=>new Texture()}));
    return this.parseAsync(data.buffer,'');
  });
  const ctx={quality:'phone',player:new Vector3(),pace:1};
  const {root,show}=await cast({ctx,inGrove(){},limitMaps(){}}).cuphorn();
  for(const id of ['forest','weave']) {
    const {at,heading,height}=routes[id];
    ctx.height=height ?? (()=>-88);
    for(const home of plan[id].filter(h=>h.who==='cuphorn')) {
      const {s,side}=home, yaw=heading(s), p=at(s);
      const place={...home,x:p.x+side*Math.cos(yaw),z:p.z-side*Math.sin(yaw),yaw,side:Math.sign(side)};
      for(let d=-40;d<=4;d++) {
        ctx.player.copy(at(s+d));
        show(place,(s+d)/10,.1,d);
      }
      const bowls=[];
      root.traverse(o=>{ if(o.name==='Mineral water') bowls.push(o.geometry.attributes.position); });
      assert.equal(bowls.length,2);
      for(const bowl of bowls) assert.ok(bowl.array.every(Number.isFinite));
    }
  }
});
