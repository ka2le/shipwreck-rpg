import {
  BufferGeometry,Float32BufferAttribute,Group,Mesh,ShaderMaterial,Vector2
} from 'three';
import {surface,v,dye,TAU,smooth} from '../scavenger/surfaces.js';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {AIR,createShared} from '../../../prototypes/valley-01/materials.js';

const {sin,cos,hypot,max,PI}=Math;
export const resting=1.06;

function optics(ctx) {
  const {uFogP,uFogCool,uFogWarm,uSunDir}=ctx.shared??createShared({});
  const uniforms={uFogP,uFogCool,uFogWarm,uSunDir,seconds:{value:0}};
  const water=new ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 wp;
      varying vec2 st;
      void main(){
        st=uv;
        wp=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`
      ${AIR}
      uniform float seconds;
      varying vec3 wp;
      varying vec2 st;
      void main(){
        float t=seconds, r=st.y;
        vec2 p=wp.xz;
        float a=sin(dot(p,vec2(7.,23.))+1.91*t+2.*sin(p.x*7.));
        float b=cos(dot(p,vec2(18.,-30.))-1.43*t+sin(p.y*11.));
        float wave=sin(41.*r-2.36*t+3.*b);
        vec3 N=normalize(vec3(a*.094,.96,b*.085+wave*.034));
        vec3 V=normalize(cameraPosition-wp), R=reflect(-V,N);
        float glint=pow(max(0.,dot(R,uSunDir)),118.);
        float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
        vec3 bed=mix(vec3(.018,.119,.099),vec3(.273,.167,.051),smoothstep(.59,.984,r));
        bed+=vec3(.115,.114,.048)*pow(max(0.,a*b),4.);
        bed+=smoothstep(.925,.94,r)*(1.-smoothstep(.94,.97,r))*vec3(.3,.245,.18);
        vec3 c=mix(bed,vec3(.34,.441,.48),.094+.67*fresnel)+vec3(2.,1.61,.91)*glint;
        gl_FragColor=vec4(groveAir(c,wp),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const steam=new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      varying float age;
      uniform float seconds;
      attribute vec2 life;
      void main(){
        st=uv;
        age=fract(life.x+seconds*life.y);
        vec4 mv=modelViewMatrix*vec4(position,1.);
        mv.xy+=vec2(age*.21*sin(32.*life.x+age*3.),.93*age);
        mv.xy+=(uv-.5)*vec2(.73,.65)*(.51+age);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float age;
      void main(){
        vec2 p=st-.5;
        float d=length(p+vec2(.051*sin(11.*st.y+age*6.),.028*sin(21.*st.x)));
        float w=sin(age*3.14159);
        gl_FragColor=vec4(.76,.777,.694,.187*w*(1.-smoothstep(.04,.44,d)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return {water,steam,uniforms};
}

// A single terrain-following receiver for the adult and brood. Keep soft
// contact on the water even on devices without directional shadows.
function occlusion(site,bank,count) {
  const geo=new BufferGeometry();
  geo.setAttribute('position',bank.geometry.attributes.position);
  geo.setIndex(bank.geometry.index);
  geo.setDrawRange(0,count);
  const feet=Array.from({length:4},()=>new Vector2());
  const origin=new Vector2(site.x,site.z),egg=new Vector2(),axis=new Vector2();
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{feet:{value:feet},origin:{value:origin},egg:{value:egg},axis:{value:axis}},
    vertexShader:`
      varying vec2 st;
      uniform vec2 origin;
      void main(){
        st=position.xz-origin;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(0.,.039,0.),1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform vec2 axis,feet[4],egg;
      float soft(vec2 q){
        return 1.-smoothstep(.012,.98,dot(q,q));
      }
      void main(){
        vec2 p=vec2(dot(st,vec2(axis.y,-axis.x)),dot(st,axis));
        float shade=.68*soft(p*vec2(.913,.653));
        shade=max(shade,.61*soft((p-vec2(.04,-1.23))*vec2(2.07,.931)));
        shade=max(shade,.47*soft((p-vec2(.02,1.04))*vec2(1.86,1.65)));
        for(int i=0;i<4;i++){
          vec2 offset=(p-feet[i])*vec2(2.37,2.38);
          shade=max(shade,.76*soft(offset));
        }
        shade=max(shade,.85*soft((st-egg)*3.95));
        gl_FragColor=vec4(.027,.014,.006,shade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new Mesh(geo,material);
  mesh.name='Mineral spring • contact';
  return {mesh,update({x,z,yaw},palms,eggWorld) {
    origin.set(x,z);
    axis.set(sin(yaw),cos(yaw));
    egg.set(eggWorld.x-x,eggWorld.z-z);
    for(let i=0;i<4;i++) {
      const {x,z}=palms[i].position;
      feet[i].set(x+(i<2?-.054:.054),z+.115);
    }
  }};
}

function mist(sample,r,material,n) {
  const p=[],st=[],life=[],indices=[];
  for(let i=0;i<n;i++) {
    const centre=sample(r(),r.range(.23,.82)),phase=r(),rate=r.range(.23,.48);
    for(const [u,t] of [[0,0],[1,0],[1,1],[0,1]]) {
      p.push(centre.x,centre.y,centre.z);
      st.push(u,t);
      life.push(phase,rate);
    }
    const a=4*i;
    indices.push(a,a+1,a+2,a,a+2,a+3);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new Float32BufferAttribute(st,2));
  geo.setAttribute('life',new Float32BufferAttribute(life,2));
  geo.setIndex(indices);
  const mesh=new Mesh(geo,material);
  mesh.name='Mineral spring • rising mist';
  return mesh;
}

// A shallow warm runnel follows the existing bank. Raised mineral lips
// grow along its edge. No terrain collider or new obstacle is required.
export function spring(ctx,site,map) {
  const root=new Group(),rocks=surface(),basin=surface(),egg=surface();
  const phone=ctx.quality==='phone',r=Rand(site.seed),{water,steam,uniforms}=optics(ctx);
  const c=cos(site.yaw),s=sin(site.yaw),ca=cos(resting),sa=sin(resting);
  const floor=(x,z)=>ctx.height(x,z)+.086;
  function local(x,z) {
    return v(site.x+c*x+s*z,0,site.z+c*z-s*x);
  }
  function world(x,z) {
    return local(ca*x+sa*z,ca*z-sa*x);
  }
  function pool(u,t) {
    const a=u*TAU;
    const q=t*(1+.061*sin(5*a)+.043*sin(8*a+1.3)+.02*sin(18*a));
    const p=local(-.537+1.978*cos(a)*q,-.904+1.366*sin(a)*q);
    p.y=floor(p.x,p.z)+.023;
    return p;
  }
  // Exposed rust shelf fades into soil just beyond the deposit.
  const sides=phone?57:81,steps=phone?13:18;
  rocks.grid(sides,steps,(u,t)=>{
    const a=TAU*u,q=t*(1+.038*cos(7*a)+.064*sin(4*a)+.016*cos(23*a));
    const p=local(2.94*cos(a)*q,-.218+2.55*sin(a)*q);
    const veins=.5+.5*cos(t*66+3*sin(a*7));
    p.y=floor(p.x,p.z)-.145*smooth(.84,1,t)+.008*sin(19*a)*t+.009*veins;
    const shade=.58+.43*smooth(.1,.51,t);
    const pigment=dye(0x98562d).lerp(dye(0x675339),smooth(.64,.99,t));
    return [p,pigment.multiplyScalar(shade*(.91+.26*veins))];
  },false,11,2.4);
  basin.grid(phone?51:78,phone?9:14,(u,t)=>[pool(u,t),dye(0xffffff)],false,1,1);
  rocks.grid(phone?63:94,8,(u,t)=>{
    const p=pool(u,.94+.15*t);
    const a=u*TAU,h=sin(t*PI);
    p.y+=h*(.06+.032*cos(9*a)+.021*sin(21*a))-.019;
    return [p,dye(0x9a5c2e).lerp(dye(0xffcd86),h**3)];
  },false,9,.29);
  function pebble(batch,centre,rad,paint,laid=false) {
    const phase=r()*TAU,wide=laid?1:r.range(.81,1.22),high=laid?1:r.range(.44,.82);
    const n=laid?(phone?16:24):(phone?6:9);
    batch.grid(n,laid?16:5,(u,t)=>{
      const a=TAU*u,h=sin(t*PI),k=1+.065*cos(a*3+phase)*h+.027*sin(6*a+t*7);
      const p=centre.clone().add(v(k*h*sin(a)*wide,-cos(t*PI)*high,h*k*cos(a)).multiplyScalar(rad));
      const c=dye(paint).multiplyScalar((.35+.79*smooth(.28,.78,t))*(1+.24*cos(a*3+t*11)));
      if(laid) c.lerp(dye(0xf0cd91),smooth(.69,.89,t+.086*sin(a*4)));
      return [p,c];
    },false,1,.6);
  }
  for(let i=0;i<(phone?42:66);i++){
    const p=pool(r(),r.range(1.02,1.15)),rad=r.range(.034,.122);
    const dx=p.x-site.x,dz=p.z-site.z;
    if(hypot(dx,dz)<1.17 || hypot((c*dx-s*dz)/2.94,(c*dz+s*dx+.218)/2.55)>.846) continue;
    p.y=floor(p.x,p.z);
    pebble(rocks,p,rad,r.pick([0x814021,0xc79555,0xd19352,0xc66a39,0x92755c]));
  }
  for(const [x,z,radius] of [[-.25,1.775,.125],[.41,1.643,.092],[.21,1.883,.157],
      [.083,2.088,.095],[-.117,1.985,.121],[-.36,1.537,.089],[.372,2.088,.066],[.47,1.87,.108]]) {
    const p=world(x,z);
    p.y=floor(p.x,p.z)+.017;
    pebble(rocks,p,radius,r.pick([0xf2ba62,0xd79c46,0xd29638,0xc5904f]));
  }
  pebble(egg,v(),.159,0xe29b29,true);
  const finish={map,bumpMap:map,bumpScale:.009,roughness:.534};
  const bank=rocks.build('Travertine and ochre',finish);
  const nodule=egg.build('Mineral-coated egg',{...finish,roughness:.295});
  const poolMesh=basin.build('Glassbrood • warm spring');
  poolMesh.material.dispose();
  poolMesh.material=water;
  const vapour=mist(pool,r,steam,phone?19:31);
  const contact=occlusion(site,bank,sides*steps*6);
  root.add(bank,poolMesh,vapour,nodule,contact.mesh);
  function update(time,offset,roll,d,parent,palms) {
    uniforms.seconds.value=time;
    root.visible=ctx.sight>1 || d<(phone?16:21);
    vapour.visible=d<(phone?9:15)*(ctx.sight ?? 1);
    nodule.position.copy(world(offset,1.549+roll));
    nodule.position.y=floor(nodule.position.x,nodule.position.z)+.142;
    nodule.rotation.set(roll/.159,site.yaw+resting,-offset/.159,'YXZ');
    contact.update(parent,palms,nodule.position);
    return nodule.position;
  }
  return {root,floor,update};
}
