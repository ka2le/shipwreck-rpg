import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { blade } from '../valley-01/foliage.js';
import { Geo, Rand, TAU, chunked } from '../valley-01/util.js';
import { width, start, end, inverted, lip, top, path, ground, angle } from './profile.js';

const files = {
  birch: new URL('../valley-sword-01/environment/trees/models/birch.glb',import.meta.url),
  fir: new URL('../valley-sword-01/environment/trees/models/fir.glb',import.meta.url),
  alder: new URL('../valley-sword-01/environment/trees/models/alder.glb',import.meta.url),
};

export async function saplings() {
  const loader = new GLTFLoader();
  const trees = {};
  await Promise.all(Object.entries(files).map(async ([name,url])=>{
    try {
      trees[name] = (await loader.loadAsync(url.href)).scene;
    } catch (error) {
      throw Object.assign(new Error(String(error)),{model:name+' tree'});
    }
  }));
  return trees;
}

const placement = (x,s,yaw,k,offset) => {
  const root = ground(x,s,offset);
  const orient = new T.Quaternion().setFromEuler(new T.Euler(angle(s),yaw,0));
  return {x,z:root.z,m:new T.Matrix4().compose(root,orient,new T.Vector3(k,k,k))};
};

export function plant(scene, trees, mats, Q) {
  const r = Rand(317), trunks = [];
  // The cut through the curl stays open. Opposing birches at the lip
  // and a tall fir beside the starting path are visible in both directions.
  const grove = {
    fir:[
      [-6,-23,1.14],[6,-26,1.32],[10,-12,.83],[-9,-7,.63],
      [8,6,.49],[-9,15,.53],[8,26,.42],
      [9,lip-3,.6],[9,top+1,.83],[1,top+12,.87],[-10,top+16,.58],[9,top+22,1.05]
    ],
    alder:[
      [-9,-29,.9],[-2,-14,.78],[9,-4,.64],[-6,5,.57],[7,17,.47],[-4,26,.38],
      [6,inverted,.49],[-9,lip-5,.52],[-9,top+5,.67],[7,top+7,.6],[-1,top+25,1.06]
    ],
    birch:[
      [-6,-19,.61],[8,-17,.75],[-4,-3,.58],[6,1,.65],[-3,12,.48],[4,21,.41],
      [-8,31,.54],[1,inverted+2,.5],[-6,lip-1.6,.69],[3,lip-1.1,.59],
      [-6,top+1.6,.87],[3,top+1.1,.72],[-1,top+8,.51],[-2,top+18,.65],[6,top+21,.89]
    ],
  };
  for (const [family,list] of Object.entries(grove)) {
    const places = list.map(([x,s,k])=>{
      trunks.push({x,s,radius:.28+.31*k});
      return placement(x,s,r()*TAU,k,-.08);
    });
    for (const part of ['Bark','Leaves']) {
      const {geometry,material} = trees[family].getObjectByName(part);
      const leaf = part==='Leaves';
      const mat = new T.MeshLambertMaterial({
        map:material.map, vertexColors:true, alphaTest:leaf?.26:0,
        side:leaf?T.DoubleSide:T.FrontSide, normalMap:leaf?null:material.normalMap
      });
      if (leaf) {
        const gold = family==='birch';
        mat.color.setRGB(gold?2.45:1.26,gold?1.13:1.2,gold?.33:.91);
      }
      chunked(scene,geometry,mat,places,8,{cast:true,order:leaf?-1:-2,name:family+' '+part});
    }
  }

  const fern = new Geo({aFx:4});
  for (let i=0;i<8;i++) {
    blade(fern,i%2?'frondA':'frondB',{
      yaw:i*TAU/8, L:r.range(.54,.91), W:.32, p0:r.range(1.05,1.5),
      curl:r.range(1.32,2.1),rows:4,fold:-.09,rnd:r(),twist:r.range(-.29,.29)
    });
  }
  const grass = new Geo({aFx:4,aCol:3});
  for (let i=0;i<11;i++) {
    const a=r()*TAU, x=.21*Math.cos(a), z=.21*Math.sin(a), h=r.range(.18,.46);
    const k=grass.count, tip = r()<.2?[.43,.34,.12]:[.21,.32,.053];
    for (const [t,w] of [[0,-.022],[0,.022],[.58,-.012],[.58,.012],[1,0]]) {
      const f=1+t*t;
      grass.v(x*f+w*Math.sin(a),h*t,z*f-w*Math.cos(a),-x,1,-z,0,0,
        [t,r(),.4+.6*t,0], tip.map(c=>c*(.21+.79*t)));
    }
    grass.tri(k,k+1,k+2); grass.tri(k+2,k+1,k+3); grass.tri(k+2,k+3,k+4);
  }
  for(const [geo,mat,n] of [[fern,mats.fern,910],[grass,mats.grass,Q.grass]]) {
    const patches = [];
    for(let i=0;i<n;i++) {
      const x=r.range(-width,width), s=r.range(start,end);
      const gap=Math.abs(x-path(s));
      if(gap<r.range(.75,1.68)) continue;
      patches.push(placement(x,s,r()*TAU,r.range(.43,1.44),-.036));
    }
    chunked(scene,geo.build(),mat,patches,9);
  }
  return trunks;
}
