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
  skin(pelvis,'belt',belt);
  skin(chest,role+'-carrier',d=>carrier(d,colors));
  skin(head,role+'-shell',d=>helmetShell(d,colors));
  skin(weapon,role+'-carbine',d=>carbine(d,colors));
  skin(magazine,'magazine',d=>{
    d.box(graphite,0,0,0,44,154,84,7);
    d.box(under,0,-71,0,54,19,97,4);
    for(const s of [-1,1]) for(const z of [-24,0,24]) d.box(iron,s*22,-6,z,3,95,9);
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
    skin(thigh,side+' thigh',d=>trousers(d,s));
    skin(shin,role+' shin',d=>gaiter(d,colors));
    skin(foot,'boot',boot);
    skin(upperArm,role+' '+side+' sleeve',d=>sleeve(d,colors,s));
    skin(forearm,side+' cuff',d=>bracer(d,s));
    skin(hand,side+' glove',s>0?supportHand:triggerHand);
    return {thigh,shin,foot,upperArm,forearm,hand,grip};
  }
  return {root,pelvis,chest,head,weapon,muzzle,magazine,torso,helmet,left:limb('left',1),right:limb('right',-1)};
}

// Pack surface properties per vertex so each rigid section can contain fabric, enamel,
// exposed metal and glass in one draw. One small, mipmapped wear pattern is shared by all.
function finish(hex, roughness=.52, metalness=.14, light=0) {
  const c = new THREE.Color(hex);
  return [c.r,c.g,c.b,roughness,metalness,light];
}
const rubber = finish(0x171b1e,.81,.02);
const seam = finish(0x0b1115,.65,.1);
const fabric = finish(0x3e4949,.9,.03);
const panel = finish(0x525e5b,.86,.04);
const webbing = finish(0x323837,.87,.02);
const trim = finish(0x807d6a,.78,.08);
const under = finish(0x2a3337,.77,.03);
const graphite = finish(0x343e41,.4,.42);
const iron = finish(0x566268,.39,.5);
const steel = finish(0xa6b1b1,.29,.7);
const orange = finish(0xff5523,.42,.18,.17);
const lamp = finish(0xff571c,.2,.08,2.4);
const glass = finish(0xef4913,.125,.73,.32);
const optic = finish(0x672918,.18,.52,.11);

function colorsFor(role) {
  const heavy = role==='heavy', scout = role==='scout';
  return {
    heavy, scout,
    shell: finish(heavy?0xc2b7a4:scout?0x87938b:0xadb4aa,.38,.28),
    shade: finish(heavy?0x827464:scout?0x4e5e5a:0x657376,.45,.3),
  };
}

function textile() {
  const n = 256, data = new Uint8Array(n*n*4);
  let seed = 121;
  const random = () => ((seed = Math.imul(1664525,seed)+1013904223>>>0) / 4294967296);
  const patches = Array.from({length:256},random);
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const i = (y*n+x)*4;
    const patch = patches[(y>>4)*16+(x>>4)];
    const fleck = patches[((y>>2)%16)*16+((x>>3)%16)];
    data[i] = random()*255;
    data[i+1] = (x+y)%4<2?240:30;
    data[i+2] = 45 + (patch>.72?105:patch>.4?52:0) + (fleck>.6?80:0);
    data[i+3] = random()>.97 && fleck>.55 ? 255 : 0;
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
      float roughnessFactor = clamp(vFinish.x + .14*weave.r,.09,1.);
      float paint = smoothstep(.18,.28,vFinish.y) * (1.-smoothstep(.36,.6,vFinish.y));
      diffuseColor.rgb *= 1. + weave.r*.26 + cloth*(weave.g*.28+weave.b*.56)
        + paint*(weave.b*.14-grain.a*.63);
    `)
    .replace('#include <metalnessmap_fragment>','float metalnessFactor = vFinish.y;')
    .replace('#include <emissivemap_fragment>',`
      totalEmissiveRadiance += diffuseColor.rgb * vFinish.z;
      // Sky glints on the curved, copper-coated lens even without a scene reflection probe.
      if (vFinish.x < .16) {
        vec3 ray = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal), viewMatrix);
        float sky = smoothstep(-.05,.14,ray.y);
        float streak = exp(-abs(ray.y-.28+ray.x*.18)*19.);
        totalEmissiveRadiance += vec3(.38,.115,.014)*sky + vec3(.75,.49,.21)*streak;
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

// Split brow, heated wraparound goggles and a separate cold-weather breathing mask.
function helmetShell(d,{shell,shade,heavy,scout}) {
  d.loft(under,[[-44,66,69,-18],[15,75,78,-16],[65,80,87,9],[120,78,88,16]],14);
  d.loft(rubber,[[30,39,58,44],[44,64,78,37],[91,89,99,23],[156,99,119,15],
    [202,96,113,13],[232,70,89,8]],16);
  d.loft(graphite,[[89,92,102,2],[103,102,114,1],[147,111,125,5],[208,109,128,9],[221,99,118,10]],16);

  const peak = (a,y)=>[1,(y<206?26:Math.max(0,26-(y-206)*.395))*Math.cos(a),1];
  d.loft(shade,[[163,103,127,7],[169,116,137,9],[185,117,138,10],[198,109,134,8]],20,Math.PI,.87,peak);
  d.loft(shell,[[174,115,137,12,0,.62],[180,119,140,11],[190,118,132,9],
    [229,108,119,6],[257,88,99,2],[278,65,75,-2],[290,36,43,-3],[293,10,14,-3]],20,Math.PI,.86,peak);
  // Front mounting shoe and rear counterweight.
  d.at(0,212,-109,.27,0,0,()=>{
    d.box(shade,0,-1,0,87,56,32,8);
    d.box(graphite,0,0,-14,76,37,26,7);
    for(const x of [-18,18]) d.box(orange,x,1,-28,23,6,2);
  });
  d.at(0,237,135,-.39,0,0,()=>{
    d.box(graphite,0,0,0,53,43,15,7);
    d.box(iron,0,-1,9,38,26,6,3);
    d.box(seam,0,1,13,22,17,3);
    d.box(orange,0,-9,16,19,3,2);
    for(const x of [-20,20]) d.disk(steel,x,12,9,3,2,6);
  });
  // The lens shape tucks up at the temples. Its gradient remains readable in deep shade.
  const goggle = a=>[1,-15*Math.cos(a)+3*Math.cos(a*4),1];
  d.loft(seam,[[126,98,115,29],[130,109,128,31],[186,113,127,29],[207,106,122,29]],
    23,1.51,.85,goggle);
  d.loft(iron,[[132,105,126,31],[137,112,132,31],[140,108,128,29]],23,1.44,.85,goggle);
  d.loft(glass,[[137,107,126,34,0,.08],[141,110,130,33,0,.37],
    [150,112,132,33,0,1.26],[171,113,133,33,0,1.12],[184,112,131,32,0,.56],[194,109,129,31,0,.08]],
    23,1.38,.88,goggle);
  d.loft(graphite,[[190,116,137,33],[203,117,138,33],[215,112,127,25]],23,1.46,.85,goggle);
  d.loft(shell,[[204,116,137,33],[213,117,138,32],[222,115,126,26]],23,1.42,.85,goggle);

  d.loft(under,[[27,39,47,63],[38,54,70,58],[67,65,78,65],[114,73,71,68],[137,36,47,94]],14);
  d.plate(graphite,0,85,138,[[-27,-48],[27,-48],[49,-11],[40,14],[14,44],[-14,44],[-40,14],[-49,-11]],33,6);
  d.plate(shade,0,95,156,[[-33,-12],[33,-12],[27,8],[9,27],[-9,27],[-27,8]],9,4);
  for(let i=0;i<4;i++) d.box(seam,0,51+i*8,155,33+i*7,4,5);
  d.box(steel,0,97,162,20,3,2);

  for(const s of [-1,1]) {
    d.at(70*s,85,96,0,s*.81,-s*.05,()=>{
      d.plate(shade,0,0,1,[[-31,-29],[19,-37],[39,-12],[43,23],[12,36],[-36,28]],20,4);
      d.disk(rubber,0,-13,15,25,16);
      d.disk(iron,0,-13,24,20,7);
      d.disk(seam,0,-13,28,15,3);
      for(const y of [-7,0,7]) d.box(graphite,0,-13+y,31,23,3,3);
      d.box(orange,0,18,14,25,5,3);
    });
    d.at(s*108,141,3,0,s*halfPi,0,()=>{
      d.disk(rubber,0,0,0,50,21,14);
      d.box(shade,0,0,10,75,98,24,16);
      d.disk(graphite,0,-4,24,32,10,12);
      d.disk(iron,0,-4,29,25,6);
      d.disk(rubber,0,-4,32,18,3);
      d.box(orange,0,-4,34,18,4,3);
      d.box(graphite,0,56,4,125,22,11,4);
      for(const x of [-42,-30,-18,-6,6,18,30,42]) d.box(iron,x,56,11,6,17,4);
      if(heavy) d.box(shell,0,12,36,52,48,9,10);
    });
  }
  if(scout) {
    d.at(-91,209,94,0,-.12,0,()=>{
      d.box(graphite,0,5,0,52,42,89,6);
      d.disk(rubber,0,5,50,19,15);
      d.disk(iron,0,5,59,15,5);
      d.disk(glass,0,5,62,12,2);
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

function belt(d) {
  d.loft(fabric,[[-100,102,81],[-71,167,119,-6],[-25,184,126,-6],[78,177,128,-7],
    [126,161,111,-6],[229,145,106]],16,Math.PI,.8);
  d.loft(webbing,[[44,178,132,-6],[52,188,135,-6],[102,185,132,-6],[109,167,129,-6]],18,Math.PI,.72);
  d.box(graphite,0,76,136,92,51,24,8);
  d.box(iron,0,76,151,66,34,9,5);
  d.box(seam,0,76,157,46,16,6);
  d.box(trim,0,76,161,31,5,4);
  for(const s of [-1,1]) {
    d.at(95*s,77,115,0,s*.38,0,()=>pouch(d,0,-5,1,63,77));
    d.at(s*177,60,30,0,s*1.32,0,()=>pouch(d,0,-5,0,86,111,webbing));
    d.at(s*139,52,-98,0,s*2.39,0,()=>pouch(d,0,0,0,119,121));
  }
  d.at(0,51,-139,0,Math.PI,0,()=>pouch(d,0,0,0,144,99,under));
}

function carrier(d,{shell,shade,heavy,scout}) {
  // Torso tapers below the ribs. The front upper corners are cut back for the gun stock.
  d.loft(under,[[-83,157,122,-5],[39,160,119,-6],[136,164,119,-3],[250,193,131,-3],
    [339,226,117,-9],[375,220,105,-17],[403,156,92,-14],[428,95,78,-13]],18,Math.PI,.79);
  d.loft(fabric,[[342,153,124,-9],[375,155,131,-9],[408,145,121,-13],
    [440,137,119,-19],[459,126,110,-18],[463,113,105,-16]],18,Math.PI,.79,a=>[1,-25*Math.cos(a),1]);
  const drape = a=>[1,-24*Math.cos(a)+6*Math.sin(3*a),1];
  d.loft(webbing,[[415,139,112,-17],[442,146,124,-19],[458,136,120,-19]],18,Math.PI,.79,drape);
  d.loft(heavy?shade:scout?panel:fabric,[[447,139,119,-17],[455,148,128,-19],
    [heavy?494:477,134,116,-19],[heavy?495:480,105,96,-18]],18,Math.PI,.79,drape);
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
  d.plate(shade,0,272,182,[[-73,-35],[73,-35],[95,-21],[69,34],[-69,34],[-95,-21]],8,3);
  d.box(graphite,0,275,188,112,42,12,6);
  d.box(under,0,276,197,87,25,7,3);
  for(const x of [-29,-12,5]) d.box(orange,x,276,202,12,11,4);
  d.disk(lamp,32,276,202,5,3,8);
  for(const s of [-1,1]) {
    d.disk(iron,s*78,220,182,6,3,6);
    d.box(webbing,s*44,131,178,77,119,54,7);
    d.box(iron,s*44,184,181,64,22,42,4);
    d.box(panel,s*44,118,201,73,99,36,7);
    for(const y of [92,120,148]) d.box(webbing,s*44,y,221,68,17,6);
    d.box(fabric,s*44,122,225,19,78,5);
  }
  if(heavy) {
    d.plate(shell,0,112,225,[[-88,-47],[88,-47],[100,39],[65,51],[-65,51],[-100,39]],26,7);
    d.box(shade,0,112,239,134,63,8,7);
    for(const y of [100,113,126]) d.box(graphite,0,y,244,99,6,3);
    for(const x of [-82,82]) d.disk(iron,x,134,240,5,4,6);
  }
  // Pack mounted behind the scapulae, with overlapping webbing and flexible radio whip.
  const width = scout?231:heavy?345:307;
  d.at(0,214,scout?-140:-187,0,Math.PI,0,()=>{
    d.box(webbing,0,0,-13,width,358,125,33);
    d.box(panel,0,-30,37,width-31,280,84,31);
    d.box(fabric,0,103,31,width-26,115,106,27);
    d.box(shade,0,124,80,width-61,70,29,11);
    for(const s of [-1,1]) {
      const x=s*width*.26;
      d.box(webbing,x,0,82,36,289,20,4);
      d.box(graphite,x,39,99,45,48,17,5);
      d.box(iron,x,45,108,25,10,5);
      d.box(orange,x,113,101,28,13,6);
      if(heavy) pouch(d,s*161,0,37,87,209);
    }
    pouch(d,0,-84,83,width*.7,128,under);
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

function trousers(d,s) {
  d.loft(fabric,[[-459,55,59],[-425,67,70],[-401,74,79,-5],[-388,71,75,-6,0,.57],
    [-367,88,96,-12],[-336,89,95,-7],[-295,85,101],[-231,96,109,4],
    [-181,97,111,3],[-119,108,119,1],[-69,104,121,-6],[2,89,107,-8],[40,67,86,-7]],
    14,Math.PI,.97,wrinkle);
  d.loft(panel,[[-309,84,108],[-300,89,113],[-173,97,119,4],[-128,85,115,8]],10,1.05,.86);
  for(const [y,w,z] of [[-291,98,120],[-155,111,131]]) {
    d.loft(webbing,[[y-18,w,z],[y-14,w+3,z+2],[y+14,w+3,z+2],[y+19,w,z]],14);
    d.box(graphite,0,y,z,53,35,12,4);
    d.box(iron,0,y,z+6,30,18,5);
    d.box(rubber,0,y,z+8,16,19,4);
  }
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
  d.plate(graphite,0,-175,89,[[-9,-72],[9,-72],[20,54],[0,71],[-20,54]],13,4);
  d.box(iron,0,-126,97,18,6,3);
  d.loft(rubber,[[-86,51,57,9],[-58,78,83,6],[1,84,92,8],[48,79,89,5],[70,63,74]],14,Math.PI,.88);
  d.plate(graphite,0,-3,79,[[-36,-80],[36,-80],[68,-28],[68,42],[45,68],[-45,68],[-68,42],[-68,-28]],49,11);
  d.plate(shell,0,-1,100,[[-32,-61],[32,-61],[54,-23],[52,37],[34,58],[-34,58],[-52,37],[-54,-23]],24,9);
  d.plate(shade,0,-7,112,[[-20,-30],[20,-30],[33,-8],[29,19],[-29,19],[-33,-8]],8,4);
  for(const x of [-43,43]) d.disk(steel,x,25,114,4,3,7);
}

function boot(d) {
  d.loft(rubber,[[-78,63,143,66],[-74,72,151,66],[-52,74,151,66],[-40,69,144,65]],16,Math.PI,.54);
  for(let z=-62;z<=190;z+=28) d.box(seam,0,-72,z,Math.abs(z-64)>103?109:140,16,16);
  d.loft(under,[[-51,71,151,65],[-41,74,149,65],[-24,69,144,65],[-3,68,140,64],
    [6,64,122,49],[32,65,84,5],[61,64,74,-4],[106,63,74,-5],[119,53,61,-4]],16,Math.PI,.68);
  d.loft(graphite,[[-46,71,89,128],[-31,73,87,130],[-15,70,83,129],[-5,62,72,126],[4,53,63,117]],11,1.56,.68);
  d.loft(webbing,[[62,63,72,-5],[69,69,79,-4],[91,69,77,-5],[105,64,75,-5]],14);
  d.box(graphite,0,79,77,77,37,20,5);
  d.box(iron,0,79,90,52,15,8,2);
  for(let i=0;i<5;i++) {
    const z=132-i*14;
    d.at(0,i*12+4,z,.58,0,(i%2?.13:-.13),()=>d.box(trim,0,0,0,77,7,9));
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
  d.loft(webbing,[[-239,75,83],[-213,77,84]],14);
  d.loft(orange,[[-212,77,83],[-185,78,84]],14);
  d.loft(webbing,[[-184,78,84],[-173,77,83]],14);
  d.at(0,0,0,0,s*halfPi,0,()=>{
    d.loft(graphite,[[-165,80,82],[-151,91,92],[-45,94,94],[15,95,90],[48,78,72],[63,47,55]],15,1.84,.87);
    d.loft(shell,[[-146,96,98],[-135,99,101],[-34,105,103],[8,104,101],[47,89,85],[71,57,52],[73,27,12]],
      15,1.65,.85);
    d.loft(shade,[[-149,94,96],[-145,99,101],[-136,100,102]],15,1.66,.85);
    d.plate(shade,0,-51,91,[[-36,-61],[36,-61],[65,-26],[58,30],[33,48],[-33,48],[-58,30],[-65,-26]],27,7);
    d.box(graphite,0,-54,108,63,65,9,9);
    for(let i=0;i<(heavy?3:scout?1:2);i++) {
      d.at(0,-71+i*16,114,0,0,.32,()=>d.box(orange,0,0,0,37,8,4));
    }
    if(heavy) {
      d.loft(shell,[[-173,73,96],[-132,102,111],[-101,107,115]],12,1.61,.8);
      d.loft(orange,[[-161,85,104],[-148,97,113]],12,1.61,.8);
    }
  });
}

function bracer(d,s) {
  d.loft(under,[[-287,34,34],[-251,44,44],[-225,49,53],[-152,55,57],[-102,63,69],
    [-62,66,67],[-28,61,66],[0,64,67],[36,50,54]],12,Math.PI,.95,wrinkle);
  d.loft(graphite,[[-226,48,53],[-209,54,60],[-81,69,75],[-67,68,72]],12,Math.PI,.86);
  d.loft(webbing,[[-270,40,44],[-259,48,49],[-234,48,53],[-210,42,47]],12);
  d.loft(iron,[[-244,49,52],[-237,49,53]],12);
  d.at(0,-133,0,0,s*halfPi,0,()=>{
    d.plate(iron,0,-7,62,[[-23,-73],[23,-73],[47,53],[34,72],[-34,72],[-47,53]],17,6);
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
  d.box(under,0,19,80,54,24,112,4);
  d.box(iron,0,-1,165,32,31,76,6);
  d.box(graphite,0,-8,293,59,86,207,8);
  d.box(shell,0,6,290,64,46,203,5);
  d.box(iron,0,-27,346,64,66,100,6);
  d.box(rubber,0,-60,348,69,21,111,5);
  d.at(0,-95,227,.21,0,0,()=>d.box(rubber,0,0,0,34,121,49,7));
  d.box(graphite,0,-65,273,21,8,68);
  d.box(iron,0,-52,269,7,23,9);
  for(const s of [-1,1]) {
    d.at(s*32,0,292,0,s*halfPi,0,()=>{
      d.box(seam,0,6,1,92,25,5,4);
      d.box(iron,0,7,4,79,15,4);
      d.box(graphite,31,7,8,14,18,8);
      for(const x of [-84,82]) d.disk(iron,x,8,4,6,5,6);
      d.box(orange,-66,10,4,13,6,5);
    });
  }
  // Floated handguard, indexed rail, enclosed optic, lamp and muzzle device.
  d.box(graphite,0,0,501,61,73,226,9);
  for(const s of [-1,1]) {
    d.at(s*31,2,503,0,s*halfPi,0,()=>{
      d.box(iron,0,0,1,208,46,5,4);
      for(let x=-86;x<=86;x+=33) d.box(seam,x,6,5,23,12,4,3);
      for(let x=-86;x<=86;x+=16) d.box(rubber,x,-17,5,9,10,5);
    });
  }
  d.box(graphite,0,34,399,39,12,431);
  for(let z=198;z<603;z+=15) d.box(iron,0,41,z,36,7,9);
  d.box(under,0,53,308,46,22,101,5);
  d.disk(rubber,0,79,312,29,scout?154:82,14);
  for(const s of [-1,1]) {
    const z=312+s*(scout?78:39);
    d.disk(graphite,0,79,z,33,23,14);
    d.disk(iron,0,79,z+s*13,28,5,14);
    d.disk(seam,0,79,z+s*16,24,3,14);
    d.disk(optic,0,79,z+s*18,19,2,14);
  }
  d.box(graphite,0,52,602,13,34,16,3);
  d.box(orange,0,65,608,8,9,6);
  d.box(rubber,-40,4,569,33,42,61,5);
  d.disk(graphite,-49,3,595,21,117);
  d.disk(iron,-49,3,655,22,11);
  d.disk(seam,-49,3,661,18,4);
  d.disk(steel,-49,3,664,13,2);
  d.disk(rubber,0,0,621,29,31);
  d.disk(iron,0,0,661,17,93);
  const bore = heavy?34:scout?26:22;
  d.disk(graphite,0,0,731,bore,109,14);
  for(const z of [684,698,765,781]) d.disk(iron,0,0,z,bore+2,9,14);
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
