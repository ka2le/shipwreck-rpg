import {BufferGeometry,Color,DataTexture,Float32BufferAttribute,InstancedMesh,
  LinearFilter,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,PlaneGeometry,
  ShaderMaterial,Vector2} from 'three';
import {Noise,Rand,TAU,smooth,lerp} from '../../../prototypes/valley-01/util.js';

const {sin,cos,hypot,max,abs,sqrt}=Math;

function surface() {
  const pos=[],color=[],index=[];
  return {
    add(x,y,z,c) {
      pos.push(x,y,z);
      color.push(c.r,c.g,c.b);
    },
    connect(i,n) {
      const start=pos.length/3-n;
      if(!i) return;
      for(let j=0;j<n;j++) {
        const a=start+j,b=start+(j+1)%n;
        index.push(a-n,a,b,b,b-n,a-n);
      }
    },
    mesh(material) {
      const geo=new BufferGeometry();
      geo.setAttribute('position',new Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new Float32BufferAttribute(color,3));
      geo.setIndex(index);
      geo.computeVertexNormals();
      return new Mesh(geo,material);
    }
  };
}

// In the mountains a spring follows the contour across a slope, narrowing
// to an exposed seam of water wherever the ground rises or falls quickly.
export function spring(ctx,site,root) {
  const phone=ctx.quality==='phone',rng=Rand(site.seed),{n2,fbm}=Noise(site.seed);
  const centre=site.point(1.25,.67),{height:ground}=ctx;
  const {x:ox,z:oz}=centre;
  const sx=(ground(ox+.95,oz)-ground(ox-.95,oz))/1.9;
  const sz=(ground(ox,oz+.95)-ground(ox,oz-.95))/1.9;
  const level=(x,z)=>ctx.fullWorld ? centre.y+.063 :
    max(centre.y+.052+(x-ox)*sx+(z-oz)*sz,ground(x,z)+.032);
  const bank=(x,z)=>{
    const span=1.048+n2(x*1.35,z*1.35)*.117+n2(x*4.32,z*4.32)*.055;
    if(!ctx.fullWorld) return span;
    const dx=x-ox,dz=z-oz;
    const grade=abs(dx*sx+dz*sz)/max(.01,hypot(dx,dz));
    return (span+.18*n2(.76*x,1.5*z))/(1+3.85*grade);
  };
  const height=(x,z)=>{
    const r=hypot(x-ox,z-oz)-bank(x,z);
    const fade=hypot(x-site.x,z-site.z)+.24*n2(x*2,z*2)+.32*n2(x*.82,z*.82);
    const base=ground(x,z), h=.073+.044*n2(x,z)+.021*n2(x*4,z*4);
    const water=level(x,z);
    const ridge=h+.087*smooth(.37,.078,abs(r-.181))+.042*smooth(1.7,2.52,fade);
    return lerp(water,base+ridge*smooth(3.21,2.64,fade),smooth(-.02,.16,r));
  };
  const snow=surface(),pool=surface(),n=phone?52:78;
  const blue=new Color(0x9ebbd6),ivory=new Color(0xe4f0f3),slate=new Color(0x424337);
  const shallows=new Color(0x715432),deep=new Color(0x1e4751),ochre=new Color(0xab8639);
  const rings=phone?15:24;
  for(let i=0;i<=rings;i++) {
    const t=i/rings;
    for(let j=0;j<n;j++) {
      const a=TAU*j/n,u=sin(a),v=cos(a);
      let inner=1;
      for(let k=0;k<3;k++) inner=bank(ox+u*inner,oz+v*inner);
      const along=(ox-site.x)*u+(oz-site.z)*v;
      const edge=3.36+.098*sin(a*7)+.091*cos(a*13);
      const outer=sqrt(along*along+edge*edge-(ox-site.x)**2-(oz-site.z)**2)-along;
      const r=lerp(inner-.027,outer,t**1.49);
      const x=ox+u*r,z=oz+v*r;
      const h=height(x,z)-.104*smooth(.93,1,t);
      const c=blue.clone().lerp(ivory,.43+.45*n2(2*x,z*2)+rng.range(-.18,.19));
      c.lerp(slate,smooth(.33,.145,r-inner+.129*fbm(3*x,3*z)));
      snow.add(x,h,z,c);
      if(i<=10) {
        const depth=i/10,q=inner*depth;
        const x=ox+u*q,z=oz+v*q;
        const c=deep.clone().lerp(shallows,smooth(.46,.93,depth+.19*n2(x*6,z*6)));
        c.lerp(ochre,.27*smooth(.68,.92,depth)*rng());
        pool.add(x,level(x,z),z,c);
      }
    }
    snow.connect(i,n);
    if(i<=10) pool.connect(i,n);
  }
  // Broken basalt and rims of ochre moss separate water from snow.
  for(let i=0;i<(phone?47:72);i++) {
    const a=ctx.fullWorld ? rng.pick([.6,2.2,2.8,4.24,5.51])+.31*rng.gauss() : TAU*i/54;
    const radius=ctx.fullWorld ? bank(ox+sin(a),oz+cos(a)) : 1;
    const r=radius+rng.range(-.01,ctx.fullWorld ? .46 : .31),x=ox+sin(a)*r,z=oz+cos(a)*r;
    const size=rng.range(.05,.218),d=size*rng.range(.49,1.22),rise=rng.range(.36,.79);
    const tint=rng.pick([0x665c50,0x899496,0x60615b,0x6a664a]);
    const y=height(x,z)-size*.18;
    const v=phone?6:8;
    for(let k=0;k<5;k++) {
      const w=[.53,1,.91,.65,.02][k];
      for(let j=0;j<v;j++) {
        const angle=i-TAU*j/v;
        const rx=size*w*sin(angle), rz=d*w*cos(angle);
        const h=size*rise*([-.59,-.23,.51,.85,1][k]+rng.range(-.17,.09));
        const c=new Color(tint).lerp(new Color(0x818634),smooth(1,4,k)*rng()*.74);
        c.multiplyScalar(.31+.172*k+rng.range(-.09,.12));
        snow.add(x+rx+.34*h,y+h,z+rz,c);
      }
      snow.connect(k,v);
    }
  }
  const bankMesh=snow.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.86}));
  const pos=bankMesh.geometry.attributes.position;
  const uv=[];
  for(let i=0;i<pos.count;i++) uv.push(pos.getX(i)*2.1,(pos.getZ(i)+.52*pos.getY(i))*2.1);
  bankMesh.geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  const clock={value:0},fade={value:1};
  const sheet=pool.mesh(new ShaderMaterial({
    uniforms:{clock,fade,centre:{value:new Vector2(ox,oz)}},vertexColors:true,
    vertexShader:`
      varying vec3 point,pigment;
      void main() {
        point=position;
        pigment=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 point,pigment;
      uniform float clock,fade;
      uniform vec2 centre;
      void main() {
        vec2 p=point.xz;
        vec3 eye=normalize(cameraPosition-point);
        vec2 d=p-centre;
        float drips=sin(length(d+vec2(.17,.18))*85.-clock*7.5)*.49;
        float waves=sin(p.x*18.+p.y*37.+4.*sin(18.*p.y)+clock*3.1)
          +.76*cos(p.y*68.-p.x*17.+clock*2.7)+drips;
        vec3 n=normalize(vec3(.026*waves,1.,.049*waves+.014*sin(p.y*132.-clock*4.)));
        vec3 r=reflect(-eye,n);
        float edge=pow(1.-clamp(dot(n,eye),0.,1.),2.);
        vec3 sky=mix(vec3(.071,.083,.061),vec3(.69,.733,.79),smoothstep(.17,.52,r.y+.26*sin(r.z*13.)));
        vec3 reflected=mix(pigment*(.91+.14*waves),sky,.16+.55*edge);
        reflected+=vec3(.64,.42,.21)*pow(max(0.,waves*.44),9.)*.58;
        if(fade<1.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>fade) discard;
        gl_FragColor=vec4(reflected,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  root.add(sheet,bankMesh);
  const steam=vapour(root,centre,phone,fbm);
  return {height,texture(map) {
    bankMesh.material.map=bankMesh.material.bumpMap=map;
    bankMesh.material.bumpScale=.046;
    bankMesh.material.needsUpdate=true;
  },update(dt,distance,reset) {
    clock.value=reset?0:clock.value+dt;
    fade.value=smooth(42,31,distance);
    steam(clock.value,distance,ctx.player);
  }};
}

function vapour(root,centre,phone,fbm) {
  const res=96,pixels=new Uint8Array(res*res*4);
  for(let i=0;i<res*res;i++) {
    const x=(i%res)/res-.5,y=Math.floor(i/res)/res-.5;
    const cloud=fbm(4*x,4*y,5);
    const t=smooth(.49,.12,hypot(x,y)+.12*cloud);
    pixels.set([255,244,218,max(0,t*(124+152*cloud))],i*4);
  }
  const texture=new DataTexture(pixels,res,res);
  texture.magFilter=LinearFilter;
  texture.needsUpdate=true;
  const count=phone?11:21;
  const fog=new InstancedMesh(new PlaneGeometry(1,1),
    new MeshBasicMaterial({map:texture,transparent:true,opacity:.27,depthWrite:false}),count);
  fog.frustumCulled=false;
  root.add(fog);
  const puff=new Object3D(),rng=Rand(1131);
  const wisps=Array.from({length:count},()=>[rng()*TAU,rng()*.91,rng(),rng.range(.16,.29)]);
  return function update(t,distance,p) {
    fog.visible=distance<18;
    if(!fog.visible) return;
    fog.material.opacity=(phone?.35:.26)*smooth(18,9,distance);
    for(let i=0;i<count;i++) {
      const [a,r,k,speed]=wisps[i],age=(t*speed+k)%1;
      const d=(.54+age)*smooth(0,.15,age)*smooth(1,.54,age);
      puff.position.set(centre.x+cos(a)*r+age*.12,centre.y+.09+age*1.04,
        centre.z+sin(a)*r+.19*age*sin(t+a));
      puff.scale.set(d*1.16,d,1);
      puff.lookAt(p.x,p.y,p.z);
      puff.rotateZ(a+.36*t);
      puff.updateMatrix();
      fog.setMatrixAt(i,puff.matrix);
    }
    fog.instanceMatrix.needsUpdate=true;
  };
}
