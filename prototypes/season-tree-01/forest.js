import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {blade} from '../valley-01/foliage.js';
import {Geo, Rand, TAU, chunked, place, smooth, sweep} from '../valley-01/util.js';
import {sites} from './hamlet.js';
import {radius} from './circle.js';

export async function saplings() {
  const loader=new GLTFLoader(), trees={};
  const files={
    elder:new URL('../valley-sword-01/environment/trees/models/elder.glb',import.meta.url),
    birch:new URL('../valley-sword-01/environment/trees/models/birch.glb',import.meta.url),
    beech:new URL('../valley-sword-01/environment/trees/models/beechling.glb',import.meta.url),
    spruce:new URL('../valley-sword-01/environment/trees/models/spruce.glb',import.meta.url),
    dogwood:new URL('../valley-sword-01/environment/trees/models/dogwood.glb',import.meta.url)
  };
  await Promise.all(Object.entries(files).map(async ([name,url])=>{
    try {
      trees[name]=(await loader.loadAsync(url.href)).scene;
    } catch (error) {
      throw Object.assign(new Error(String(error)),{model:name+' tree'});
    }
  }));
  return trees;
}

function roots(scene,mats) {
  const wood=new Geo({aBark:4});
  const axis=Array.from({length:29},(_,i)=>new T.Vector3(0,i*.32-.6,0));
  sweep(wood,axis,(t,a)=>{
    const folds=.19*Math.cos(a*11+3*t)+.13*Math.sin(a*17-4*t)+.08*Math.sin(a*29+5*t);
    return 3.1+folds+.84*(1-t)**4-.52*t;
  },164,(t,u,y)=>[16*u,y*.48],t=>[[.41,.63+.36*t,.41-.32*t,.65]]);
  const r=Rand(929);
  for(let i=0;i<17;i++) {
    const a=TAU*(i+r()*.4)/17, length=r.range(4.5,5.28);
    const reach=r.range(2.1,5.8), thickness=r.range(.45,1.08);
    const line=Array.from({length:18},(_,j)=>{
      const t=j/17, d=2.58+(length-2.58)*t;
      const b=a+.11*Math.sin(5*t+i)*t;
      return new T.Vector3(d*Math.cos(b),reach*(1-t)**2-.31*t+.16*Math.sin(11*t),d*Math.sin(b));
    });
    sweep(wood,line,(t,b)=>thickness*(1-.83*t)*(.95+.12*Math.sin(b*5+4*t)),
      19,(t,u,y)=>[3*u,y*.5],t=>[[.47,.85-.29*t,.21+.27*t,.34]]);
  }
  const trunk=new T.Mesh(wood.build(),mats.bark);
  trunk.castShadow=trunk.receiveShadow=true;
  scene.add(trunk);
}

function leaves(map,weather,clock,evergreen) {
  const mat=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.28});
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{weather,clock,evergreen:{value:Number(evergreen)}});
    shader.vertexShader='uniform float clock; varying float patchTone;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
      patchTone=.5+.24*sin(p.x*1.6+p.z)+.24*sin(p.z*1.3+p.y*.89);
      transformed.x+=.014*sin(clock*1.7+p.z)*sin(clock*.7+p.x);
    `);
    shader.fragmentShader='varying float patchTone; uniform vec4 weather; uniform float evergreen;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      float b=diffuseColor.g;
      vec3 flowers=mix(vec3(.92,1.25,.25),vec3(3.8,1.88,2.1),smoothstep(.38,.57,patchTone));
      vec3 russet=mix(vec3(2.85,.32,.045),vec3(3.8,1.65,.075),patchTone);
      vec3 tint=mix(vec3(.55,1.45,.33),flowers,weather.x);
      tint=mix(tint,russet,weather.z);
      tint=mix(tint,vec3(.46,.86,.54),evergreen);
      diffuseColor.rgb=tint*(b+.022);
      float frost=weather.w;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.74,.92)*(.48+b*2.),frost);
      diffuseColor.a*=1.-smoothstep(.21,1.05,frost+.36*patchTone)*(1.-evergreen);
    `);
  };
  return mat;
}

export function woodland(scene,trees,mats,weather,clock,Q,height) {
  roots(scene,mats);
  const r=Rand(191), growing=[];
  function stand(name,treesInStand,cast=true) {
    // Keep culled trees off the GPU as the path turns.
    const sectors=Array.from({length:8},()=>[]);
    for (const tree of treesInStand) {
      const sector=Math.floor(4*Math.atan2(tree.z,tree.x)/Math.PI);
      sectors[(sector+8)%8].push(tree);
    }
    const model=trees[name];
    const meshes=['Bark','Leaves'].map(part=>{
      const {geometry,material}=model.getObjectByName(part);
      const mat=part==='Leaves'?leaves(material.map,weather,clock,name==='spruce'):
        new T.MeshLambertMaterial({map:material.map,vertexColors:true,normalMap:material.normalMap});
      return {geometry,mat};
    });
    for(const rows of sectors) if(rows.length) plantSector(meshes,rows,cast);
  }
  function plantSector(meshes,rows,cast) {
    const parts=meshes.map(({geometry,mat})=>{
      const mesh=new T.InstancedMesh(geometry,mat,rows.length);
      mesh.castShadow=cast;
      mesh.receiveShadow=cast;
      scene.add(mesh);
      return mesh;
    });
    function plant(turns) {
      for(const [i,row] of rows.entries()) {
        const {x,y,z,yaw,size,growth=0,delay=0}=row;
        const k=size+growth*smooth(delay,delay+2.46,turns);
        const m=place(x,y,z,yaw,k);
        for(const mesh of parts) mesh.setMatrixAt(i,m);
      }
      for(const mesh of parts) mesh.instanceMatrix.needsUpdate=true;
    }
    // Compute conservative bounds once, at maturity.
    plant(5);
    for(const mesh of parts) mesh.computeBoundingSphere();
    if(rows.some(row=>row.growth)) growing.push(plant);
  }

  stand('elder',[{x:0,z:0,y:6.25,yaw:.14,size:.87}]);
  function tree(a,d,size,growth,delay) {
    const x=d*Math.cos(a),z=-d*Math.sin(a);
    return {x,y:height(x,z)-.028,z,yaw:TAU*r(),size,growth,delay};
  }
  const birches=[],beeches=[],shrubs=[];
  for(const {angle} of sites) {
    birches.push(tree(angle+.61,11.3,.96),tree(angle-.51,13.7,.75),tree(angle-.05,9.12,.113,1.35,0));
    beeches.push(tree(angle+.02,9.36,.34,4.35,.67),tree(angle+.24,9,.53,5.11,.42));
    for(let i=0;i<16;i++) shrubs.push(tree(angle+r.range(-.42,.42),r.range(8.58,11),r.range(.18,.48),r.range(1.05,2.61),r.range(.42,1.04)));
  }
  for(let i=0;i<17;i++) {
    const a=i*TAU/17;
    beeches.push(tree(a,16+r()*4,3.8+r()*3));
    shrubs.push(tree(a,4.48,.76,.95,.1));
  }
  stand('birch',birches);
  stand('beech',beeches);
  stand('dogwood',shrubs,false);
  const pines=[];
  for(let i=0;i<Q.pines;i++) {
    pines.push(tree(TAU*r(),r.range(18,45),r.range(4.5,13)));
  }
  stand('spruce',pines,false);
  return turns=>{for(const grow of growing) grow(turns);};
}

export function meadow(scene,mats,tex,Q,height,weather) {
  const r=Rand(731);
  const fern=new Geo({aFx:4});
  for(let i=0;i<9;i++) blade(fern,i%2?'frondA':'frondB',{
    yaw:i*TAU/9,L:r.range(.52,.96),W:.32,p0:r.range(1.06,1.51),
    curl:r.range(1.32,2.1),rows:4,fold:-.09,rnd:r(),twist:r.range(-.29,.29)
  });
  const grass=new Geo({color:3});
  for(let i=0;i<11;i++) {
    const a=r()*TAU,x=.15*Math.cos(a),z=.15*Math.sin(a),h=r.range(.19,.43);
    const base=grass.count;
    for(const [t,w] of [[0,-.021],[0,.021],[.63,-.014],[.63,.014],[1,0]]) {
      const f=1+t*t;
      grass.v(x*f+w*Math.sin(a),h*t,z*f-w*Math.cos(a),-x,1,-z,0,0,[.18+.82*t,.21+.79*t,.13+.87*t]);
    }
    grass.tri(base,base+1,base+2);
    grass.tri(base+2,base+1,base+3);
    grass.tri(base+2,base+3,base+4);
  }
  const blades=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const greens=new T.MeshLambertMaterial({map:tex.plants,side:T.DoubleSide,alphaTest:.31});
  for(const [geometry,mat,count] of [[grass.build(),blades,Q.grass],[fern.build(),greens,420],
    [new T.IcosahedronGeometry(1,1),mats.rock,380]]) {
    const patches=[];
    for(let i=0;i<count;i++) {
      const a=TAU*r(), d=radius+(r()<.21?-1:1)*(.87+6.6*r()**2);
      const x=d*Math.cos(a), z=d*Math.sin(a);
      const stone=mat===mats.rock;
      const k=stone?r.range(.05,.4):r.range(.47,1.5);
      patches.push({x,z,m:place(x,height(x,z)-(stone?k*.15:.026),z,r()*TAU,k,null,0,stone?k*.67:k)});
    }
    chunked(scene,geometry,mat,patches,7,{cast:mat===mats.rock});
  }
  return ()=>{
    const {x:spring,z:fall,w:snow}=weather.value;
    blades.color.setRGB(.135+spring*.11+fall*.26+snow*.33,.26+spring*.12+snow*.24,.039+snow*.47);
    greens.color.setRGB(1.1+2*fall+1.4*snow,1.08-.42*fall+.35*snow,.82-.53*fall+2.1*snow);
    greens.alphaTest=.31+snow*.61;
  };
}
