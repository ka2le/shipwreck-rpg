// Local +X follows the current. The bell, feeding arms and fishing threads
// share this travelling contraction. The scallops curl in under the lip.
export const body=/* glsl */`
  uniform float uStroke, uTime, uLean;
  varying vec3 vWorld;
  float beat(float phase){
    float wave=.5+.5*cos(phase-.22*sin(phase));
    return wave*wave*wave;
  }
  vec3 lean(vec3 p){
    float a=cos(uLean), b=sin(uLean);
    return vec3(a*p.x+b*p.y,a*p.y-b*p.x,p.z);
  }
  vec3 umbrella(float a, float t, float phase){
    float k=beat(phase-1.08*t+.14*cos(3.*a)*t);
    float skirt=smoothstep(.57,1.,t), hem=smoothstep(.89,1.,t);
    float rib=cos(8.*a+.23*sin(t*8.+4.*a));
    float lobe=cos(16.*a+.44*sin(8.*a));
    float curl=cos(32.*a+.53*sin(16.*a));
    float lift=.046*cos(5.*a-.62*uTime)+.024*sin(3.*a+.77*uTime);
    float h=1.68*t;
    float r=sin(h)*(1.-(.093+.198*skirt)*k);
    r*=1.+.039*rib*t*t+.018*lobe*skirt+.038*hem*(1.+curl*.51);
    float y=(.94+.18*k)*cos(h)+skirt*(lift-.063*lobe-.136*k)+hem*(.016*curl-.043);
    return lean(vec3(cos(a)*r,y,sin(a)*r));
  }
  void project(vec3 p){
    vWorld=(modelMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }`;

export const tissue=/* glsl */`
  uniform vec3 uGlow, uHeart, uInk;
  uniform float uStroke, uTime, uVeil;
  uniform sampler2D uNoise;
  varying vec3 vWorld;
  void finish(vec3 light, float density){
    gl_FragColor=vec4(max(light,vec3(0.)),clamp(density,0.,1.)*uVeil);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// Light scattered in the air immediately around the bell. One soft disc
// per swimmer avoids a full-screen glow pass over the trees and mountains.
export const lightVertex=body+/* glsl */`
  varying vec2 vUV;
  void main(){
    vUV=position.xy;
    vec3 center=lean(vec3(0.,.26,0.));
    vec4 p=modelViewMatrix*vec4(center,1.);
    p.xy+=position.xy*length(modelMatrix[0].xyz);
    gl_Position=projectionMatrix*p;
  }`;

export const lightFragment=tissue+/* glsl */`
  varying vec2 vUV;
  void main(){
    float r=dot(vUV,vUV);
    float bloom=exp(-1.29*r)*(.34+.095*cos(uStroke-1.));
    finish(uGlow*.44,bloom);
  }`;

export const bellVertex=body+/* glsl */`
  varying vec2 vSkin;
  varying vec3 vNormalBell;
  void main(){
    float a=position.x, t=position.y;
    vSkin=position.xy;
    vec3 p=umbrella(a,t,uStroke);
    vec3 da=umbrella(a+.003,t,uStroke)-p;
    vec3 dt=umbrella(a,t+.003,uStroke)-p;
    vec3 n=t<.001?lean(vec3(0.,1.,0.)):normalize(cross(da,dt));
    vNormalBell=normalize(mat3(modelMatrix)*n);
    project(p);
  }`;

export const bellFragment=tissue+/* glsl */`
  varying vec2 vSkin;
  varying vec3 vNormalBell;
  float line(float d,float w){
    float aa=.56*fwidth(d)+.0001;
    return (1.-smoothstep(w-aa,w+aa,abs(d)))*min(1.,w/aa);
  }
  void main(){
    float a=vSkin.x,t=vSkin.y;
    vec2 polar=vec2(cos(a),sin(a))*t;
    vec3 cloud=texture2D(uNoise,polar*1.14).rgb-.5;
    vec4 grain=texture2D(uNoise,polar*3.1+.08*cloud.xy)-.5;
    vec3 V=normalize(cameraPosition-vWorld);
    vec3 N=normalize(vNormalBell+.068*cloud+.11*grain.rgb);
    vec3 sun=normalize(vec3(-.69,.34,-.67));
    float edge=1.-clamp(abs(dot(N,V)),0.,1.);
    float rim=edge*edge;
    float gleam=max(0.,dot(reflect(-V,N),sun));
    float sunward=.5+.5*dot(N,sun);
    float shimmer=pow(gleam,9.)+.52*pow(gleam,68.);

    // Eight paired lobes with a braided canal running down each divide.
    // Successive forks lead to a chain of light organs beneath the mantle.
    float turn=.13*sin(9.*t+4.*a)+.15*sin(16.*t-8.*a)+.33*cloud.r+.17*grain.b;
    float rib=8.*a+turn;
    float d=abs(sin(rib)), cell=cos(2.*rib);
    float fork=.065+.68*smoothstep(.32,.89,t)+.07*sin(31.*t+4.*a)+.16*grain.g;
    float fine=.135+.185*smoothstep(.58,.87,t);
    float lead=line(d,.043)+.34*line(d,.173);
    float split=.6*line(d-fork,.033)*smoothstep(.3,.52,t);
    split+=.35*line(abs(d-fork)-fine,.027)*smoothstep(.52,.79,t);
    float vein=(lead+split)*smoothstep(.085,.44,t)*(1.-smoothstep(.81,.985,t));
    float panel=pow(max(0.,1.-d),2.);
    float scallop=t+.023*cos(16.*a)+.008*cos(32.*a)+.017*cloud.b;
    float piping=line(scallop-.951,.006)+.23*line(scallop-.945,.028);
    vec2 node=vec2(.121*sin(8.*a),t-.82-.059*cos(8.*a));
    float pearl=line(length(node),.019);
    float spot=length(vec2(.056*sin(24.*a),scallop-.916+.022*cos(8.*a)));
    float seed=line(spot,.01)+.37*line(spot-.024,.003);
    float dust=smoothstep(.131,.31,grain.a+.31*cloud.g);
    float flare=pow(max(0.,cos(uStroke-3.85*t)),5.);
    float heart=1.-smoothstep(.2,.52,t-.073*cos(4.*a+.45*cloud.r)+cloud.b*.043);
    float pleat=.5+.5*cos(8.*a+turn);
    float wash=.58+.24*cos(18.*t+2.*cloud.r)+.6*cloud.g+.45*grain.b;

    // Dark indigo in the thick folds, peach light from the gut and the
    // low sun transmitted through the thin, more transparent shoulders.
    vec3 gel=uInk*(.76+.55*wash)+uGlow*(.011+.053*wash+.161*panel+.02*cell);
    gel+=uGlow*(.065*sunward*sunward+.16*pleat*flare+.33*rim+.79*rim*rim);
    gel+=uHeart*(.09*heart+.68*heart*heart*(.63+.9*flare)+.039*wash*pleat);
    gel+=vec3(1.,.51,.27)*(.36*sunward*rim+1.6*shimmer);
    gel+=uGlow*((.63+1.18*flare)*vein+.47*piping+.54*line(1.-t,.009));
    gel+=uHeart*(2.5*pearl+.36*line(length(node),.041)+1.23*seed+dust*(.21+.53*flare));
    float alpha=.47+.12*pleat+.065*wash+.26*rim+.23*heart;
    finish(gel,alpha+.35*(piping+pearl+seed+vein+shimmer));
  }`;

// Eight pleated pockets suspended from the underside. Each radial fold
// is attached to the bell at both ends and fills as the crown opens.
export const petalVertex=body+/* glsl */`
  varying vec2 vUV;
  void main(){
    float s=position.y, side=position.z;
    float puff=sin(3.141593*s), t=.075+.764*s;
    float a=position.x+.31*side*puff+.09*sin(5.*s)*puff;
    vec3 skin=umbrella(a,t,uStroke);
    float y=.105+.162*(1.-side*side)+.025*sin(26.*s+6.*side+position.x);
    y*=puff*(1.-.52*beat(uStroke-.56));
    vUV=position.yz;
    project(skin-lean(vec3(0.,y,0.)));
  }`;

export const petalFragment=tissue+/* glsl */`
  varying vec2 vUV;
  void main(){
    float s=vUV.x, side=abs(vUV.y);
    float fold=.5+.5*cos(s*26.+6.*side);
    float pocket=length(vec2((s-.55)*1.83,side*.76*sin(3.141593*s)));
    float tubing=1.-smoothstep(.017,.104,abs(pocket-.49+.022*fold));
    float glow=.46+.44*cos(uStroke-2.2*s);
    vec3 color=mix(uInk,uHeart,.045+.12*fold+.11*glow+tubing*(.26+.54*glow));
    color+=uGlow*(.083*fold+.131*smoothstep(.64,.95,side));
    finish(color,(.48+.29*tubing)*smoothstep(0.,.26,s));
  }`;
