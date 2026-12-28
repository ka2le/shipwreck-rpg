// Local +X is the direction of travel. A stroke travels from the crown
// down to the scallops. The rim and the filaments share their attachment.
export const body=/* glsl */`
  uniform float uStroke, uTime, uLean;
  varying vec3 vWorld;
  float beat(float phase){
    float wave=.5+.5*cos(phase+.34*sin(phase));
    return wave*wave;
  }
  vec3 lean(vec3 p){
    float a=cos(uLean), b=sin(uLean);
    return vec3(a*p.x+b*p.y,a*p.y-b*p.x,p.z);
  }
  vec3 umbrella(float a, float t, float phase){
    float k=beat(phase-.94*t+.13*cos(3.*a)*t);
    float skirt=smoothstep(.55,1.,t);
    float lobe=cos(16.*a+.33*sin(8.*a));
    float fold=cos(32.*a+.42*sin(16.*a));
    float h=1.72*t;
    float r=sin(h)*(1.-(.10+.18*skirt)*k);
    r*=1.+(.016*lobe+.009*cos(8.*a))*t+.014*fold*skirt;
    float y=(.82+.14*k)*cos(h)+skirt*(.042*lobe+.018*fold+.041*cos(5.*a-.63*uTime)-.13*k);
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
    gl_FragColor=vec4(light, clamp(density,0.,1.)*uVeil);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export const bellVertex=body+/* glsl */`
  varying vec2 vSkin;
  varying vec3 vNormalBell;
  void main(){
    float a=position.x, t=position.y;
    vSkin=position.xy;
    vec3 n=vec3(cos(a)*sin(1.73*t),cos(1.73*t),sin(a)*sin(1.73*t));
    vNormalBell=mat3(modelMatrix)*lean(n);
    project(umbrella(a,t,uStroke));
  }`;

export const bellFragment=tissue+/* glsl */`
  varying vec2 vSkin;
  varying vec3 vNormalBell;
  // Antialiased narrow canals, including their faint halo through the gel.
  float seam(float r,float w){
    float aa=min(.4,.55*fwidth(r))+.00001;
    return (1.-smoothstep(w-aa,w+aa,abs(r)))*w/max(w,aa);
  }
  void main(){
    float a=vSkin.x,t=vSkin.y;
    vec3 V=normalize(cameraPosition-vWorld), N=normalize(vNormalBell);
    float rim=pow(1.-clamp(abs(dot(N,V)),0.,1.),2.);
    vec2 polar=vec2(cos(a),sin(a))*t;
    vec3 grain=texture2D(uNoise,polar*1.72).rgb-.5;
    float twist=.21*sin(12.*t+4.*a)+.15*sin(19.*t-8.*a)+.27*grain.r;
    float ray=8.*a+twist, ribs=abs(sin(ray));
    float branch=.17+.76*smoothstep(.45,.89,t);
    float vein=seam(ribs,.046)+.58*seam(ribs-branch,.028)*smoothstep(.41,.59,t);
    float small=abs(sin(3.*ray+.35*sin(t*24.-ray)));
    vein+=.26*seam(small-.11,.065)*smoothstep(.75,.95,t);
    float channels=pow(1.-min(ribs,1.),3.);
    float ring=t-.011*sin(16.*a)-.006*grain.b;
    float lace=seam(ring-.964,.009)+.45*seam(ring-.902,.004);
    float beads=length(vec2(sin(24.*a)*.04,ring-.936-.012*sin(8.*a)));
    float spots=seam(beads,.011)+.8*seam(length(vec2(sin(16.*a)*.087,t-.79-.07*cos(8.*a))),.013);
    float flare=pow(max(0.,cos(uStroke-3.5*t)),6.);
    float petal=cos(4.*a+grain.g*.26);
    float heart=1.-smoothstep(.15,.43,t+.064*petal+.015*grain.r);
    float petalRim=seam(t+.066*petal-.35,.015);
    float fold=.5+.5*cos(16.*a+2.*twist);
    float lip=smoothstep(.73,1.,t);
    float tint=.26+.36*fold+.32*grain.g+.20*sin(23.*t+grain.r*3.);
    vec3 gel=mix(uInk,uGlow,.071*tint+.043*grain.b);
    gel+=uGlow*(.15*channels+.18*rim+.057*lip+.12*flare*tint);
    gel+=uHeart*(heart*(.53+.67*flare)+.24*petalRim+.09*pow(lip,3.));
    float lining=(.43*vein+.34*channels)*smoothstep(.12,.6,t);
    float glint=pow(max(dot(reflect(-V,N),normalize(vec3(-.6,.65,-.4))),0.),35.);
    gel+=uGlow*(lining*(.74+1.4*flare)+.97*lace+.64*rim*rim+.6*glint);
    float dust=smoothstep(.69,.86,texture2D(uNoise,polar*1.38).a);
    gel+=uHeart*(spots*2.+seam(1.-t,.009)*1.25+dust*(.30+.7*flare));
    float alpha=.52+.19*fold+.18*rim+.35*heart+.2*lip+.11*grain.g;
    finish(gel,alpha+.48*(lining+spots+lace));
  }`;
