import { Geo, TAU, Rand } from '../valley-01/util.js';
import { beetles } from '../root-door-02/beetles.js';
import { group, halo, join, material, mesh, oval, stem, V } from '../root-door-02/craft.js';

const {sin,cos,sqrt}=Math;

// A broad reflection of the clearing runs across the curved plates as the
// viewer moves. Fine pits catch the sky on one lip and darken on the other.
function lacquer(mat,noise,isWing=false) {
  mat.roughness=.29;
  mat.metalness=.29;
  mat.customProgramCacheKey=()=>isWing?'wing':'thorax';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:noise};
    shader.vertexShader='varying vec2 vCase;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vCase=uv;');
    shader.fragmentShader='varying vec2 vCase; uniform sampler2D uNoise;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 V=normalize(vViewPosition);
        vec3 sky=reflect(-V,normal)*mat3(viewMatrix);
        float edge=1.-clamp(dot(V,normal),0.,1.);
        vec2 st=vCase*vec2(${isWing?'8.26,16.75':'13.,14.'});
        vec2 pit=fract(st)-.5;
        float bead=1.-smoothstep(.059,.19,length(pit*vec2(1.47,1.)));
        float glint=smoothstep(.86,.99,cos(st.x*6.2832));
        float n=texture2D(uNoise,vCase*vec2(5.,2.)).r;
        vec3 ink=diffuseColor.rgb;
        vec3 wash=mix(vec3(.02,.24,.31),vec3(.69,.31,.06),smoothstep(.39,.89,edge));
        vec3 shell=ink*(.86+.68*n+glint*.62)+wash*(.09+.79*edge);
        float gap=smoothstep(.14,.66,sky.y+.08*sky.x);
        float stripe=sin(sky.x*8.+sky.z*4.)*.2+.53;
        float reflection=gap*(.014+.052*stripe)+.27*smoothstep(.93,.989,sky.y);
        outgoingLight=outgoingLight*.65+shell*.68+vec3(.36,.79,1.)*reflection;
        outgoingLight*=1.-bead*.62;
        outgoingLight+=vec3(.08,.14,.12)*bead*smoothstep(-.13,-.03,pit.y);
        #include <opaque_fragment>`);
  };
}

// A ribbed shield fits on the dark forehead between the antenna sockets.
function brow(head,enamel,gold) {
  const panel=new Geo(),points=[],rows=11,cols=23;
  const point=(t,u)=>{
    const a=1.09*u,b=-.22+.92*t+.18*u*u+.035*cos(u*21)*t;
    return [.211*sin(a)*cos(b),.012+.148*sin(b),.086+.17*cos(a)*cos(b)];
  };
  for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) points.push(...point(i/(rows-1),2*j/(cols-1)-1));
  panel.surface(rows,cols,points,false,(i,j)=>[j/(cols-1),i/(rows-1)],()=>[]);
  mesh(head,enamel,panel.build());
  for(const t of [.01,.962]) {
    const line=Array.from({length:19},(_,i)=>point(t,i/9-1));
    stem(head,gold,line,.005,.005,24,5);
  }
  for(const s of [-1,1]) {
    const p=point(.62,s*.33);
    oval(head,gold,...p,.012,.008,.007);
    stem(head,gold,[[.029*s,.078,.235],[.018*s,.052,.25],[.023*s,.023,.255]],.0037,.0018,9,4);
  }
}

function whiskers(head,mat) {
  const r=Rand(292);
  for(const s of [-1,1]) {
    for(let i=0;i<16;i++) {
      const t=r(),x=s*(.096+.039*t),y=-.087-.024*t,z=.225+.033*t;
      stem(head,mat,[[x,y,z],[x+.013*s,y-.014,z+.004],
        [x+s*r.range(.011,.045),y-r.range(.019,.053),z+.029]],.0024,.0002,3,3);
    }
    const a=new V(s*.13,-.05,.188);
    for(let i=0;i<3;i++) {
      oval(head,mat,a.x,a.y,a.z,.007,.006,.009);
      a.add(new V(.016*s,.006,.006));
    }
  }
}

function jewel(bug,tex) {
  bug.name='beetle';
  const head=bug.children.find(m=>m.isGroup);
  const elytra=bug.children.find(m=>m.material?.vertexColors).material;
  const enamel=bug.children.find(m=>m.material && m.material.color.equals(elytra.color) && !m.material.vertexColors).material;
  const gold=material(0xf6bc52,{roughness:.27,metalness:.51});
  const light=material(0xffcc66,{emissive:0xffa226,emissiveIntensity:2.86});
  const amber=material(0x926138,{roughness:.65});
  const mask=group(head),plate=group(bug);
  lacquer(elytra,tex.noise,true);
  lacquer(enamel,tex.noise);
  brow(mask,enamel,gold);
  whiskers(mask,amber);
  for(const s of [-1,1]) {
    const line=[];
    for(let j=0;j<16;j++) {
      const a=j/15*TAU*.389-.079;
      line.push([s*(.302*cos(a)),.384+.19*sin(a),.238]);
    }
    stem(plate,gold,line,.009,.006,21,5);
    // Inset luminous scales on the pronotum and down each wing edge.
    for(let i=0;i<6;i++) {
      const a=.22+i*.187;
      oval(plate,light,s*.3*cos(a),.39+.185*sin(a),.154,.013,.012,.014);
    }
    for(let i=0;i<7;i++) {
      const t=.129+.114*i,u=1.063+.087*sin(t*9);
      const b=cos(1.57*t**2.5)**.59;
      const x=s*(.006+b*(.318+.055*sin(t*4.22))*sin(u));
      const y=.293+b*(.249+.034*sin(t*4.2))*cos(u),z=.139-.709*t;
      oval(plate,gold,x,y,z,.021,.022,.03);
      oval(plate,light,x+.009*s,y+.008,z,.017,.017,.023);
    }
    // A dark compound eye with a crescent of smaller reflective facets.
    for(let i=0;i<7;i++) {
      const y=-.052+.012*i,x=.042*s;
      const z=.164+.073*sqrt(1-(x/.068)**2-(y/.072)**2);
      oval(mask,gold,s*.17+x,.026+y,z,.0037,.0037,.003);
    }
  }
  for(const [i,feeler] of head.children.filter(m=>m.isGroup && m!==mask).entries()) {
    const s=i===0?-1:1;
    oval(feeler,light,s*.354,.158,.268,.019,.02,.021,true);
    halo(feeler,s*.356,.159,.271,.216,0xffb03f,.87);
    const bands=group(feeler);
    for(const [x,y,z,w] of [[.019,.039,.026,.016],[.056,.118,.078,.014],[.12,.169,.131,.013],[.208,.191,.183,.011]]) {
      oval(bands,gold,s*x,y,z,w,w,w);
    }
    join(bands);
  }
  join(plate);
  join(mask);
}

export function sentries(parent,height,solids,tex) {
  const move=beetles(parent,height,solids);
  for(const bug of parent.children) jewel(bug,tex);
  return move;
}
