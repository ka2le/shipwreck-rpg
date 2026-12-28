import { body, tissue } from './bell.js';

// The long threads pull in behind the bell. Six broader feeding arms form
// the ruffled inner train. A bend reaches the ends a full stroke later.
export const trainVertex=body+/* glsl */`
  attribute vec4 profile; // length, half-width, offset, colour
  uniform float uPixel;
  varying vec4 vCord;
  varying float vLight;
  void main(){
    float a=position.x, s=position.y, side=position.z;
    float d=s*profile.x, phase=uStroke-(2.95+.27*sin(3.*a))*d;
    float seed=profile.z;
    float ripple=5.1*d-.95*uTime+seed;
    float swirl=3.14*d-uTime*.66+a;
    float drag=1.-exp(-1.9*d), curl=smoothstep(.43,1.,s);
    vec3 outwards=vec3(cos(a),0.,sin(a));
    vec3 lateral=lean(vec3(1.,0.,0.));
    vec3 along=lean(vec3(0.,-1.,0.));
    vec3 crosswise=vec3(0.,0.,1.);
    float size=profile.y;
    #ifdef FRILL
      vec3 p=lean(outwards*(.117+.125*drag)+vec3(0.,.52,0.));
    #else
      vec3 p=umbrella(a,1.,phase);
      p*=1.-.53*drag;
    #endif
    // A broad travelling wave, then a smaller eddy that turns the tips.
    p+=along*d+drag*vec3(.082*sin(swirl),.069*cos(swirl)+.046*d*d,.072*cos(swirl));
    p+=drag*(lateral*(.085*sin(phase)+.055*cos(ripple))+
      crosswise*(.074*cos(phase+a)+.051*sin(ripple)+.08*sin(d*1.41-.56*uTime)));
    p+=curl*(lateral*(.086*cos(1.42*ripple))+.094*crosswise*sin(1.43*ripple)+.076*along*sin(1.46*ripple));

    float pleat=sin(ripple*3.9+side*2.7+.42*sin(4.3*ripple));
    #ifdef FRILL
      // Thin, puckered edges around a heavier tubular centre. Adjacent
      // folds have different pitch so light turns across each ruffle.
      float twist=a+.77*sin(ripple*.58)+d*3.57;
      vec3 axis=lateral*cos(twist)+crosswise*sin(twist);
      vec3 edge=lateral*sin(twist)-crosswise*cos(twist);
      size*=(1.+.21*cos(swirl))*(.48+.65*drag)*(1.-smoothstep(.59,1.,s));
      float hem=side*side*(.44*pleat+.25*sin(ripple*6.4+.7*side));
      p+=size*(axis*side*(1.+.15*pleat)+edge*(hem+.24*cos(side*4.)));
      vLight=.5+.5*cos(twist+side*2.42);
    #else
      vec3 view=cameraPosition-(modelMatrix*vec4(p,1.)).xyz;
      vec3 localView=normalize(view*mat3(modelMatrix));
      vec3 width=cross(localView,along+.27*lateral*sin(swirl)+.23*crosswise*cos(ripple));
      vec3 across=normalize(width+.004*lateral);
      // Feather threads below one pixel instead of letting them sparkle
      // on and off as the animal turns against the sky.
      float knot=pow(max(0.,cos(s*113.+profile.w*21.)),12.);
      float widthNow=size*(1.-.72*s)*(.87+.09*sin(ripple*5.)+.72*knot);
      float drawn=max(uPixel*.85,widthNow);
      p+=drawn*across*side;
      vLight=(.45+.53*smoothstep(-.55,.47,dot(lean(outwards),localView)))*
        min(1.,1.4*widthNow/drawn);
    #endif
    vCord=vec4(side,s,pleat,profile.w);
    project(p);
  }`;

export const trainFragment=tissue+/* glsl */`
  varying vec4 vCord;
  varying float vLight;
  void main(){
    float x=abs(vCord.x), s=vCord.y, seed=vCord.w;
    float pulse=pow(max(0.,cos(uStroke-1.6-7.5*s+seed*1.52)),5.);
    #ifdef FRILL
      vec3 N=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
      float folded=.5+.5*dot(N,normalize(vec3(-.61,.62,-.42)));
      float lace=smoothstep(.69,.94,x);
      float vein=pow(1.-min(x,1.),9.);
      vec3 detail=texture2D(uNoise,vec2(x*.36+seed,s*3.)).rgb-.5;
      float spark=smoothstep(.51,.91,vCord.z+.8*detail.g);
      float streak=.5+.5*cos(vCord.x*18.+1.72*vCord.z+2.6*detail.g);
      vec3 c=mix(uGlow,uHeart,.27+.58*seed);
      vec3 light=mix(uInk,c,.03+.129*folded+.079*vCord.z+.076*streak+.133*detail.b);
      light+=uHeart*((.38+.75*pulse)*vein+.048*vLight+.073*spark);
      light+=uGlow*(.36*lace+(.43+.62*pulse)*spark*lace+.12*folded*folded);
      float alpha=.69+.16*folded+.13*lace+.12*vein;
      finish(light,alpha*(1.-smoothstep(.86,1.,s)));
    #else
      float bead=pow(max(0.,cos(s*113.+seed*21.)),12.);
      vec3 c=mix(uGlow,uHeart,smoothstep(.37,.84,seed+.18*sin(s*6.)));
      float alpha=vLight*(1.-x*x*.95)*(1.-smoothstep(.76,1.,s));
      finish(c*(.29+1.23*pulse+1.03*bead),alpha*(.75+.25*bead));
    #endif
  }`;
