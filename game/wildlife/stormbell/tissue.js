import * as T from 'three';
import {Rand, TAU, clamp, smooth, curve, Geo} from '../../../prototypes/valley-01/util.js';
import {AIR, createShared} from '../../../prototypes/valley-01/materials.js';

// Two kinds of branching. Rounded vessels rising from the skirt in red,
// straight stress fractures in green. The other channels hold pore noise.
// Every bell is drawn from the same sheet, which takes a while to paint.
const sheets=new Map();
function tissueMap(phone) {
  if(!sheets.has(phone)) sheets.set(phone,paint(phone));
  return sheets.get(phone);
}
function paint(phone) {
  const size=phone ? 512 : 1024, r=Rand(125);
  const bytes=new Uint8Array(size*size*4);
  for (let i=2;i<bytes.length;i+=4) {
    bytes[i]=255*r();
    bytes[i+1]=255*r();
  }
  function line(channel,x,y,tx,ty,weight) {
    const n=Math.ceil(Math.hypot(tx-x,ty-y)*size);
    const radius=weight*size/1024, reach=Math.ceil(radius);
    for(let i=0; i<n; i++) {
      const px=(x+(tx-x)*i/n)*size, py=(y+(ty-y)*i/n)*size;
      for(let j=Math.floor(py)-reach;j<=py+reach+1;j++) {
        if(j<0||j>=size) continue;
        for(let k=Math.floor(px)-reach;k<=px+reach+1;k++) {
          const index=4*(j*size+((k+size)%size))+channel;
          const d=Math.sqrt((px-k)**2+(py-j)**2);
          bytes[index]=Math.max(bytes[index],255*clamp(radius+.53-d,0,1));
        }
      }
    }
  }
  function branch(ch,x,y,a,span,w,depth) {
    const count=ch?13:15;
    for(let j=0;j<count;j++) {
      const t=j/count;
      a+=r.gauss()*(ch?.29:.24);
      if(!ch) a*=.96;
      const tx=x+Math.sin(a)*span/count*(ch?1:.27);
      const ty=y-Math.cos(a)*span/count;
      if(depth && (j===2||j===5||(!ch && j===10))) {
        branch(ch,x,y,a+r.sign()*r.range(.46,1.42),span*r.range(.31,.59),w*.61,depth-1);
      }
      line(ch,x,y,tx,ty,w*(1-.79*t));
      x=tx; y=ty;
    }
  }
  for(let i=0;i<10;i++) for(const side of [-1,1]) {
    branch(0,i/10,.859,side*r.range(.2,.7),r.range(.41,.78),1.85,3);
  }
  for(let i=0;i<15;i++) branch(1,r(),r(),r()*TAU,r.range(.22,.62),1.04,2);
  const map=new T.DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function optics(ctx) {
  const {uFogP,uFogCool,uFogWarm,uSunDir}=ctx.shared??createShared({});
  const texture=tissueMap(ctx.quality==='phone');
  const uniforms={uFogP,uFogCool,uFogWarm,uSunDir,uMap:{value:texture},
    uCharge:{value:0},uLife:{value:1},uPulse:{value:0},uFade:{value:1},
    uCore:{value:new T.Vector3()}};
  return {uniforms, dispose:()=>texture.dispose()};
}

// Optical depth is painted into the membrane itself. A separate colour
// pass for transmission of the whole valley would cost another scene draw.
export function skin(uniforms,fragment,options={}) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 vWorld, vNormalW; varying vec2 vUV;
      void main(){
        vUV=uv;
        vNormalW=normalMatrix*normal*mat3(viewMatrix);
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,
    fragmentShader:`
      ${AIR}
      uniform sampler2D uMap;
      uniform float uCharge,uLife,uPulse,uFade;
      uniform vec3 uCore;
      varying vec3 vWorld,vNormalW; varying vec2 vUV;
      vec2 grain(vec2 p){return texture2D(uMap,p).ba-.5;}
      void main(){
        vec3 view=normalize(cameraPosition-vWorld);
        vec3 N=normalize(vNormalW);
        float alpha=1.;
        vec3 colour;
        ${fragment}
        gl_FragColor=vec4(groveAir(colour,vWorld),alpha*uFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, ...options
  });
}

const membrane=/* glsl */`
  vec2 grain1=grain(vUV*vec2(.51,.21)), grain2=grain(vUV*vec2(.071,.018));
  float vein=min(1.,texture2D(uMap,vUV,-.39).r*1.16);
  float hem=smoothstep(.968,.998,vUV.y);
  float flute=sin(62.832*vUV.x + .8*sin(vUV.y*14.));
  N=normalize(N+vec3(grain1.x,grain2*.9)*.113+vec3(grain2*.08,.0));
  float grazing=pow(max(0.,1.-abs(dot(N,view))),2.);
  float light=dot(N,uSunDir)*.5+.5;
  float sun=max(0.,dot(reflect(-view,N),uSunDir));
  vec3 ray=uCore-vWorld;
  float core=length(ray-dot(ray,view)*view);
  vec2 petal=(vUV-vec2(.50,.456))*vec2(3.2,1.);
  vec2 left=(vUV-vec2(.636,.65))*vec2(4.,1.);
  vec2 right=(vUV-vec2(.358,.61))*vec2(4.,1.);
  float lamp=min(length(petal),min(length(left),length(right)));
  float warmth=exp(-20.*lamp)*uLife;
  float glow=exp(-9.65*core)*uLife*(3.52+uPulse*.66+uCharge*1.85);
  float stain=.59+.53*light+.26*grain2.x+.16*grain1.y+.12*flute;
  colour=mix(vec3(.26,.177,.343),vec3(.118,.069,.19),smoothstep(.42,.91,vUV.y))*stain;
  colour+=vec3(.044,.54,1.22)*glow + vec3(.05,.13,.34)*pow(glow,.8)*.41;
  colour=mix(colour,vec3(.057,.014,.096),.89*vein);
  colour+=vec3(.086,.36,1.)*uCharge*(.26+vein);
  colour+=mix(vec3(.35,.38,.68),vec3(1.,.61,.39),light)*(.21*hem+.08*grazing);
  colour+=vec3(.22,.2,.28)*grazing*(.58+light)+.07*smoothstep(.88,.965,vUV.y);
  colour+=vec3(1.,.79,.58)*(pow(sun,230.)*2.7+pow(sun,28.)*.46);
  float capsule=1.-smoothstep(.039,.057,lamp);
  colour*=1.-.49*capsule;
  colour+=vec3(1.,.35,.032)*(warmth*1.83+3.1*pow(warmth,3.8));
  colour+=vec3(1.,.84,.22)*smoothstep(.68,.95,warmth)*2.;
  colour+=vec3(.21,.22,.33)*smoothstep(.415,.5,grain1.x)*(.41+grazing);
  alpha=gl_FrontFacing?.63:.26;
  alpha=min(.99,alpha+.22*grazing+.24*vein+.3*hem+warmth+.18*glow+.21*sun*sun);
`;

export function canopy(uniforms,quality) {
  const small=quality==='phone';
  const rows=small?20:31, cols=small?120:200;
  const radius=curve([[0,0],[.21,.286],[.42,.527],[.63,.676],[.81,.722],[.94,.827],[1,.838]]);
  const height=curve([[0,.465],[.21,.426],[.42,.323],[.63,.149],[.81,-.056],[.94,-.106],[1,-.169]]);
  const geo=new Geo(), p=[];
  for(let i=0;i<=rows;i++) for(let j=0;j<cols;j++) {
    const u=j/cols,t=i/rows,a=TAU*(.5-u), frill=smooth(.52,1,t);
    const swell=Math.cos(10*a+.38*Math.sin(5*t+2*a));
    const lace=Math.sin(20*a+.44*Math.sin(17*t+5*a));
    const r=radius(t)+.019*swell*t+.038*lace*frill+.014*Math.sin(3*a)*t;
    const h=height(t)+(.06*swell+.037*lace+.008*Math.cos(a*31))*frill+
      .016*Math.sin(4*a-6*t)*t;
    p.push(r*Math.sin(a),h,r*Math.cos(a));
  }
  geo.surface(rows+1,cols,p,true,(i,j)=>[j/cols,i/rows],()=>[]);
  const mesh=new T.Mesh(geo.build(),skin(uniforms,membrane,{
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:false
  }));
  mesh.name='Fluted mantle';
  mesh.renderOrder=5;
  return mesh;
}

// The clear bell encloses a second organ. Its folded underside joins
// the central cold light to the roots of the trailing arms.
export function corona(uniforms) {
  const geo=new Geo(), p=[];
  const rows=15,cols=80;
  for(let i=0;i<=rows;i++) for(let j=0;j<cols;j++) {
    const t=i/rows,a=TAU*(.5-j/cols);
    const lobe=Math.sin(9*a+3*t)+.48*Math.sin(16*a-5*t);
    const r=(.465+.033*lobe)*Math.sin(Math.PI*t);
    p.push(r*Math.sin(a),.04+.164*Math.cos(Math.PI*t)+.098*r*lobe,r*Math.cos(a));
  }
  geo.surface(rows+1,cols,p,true,(i,j)=>[j/cols,i/rows],()=>[]);
  const gland=new T.Mesh(geo.build(),skin(uniforms,`
    float radius=distance(vWorld,uCore);
    float cold=exp(-5.4*radius)*(1.93+.22*uPulse+uCharge*1.37);
    float fold=abs(sin(vUV.x*56.5487+vUV.y*5.));
    float vein=texture2D(uMap,vUV).r;
    float iridescence=pow(1.-clamp(dot(N,view),0.,1.),2.);
    colour=vec3(.042,.013,.087)*(.56+.77*fold)+vec3(.052,.031,.13)*iridescence;
    colour+=vec3(.043,.46,1.05)*cold*cold*(3.25+fold-2.*vein)*uLife;
    colour+=vec3(.04,.11,.41)*uCharge;
    alpha=.84;
  `,{transparent:true}));
  gland.renderOrder=1;
  gland.name='Radial canals';
  return gland;
}
