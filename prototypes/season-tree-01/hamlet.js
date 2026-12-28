import * as T from 'three';
import {Rand, smooth} from '../valley-01/util.js';

// The three façades face the player a little before each bend. A sapling
// and several shrubs share the doorstep so they can grow through the ruins.
export const sites = [
  {angle:.86, size:1, tiles:0xb8522b, delay:0},
  {angle:2.99, size:.81, tiles:0x546672, delay:.08},
  {angle:4.83, size:1.04, tiles:0x894327, delay:.18}
];

export function hamlet(scene,tex,weather) {
  const box=new T.BoxGeometry();
  const mat=new T.MeshLambertMaterial();
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{grain:{value:tex.bark},weather});
    shader.vertexShader='varying vec3 plank; varying float up;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      plank=(instanceMatrix*vec4(position,1.)).xyz;
      up=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal).y;
    `);
    shader.fragmentShader='varying vec3 plank; varying float up; uniform sampler2D grain; uniform vec4 weather;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 uv=plank.xy+plank.zy*vec2(.75,.16);
      float streak=texture2D(grain,uv*vec2(.73,.38)).r;
      diffuseColor.rgb*=.57+streak;
      float snow=smoothstep(.35,.68,up+streak*.32)*weather.w;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.78,.85)*(.8+.3*streak),snow);
    `);
  };

  const r=Rand(726), timber=0x613a28, plaster=0xe6bb83, stone=0x8c8173;
  const hinges=[];
  for(const {angle,size,tiles,delay} of sites) {
    const home=new T.Group();
    home.position.set(12.6*Math.cos(angle),0,-12.6*Math.sin(angle));
    home.rotation.y=angle-1.11;
    home.scale.setScalar(size);
    scene.add(home);

    const plank=new T.Object3D();
    let pieces=[];
    function board(x,y,z,w,h,d,color,roll=0,light=1) {
      plank.position.set(x,y,z);
      plank.scale.set(w,h,d);
      plank.rotation.z=roll;
      plank.updateMatrix();
      pieces.push([plank.matrix.clone(),new T.Color(color).multiplyScalar(light*r.range(.78,1.14))]);
    }
    function join(x,y,z,start,end,tip) {
      const wall=new T.InstancedMesh(box,mat,pieces.length);
      pieces.forEach(([m,c],i)=>{wall.setMatrixAt(i,m);wall.setColorAt(i,c);});
      wall.position.set(x,y,z);
      wall.castShadow=wall.receiveShadow=true;
      home.add(wall);
      pieces=[];
      hinges.push(turns=>{
        const age=turns-delay;
        tip(wall,smooth(start,end,age));
        wall.position.y-=smooth(2.12,3,age)*1.24;
      });
    }
    // Rubble and two dry stone courses survive the beams.
    for(let i=0;i<2;i++) for(let j=0;j<7;j++) {
      board((j-3)*.65,.035+i*.2,2,.63,.194,.44,stone,r.range(-.035,.035));
    }
    join(0,0,0,1.75,2.95,(wall,t)=>{ wall.rotation.z=.09*t; wall.position.y=-.12*t; });

    for(const side of [-1,1]) {
      // The gable, windows and studs fall together about the foundation.
      board(0,1.46,0,4.35,2.55,.18,plaster);
      for(let j=0;j<12;j++) board(0,2.81+j*.18,0,(12-j)*.365,.179,.17,plaster);
      for(const x of [-2.16,-.54,.54,2.16]) board(x,1.44,.115,.16,2.83,.19,timber);
      for(const y of [.35,2.67]) board(0,y,.12,4.5,.19,.2,timber);
      board(0,3.8,.12,.19,2.23,.2,timber);
      for(let j=-2;j<=2;j++) board(j*.18,1.24,.15,.176,1.95,.11,0x743c26);
      for(const y of [.58,1.94,2.23]) board(0,y,.21,1,.11,.08,timber);
      board(.29,1.08,.27,.12,.12,.12,0xffbb39);
      for(const sign of [-1,1]) {
        const x=sign*1.35;
        board(sign*1.04,3.74,.12,.14,3.1,.19,timber,sign*.77);
        board(sign*.63,3.12,.13,.13,1.59,.2,timber,-sign*.92);
        board(x,1.54,.14,1.09,1.21,.17,timber);
        board(x,1.54,.237,.9,1.05,.036,0xffb345,0,3.4);
        board(x,1.54,.26,.055,1.11,.05,timber);
        board(x,1.54,.26,.91,.06,.05,timber);
        board(x,.91,.21,1.25,.1,.36,timber);
      }
      join(0,0,2*side,.7+side*.19,1.73+side*.16,(g,t)=>{
        g.rotation.set(-side*1.48*t,side*.12*t,side*.13*t);
        g.position.y=.12*t;
      });
      // The log sides splay outward. Each slope slides down separately.
      for(let j=0;j<12;j++) board(0,.1+.227*j,0,.24,.22,4,timber,0,1.62);
      join(2.08*side,0,0,.45,1.48,(g,t)=>{
        g.rotation.z=-side*t*1.46;
        g.position.y=.06*t;
      });
      board(side*1.28,-1.28,0,3.74,.18,5.4,timber,-side*.785);
      for(let i=0;i<13;i++) for(let j=0;j<14;j++) {
        const d=.025+i*.21;
        board(side*d,-d+.17,(j-6.5)*.394+.08*(i%2),.34,.1,.39,tiles,-side*.73);
      }
      join(0,4.92,0,.35+side*.13,1.55+side*.13,(g,t)=>{
        g.position.set(side*t*1.34,4.92-4.49*t,-side*.7*t);
        g.rotation.set(side*t*.13,side*t*.21,side*t*.78);
      });

      // Low split rails mark the garden edge.
      for(const x of [1.65,3,4.4]) board(side*x,.48,0,.14,1.15,.14,timber,r.range(-.05,.05));
      for(const y of [.34,.78]) board(side*3,y,0,3,.105,.1,0x855536);
      join(0,0,3.28,.14,1.3,(g,t)=>{
        g.rotation.x=-1.52*t;
        g.position.y=.06*t;
      });
    }
    for(let j=0;j<23;j++) board(0,j*.239,0,.64,.232,.65,stone);
    board(0,5.48,0,.78,.17,.8,0x594d41);
    join(1.48,0,-.52,1.31,2.5,(g,t)=>{
      g.rotation.z=-1.56*t;
      g.position.y=.26*t;
    });
  }
  return turns=>{
    const age=smooth(.15,1.81,turns);
    mat.color.setRGB(1-.8*age,1-.69*age,1-.77*age);
    for(const fall of hinges) fall(turns);
  };
}
