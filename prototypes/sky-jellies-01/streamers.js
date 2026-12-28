import { body, tissue } from './bell.js';

// Eight pleated feeding arms hang inside a much wider curtain of threads.
// The drag wave reaches each tip several seconds after the opening of the bell.
export const trainVertex=body+/* glsl */`
  attribute vec4 profile; // length, half-width, offset, colour
  varying vec4 vCord;
  void main(){
    float a=position.x, s=position.y, side=position.z;
    float d=s*profile.x, phase=uStroke-2.6*d;
    float seed=profile.z;
    float w=4.8*d-uTime*1.03+seed;
    float t=d*2.7-uTime*.71+a;
    float trailing=1.-exp(-1.85*d);
    vec3 outwards=vec3(cos(a),0.,sin(a));
    #ifdef FRILL
      vec3 p=lean(outwards*(.108+.12*trailing)+vec3(0.,.39,0.));
    #else
      vec3 p=umbrella(a,1.,phase);
      p*=1.-.49*trailing;
    #endif
    // Draw the far end of each arm into the slipstream and curl it back.
    p+=vec3(-.55-.15*trailing,-.86+.25*d*.5,.1*sin(t*.4))*d;
    p+=trailing*vec3(.11*sin(t)+.055*cos(w),.085*cos(t)+.06*sin(w),.14*cos(t)+.08*sin(w));
    p+=outwards*(trailing*(.06*cos(w*.71)+.036*sin(w*1.85)+.055*sin(phase)));
    float twist=sin(w*.49)*1.3+d*4.3+a;
    float pleat=sin(w*4.1+side*2.7+1.23*sin(5.*w));
    float size=profile.y;
    #ifdef FRILL
      size*=(.91+.25*cos(t))*(.5+.5*trailing)*(1.-smoothstep(.66,1.,s));
      vec3 axis=vec3(.79*cos(twist),-.65*cos(twist),sin(twist));
      vec3 edge=vec3(.79*sin(twist),-.65*sin(twist),-cos(twist));
      p+=size*(axis*side*(1.+.21*pleat)+edge*side*side*(.56*pleat+.34*sin(w*5.7)));
    #else
      float curl=trailing*(.011+.016*d);
      p+=curl*vec3(cos(2.2*w),sin(2.2*w),sin(2.8*w+seed));
      vec3 axis=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
      // Face the thin strip across the line of travel, also from underneath.
      vec3 along=mat3(modelMatrix)*vec3(-.61,-.77,.16*sin(w));
      vec3 v=cameraPosition-(modelMatrix*vec4(p,1.)).xyz;
      vec3 width=cross(normalize(v),normalize(along));
      width=normalize(width+.015*axis);
      vec3 lateral=normalize(width*mat3(modelMatrix));
      p+=size*(1.-.72*s)*lateral*side;
    #endif
    vCord=vec4(side,s,pleat,profile.w);
    project(p);
  }`;

export const trainFragment=tissue+/* glsl */`
  varying vec4 vCord;
  void main(){
    float x=abs(vCord.x), s=vCord.y, seed=vCord.w;
    float pulse=pow(max(0.,cos(uStroke-6.*s+seed*3.)),5.);
    vec3 c=mix(uGlow,uHeart,smoothstep(.22,.91,seed));
    #ifdef FRILL
      vec3 N=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
      float folded=.5+.5*dot(N,normalize(vec3(-.6,.65,.32)));
      float lace=smoothstep(.65,.97,x);
      float vein=pow(1.-min(x,1.),12.);
      float spark=smoothstep(.58,.8,vCord.z);
      vec3 color=mix(uInk,c,.055+.15*folded+.075*vCord.z);
      color+=c*(.32*vein+(.26+.32*spark)*lace+.25*pulse);
      color+=uGlow*.21*lace;
      finish(color,(.48+.38*folded+.26*lace)*(1.-smoothstep(.86,1.,s)));
    #else
      float bead=pow(max(0.,cos(s*125.+seed*21.)),12.);
      finish(c*(.47+.83*pulse+.49*bead),(.82+.19*bead)*(1.-x*x*.75)*(1.-smoothstep(.68,1.,s)));
    #endif
  }`;
