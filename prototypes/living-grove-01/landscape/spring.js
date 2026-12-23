import * as THREE from 'three';
import { Rand, lerp, TAU, Geo, place } from '../../valley-01/util.js';
import { AIR } from '../../valley-01/materials.js';
import { waterY } from './terrain.js';

// A broken basalt escarpment collects the rain above the pool. Keep the two
// tallest stacks to the right of the peaks seen through the original trees.
export function escarpment({terrain,root,mats,seed,Q},{put,stone,plant}) {
  const R=Rand(seed*19+3), g=new Geo({aLayer:2});
  const rock=(x,z,rx,rz,top,base=terrain.height(x,z)-1.4)=>{
    if(top<=base) return;
    const spin=R()*TAU, count=17, outline=[];
    for(let i=0;i<count;i++) {
      const a=i/count*TAU+spin, r=R.range(.8,1.18)+.14*Math.sin(a*4+spin);
      outline.push([Math.cos(a)*r,-Math.sin(a)*r,R.range(-.17,.17)]);
    }
    // Exposed strata fracture at different depths. The lower beds jut out
    // into the water, leaving moss and small ferns in each joint.
    const fall=x===16 && z===-50.5, drop=top-base, beds=Math.ceil(drop/1.37);
    const slant=fall?.035:R.range(.13,.5);
    const lip=[[.72,0,.26],[1,.17,.67],[1.06,.4,.75],[.98,.81,.92],[.88,.97,1],[.56,1,1],[.001,1.02,1]];
    for(let i=0;i<beds;i++) {
      const P=[], q=(i+1)/beds, btop=lerp(base,top,q);
      const reach=(1.34-.50*q)*R.range(.93,1.22);
      const lift=R.range(-.13,.14), tone=R.range(.54,1.52);
      for(const [w,t] of lip) for(const [dx,dz,b] of outline) {
        const wobble=R.gauss()*.092;
        const s=w*reach*(1+wobble);
        const sy=btop+drop/beds*(t-1)*1.25+slant*w*(dx+dz*.46)+b*w*.72+lift;
        P.push(x+rx*dx*s+(1-q)*.38,sy,z+rz*dz*s+(1-q)*.69);
      }
      g.surface(lip.length,count,P,true,()=>[0,0],j=>[[lip[j][2],tone]]);
      if(fall || btop<waterY-.05)continue;
      for(let f=0;f<3;f++) {
        const j=Math.floor(R()*count), at=(4*count+j)*3;
        const px=P[at],py=P[at+1]-.08,pz=P[at+2];
        const size=R.range(.71,1.74);
        put('limb-ferns',place(px,py,pz,R()*TAU,size));
        if(f===0) put('hanging',place(px,py+.065,pz,R()*TAU,size*1.35,null,0,size*1.06));
        if(f===2) put('weeping-sprays',place(px,py+.07,pz,R()*TAU,size));
        for(let v=0;v<4;v++) put('moss-cushions',place(px+R.gauss()*.14,py+.083,pz+R.gauss()*.13,R()*TAU,R.range(1.17,2.52)));
      }
    }
    if(top-terrain.height(x,z)>.46) terrain.solid(x,z,Math.min(rx,rz)*.94);
  };
  for(const [x,z,r,d,h] of [
    [16,-50.5,2.1,1.25,5.55], [13.15,-50.6,1.74,2.1,6.83], [19.25,-49.4,1.86,1.92,7.4],
    [13.46,-48.9,1.13,1.16,4.52], [18.38,-48.8,.82,1.36,3.8], [12.13,-48.67,.88,1.21,2.8],
    [20.9,-46,1.89,2.35,5.33], [21.72,-43,1.96,1.7,3.8], [11.36,-51.8,1.04,1.4,2.12],
    [15.74,-52,1.37,1.54,5.46], [20.19,-40.3,1.33,1.04,1.81],
    [17.71,-48,.71,.83,1.62], [14.13,-48,.68,.67,2.24],
  ]) rock(x,z,r,d,waterY+h,waterY-1.6);
  for(let i=0;i<11;i++) {
    const x=R.range(10.6,23), z=R.range(-56,-52);
    rock(x,z,R.range(1.42,3.1),R.range(.92,1.94),waterY+R.range(2.6,8.4));
  }
  for(const [x,z,r,h] of [
    [-18.8,-52.7,2.13,2.5],[-20.5,-56,1.48,3.6],[-21.5,-58.1,2.2,5.2],
    [-22,-63.7,2.44,4.6],[-19.8,-65.7,1.44,2.35],[-16.4,-67.3,1.39,1.16],
    [-14.6,-68.5,1.09,.75],[-13.65,-53.8,1.17,.82],[-15.72,-54.4,.95,1.14],
    [-9,-64.7,.76,.53],[-8,-65.8,1.13,.77],[-7.24,-64.5,.84,.72],
  ]) rock(x,z,r,r*.91,terrain.height(x,z)+h);
  const basalt=mats.rock.clone();
  basalt.customProgramCacheKey=()=> 'living-grove-basalt';
  basalt.onBeforeCompile=shader=>{
    mats.rock.onBeforeCompile(shader);
    shader.vertexShader='attribute vec2 aLayer; varying vec2 vLayer;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vLayer=aLayer;');
    shader.fragmentShader='varying vec2 vLayer;\n'+shader.fragmentShader
      .replace('diffuseColor.rgb = mix(cR, cM, mw);',`
        float stain = smoothstep(.44,.8,bz.g+bm.a*.48-(1.-vLayer.x)*.84);
        cR *= mix(vec3(.75,.84,1.),vec3(1.,.85,.68),bz.b) * vLayer.y;
        diffuseColor.rgb=mix(cR,cM,max(mw,stain*.64))*vLayer.x;`);
  };
  const ledges=new THREE.Mesh(g.build(),basalt);
  ledges.name='split-basalt'; ledges.castShadow=ledges.receiveShadow=true; root.add(ledges);

  // Several talus fans, each shedding smaller fragments downslope.
  for(const [x,z,spread] of [
    [-7,-23,2.1],[7.54,-23.7,1.43],[12,-34,3.2],[-8,-30.7,2.81],
    [-2.64,-40,2.4],[-14,-45,3.1],[11.68,-48,2.34],[-2.8,-48,1.87],
    [9.44,-56,4.2],[-16.77,-50.23,1.69],[-6.3,-60.4,2],[-11.3,-68.65,2.8],
    [-15.5,-65.6,1.8],[-17.85,-61.1,2.24],[-.04,-69.3,3.95],
  ]) {
    for(let j=0;j<(Q.name==='phone'?9:17);j++) {
      const a=x+R.gauss()*spread, b=z+R.gauss()*spread;
      const r=.079+R()**2*(1.74-j*.077);
      if(terrain.gap(a,b)<r*1.12 || terrain.pathDist(a,b)<.83+r || b>-20.7) continue;
      stone(a,b,r,r*R.range(.47,1.04),r*R.range(.86,1.12),R()*TAU);
    }
  }
  // The water is shin-deep by the snails. Roots and reeds prefer the margin.
  for(let i=0;i<170;i++){
    const a=R()*TAU, q=R.range(.80,1.23);
    const x=15.6+7.6*q*Math.sin(a), z=-43.1+5.8*q*Math.cos(a);
    if(terrain.gap(x,z)<.62 || terrain.pathDist(x,z)<1.02) continue;
    const y=terrain.height(x,z), r=R.range(.09,.64);
    if(i%3===0 && terrain.normal(x,z).y>.86) stone(x,z,r,r*R.range(.36,.86),r*.92,a,y-.075);
    if(y>=waterY-.04 && y<waterY+.83) {
      plant('silverwort',x,z,R.range(.8,1.46),.28,.6);
      for(let j=0;j<4;j++) plant('grass',x+R.gauss()*.23,z+R.gauss()*.23,1.42,.19,.3);
    }
  }
  // Boulder toes hide the split where the bank meets the high forest.
  for(const [x,z,r,h] of [
    [12.73,-47,1.1,.55],[14.5,-47.6,1.1,.72],[16.91,-47.1,.76,.58],
    [18.4,-46.54,1.72,1.4],[19.71,-44.3,1.35,.67],[20.26,-42,2.13,1.81],
    [19.9,-40.3,1.46,1.32],[19.4,-38.9,1.53,1.16],[18.6,-38,1.15,.84],
    [15.9,-37,1.23,.87],[14.8,-37,.71,.64],[18.3,-36,1.22,.84]
  ]) {
    stone(x,z,r,h,r,R()*TAU,Math.max(terrain.height(x,z)-.31,waterY-.09));
    for(let j=0;j<13;j++) {
      const a=R()*TAU,s=r*R.range(.52,.92);
      const px=x+s*Math.cos(a),pz=z+s*Math.sin(a);
      put('fern',place(px,waterY+h*(1-s/r)*.83,pz,a,R.range(.6,1.15)));
    }
  }
  for(let i=0;i<122;i++) {
    const x=R.range(14.5,25),z=R.range(-44,-34);
    if(terrain.pond(x,z)<1.02)continue;
    const y=terrain.height(x,z);
    put('shrub',place(x,y-.22,z,R()*TAU,R.range(1.26,2.37)));
    put('fern-far',place(x-.53,terrain.height(x-.53,z)-.06,z,R()*TAU,R.range(1,1.64)));
  }
  for(const [x,z,r,h] of [[19.94,-42.9,1.24,2.38],[20.26,-44.27,1.04,3.55],[19.25,-46.5,1.23,2.94]]) {
    stone(x,z,r,h,1.42*r,.36,waterY-.06);
    for(let i=0;i<24;i++) {
      const a=i/24*TAU, px=x+.71*r*Math.cos(a),pz=z+.71*r*Math.sin(a);
      put('hanging',place(px,waterY+h*.84,pz,R()*TAU,1.35,null,0,R.range(.65,1.5)));
      put('fern',place(px,waterY+h*.83,pz,R()*TAU,R.range(.55,1.04)));
    }
  }
}

export function fallingWater({root,terrain,shared,seed}) {
  const R=Rand(seed*19+17);
  const uniforms=Object.fromEntries(['uTime','uNoise','uSunDir','uFogCool','uFogWarm','uFogP'].map(k=>[k,shared[k]]));
  function water(geometry,name,body) {
    const material=new THREE.ShaderMaterial({
      uniforms,side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
      vertexShader:`
        varying vec3 vP; varying vec2 vU;
        void main(){vP=position;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader:`
        varying vec3 vP; varying vec2 vU; uniform sampler2D uNoise; uniform float uTime;
        ${AIR}
        void main(){
          ${body}
          gl_FragColor=vec4(groveAir(c,vP),clamp(opacity,0.,1.));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const m=new THREE.Mesh(geometry,material);
    m.name=name; m.renderOrder=name==='brook'?7:8; root.add(m);
  }
  const pos=[], data=[], index=[], width=66, rows=54;
  for(let j=0;j<=rows;j++) for(let i=0;i<=width;i++) {
    const x=7+i*.26,z=-50+j*.26,k=j*(width+1)+i;
    pos.push(x,waterY,z);
    data.push(waterY-terrain.height(x,z),terrain.pond(x,z));
    if(i && j) index.push(k-width-2,k-1,k-width-1,k-1,k,k-width-1);
  }
  const bed=new THREE.BufferGeometry();
  bed.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  bed.setAttribute('uv',new THREE.Float32BufferAttribute(data,2)); bed.setIndex(index);
  water(bed,'brook',`
    if(vU.y>1.045) discard;
    vec2 p=vP.xz;
    float t=uTime;
    vec2 n=texture2D(uNoise,p*.49+vec2(t*.012,-t*.023)).rg-.5;
    n+=texture2D(uNoise,p*vec2(.17,.91)+vec2(-.017*t,.026*t)).br-.5;
    float grain=texture2D(uNoise,p*vec2(.91,2.52)+n*.06+vec2(.032*t,-.067*t)).a;
    vec2 d=p-vec2(16.03,-46.92);
    float r=length(d)+.21*n.x;
    float ripple=sin(12.*r-6.4*t+n.y*6.+grain);
    vec3 N=normalize(vec3(n.x*.25,1.,n.y*.23+(grain-.5)*.11)+vec3(d.x,.0,d.y)*(.073*ripple*exp(-r*.51)));
    vec3 V=normalize(cameraPosition-vP);
    float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
    vec3 ray=reflect(-V,N);
    float sky=smoothstep(.44,.77,ray.y+n.y*.49);
    vec3 reflection=mix(vec3(.013,.029,.022),vec3(.17,.31,.38),sky);
    float cascade=smoothstep(.956,.99,dot(normalize(vec3(-d.x,0.,-d.y)),normalize(vec3(ray.x,.001,ray.z))));
    reflection=mix(reflection,vec3(.38,.57,.60),cascade*max(.0,.47+n.x*.56));
    vec3 c=mix(vec3(.009,.058,.062),reflection,.23+fresnel*.68);
    c+=vec3(1.,.86,.73)*pow(max(dot(ray,uSunDir),0.),175.);
    c+=vec3(.24,.34,.39)*smoothstep(.63,.91,grain+.24*n.x+.097*ripple)*(.14+fresnel);
    float foam=(1.-smoothstep(.33,1.93,length(d*vec2(.67,1.32))+n.x*.98))
      *smoothstep(.16,.76,.83*grain+n.y*.39+.074*ripple);
    foam+=(1.-smoothstep(.009,.071,vU.x))*smoothstep(.61,.82,grain+n.x*.32)*.37;
    c=mix(c,vec3(.58,.73,.75),foam);
    float opacity=clamp(.12+vU.x*2.7+.35*fresnel+foam,.14,.95);
  `);
  const curtains=new Geo();
  for(let k=0;k<11;k++) {
    const x=lerp(14.86,17.26,k/10), dz=R.range(-.22,.19);
    const z=-50.05+dz, h=5.63+R.range(-.052,.032), w=R.range(.14,.41), shiftZ=R.range(2.51,3.54);
    const base=curtains.count;
    for(let i=0;i<=24;i++) {
      const t=i/24, height=waterY+h-5.8*t*t;
      for(const s of [-1,1]) {
        const shift=s*w*(1-.33*t+.78*t*t*t);
        curtains.v(x+shift+.19*Math.sin(5*t+k),height,z+shiftZ*t+.1*Math.sin(k*17.)*t,0,0,1,(s+1)*.5,t+k*2);
      }
      if(i) {
        const b=base+i*2;
        curtains.tri(b-2,b-1,b); curtains.tri(b,b+1,b-1);
      }
    }
  }
  water(curtains.build(),'cascade',`
    vec2 st=vec2(vU.x*.34+floor(vU.y*.5)*.49,vU.y-uTime*.63);
    float n=texture2D(uNoise,st*vec2(1.4,2.1)).r;
    float f=texture2D(uNoise,st*vec2(7.5,3.8)+.046*uTime).b;
    float drop=mod(vU.y,2.);
    float edge=1.-abs(2.*vU.x-1.);
    float threads=smoothstep(.28,.84,n*.64+f*.42);
    vec3 c=mix(vec3(.069,.17,.21),vec3(.81,1.,1.06),.6*threads+.32*drop);
    float mist=texture2D(uNoise,vec2(vP.x*.41,vP.y*.46+uTime*2.5)).a;
    float opacity=smoothstep(.04,.5,edge+(f-.5)*.68)*(.19+.57*threads+.2*drop*mist);
  `);
  const spray=new THREE.BufferGeometry(), seeds=[];
  for(let i=0;i<470;i++) seeds.push(R.range(-1.3,1.3),R(),R());
  spray.setAttribute('position',new THREE.Float32BufferAttribute(seeds,3));
  const spindrift=new THREE.Points(spray,new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float uTime; varying float intensity;
      void main(){
        float life=fract(position.y+uTime*(.91+.56*position.z));
        float dir=position.y*62.;
        vec3 p=vec3(16.+position.x+.32*cos(dir)*life,${waterY}+.04,-47.+.35*sin(dir)+.68*life);
        p.y+=4.*life*(1.-life)*(.14+.53*position.z);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((position.z>.68?13.:168.)*life/-mv.z,1.,42.);
        intensity=sin(life*3.14159)*(position.z>.68?.52:.059);
      }`,
    fragmentShader:`
      varying float intensity;
      void main(){
        float falloff=max(0.,1.-length(gl_PointCoord-.5)*2.);
        gl_FragColor=vec4(.88,.96,1.,intensity*falloff*falloff);
      }`,
  }));
  spindrift.name='water-spray'; spindrift.frustumCulled=false; spindrift.renderOrder=9;
  root.add(spindrift);
}
