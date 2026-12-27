import * as T from 'three';
import { Geo, Rand, smooth, lerp } from '../valley-01/util.js';
import { width, start, end, path, ground, angle } from './profile.js';

// Give the valley's moss, loam and stones the path's own coordinates. A
// planar ground projection would stretch them into streaks on the wall.
function soil(tex) {
  const mat = new T.MeshLambertMaterial({vertexColors:true,bumpMap:tex.earth,bumpScale:.036});
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,{moss:{value:tex.moss},litter:{value:tex.litter}});
    shader.fragmentShader = 'uniform sampler2D moss,litter;\n' + shader.fragmentShader.replace('#include <color_fragment>',`
      vec2 p = vBumpMapUv;
      vec4 dirt = texture2D(bumpMap,p);
      vec4 tufts = texture2D(moss,p*1.52);
      vec4 leaves = texture2D(litter,p*.62);
      float green = smoothstep(.18,.75,vColor.r + (tufts.a-.45)*.55 + (leaves.a-.5)*.24);
      vec3 earth = mix(vec3(.086,.042,.022),vec3(.48,.30,.15),dirt.r);
      vec3 lawn = mix(vec3(.026,.066,.021),vec3(.23,.29,.07),tufts.r);
      vec3 c = mix(earth,lawn,green);
      c = mix(c,leaves.rgb,leaves.a*(1.-abs(green-.5)*1.6)*.8);
      diffuseColor.rgb = c * vColor.g;
    `);
  };
  return mat;
}

export function land(scene, noise, tex, mats, Q) {
  const rand = Rand(222);
  const rows = 362, cols = 77;
  const g = new Geo({color:3}), points = new Float32Array(rows*cols*3);
  const xAt = i => width*(i*2/(cols-1)-1), sAt = j => lerp(start,end,j/(rows-1));
  for (let j=0;j<rows;j++) for (let i=0;i<cols;i++) {
    ground(xAt(i),sAt(j)).toArray(points,(j*cols+i)*3);
  }
  g.surface(rows,cols,points,false,(j,i)=>[xAt(i)*.67,sAt(j)*.67],(j,i)=>{
    const x=xAt(i), s=sAt(j);
    const grain = noise.fbm(x*1.1,s*.87);
    const turf = smooth(.44,1.85,Math.abs(x-path(s))+grain*.81);
    const bank = smooth(10,width,Math.abs(x));
    return [[turf+.39*grain,1 + .55*grain + .31*noise.n2(x*.31,s*.18)-bank*.36,0]];
  });
  const hill = new T.Mesh(g.build(),soil(tex));
  hill.castShadow = hill.receiveShadow = true;
  scene.add(hill);

  // Close the section with rock. Outcrops around the broken edge continue
  // under the grass, leaving only interrupted slivers of a bare cliff.
  mats.rock.side = T.DoubleSide;
  const bottom = -5;
  for (const sign of [-1,1]) {
    const contour = [];
    for (let j=0;j<rows;j++) {
      const {y,z} = ground(sign*width,sAt(j));
      contour.push(new T.Vector2(z,y));
    }
    contour.push(new T.Vector2(contour.at(-1).x,bottom),new T.Vector2(contour[0].x,bottom));
    const side = new T.ShapeGeometry(new T.Shape(contour));
    side.rotateY(-Math.PI/2);
    side.translate(sign*width,0,0);
    const wall = new T.Mesh(side,mats.rock);
    wall.castShadow = wall.receiveShadow = true;
    scene.add(wall);
  }
  const back = ground(0,end);
  const cliff = new T.Mesh(new T.BoxGeometry(width*2,back.y-bottom-.03,2),mats.rock);
  cliff.position.set(0,(back.y+bottom)/2,back.z+1);
  scene.add(cliff);

  const stone = new T.IcosahedronGeometry(1,1);
  const {position:p} = stone.attributes;
  for (let i=0;i<p.count;i++) {
    const a=p.getX(i), b=p.getY(i), c=p.getZ(i);
    const factor = 1+.21*noise.n3(a*3,b*3,c*3);
    p.setXYZ(i,a*factor,b*factor,c*factor);
  }
  stone.computeVertexNormals();
  const stones = [];
  function put(pos, a, r, h, depth) {
    const scale = new T.Vector3(r,h,depth);
    const q = new T.Quaternion().setFromEuler(new T.Euler(a,rand.range(-.45,.45),rand.range(-.2,.2)));
    stones.push(new T.Matrix4().compose(pos,q,scale));
  }
  for (const sign of [-1,1]) {
    for (let s=start;s<end;s+=rand.range(.6,1.4)) {
      const r=rand.range(.64,1.68);
      put(ground(sign*width,s,-.57),angle(s),r,.6*r,r*1.5);
    }
    for (let y=-1;y<25;y+=rand.range(.77,1.55)) {
      // The solid part of the bluff between the arc and the rear precipice.
      const left = Math.sqrt(Math.max(0,13**2-(13-y)**2));
      for (let z=-25;z < -Math.max(left,8)-1;z+=rand.range(1.5,3.8)) {
        const r=rand.range(.95,2.4);
        put(new T.Vector3(sign*(width-.32),y,z),0,r,r*.75,r*1.44);
      }
    }
  }
  for(let i=0;i<900;i++) {
    const s = rand.range(start,end);
    const x = rand.range(-width,width);
    const edge = Math.abs(x-path(s));
    const r = rand.range(.035,.2)*(edge>2.5?rand.range(1,3):.54);
    put(ground(x,s,-r*.22),angle(s),r,r*rand.range(.4,1),r*.9);
  }
  // Scree spills out beyond the narrow, walkable face of the wave.
  for (const sign of [-1,1]) {
    for(let i=0;i<210;i++) {
      const shoulder = rand()**2;
      const z=rand.range(back.z-.5,-start);
      const r=rand.range(.35,1.96)*(1-shoulder*.78);
      const x=sign*(width+shoulder*(4+noise.n2(z*.16,3)*3));
      put(new T.Vector3(x,-1.23,z),0,r,r*.79,r*1.35);
    }
  }
  const rocks = new T.InstancedMesh(stone,mats.rock,stones.length);
  stones.forEach((m,i)=>rocks.setMatrixAt(i,m));
  rocks.castShadow=rocks.receiveShadow=true;
  scene.add(rocks);

  // Brushy valley floor sinks away from the single walkable formation.
  const height = (x,z) => {
    const r = Math.hypot(x,z);
    return -1.3 + smooth(20,88,r)*(4 + 24*noise.fbm(.021*x,.021*z) + 3*noise.fbm(.085*x,.085*z));
  };
  const lower = new T.PlaneGeometry(430,430,Q.mtCols,Q.mtCols).rotateX(-Math.PI/2);
  const {position,uv} = lower.attributes;
  const tint = new T.BufferAttribute(new Float32Array(3*position.count),3);
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i),z=position.getZ(i);
    position.setY(i,height(x,z));
    uv.setXY(i,x*.24,z*.24);
    tint.setXYZ(i,1,.65+.41*noise.fbm(x*.081,z*.081),0);
  }
  lower.setAttribute('color',tint);
  lower.computeVertexNormals();
  const valley = new T.Mesh(lower,hill.material);
  valley.receiveShadow = true;
  scene.add(valley);
  return {height,valleyX:()=>0};
}
