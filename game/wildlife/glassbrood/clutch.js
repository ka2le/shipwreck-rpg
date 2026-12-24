import {BackSide,ShaderMaterial,Group} from 'three';
import {surface,v,dye,loft,smooth,TAU} from '../scavenger/surfaces.js';
import {AIR,createShared} from '../../../prototypes/valley-01/materials.js';

// Front surface of the fluid. Keep the far interface opaque, the animal
// and its capillaries between the interfaces. No second scene render.
function membrane(ctx,map) {
  const {uFogP,uFogCool,uFogWarm,uSunDir}=ctx.shared??createShared({});
  return new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{uFogP,uFogCool,uFogWarm,uSunDir,vessels:{value:map}},
    vertexShader:`
      varying vec3 wp, n;
      varying vec2 st;
      void main() {
        vec4 p=modelMatrix*vec4(position,1.);
        wp=p.xyz;
        n=normalMatrix*normal*mat3(viewMatrix);
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      ${AIR}
      uniform sampler2D vessels;
      varying vec3 wp,n;
      varying vec2 st;
      void main(){
        vec3 V=normalize(cameraPosition-wp), N=normalize(n);
        vec3 R=reflect(-V,N);
        float rim=pow(1.-clamp(dot(N,V),0.,1.),2.66);
        float light=max(0.,dot(uSunDir,R));
        float vein=texture2D(vessels,st,-.28).r;
        float sky=smoothstep(.03,.31,R.y);
        float glint=pow(light,44.)*.63+pow(light,532.)*3.2;
        float caustic=pow(max(0.,dot(-R,uSunDir)),6.);
        float amber=1.-smoothstep(.451,.625,st.y);
        vec3 honey=vec3(.49,.139,.009)+caustic*vec3(.62,.226,.018);
        honey=mix(honey,vec3(.42,.091,.005),amber*.66);
        honey=mix(honey,vec3(.26,.032,.006),vein*.92);
        honey=mix(honey,vec3(.084,.035,.012),rim);
        honey+=sky*vec3(.15,.199,.27)*(.35+rim)+glint*vec3(1.,.96,.79);
        honey+=vec3(.41,.37,.31)*smoothstep(.88,.932,R.y);
        float alpha=min(.988,.246+rim*.84+.61*vein+glint+sky*.098+amber*.522);
        gl_FragColor=vec4(groveAir(honey,wp),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

const {sin,cos,PI}=Math;

// The tail doubles back inside the crook of the trunk. As the gills
// twitch, the tiny feet pass over the coiled tail in silhouette.
function larva(parts,origin,r,index) {
  const {enamel,phone,bone,back}=parts;
  const joint=bone('Larva '+index,origin,back);
  const a=[.17,-.13,.37][index];
  function p(x,y,z) {
    return origin.clone().add(v(x,y*cos(a)+z*sin(a),z*cos(a)-y*sin(a)).multiplyScalar(r));
  }
  const curl=loft([[.16,.33,.13],[.066,.294,.168],[-.177,.236,.202],
    [-.361,.116,.17],[-.444,-.056,.137],[-.33,-.192,.12],
    [-.117,-.238,.09],[.112,-.2,.073],[.221,-.101,.051],[.189,.002,.033],[.094,.06,.003]]);
  enamel.cord(phone?7:10,phone?16:27,t=>{
    const [z,y,w]=curl(t);
    const c=dye(0xb75616).lerp(dye(0x753119),t);
    return [p(.04*sin(7*t),y,z),r*w*(1+.056*sin(73*t)),c];
  },joint);
  enamel.oval(p(0,.333,.244),r*.203,r*.169,r*.282,dye(0xdd7426),joint,phone?10:17,phone?6:9);
  for(const s of [-1,1]) {
    enamel.oval(p(.17*s,.383,.339),r*.043,r*.039,r*.048,dye(0x240e08),joint,8,5);
    for(const [z,y] of [[-.011,.283],[-.351,-.004]]) {
      const knee=p(s*.245,y-.168,z+.047);
      enamel.cord(5,6,t=>{
        const q=t<.5?p(s*.086,y,z).lerp(knee,t*2)
          :knee.clone().lerp(p(.254*s,y-.216,z+.237),2*t-1);
        return [q,r*(.064-.043*t),dye(0xc15f1b)];
      },joint);
    }
  }
  return joint;
}

export function clutch(parts,ctx,map) {
  const {hide,back,phone,far}=parts;
  const cluster=new Group(),shell=surface(),fluid=surface(),young=[];
  for(const [i,[z,y,r,tilt]] of [[-.565,.809,.246,-.26],[-.032,.883,.296,0],[.467,.823,.239,.21]].entries()){
    const origin=v(.012*sin(i*3),y,z);
    const rim=loft([[1.28,-.48],[1.23,-.196],[1.144,-.027],[1.095,.099],
      [1.046,.155],[1.019,.133],[.977,.177],[.919,.108],[.879,-.26]]);
    hide.grid(far?10:phone?20:36,far?4:phone?9:14,(u,t)=>{
      const a=u*TAU,[w,h]=rim(t),wrinkle=.024*sin(9*a+3*t)+.029*cos(14*a);
      const x=sin(a)*w,b=cos(a)*w;
      const p=origin.clone().add(v(x,h-tilt*b-.187*x*x+wrinkle,b).multiplyScalar(r));
      const c=dye(0x384043).lerp(dye(0x734227),smooth(.64,.99,t));
      const colour=.73+.21*sin(12*t)+.2*sin(22*t)+wrinkle*4;
      return [p,c.multiplyScalar(colour),back];
    },false,1.67,.33);
    if(far){
      hide.oval(origin,r,r*.995,r,dye(0xff9b1d),back,12,8);
      continue;
    }
    const globe=(u,t)=>{
      const a=TAU*u+i*1.41,angle=t*PI,b=sin(angle);
      const p=origin.clone().add(v(sin(a)*b,-cos(angle),cos(a)*b).multiplyScalar(r));
      const c=dye(0x893207).lerp(dye(0xffac29),smooth(.247,.79,t));
      c.multiplyScalar(.94+.26*sin(a*3+9*t)+.09*sin(a*15+12*t));
      return [p,c];
    };
    for(const layer of [shell,fluid]) layer.grid(phone?17:24,phone?11:16,globe,false,1,1);
    // The yolk lines the dark socket. Stop it short of the curled tail.
    parts.enamel.grid(phone?14:22,6,(u,t)=>{
      const a=u*TAU,w=.955*(1-t);
      const p=origin.clone().add(v(w*sin(a),-.395+.235*w*w,w*cos(a)).multiplyScalar(r));
      const c=dye(0x9d4511).lerp(dye(0xffab2c),smooth(.01,.65,t));
      return [p,c,back];
    },false,1,1);
    young.push(larva(parts,origin,r,i));
    for(let j=0;j<(phone?6:14);j++){
      const a=j*2.39,b=.35+.44*parts.r(),rad=r*parts.r.range(.012,.029);
      const p=origin.clone().add(v(sin(a)*b,parts.r.range(.24,.57),cos(a)*b).multiplyScalar(r));
      parts.enamel.oval(p,rad,rad,rad,dye(0xffd871),back,5,3);
    }
  }
  if(!far) {
    const interior=fluid.build('Amniotic fluid',{side:BackSide,roughness:.34,emissive:0x873903});
    const outer=shell.build('Glassbrood • Vasculature');
    outer.material.dispose();
    outer.material=membrane(ctx,map);
    outer.renderOrder=3;
    cluster.add(interior,outer);
    cluster.position.copy(parts.bind[back]).negate();
    parts.bones[back].add(cluster);
  }
  return {cluster,young};
}
