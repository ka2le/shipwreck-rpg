import * as THREE from 'three';

// The rig uses metres, +Z forward. All cuts and cross sections below are in millimetres.
// A soldier has one mesh per moving part. Only the transforms belong to the instance.
const geometry = new Map();
const surface = new THREE.MeshStandardMaterial({name:'Stormline field kit', vertexColors:true});
function joint(parent, name, x, y, z) {
  const node = new THREE.Group();
  node.name = name;
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}

function skin(node, key, build) {
  if (!geometry.has(key)) {
    const draft = new Shell();
    build(draft);
    geometry.set(key, draft.finish());
  }
  const mesh = new THREE.Mesh(geometry.get(key), surface);
  mesh.name = key;
  mesh.castShadow = mesh.receiveShadow = true;
  node.add(mesh);
  return mesh;
}

export function createSoldier(role='rifle', index=0) {
  const root = new THREE.Group();
  root.name = role+'-'+index;
  const pelvis = joint(root,'pelvis',0,.955,0);
  const chest = joint(pelvis,'chest',0,.155,0);
  const torso = joint(chest,'torso',0,.22,0);
  const head = joint(chest,'head',0,.445,.032);
  const helmet = joint(head,'helmet',0,.15,.025);
  const weapon = joint(chest,'weapon',-.115,.38,.112);
  const muzzle = joint(weapon,'muzzle',0,0,.79);
  const magazine = joint(weapon,'magazine',0,-.127,.362);
  magazine.rotation.x=-.21;
  const colors = colorsFor(role);
  const sentry = skin(root,role+'-sentry',d=>watchPose(d,colors));
  sentry.visible = sentry.castShadow = false;
  skin(pelvis,role+'-belt',d=>belt(d,colors));
  skin(chest,role+'-carrier',d=>carrier(d,colors));
  skin(head,role+'-shell',d=>helmetShell(d,colors));
  skin(weapon,role+'-carbine',d=>carbine(d,colors));
  skin(magazine,colors.heavy?'heavy box':'magazine',d=>{
    const width=colors.heavy?89:44;
    d.box(graphite,0,0,0,width,154,84,7);
    d.box(under,0,-71,0,width+10,19,97,4);
    d.box(bronze,0,-55,0,width+3,9,86);
    for(const s of [-1,1]) for(const z of [-24,0,24]) d.box(iron,s*width/2,-6,z,3,84,9);
  });

  function limb(side, s) {
    const thigh = joint(pelvis,side+' hip',s*.104,0,0);
    const shin = joint(thigh,side+' knee',0,-.44,0);
    const foot = joint(shin,side+' ankle',0,-.435,0);
    const upperArm = joint(chest,side+' shoulder',s*.213,.365,0);
    const forearm = joint(upperArm,side+' elbow',0,-.313,0);
    // Keep the glove on its grip even during recoil. The grip origin is the wrist IK target.
    const grip = joint(weapon,side+' grip',s>0?.045:-.022,s>0?-.054:-.084,s>0?.422:.19);
    const hand = joint(grip,side+' wrist',0,0,0);
    skin(thigh,role+' '+side+' thigh',d=>trousers(d,s,colors));
    skin(shin,role+' shin',d=>gaiter(d,colors));
    skin(foot,'boot',boot);
    skin(upperArm,role+' '+side+' sleeve',d=>sleeve(d,colors,s));
    skin(forearm,side+' cuff',d=>bracer(d,s));
    skin(hand,side+' glove',s>0?supportHand:triggerHand);
    return {thigh,shin,foot,upperArm,forearm,hand,grip};
  }
  return {root,pelvis,chest,head,weapon,muzzle,magazine,torso,helmet,sentry,left:limb('left',1),right:limb('right',-1)};
}

// Idle figures in the next post can be less than 20 pixels tall. Bake the
// standing watch pose into one shared silhouette per role. Its sightline,
// stance and low carry match the articulated guard when the player closes in.
function watchPose(d,{shell,shade,heavy,scout}) {
  const w=heavy?138:scout?94:111;
  d.loft(fabric,[[846,161,124],[996,195,139],[1100,184,148],[1380,238,152],[1470,183,120]],8);
  d.box(shade,0,1310,129,306,283,88);
  d.box(webbing,0,1270,-175,heavy?370:284,331,139);
  d.box(leather,0,1169,152,242,141,74);
  d.loft(scarlet,[[984,201,156],[1071,193,154]],8);
  d.loft(scarlet,[[1397,190,202,9],[1490,214,177],[1555,143,130]],9);
  d.loft(graphite,[[1510,75,82,89],[1595,130,140,51],[1730,129,149,48]],9);
  d.loft(orange,[[1640,138,158,57],[1682,141,157,58]],9,1.56);
  d.loft(shell,[[1704,134,148,52],[1763,112,109,48],[1804,54,70,43]],9);
  if(!heavy && !scout) d.box(scarlet,0,1802,30,31,76,176);
  for(const s of [-1,1]) {
    if(heavy || scout) d.ridge(brass,[[1673,23,98,36,118*s],[1741,39,76,35,142*s],
      [heavy?1840:1807,2,12,4,175*s]]);
    d.loft(fabric,[[63,62,74,160*s,151*s],[512,80,85,s>0?179:0,153*s],
      [735,104,121,59*s,125*s],[931,105,127,0,103*s]],7);
    d.box(scout?scarlet:shell,152*s,788,137+s*49,149,202,75);
    d.box(shell,151*s,507,91+(s>0?179:0),115,129,57);
    d.box(under,151*s,72,160*s+51,139,145,283);
    d.loft(fabric,[[1158,73,82,162,210*s],[1435,87,91,27,210*s]],7);
    d.loft(shell,[[1290,w-16,w,91,232*s],[1410,w,w,31,221*s],[1462+w*.28,w*.65,w*.66,18,216*s]],8);
    d.at(s*141,1176,265,0,-s*.54,0,()=>d.box(graphite,0,0,0,132,142,344));
  }
  d.at(-119,1394,183,.54,.28,.07,()=>{
    d.box(graphite,0,0,308,73,91,616);
    d.box(graphite,0,0,692,46,46,177);
  });
}

// Pack surface properties per vertex so each rigid section can contain fabric, enamel,
// exposed metal and glass in one draw. One small, mipmapped wear pattern is shared by all.
function finish(hex, roughness=.52, metalness=.14, light=0) {
  const c = new THREE.Color(hex);
  return [c.r,c.g,c.b,roughness,metalness,light];
}
const rubber = finish(0x101419,.81,.02);
const seam = finish(0x030711,.65,.1);
const fabric = finish(0x243548,.94,.02);
const panel = finish(0x455366,.85,.04);
const webbing = finish(0x31231f,.69,.07);
const leather = finish(0x6a3823,.62,.06);
const trim = finish(0xc69b67,.78,.08);
const under = finish(0x151f2c,.82,.03);
const graphite = finish(0x202c38,.41,.42);
const iron = finish(0x465463,.4,.53);
const steel = finish(0xabbccc,.29,.7);
const orange = finish(0xff4412,.42,.18,.23);
const lamp = finish(0xff651a,.2,.08,2.4);
const glass = finish(0xd41b09,.125,.49,.42);
const optic = finish(0x672918,.18,.52,.11);
const bronze = finish(0x824825,.46,.54);
const brass = finish(0xc18340,.37,.67);
const gilt = finish(0xf8c177,.29,.62);
const scarlet = finish(0x971f18,.88,.015,.05);
const lining = finish(0x4c0f17,.85,.02);
const hem = finish(0xe14a23,.81,.01,.1);

function colorsFor(role) {
  const heavy = role==='heavy', scout = role==='scout';
  return {
    heavy, scout,
    shell: finish(heavy?0xc1ac83:scout?0x28586a:0xa3b0ac,.42,.37),
    shade: finish(heavy?0x542020:scout?0x122432:0x253346,.47,.41),
  };
}

function textile() {
  const n = 256, data = new Uint8Array(n*n*4);
  let seed = 121;
  const random = () => ((seed = Math.imul(1664525,seed)+1013904223>>>0) / 4294967296);
  const patches = Array.from({length:256},random);
  function cloud(x,y) {
    const sample=(u,v)=>patches[(u&15)+(v&15)*16];
    const row=(v)=>sample(x,v)*(1-x%1)+sample(x+1,v)*(x%1);
    return row(y)*(1-y%1)+row(y+1)*(y%1);
  }
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const i = (y*n+x)*4;
    const patch = .65*cloud(x/16,y/16)+.35*cloud(x/4,y/4);
    data[i] = random()*255;
    data[i+1] = (x+y)%4<2?240:30;
    data[i+2] = 255*patch;
    data[i+3] = random()>.925 && patch>.55 ? 255 : 0;
  }
  // Marks run across the brushed finish in small groups along a common tangent.
  for(let i=0;i<124;i++) {
    const x=random()*n,y=random()*n,a=random()*Math.PI;
    for(let j=0;j<3;j++) {
      const length=random()**3*38,off=random()*8;
      for(let k=0;k<length;k++) {
        const u=(x+k*Math.cos(a))&255, v=(y+off+k*Math.sin(a))&255;
        data[(v*n+u)*4+3]=255*(.3+.7*random());
      }
    }
  }
  const map = new THREE.DataTexture(data,n,n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = map.needsUpdate = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  return map;
}

const grain = textile();
surface.onBeforeCompile = shader => {
  shader.uniforms.kitGrain = {value:grain};
  const varyings = 'varying vec3 vFinish; varying vec2 vKitUV;\n';
  shader.vertexShader = varyings+'attribute vec3 finishData;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>', `#include <begin_vertex>
      vKitUV = (position.xy + position.z * vec2(.72,-.61))*3.6;
      vFinish = finishData;
    `);
  shader.fragmentShader = varyings+'uniform sampler2D kitGrain;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`
      vec4 grain = texture2D(kitGrain, vKitUV);
      vec3 weave = grain.rgb - .5;
      float cloth = smoothstep(.72,.86,vFinish.x);
      float paint = smoothstep(.1,.27,vFinish.x) * smoothstep(.14,.28,vFinish.y);
      float roughnessFactor = clamp(vFinish.x + .12*weave.r + paint*(.25*weave.b+.18*grain.a),.09,1.);
      diffuseColor.rgb *= 1. + weave.r*.21 + cloth*(weave.g*.33+weave.b*.8)
        + paint*(weave.b*.49-grain.a*.67);
    `)
    .replace('#include <metalnessmap_fragment>','float metalnessFactor = vFinish.y;')
    .replace('#include <emissivemap_fragment>',`
      totalEmissiveRadiance += diffuseColor.rgb * vFinish.z;
      // Sky glints on the curved, copper-coated lens even without a scene reflection probe.
      if (vFinish.x < .16) {
        vec3 ray = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal), viewMatrix);
        float sky = smoothstep(-.05,.14,ray.y);
        float streak = exp(-abs(ray.y-.28+ray.x*.18)*19.);
        totalEmissiveRadiance += vec3(.21,.036,.006)*sky + vec3(.75,.38,.13)*streak;
      }
    `);
};

const halfPi = Math.PI/2;
const point = new THREE.Vector3();
const rotation = new THREE.Euler();

class Shell {
  positions = [];
  colors = [];
  finishes = [];
  indices = [];
  matrix = new THREE.Matrix4();

  at(x,y,z,rx,ry,rz,build) {
    const saved = this.matrix;
    this.matrix = new THREE.Matrix4().makeRotationFromEuler(rotation.set(rx,ry,rz));
    this.matrix.setPosition(x,y,z).premultiply(saved);
    build();
    this.matrix = saved;
  }

  vertex(m,x,y,z,shade=1) {
    point.set(x,y,z).applyMatrix4(this.matrix);
    this.positions.push(point.x*.001,point.y*.001,point.z*.001);
    this.colors.push(m[0]*shade,m[1]*shade,m[2]*shade);
    this.finishes.push(m[3],m[4],m[5]);
    return this.positions.length/3-1;
  }

  join(a,b,n,closed=true) {
    for(let i=0; i<(closed?n:n-1); i++) {
      const j = (i+1)%n;
      this.indices.push(a+i,a+j,b+i, a+j,b+j,b+i);
    }
  }

  lid(start,n,reverse=false) {
    for(let i=1;i<n-1;i++) {
      if(reverse) this.indices.push(start,start+i+1,start+i);
      else this.indices.push(start,start+i,start+i+1);
    }
  }

  // Horizontal sections [height, x radius, z radius, z offset, x offset, ambient shade].
  // Partial arcs wrap plates over clothing. Closed rings make organic forms and seams.
  loft(m,levels,n=12,arc=Math.PI,shape=1,warp) {
    const closed = arc===Math.PI;
    const curve = t=>Math.sign(t)*Math.pow(Math.abs(t),shape);
    let last, lastRim;
    for (const [y,w,d,z=0,x=0,shade=1] of levels) {
      const first = this.positions.length/3;
      for(let i=0;i<n;i++) {
        const a = arc*(2*i/(closed?n:n-1)-1);
        const dx = curve(Math.sin(a)), dz = curve(Math.cos(a));
        const [u,v,l] = warp ? warp(a,y) : [1,0,1];
        this.vertex(m,x+w*dx*u,y+v,z+d*dz*u,shade*l);
      }
      if(last===undefined) {
        if(closed) this.lid(first,n,true);
      } else this.join(last,first,n,closed);
      // Fold the edges of open armour panels back into the underlying clothing. This
      // also closes the visible underside of the raised arm when viewed down the barrel.
      if(!closed && !warp) {
        const rim = this.positions.length/3;
        for(const i of [first,first+n-1]) {
          this.positions.push(...this.positions.slice(i*3,i*3+3));
          this.colors.push(m[0]*.45,m[1]*.45,m[2]*.45);
          this.finishes.push(m[3],m[4],m[5]);
        }
        const centre = this.vertex(m,x,y,z,.35);
        if(lastRim!==undefined) {
          this.indices.push(lastRim,rim,centre, lastRim,centre,lastRim+2,
            rim+1,lastRim+1,lastRim+2, rim+1,lastRim+2,centre);
        } else {
          for(let i=0;i<n-1;i++) this.indices.push(centre,first+i+1,first+i);
        }
        lastRim = rim;
      }
      last = first;
    }
    if(closed) this.lid(last,n);
    if(lastRim!==undefined) {
      for(let i=0;i<n-1;i++) this.indices.push(lastRim+2,last+i,last+i+1);
    }
  }

  // Counterclockwise outline in the XY plane. Bevels catch the sky along worn edges.
  plate(m,x,y,z,outline,depth,bevel=2) {
    const n = outline.length;
    const rx = Math.max(...outline.map(p=>Math.abs(p[0])));
    const ry = Math.max(...outline.map(p=>Math.abs(p[1])));
    const ring = (dz,inset,tone)=>{
      const start = this.positions.length/3;
      for(const [u,v] of outline) this.vertex(m,x+u*(1-inset/rx),y+v*(1-inset/ry),z+dz,tone);
      return start;
    };
    const back = ring(-depth/2,0,.54), edge = ring(depth/2-bevel,0,.87);
    this.lid(back,n,true);
    this.join(back,edge,n);
    if(bevel>0) this.join(edge,ring(depth/2,bevel,1.27),n);
    this.lid(ring(depth/2,bevel,1),n);
  }

  box(m,x,y,z,w,h,d,r=0) {
    const a=w/2,b=h/2;
    if(r>0) {
      this.plate(m,x,y,z,[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]],d,Math.min(r*.5,d*.45));
      return;
    }
    const c=d/2;
    const face = (shade,...corners)=>{
      const start=this.positions.length/3;
      for(const i of corners) this.vertex(m,x+(i&1?a:-a),y+(i&2?b:-b),z+(i&4?c:-c),shade);
      this.lid(start,4);
    };
    face(.8,0,2,3,1); face(1,4,5,7,6);
    face(.77,0,4,6,2); face(.77,5,1,3,7);
    face(.61,0,1,5,4); face(1.1,2,6,7,3);
  }

  // Axial fittings point toward local +Z.
  disk(m,x,y,z,r,depth,n=10) {
    this.at(x,y,z,halfPi,0,0,()=>this.loft(m,[[-depth/2,r,r],[depth/2,r,r]],n));
  }

  // A folded ridge: [height, half span, front, relief, lateral offset, occlusion].
  // Separate faces leave a sharp highlight along the keel, even in canopy shade.
  ridge(m,rows) {
    let last;
    for(const [y,w,z,r,x=0,shade=1] of rows) {
      const start=this.positions.length/3;
      const rim=[[x-w,z-r],[x,z],[x+w,z-r],[x,z-2*r]];
      for(let i=0;i<4;i++) {
        const tone=shade*(i<2?1:.52);
        for(const [px,pz] of [rim[i],rim[(i+1)%4]]) this.vertex(m,px,y,pz,tone);
        if(last!==undefined) this.join(last+i*2,start+i*2,2,false);
      }
      if(last===undefined) this.indices.push(start,start+4,start+2,start,start+6,start+4);
      last=start;
    }
    this.indices.push(last,last+2,last+4,last,last+4,last+6);
  }

  finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    g.setAttribute('finishData',new THREE.Float32BufferAttribute(this.finishes,3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// The same eye slit and folded bill are cut into all three helms. A scout
// has swept flight feathers, a rifleman a red comb, a heavy a pair of flukes.
function helmetShell(d,{shell,shade,heavy,scout}) {
  d.loft(under,[[-44,66,69,-18],[15,75,78,-16],[65,80,87,9],[120,78,88,16]],14);
  d.loft(rubber,[[19,45,63,49],[35,66,84,38],[76,85,101,23],[124,103,116,17],
    [192,111,125,13],[232,93,106,5]],16);
  // Overlapping lames protect the nape, tightening beneath the crown.
  d.at(0,0,0,0,Math.PI,0,()=>{
    for(let i=0;i<3;i++) {
      const y=55+i*37, w=99+i*6;
      d.loft(shade,[[y,w,115,2],[y+6,w+1,116,2],[y+46,w-3,104,4]],13,1.4,.86);
      d.loft(i===2?brass:iron,[[y,w+1,117,2],[y+5,w+2,118,2]],13,1.4,.86);
    }
    d.box(graphite,0,182,117,93,42,27,6);
    for(const s of [-1,1]) d.box(orange,s*20,182,133,28,8,7);
  });
  const peak=(a,y)=>[1,(y<206?22:Math.max(0,22-(y-206)*.29))*Math.cos(a),1];
  d.loft(shade,[[149,104,130],[170,119,145,3],[205,118,141],[233,106,120]],20,Math.PI,.87,peak);
  d.loft(shell,[[180,118,143,6,0,.62],[196,123,146,4],[214,120,137,3],[245,108,113],
    [268,83,91,-5],[284,56,71,-8],[291,14,34,-8]],22,Math.PI,.89,peak);
  d.loft(brass,[[188,121,146,6],[194,125,146,5],[200,124,145,5]],22,Math.PI,.89,peak);

  // The lens recedes into a shadowed gasket. Both the glass gradient and
  // the incandescent seam remain visible when the wearer turns away from sun.
  const brow=a=>[1,-26*Math.cos(a)-14*Math.exp(-Math.abs(a)*5),1];
  const eye=(m,rows)=>d.loft(m,rows,25,1.44,.88,brow);
  eye(seam,[[132,102,120,32],[138,114,131,32],[205,119,132,34],[227,111,120,31]]);
  eye(bronze,[[137,110,125,31],[144,118,136,35],[151,113,133,34]]);
  eye(glass,[[146,113,132,35,0,.015],[157,116,136,35,0,.034],[166,118,138,35,0,.37],
    [177,119,137,36,0,1.95],[189,119,136,35,0,.18],[199,118,136,34,0,.016],[207,116,133,35,0,.01]]);
  eye(lamp,[[174,120,138,36,0,.76],[181,120,138,36],[183,120,138,36,0,.62]]);
  eye(graphite,[[199,119,134,37],[204,124,140,38],[222,120,137,30]]);
  eye(heavy?brass:shade,[[210,124,139,38],[224,124,140,37],[239,115,126,27]]);
  eye(gilt,[[209,124,140,40],[213,125,140,40],[216,124,139,40]]);
  // The brass nasal runs continuously over the brow into the respirator.
  d.ridge(brass,[[105,9,177,7],[155,15,186,12],[182,35,191,19],[208,38,182,21],
    [232,27,155,15],[265,17,121,16],[290,4,58,8]]);
  d.ridge(shade,[[157,1,189,2],[192,24,194,13],[216,16,179,12],[245,1,148,5]]);
  d.ridge(lamp,[[176,1,195,3],[196,10,198,7],[210,1,187,4]]);
  d.loft(graphite,[[11,36,52,61],[32,53,60,74],[78,76,66,75],[127,77,64,70]],14);
  d.ridge(shade,[[9,26,129,12],[33,53,151,27],[87,73,170,33],[125,36,177,17],[149,10,183,12]]);
  for(let i=0;i<4;i++) {
    const y=29+i*16,w=32+i*5,z=151+i*6;
    d.ridge(seam,[[y,w,z,w*.45],[y+10,w+4,z+4,w*.45]]);
    d.ridge(iron,[[y+8,w+5,z+6,w*.45],[y+12,w+6,z+8,w*.45]]);
  }
  d.ridge(heavy?brass:shell,[[18,4,152,5],[77,15,177,13],[106,34,187,23],[130,18,190,17],[156,5,184,6]]);
  d.ridge(gilt,[[56,1,173,2],[105,6,189,5],[130,5,193,5],[149,1,190,3]]);
  for(const s of [-1,1]) {
    d.at(69*s,70,95,0,s*.78,-s*.14,()=>{
      d.plate(bronze,0,7,0,[[-34,-26],[1,-41],[34,-24],[42,47],[25,57],[-38,39]],26,5);
      d.plate(shell,0,8,10,[[-29,-22],[0,-36],[30,-22],[37,44],[21,52],[-31,36]],17,4);
      d.disk(rubber,0,-1,22,25,11,12);
      d.disk(brass,0,-1,28,21,6,12);
      d.disk(seam,0,-1,32,16,4);
      for(const y of [-8,-1,6]) d.box(iron,0,y,35,22,3,4);
      for(const x of [-14,14]) d.disk(brass,x,31,20,4,4,6);
    });
    d.at(s*112,135,0,0,s*halfPi,0,()=>{
      d.disk(rubber,0,0,0,53,26,14);
      d.disk(bronze,0,0,13,44,18,14);
      d.disk(brass,0,0,23,39,7,14);
      d.disk(graphite,0,0,28,33,8,14);
      d.ridge(brass,[[-27,2,34,3],[0,21,46,16],[27,2,34,3]]);
      d.disk(lamp,0,0,46,7,4,7);
    });
    if(scout) {
      // The plated quills spring back over the ear, clear of the cheek weld.
      for(let i=0;i<3;i++) {
        const rise=198-i*34;
        d.at(112*s,151-i*14,7,-.81-.17*i,0,-s*.26,()=>{
          d.ridge(i===0?brass:shade,[[0,14,25,18],[42,24,21,20],[rise*.66,18,6,15],[rise,1,-7,2]]);
          d.ridge(i===0?shade:brass,[[31,1,28,3],[64,14,22,10],[rise*.93,1,-2,2]]);
        });
      }
    } else if(heavy) {
      d.at(104*s,172,-12,-.32,0,-s*.11,()=>{
        d.ridge(bronze,[[0,26,79,23],[65,48,57,38,s*23],[104,31,35,26,s*35],[166,2,8,3,s*26]]);
        d.ridge(shell,[[10,18,81,18],[64,36,65,33,s*22],[102,23,44,27,s*33],[152,1,20,4,s*26]]);
        d.ridge(brass,[[19,6,82,6],[70,12,65,10,s*26],[150,1,24,3,s*26]]);
      });
    }
  }
  if(!scout && !heavy) {
    d.at(0,0,0,0,halfPi,0,()=>{
      d.plate(bronze,0,258,0,[[-127,-11],[65,-41],[120,-24],[72,28],[15,45],[-49,34]],33,4);
      d.plate(scarlet,0,288,0,[[-104,-26],[60,-29],[152,-10],[82,32],[27,51],[-31,47],[-74,23]],27,5);
      for(let i=0;i<7;i++) {
        const x=-73+i*25,y=305-((x-9)**2)*.0028;
        d.at(x,y,0,0,0,-.17-i*.057,()=>d.box(hem,0,0,0,7,55,29));
      }
    });
  }
}

// Insulated undersuit, belt and hard-sided pouches.
function pouch(d,x,y,z,w,h,m=panel) {
  d.box(webbing,x,y,z,w,h,43,7);
  d.box(m,x,y-4,z+9,w-5,h-10,38,7);
  d.box(fabric,x,y+h*.26,z+23,w-2,h*.33,21,5);
  d.box(webbing,x,y-3,z+31,17,h*.52,6);
  d.box(graphite,x,y-10,z+36,21,17,6,2);
  d.box(iron,x,y-11,z+40,11,6,3);
}

function belt(d,{shell,heavy}) {
  d.loft(fabric,[[-100,102,81],[-71,167,119,-6],[-25,184,126,-6],[78,177,128,-7],
    [126,161,111,-6],[229,145,106]],16,Math.PI,.8);
  d.loft(webbing,[[44,178,132,-6],[52,188,135,-6],[102,185,132,-6],[109,167,129,-6]],18,Math.PI,.72);
  d.loft(lining,[[69,175,134,-5],[97,192,154,-6],[163,180,146,-7]],18,Math.PI,.81);
  d.loft(scarlet,[[81,184,147],[95,197,158],[122,199,164],[157,180,159]],
    21,Math.PI,.9,a=>[1,13*Math.sin(a+.4)+4*Math.cos(a*4),1]);
  d.loft(webbing,[[29,177,142],[33,188,144],[83,188,149],[91,179,149]],18,Math.PI,.74);
  d.box(graphite,0,61,142,107,63,24,9);
  d.box(brass,0,61,157,94,58,14,7);
  d.box(graphite,0,61,165,73,44,7,5);
  d.ridge(gilt,[[33,1,170,3],[64,17,179,11],[87,1,170,4]]);
  d.box(webbing,0,-13,144,91,92,24,7);
  d.plate(heavy?shell:graphite,0,-9,157,[[0,-59],[41,-14],[40,41],[-40,41],[-41,-14]],14,4);
  for(const s of [-1,1]) {
    d.at(106*s,61,132,0,s*.38,0,()=>pouch(d,0,-5,1,72,93,leather));
    d.at(s*177,60,30,0,s*1.32,0,()=>pouch(d,0,-5,0,86,111,webbing));
    d.at(s*139,52,-98,0,s*2.39,0,()=>pouch(d,0,0,0,119,121));
  }
  d.at(0,51,-139,0,Math.PI,0,()=>pouch(d,0,0,0,144,99,under));
}

function carrier(d,{shell,shade,heavy,scout}) {
  // Torso tapers below the ribs. The front upper corners are cut back for the gun stock.
  d.loft(under,[[-83,157,122,-5],[39,160,119,-6],[136,164,119,-3],[250,193,131,-3],
    [339,226,117,-9],[375,220,105,-17],[403,156,92,-14],[428,95,78,-13]],18,Math.PI,.79);
  // The mantle wraps high at the nape, folds over the carrier and tucks
  // under the stock. Offset creases and hems instead of stacked level rings.
  const drape=(a,y)=>{
    const crease=Math.sin(3*a+y*.04)+.35*Math.cos(8*a);
    return [1+.029*crease,10*crease-48*Math.cos(a)+14*Math.sin(a),.8+.23*crease];
  };
  d.loft(lining,[[343,179,156],[375,189,156],[438,160,140],[500,110,103]],24,Math.PI,.9,drape);
  d.loft(scarlet,[[351,181,174],[370,205,202],[391,213,205],[402,192,190,0,0,.52],
    [409,199,195],[419,184,187,0,0,.83],[427,178,180,0,0,.25],[438,174,158],
    [469,147,143],[495,143,132,0,0,.84],[509,109,102,0,0,.31],[504,73,88,0,0,.2]],24,Math.PI,.92,drape);
  if(!heavy) d.loft(hem,[[374,210,207],[378,212,208]],24,Math.PI,.92,drape);
  d.loft(scarlet,[[425,174,154],[442,180,167],[453,171,161],[473,138,129]],24,Math.PI,.92,
    a=>[1+.02*Math.sin(4*a),-38*Math.cos(a)-11*Math.sin(3*a),.84+.13*Math.cos(a)]);
  if(heavy) {
    const rim=a=>[1,-41*Math.cos(a),1];
    d.loft(shade,[[318,194,188],[365,229,224],[438,218,209],[441,200,165]],24,Math.PI,.92,rim);
    d.loft(brass,[[424,223,218],[438,222,220],[449,183,145]],24,Math.PI,.92,rim);
  } else {
    d.at(137,375,135,-.28,.6,-.33,()=>{
      d.disk(bronze,0,0,0,39,32,12);
      d.disk(gilt,0,0,18,33,8,12);
      d.disk(graphite,0,0,24,27,6,12);
      d.ridge(brass,[[-24,1,28,2],[0,16,39,11],[24,1,28,3]]);
    });
  }
  d.loft(graphite,[[-12,152,119],[12,165,126],[108,174,137],[274,192,134],[311,183,130],[357,125,114]],16,Math.PI,.76);
  d.loft(webbing,[[-37,169,131],[-25,174,137],[-7,168,139],[17,162,129]],16,Math.PI,.79);
  for(const s of [-1,1]) {
    d.at(s*139,292,85,0,s*.42,-s*.18,()=>{
      d.box(webbing,0,26,0,73,168,60,11);
      d.box(panel,0,31,27,51,152,20,8);
      d.box(graphite,0,45,38,59,34,17,5);
      d.box(trim,0,45,49,39,10,5);
      d.box(webbing,0,-8,40,40,19,8);
    });
    d.at(s*181,117,23,0,s*1.37,0,()=>{
      d.box(fabric,0,0,0,141,143,32,11);
      for(const y of [-39,0,39]) d.box(webbing,0,y,15,137,23,18);
      d.box(under,0,0,29,30,114,12);
    });
    d.at(s*142,108,113,0,s*.75,0,()=>pouch(d,0,0,0,83,140));
  }

  d.plate(seam,0,239,125,[[-126,-129],[126,-129],[161,-12],[104,110],[78,129],[-78,129],[-104,110],[-161,-12]],58,8);
  d.plate(shade,0,235,150,[[-112,-107],[112,-107],[148,-17],[96,108],[-96,108],[-148,-17]],32,7);
  d.plate(shell,0,266,168,[[-84,-67],[85,-67],[128,-26],[84,71],[50,83],[-50,83],[-84,71],[-128,-26]],27,7);
  d.ridge(shade,[[185,54,187,13],[219,117,209,42],[290,121,209,37],[336,79,191,20]]);
  d.ridge(brass,[[169,1,201,4],[259,54,235,26],[313,28,216,15],[336,2,189,4]]);
  d.ridge(graphite,[[195,1,214,3],[260,45,242,23],[310,1,223,6]]);
  d.ridge(orange,[[219,1,228,2],[260,20,245,10],[290,1,236,4]]);
  d.ridge(lamp,[[236,1,239,2],[261,8,249,6],[277,1,243,3]]);
  for(const s of [-1,1]) {
    for(let i=0;i<3;i++) {
      d.at(s*(80+i*11),240+i*24,189-i*3,0,s*.33,-s*.43,()=>{
        d.ridge(i===2?gilt:brass,[[-30,8,7,6],[0,14,10,7],[37,1,6,2]]);
      });
    }
    d.box(webbing,s*44,131,178,77,119,54,7);
    d.box(iron,s*44,184,181,64,22,42,4);
    d.box(leather,s*44,118,201,73,99,36,7);
    for(const y of [92,146]) d.box(webbing,s*44,y,221,68,14,6);
    d.box(webbing,s*44,122,225,19,94,6);
    d.box(brass,s*44,95,231,28,19,8,3);
    d.box(webbing,s*44,95,236,17,8,3);
  }
  if(heavy) {
    d.plate(shell,0,112,225,[[-88,-47],[88,-47],[100,39],[65,51],[-65,51],[-100,39]],26,7);
    d.ridge(shade,[[57,42,251,8],[73,84,266,16],[127,92,271,22],[158,79,251,10]]);
    for(const y of [77,96,115]) d.ridge(brass,[[y,76,273,16],[y+5,80,277,18],[y+10,73,272,18]]);
    for(const x of [-82,82]) d.disk(iron,x,134,240,5,4,6);
  }
  // Pack mounted behind the scapulae, with overlapping webbing and flexible radio whip.
  const width = scout?231:heavy?345:307;
  d.at(0,214,scout?-140:-187,0,Math.PI,0,()=>{
    d.box(webbing,0,0,-13,width,358,125,33);
    d.box(panel,0,-30,37,width-31,280,84,31);
    d.box(fabric,0,103,31,width-26,115,106,27);
    d.box(shell,0,124,80,width-61,70,29,11);
    for(const s of [-1,1]) {
      const x=s*width*.26;
      d.box(webbing,x,0,82,36,289,20,4);
      d.box(graphite,x,39,99,45,48,17,5);
      d.box(brass,x,45,108,25,10,5);
      d.box(orange,x,113,101,28,13,6);
      if(heavy) pouch(d,s*161,0,37,87,209);
    }
    pouch(d,0,-84,83,width*.7,128,leather);
    d.ridge(brass,[[2,1,105,4],[84,44,125,32],[152,1,102,4]]);
    d.ridge(shade,[[25,1,118,5],[84,33,130,23],[121,1,116,3]]);
    d.ridge(orange,[[48,1,129,4],[85,14,134,9],[106,1,126,3]]);
    d.box(graphite,-width*.4,112,32,58,137,59,6);
    d.at(-width*.4,175,32,.16,0,.065,()=>{
      d.loft(rubber,[[0,10,10],[49,8,8],[57,4,4],[scout?293:183,3,3]],7);
      d.box(orange,0,42,0,13,8,13);
    });
  });
}

// Compression folds break up the sleeve and trouser silhouettes at the flexion points.
function wrinkle(a,y) {
  const phase = a*3+y*.048;
  const tuck = Math.sin(phase)+.47*Math.sin(a*7-y*.03);
  return [1+.037*tuck,6*tuck,.97+.09*tuck];
}

function trousers(d,s,{shell,heavy,scout,shade}) {
  d.loft(fabric,[[-459,55,59],[-425,67,70],[-401,74,79,-5],[-388,71,75,-6,0,.57],
    [-367,88,96,-12],[-336,89,95,-7],[-295,85,101],[-231,96,109,4],
    [-181,97,111,3],[-119,108,119,1],[-69,104,121,-6],[2,89,107,-8],[40,67,86,-7]],
    14,Math.PI,.97,wrinkle);
  d.loft(under,[[-339,79,106],[-310,88,111],[-173,97,119,4],[-79,105,117,6]],13,1.24,.86);
  for(const [y,w,z] of [[-291,98,120],[-155,111,131]]) {
    d.loft(webbing,[[y-18,w,z],[y-14,w+3,z+2],[y+14,w+3,z+2],[y+19,w,z]],14);
    d.box(graphite,0,y,z,53,35,12,4);
    d.box(brass,0,y,z+6,30,18,5);
    d.box(rubber,0,y,z+8,16,19,4);
  }
  // Split skirt - each half swings with its own leg, even when kneeling.
  d.at(27*s,0,45,0,s*.23,0,()=>{
    const tail=scout?281:heavy?320:247;
    d.loft(scout?lining:shade,[[-tail,47,83,4],[-tail+36,69,85,5],[-138,76,92,8],[-17,73,85]],11,1.27,.87);
    d.loft(scout?scarlet:shell,[[-tail+17,70,94,9],[-tail+39,78,98,9],[-136,92,108,9],[-75,94,107,5],[-40,89,90,3]],11,1.28,.85);
    d.loft(brass,[[-tail+15,70,98,9],[-tail+26,77,102,11]],11,1.28,.85);
    if(!heavy) {
      d.ridge(scout?lining:shade,[[-tail+43,2,118,3],[-171,26,131,12],[-96,36,128,12],[-56,26,112,10]]);
      d.ridge(brass,[[-191,1,132,4],[-137,11,139,9],[-91,1,131,4]]);
    }
    if(heavy) for(const y of [-219,-157,-95]) {
      d.loft(shell,[[y,93,116,9],[y+7,96,116,12],[y+55,94,111,12]],11,1.25,.85);
      d.loft(brass,[[y,94,118,12],[y+7,97,119,14]],11,1.25,.85);
      d.ridge(shade,[[y+11,1,134,3],[y+39,18,139,9],[y+51,1,136,3]]);
    }
    if(!heavy) for(const x of [-47,47]) d.disk(brass,x,-93,104,6,10,6);
  });
  d.at(s*90,-232,0,0,s*halfPi,s*.09,()=>{
    if(s>0) {
      pouch(d,0,5,7,149,173);
      d.box(trim,1,-57,37,97,9,6);
    } else {
      d.box(graphite,0,11,7,125,166,43,17);
      d.at(0,0,29,0,0,-.17,()=>{
        d.box(rubber,0,55,0,42,171,29,7);
        d.box(iron,11,91,0,60,44,32,5);
        d.box(graphite,59,101,0,79,34,32,6);
        for(let x=45;x<90;x+=11) d.box(under,x,101,0,4,36,37);
      });
      d.box(under,-21,-19,39,86,163,43,17);
      d.box(webbing,-21,29,61,79,34,10);
      d.disk(iron,-21,29,67,7,3,7);
    }
  });
}

function gaiter(d,{shell,shade,heavy}) {
  d.loft(fabric,[[-397,50,51],[-358,58,66],[-324,61,65],[-292,68,72,-2],
    [-268,61,62,-5,0,.64],[-245,73,71,-7],[-182,72,86,-14],[-148,78,90,-14],
    [-95,72,85,-11],[-56,71,79,-7],[7,73,80],[49,59,70,3]],14,Math.PI,.95,wrinkle);
  for(const [y,w,r] of [[-237,79,87],[-92,80,96],[-3,78,87]]) {
    d.loft(webbing,[[y-17,w,r,-5],[y-12,w+3,r+2,-5],[y+12,w+3,r+2,-5],[y+17,w,r,-5]],14);
  }
  d.loft(under,[[-288,62,67],[-238,76,81,-2],[-115,80,89,-1],[-71,71,79]],11,1.24,.82);
  d.plate(heavy?shell:shade,0,-172,78,[[-29,-89],[29,-89],[47,34],[42,72],[0,85],[-42,72],[-47,34]],24,6);
  d.ridge(graphite,[[-276,2,85,4],[-201,28,112,21],[-112,32,118,17],[-81,11,98,13]]);
  d.ridge(brass,[[-237,2,106,4],[-201,4,115,5],[-148,9,119,7],[-110,2,120,4]]);
  d.loft(rubber,[[-86,51,57,9],[-58,78,83,6],[1,84,92,8],[48,79,89,5],[70,63,74]],14,Math.PI,.88);
  d.plate(graphite,0,-3,79,[[-36,-80],[36,-80],[68,-28],[68,42],[45,68],[-45,68],[-68,42],[-68,-28]],49,11);
  d.plate(shell,0,-1,100,[[-32,-61],[32,-61],[54,-23],[52,37],[34,58],[-34,58],[-52,37],[-54,-23]],24,9);
  d.ridge(heavy?brass:shade,[[-64,2,112,4],[-8,44,138,29],[33,41,131,20],[56,1,114,8]]);
  d.ridge(heavy?shade:brass,[[-37,1,129,4],[-4,12,143,9],[19,2,137,4]]);
  for(const x of [-43,43]) d.disk(brass,x,25,114,5,4,7);
}

function boot(d) {
  d.loft(rubber,[[-78,63,143,66],[-74,72,151,66],[-52,74,151,66],[-40,69,144,65]],16,Math.PI,.54);
  for(let z=-62;z<=190;z+=36) d.box(seam,0,-72,z,Math.abs(z-64)>103?109:140,16,19);
  d.loft(under,[[-51,71,151,65],[-41,74,149,65],[-24,69,144,65],[-3,68,140,64],
    [6,64,122,49],[32,65,84,5],[61,64,74,-4],[106,63,74,-5],[119,53,61,-4]],16,Math.PI,.68);
  d.loft(graphite,[[-46,71,89,128],[-31,73,87,130],[-15,70,83,129],[-5,62,72,126],[4,53,63,117]],11,1.56,.68);
  d.loft(webbing,[[62,63,72,-5],[69,69,79,-4],[91,69,77,-5],[105,64,75,-5]],14);
  d.box(graphite,0,79,77,77,37,20,5);
  d.box(bronze,0,79,90,52,15,8,2);
  for(let i=0;i<5;i++) {
    const z=132-i*14;
    d.at(0,i*12+4,z,.58,0,(i%2?.13:-.13),()=>d.box(leather,0,0,0,77,7,9));
  }
  for(const s of [-1,1]) {
    d.at(61*s,1,7,0,s*halfPi,0,()=>{
      d.box(rubber,0,0,0,112,78,14,16);
      d.disk(graphite,0,0,9,25,7);
      d.disk(iron,0,0,13,12,4,8);
    });
  }
}

function sleeve(d,{shell,shade,heavy,scout},s) {
  d.loft(fabric,[[-339,41,43],[-313,54,55],[-296,62,64],[-279,61,64,0,0,.62],
    [-259,71,77],[-232,72,78],[-208,71,76],[-185,75,79],[-140,74,82],[-77,81,91],
    [-26,84,88],[24,75,78],[52,55,55],[63,27,34]],14,Math.PI,.97,wrinkle);
  d.loft(webbing,[[-250,76,84],[-223,79,87],[-172,77,85]],14);
  d.loft(scarlet,[[-243,77,84],[-230,82,89],[-180,80,87],[-171,78,83]],14);
  d.loft(hem,[[-236,83,90],[-227,84,91]],14);
  d.at(0,0,0,0,s*halfPi,0,()=>{
    const count=heavy?3:scout?1:2;
    const w=heavy?130:scout?92:107;
    d.loft(graphite,[[-180,77,83],[-151,87,88],[-45,89,88],[15,86,87],[48,78,72],[63,47,55]],15,1.93,.87);
    // Each plate slides over the one below. Broader, higher shoulders give
    // the heavy a square silhouette in the brief instant before he fires.
    for(let i=0;i<count;i++) {
      const y=-149+(i-count+2)*39, r=w+7*i;
      const shape=a=>[1,-18*Math.cos(a*2),1];
      d.loft(shade,[[y-14,r-31,r-35],[y-4,r-1,r-1],[y+59,r-12,r-16]],15,1.73,.93,shape);
      d.loft(shell,[[y,r,r],[y+11,r+3,r+2],[y+64,r-7,r-5]],15,1.73,.93,shape);
      d.loft(brass,[[y-4,r+1,r+1],[y+4,r+4,r+4],[y+10,r+4,r+3]],15,1.73,.93,shape);
    }
    const r=w+(count-1)*7, top=heavy?113:scout?70:92;
    d.loft(shell,[[-86,r-7,r-8],[-66,r+3,r+3],[0,r+2,r+2],[top*.63,r*.87,r*.84],
      [top*.9,r*.56,r*.53],[top,r*.21,r*.2]],18,1.92,.88);
    d.loft(shade,[[14,r+2,r+2],[32,r+1,r],[top*.66,r*.87,r*.84]],17,1.91,.88);
    d.loft(brass,[[9,r+4,r+3],[15,r+5,r+4]],17,1.91,.88);
    d.loft(scout?scarlet:shade,[[21,r+3,r+3],[35,r+1,r+1]],17,1.91,.88);
    d.at(0,-26,r+1,0,0,0,()=>{
      d.plate(bronze,0,0,0,[[0,-83],[57,-31],[61,34],[32,56],[-32,56],[-61,34],[-57,-31]],24,5);
      d.plate(shade,0,0,12,[[0,-74],[50,-28],[53,30],[30,49],[-30,49],[-53,30],[-50,-28]],12,5);
      d.ridge(brass,[[-59,1,18,3],[-1,22,32,14],[32,1,21,3]]);
      for(let i=0;i<count;i++) {
        const y=-30+i*18;
        for(const x of [-1,1]) d.at(x*30,y,21,0,0,-x*.69,()=>d.box(orange,0,0,0,9,29,5));
      }
    });
    // Small fasteners visible from the front and back of a raised arm.
    for(const dir of [-1,1]) d.at(dir*(r-5),-35,40,0,dir*1.25,0,()=>{
      d.disk(bronze,0,0,0,19,14,9);
      d.disk(gilt,0,0,9,12,7,8);
      d.disk(graphite,0,0,14,7,4,6);
    });
  });
}

function bracer(d,s) {
  d.loft(under,[[-287,34,34],[-251,44,44],[-225,49,53],[-152,55,57],[-102,63,69],
    [-62,66,67],[-28,61,66],[0,64,67],[36,50,54]],12,Math.PI,.95,wrinkle);
  d.loft(graphite,[[-226,48,53],[-209,54,60],[-81,69,75],[-67,68,72]],12,Math.PI,.86);
  d.loft(webbing,[[-270,40,44],[-259,48,49],[-234,48,53],[-210,42,47]],12);
  d.loft(brass,[[-248,49,52],[-237,49,53]],12);
  d.loft(bronze,[[-98,68,72],[-92,71,77],[-74,71,77],[-69,68,73]],12);
  d.loft(brass,[[-95,71,77],[-88,72,78]],12);
  d.at(0,-133,0,0,s*halfPi,0,()=>{
    d.plate(bronze,0,-7,62,[[-23,-73],[23,-73],[47,53],[34,72],[-34,72],[-47,53]],17,6);
    d.box(rubber,0,8,69,57,91,9,6);
    if(s>0) {
      d.box(graphite,0,7,74,44,72,10,5);
      d.box(seam,0,7,82,37,57,6,3);
      for(const y of [0,8,16]) d.box(orange,-1,y,86,y+10,4,2);
    } else d.box(trim,0,-14,76,31,9,4);
  });
  d.loft(rubber,[[-53,61,68],[-23,68,73],[14,68,68],[41,57,60]],12);
}

// Stock pivot, sights and muzzle are on the same axis. Glove shapes below use these
// receiver coordinates so the trigger finger and support hand fit around the furniture.
function carbine(d,{shell,heavy,scout}) {
  d.box(rubber,0,-18,11,52,133,26,9);
  d.box(graphite,0,-4,88,48,57,151,7);
  for(const s of [-1,1]) {
    d.at(17*s,-21,85,0,halfPi,0,()=>{
      d.plate(graphite,0,0,0,[[-70,3],[65,-56],[68,35],[-70,35]],12,3);
      d.plate(seam,10,0,6*s,[[-16,-3],[38,-25],[38,4],[-16,4]],4,1);
    });
  }
  d.box(leather,0,19,80,54,24,112,4);
  d.box(iron,0,-1,165,32,31,76,6);
  d.box(graphite,0,-8,293,59,86,207,8);
  d.box(shell,0,6,290,64,46,203,5);
  d.box(heavy?bronze:iron,0,-27,346,64,66,100,6);
  d.box(rubber,0,-60,348,69,21,111,5);
  d.at(0,-95,227,.21,0,0,()=>d.box(rubber,0,0,0,34,121,49,7));
  d.box(graphite,0,-65,273,21,8,68);
  d.box(iron,0,-52,269,7,23,9);
  for(const s of [-1,1]) {
    d.at(s*32,0,292,0,s*halfPi,0,()=>{
      d.box(seam,0,6,1,92,25,5,4);
      d.box(brass,0,7,4,79,15,4);
      d.box(graphite,31,7,8,14,18,8);
      for(const x of [-84,82]) d.disk(bronze,x,8,4,6,5,6);
      d.box(orange,-66,10,4,13,6,5);
    });
  }
  // Floated handguard, indexed rail, enclosed optic, lamp and muzzle device.
  d.box(graphite,0,0,501,61,73,226,9);
  for(const s of [-1,1]) {
    d.at(s*31,2,503,0,s*halfPi,0,()=>{
      d.box(heavy?bronze:iron,0,0,1,208,46,5,4);
      for(let x=-86;x<=86;x+=33) d.box(seam,x,6,5,23,12,4,3);
      d.box(leather,0,-17,4,204,17,7,3);
      for(let x=-86;x<=86;x+=16) d.box(webbing,x,-17,8,9,13,4);
    });
  }
  d.box(graphite,0,34,399,39,12,431);
  for(let z=198;z<603;z+=15) d.box(iron,0,41,z,36,7,9);
  d.box(under,0,53,308,46,22,101,5);
  d.disk(rubber,0,79,312,29,scout?154:82,14);
  for(const s of [-1,1]) {
    const z=312+s*(scout?78:39);
    d.disk(graphite,0,79,z,33,23,14);
    d.disk(brass,0,79,z+s*13,28,5,14);
    d.disk(seam,0,79,z+s*16,24,3,14);
    d.disk(scout?glass:optic,0,79,z+s*18,19,2,14);
  }
  d.loft(graphite,[[99,16,16,311],[121,18,18,311]],10);
  d.loft(bronze,[[111,18,18,311],[115,19,19,311]],10);
  if(heavy) {
    d.box(iron,0,-38,544,85,26,137,6);
    for(const x of [-41,41]) d.disk(graphite,x,-26,614,17,126);
  }
  d.box(graphite,0,52,602,13,34,16,3);
  d.box(orange,0,65,608,8,9,6);
  d.box(rubber,-40,4,569,33,42,61,5);
  d.disk(graphite,-49,3,595,21,117);
  d.disk(iron,-49,3,655,22,11);
  d.disk(seam,-49,3,661,18,4);
  d.disk(orange,-49,3,664,13,2);
  d.disk(lamp,-49,3,666,6,3);
  d.disk(rubber,0,0,621,29,31);
  d.disk(iron,0,0,661,17,93);
  const bore = heavy?34:scout?26:22;
  d.disk(graphite,0,0,731,bore,109,14);
  for(const z of [684,698,765,781]) d.disk(z===698||z===765?brass:iron,0,0,z,bore+2,9,14);
  if(!scout) for(let i=0;i<8;i++) {
    d.at(0,0,733,0,0,i*Math.PI/4,()=>d.box(heavy?bronze:iron,0,bore,0,12,4,49));
  }
  d.disk(rubber,0,0,786,bore-4,5,14);
  d.disk(seam,0,0,789,11,2,12);
}

function triggerHand(d) {
  d.at(22,84,-190,0,0,0,()=>{
    d.box(rubber,-24,-84,207,58,68,82,16);
    d.box(fabric,-39,-83,214,36,63,73,12);
    d.box(graphite,-56,-81,214,13,43,47,5);
    d.at(20,-68,227,-.46,0,.35,()=>d.box(under,0,0,0,31,32,68,9));
    for(let i=0;i<4;i++) {
      const y=-52-i*21, z=i===0?257:241-i*4;
      d.box(under,-21,y,z,32,22,i===0?53:37,7);
      d.box(rubber,2,y,z+(i===0?9:14),39,20,22,7);
      d.box(graphite,-37,y,z-6,9,14,19,3);
    }
  });
}

function supportHand(d) {
  d.at(-45,54,-422,0,0,0,()=>{
    d.box(under,19,-49,462,77,43,105,14);
    d.box(fabric,44,-30,463,41,62,92,12);
    d.box(graphite,60,-32,471,14,35,48,5);
    d.at(47,4,442,-.7,0,0,()=>d.box(rubber,0,0,0,30,35,78,8));
    for(let i=0;i<4;i++) {
      const z=437+22*i;
      d.box(under,-9,-47,z,71,29,23,8);
      d.box(rubber,-42,-23,z,24,58,22,7);
      d.box(fabric,-38,3,z,18,20,22,6);
      d.box(graphite,-52,-25,z,7,23,17,3);
    }
  });
}
