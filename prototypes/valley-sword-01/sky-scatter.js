import * as T from 'three';
import { Rand, TAU } from '../valley-01/util.js';

const {sin,cos,max,sqrt}=Math;
const nowhere='gl_Position=vec4(0.,0.,2.,1.);';

// What flies up where something comes down: mist, soil, brine and splinters. Each is thrown once and then
// follows its own course in the shader, so nothing has to be moved here while it is in the air.
export function scatter(root,shared,phone) {
  const now={value:0}, gloom={value:0}, random=Rand(311);
  const uniforms={now,gloom,uNoise:shared.uNoise,uSunDir:shared.uSunDir};

  // A ring of slots. The oldest makes room for the next.
  function ring(count,shape,Kind,material) {
    const g=new T.InstancedBufferGeometry();
    g.index=shape.index;
    for(const k of Object.keys(shape.attributes)) if(k!=='uv') g.setAttribute(k,shape.attributes[k]);
    const slots=['iAt','iGo','iLook'].map(name=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
      g.setAttribute(name,a);
      return a;
    });
    const mesh=new Kind(g,material);
    mesh.frustumCulled=mesh.visible=false;
    root.add(mesh);
    let next=0, until=0;
    function clear() { next=until=g.instanceCount=0; mesh.visible=false; }
    clear();
    return {
      clear,
      add(life,...values) {
        values.forEach((v,i)=>{ slots[i].setXYZW(next,...v); slots[i].needsUpdate=true; });
        next=(next+1)%count;
        g.instanceCount=max(g.instanceCount,next || count);
        until=max(until,now.value+life);
      },
      update() { mesh.visible=now.value<until; }
    };
  }

  // iLook: size at first and at last, 0 for mist to 1 for soil, a number of its own.
  const puffs=ring(phone ? 70 : 140,new T.PlaneGeometry(),T.Mesh,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:/* glsl */`
      attribute vec4 iAt, iGo, iLook;
      uniform float now;
      varying vec4 q;
      varying vec2 look;
      void main(){
        float t=now-iAt.w, k=t/iGo.w;
        if(k<0. || k>=1.) { ${nowhere} return; }
        vec3 p=iAt.xyz+iGo.xyz*(1.-exp(-2.6*t))/2.6;
        p.y+=.42*t*(1.-.7*iLook.z);
        float a=iLook.w*6.28+t*(iLook.w-.5)*1.3;
        vec4 eye=viewMatrix*vec4(p,1.);
        eye.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*mix(iLook.x,iLook.y,1.-(1.-k)*(1.-k));
        q=vec4(position.xy*2.,k,smoothstep(.5,2.,-eye.z));
        look=iLook.zw;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:/* glsl */`
      uniform sampler2D uNoise;
      uniform float gloom;
      varying vec4 q;
      varying vec2 look;
      void main(){
        float n=.6*texture2D(uNoise,q.xy*.15+look.y*7.).r+.4*texture2D(uNoise,q.xy*.37+look.y*3.).g;
        float a=1.-smoothstep(.2,1.,length(q.xy)+.7*(n-.5));
        a*=smoothstep(0.,.05,q.z)*pow(1.-q.z,1.5)*smoothstep(.1,.6,n+.55*(1.-q.z))*mix(.46,.86,look.x)*q.w;
        vec3 c=mix(vec3(.40,.50,.54),vec3(.082,.055,.034),look.x)*(.6+.8*n)*(1.-.42*gloom);
        gl_FragColor=vec4(c,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));

  // A crown of brine. Every drop is a short streak along its own arc.
  const crown=new T.BufferGeometry(), go=[], end=[];
  for(let i=0;i<36;i++) {
    const a=random()*TAU,r=random.range(.45,3.8),v=[r*cos(a),random.range(.78,3.12),r*sin(a)];
    go.push(...v,...v);
    end.push(0,1);
  }
  crown.setAttribute('position',new T.Float32BufferAttribute(go,3)); // how fast each sets out
  crown.setAttribute('aEnd',new T.Float32BufferAttribute(end,1));
  const brine=ring(phone ? 14 : 24,crown,T.LineSegments,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:/* glsl */`
      attribute float aEnd;
      attribute vec4 iAt, iLook;
      uniform float now;
      void main(){
        float t=now-iAt.w;
        if(t<0. || t>position.y/4.9) { ${nowhere} return; }
        t+=.02*aEnd;
        gl_Position=projectionMatrix*viewMatrix*vec4(iAt.xyz+vec3(position.x*t,.1+t*(position.y-4.9*t),position.z*t)*iLook.x,1.);
      }`,
    fragmentShader:'uniform float gloom; void main(){ gl_FragColor=vec4(vec3(.74,.91,.94)*(1.-.35*gloom),.72); }'
  }));

  // iGo ends with the moment it comes to rest, iLook is size, tone, a number of its own and how long it stays.
  const wedge=new T.BoxGeometry(1,.17,.26), ends=wedge.attributes.position;
  for(let i=0;i<ends.count;i++) if(ends.getX(i)>0) ends.setXYZ(i,ends.getX(i),ends.getY(i)*.3,ends.getZ(i)*.24);
  const chips=ring(phone ? 60 : 130,wedge,T.Mesh,new T.ShaderMaterial({
    uniforms,
    vertexShader:/* glsl */`
      attribute vec4 iAt, iGo, iLook;
      uniform float now, gloom;
      uniform vec3 uSunDir;
      varying vec3 c;
      varying vec2 grain;
      vec3 turn(vec3 v,vec3 k,float a){ return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a)); }
      void main(){
        float t=now-iAt.w;
        if(t<0. || t>iLook.w) { ${nowhere} return; }
        float f=min(t,iGo.w), s=iLook.z;
        vec3 axis=normalize(vec3(sin(s*91.),cos(s*53.),sin(s*37.+1.))+.01);
        float a=s*40.+f*(9.+9.*fract(s*17.));
        vec3 p=iAt.xyz+iGo.xyz*f+turn(position,axis,a)*iLook.x*(1.-smoothstep(iLook.w-.7,iLook.w,t))*smoothstep(.3,1.1,distance(iAt.xyz+iGo.xyz*f,cameraPosition));
        p.y-=4.9*f*f;
        vec3 n=turn(normal,axis,a);
        vec3 wood=mix(vec3(.13,.066,.031),vec3(.31,.185,.095),fract(s*29.));
        grain=vec2(position.x*.17+s*7.,(position.y+position.z)*1.3+s*3.);
        vec3 skin=iLook.y<.5 ? wood : iLook.y<1.5 ? vec3(.047,.032,.02)*(.7+.6*fract(s*29.)) : mix(wood,iLook.y<2.5 ? vec3(.03,.13,.13) : vec3(.17,.028,.018),step(.5,fract(s*71.)));
        c=skin*(vec3(.95,1.1,1.2)*(.75+.35*n.y)+vec3(2.1,1.7,1.2)*max(0.,dot(n,uSunDir))*(1.-gloom));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:/* glsl */`
      uniform sampler2D uNoise;
      varying vec3 c;
      varying vec2 grain;
      void main(){
        gl_FragColor=vec4(c*(.42+1.05*texture2D(uNoise,grain).g),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));

  const all=[puffs,brine,chips];
  return {
    // tone 0 is mist and 1 is soil. They roll outward along the ground.
    puff({x,y,z},size,count,tone,force=1) {
      const turn=random()*TAU;
      for(let i=0;i<count;i++) {
        const a=turn+TAU*(i+random.range(-.3,.3))/count, r=size*random.range(.1,.45), v=size*random.range(.9,2.1)*force, life=random.range(.9,1.7)*(1+.16*size);
        puffs.add(life,[x+r*cos(a),y+size*random.range(.12,.34),z+r*sin(a),now.value],[v*cos(a),v*random.range(.15,.6),v*sin(a),life],
          [size*random.range(.45,.75),size*random.range(1.3,2.2),tone*random.range(.8,1),random()]);
      }
    },
    splash({x,y,z},size) { brine.add(.8,[x,y,z,now.value],[0,0,0,0],[size,0,0,0]); },
    // tone 0 is wood, 1 soil, 2 wood with blue paint and 3 wood with red paint. height says where they fall to.
    chips({x,y,z},count,{tone=0,force=1,size=.24,up=.4,height,push={x:0,z:0}}) {
      for(let i=0;i<count;i++) {
        const a=random()*TAU, out=random.range(.5,3.1)*force, vy=random.range(1.4,4.6)*force, vx=out*cos(a)+push.x*random.range(.4,1.2), vz=out*sin(a)+push.z*random.range(.4,1.2);
        const high=y+up*random.range(.5,1.3), guess=(vy+sqrt(vy*vy+19.6*(high-y)))/9.8, drop=high-.02-height(x+vx*guess,z+vz*guess);
        const rest=(vy+sqrt(max(0,vy*vy+19.6*drop)))/9.8, stay=random.range(5,9);
        chips.add(stay,[x+.2*cos(a),high,z+.2*sin(a),now.value],[vx,vy,vz,rest],[size*random.range(.45,1.5),tone,random(),stay]);
      }
    },
    update(clock,dark) { now.value=clock; gloom.value=dark; for(const r of all) r.update(); },
    clear() { for(const r of all) r.clear(); }
  };
}
