// Trees and plants seen from afar. Each is one upright card that wears portraits of its own model (see plates.js),
// sorted into blocks so that whole hillsides can be skipped. Air, sunlight and tint are worked out at its four
// corners, because a wood that fills the picture has millions of pixels and only a few thousand trees.
import * as THREE from 'three';
import { GALE, surroundings } from '../leaf.js';
import { AIR_AT, VALLEY_AIR } from './ground.js';
import { SNOW, TURN, seasonAt } from './habitat.js';
import { VIEWS_OF_TREE, portraits } from './plates.js';
import { BREAKER } from '../breaker/earth.js';

const { abs, atan2, floor, hypot, max, min, round, PI }=Math;

// Leaves shade each other. Past the shadow map this is how much sun a spray gets by its depth in the crown and
// by the wood around it. Models and portraits both use it, so they agree where one takes over from the other.
export const CROWN=/* glsl */`float crownSun(float open, float wood){ return mix(.32, .95, smoothstep(.15, 1., open))*mix(1., .80, wood); }`;
// The light on a crown of the generated trees and the tint of its sprays, as display values squared: what a leaf shows
// is its own colour times the root of this. Close leaves reckon it at their corners (trees/light.js) and portraits at
// every pixel, so a tree keeps its brightness, its autumn and its snow while one takes over from the other.
export const LEAFLIGHT=/* glsl */`
vec3 leafLight(float sky, float sun, float facing, float through, vec3 sunC){
  float warm = .23 + .28*abs(facing) + .65*through*through*through;
  return vec3(.72,.88,.99)*(.32 + .68*sky) + sun*warm*sunC*vec3(.81,.76,.49);
}
vec3 leafTint(float sky, float who){ return mix(vec3(.94,.88,.57), vec3(1.34,1.12,.73), who)*(.62 + .38*sky); }
vec3 leafSeason(vec3 tint, float who, float tree, float autumn, float snow, float up, float sky){
  if (autumn > .003) tint = turned(tint, fract(who*.45 + tree*1.7), autumn)*mix(vec3(1.), vec3(1.,.79,.65), autumn);
  if (snow > .003) tint = mix(tint, vec3(3.35,2.7,4.7), snowLies(snow, who, up, .09, sky));
  return tint;
}`;
// The two kinds of tree foliage, in the numbers that model and portrait share.
export const BROAD={ tintA:[.78,.86,.80], tintB:[1.2,1.1,.88], trans:[1.5,1.32,.5,2.7], amb:1.48, under:.8 }, FIR={ tintA:[.60,.78,.78], tintB:[1.0,1.03,.78], trans:[.95,1,.5,1.3], amb:1.3, under:.8 };
// A small tree gives way to its card nearer than a tall one, so that all of them do it at one size in the picture.
export const grade=s=>min(1.2,max(.55,s));
export const GRADE='clamp(length(instanceMatrix[0].xyz), .55, 1.2)';

// An instance keeps its own numbers where a matrix has its axes:
//   width, turn, where it ends, snow | lean x, height, lean z, autumn | tone, grade, kind, woodland | place, 1 + tilt
// The tilt is how far it has turned over with its ground, about uAxis (see breaker/). All that a card reckons about
// itself is reckoned as if it stood upright, with the eye, the sun and the sky turned the other way.
// A kind of foliage has two tints, the light that passes through it, how much sky it sees (tint a, w) and how much
// sun reaches it in a deep wood (tint b, w).
export const CARD_VIEW=/* glsl */`
  float tilt = instanceMatrix[3].w - 1., ct = cos(tilt), st = sin(tilt);
  mat3 T = mat3(1.); if (tilt != 0.) T = mat3(ct + uAxis.x*uAxis.x*(1. - ct), uAxis.y*st, uAxis.x*uAxis.y*(1. - ct), -uAxis.y*st, ct, uAxis.x*st, uAxis.x*uAxis.y*(1. - ct), -uAxis.x*st, ct + uAxis.y*uAxis.y*(1. - ct));
  vec3 f = normalize((cameraPosition - o)*T - vec3(0., .5*sy, 0.) + vec3(1e-4, 0., 1e-4)), side = normalize(cross(vec3(0.,1.,0.), f));`;
const VERTEX=/* glsl */`
#define VIEWS ${VIEWS_OF_TREE}.
varying vec4 vUv, vBoth, vAir, vThrough; varying vec3 vL, vH, vT0, vT1, vOwn; varying vec2 vLight;
uniform vec2 uShow, uGone, uAxis; uniform vec4 uTintA[KINDS], uTintB[KINDS], uTrans[KINDS];
#ifdef FIT_TREE
  uniform sampler2D uEdges;
#endif
#if defined(TREE_DEPTH) || defined(FINE_TREE)
  varying vec4 vOrbit;
#endif
#ifdef STREAMED
  uniform float uLoaded[KINDS]; uniform vec3 uFrame[KINDS];
  varying vec4 vSpot, vSunAt; varying vec3 vSunIn;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
  #endif
#endif
${VALLEY_AIR} ${AIR_AT}
#ifndef LOWLY
  uniform float uTime; ${GALE}
#endif
void main(){
  vec3 o = instanceMatrix[3].xyz; float turn = instanceMatrix[0].y, sy = instanceMatrix[1].y, wood = instanceMatrix[2].w;
  int kind = int(instanceMatrix[2].z + .5); vec4 a = uTintA[kind], b = uTintB[kind], tr = uTrans[kind];
  float rnd = fract(sin(dot(o.xz, vec2(12.9898,78.233)))*43758.5453), far = distance(o.xz, cameraPosition.xz), size = 1.;
  #ifdef FEW_PIXELS
    // On a phone a single fir across the valley is one dark speck that comes and goes with every step. There the
    // far woods keep together and end at a line.
    size -= (1. - smoothstep(.22, .46, wood))*smoothstep(220., 380., far); sy *= size;
  #endif
  ${CARD_VIEW}
  // Seen from above a card leans back, enough to keep its crown.
  vec3 up = normalize(mix(vec3(0.,1.,0.), cross(f, side), .5));
  #ifdef STREAMED
    // Seen from below, keep the shadowed trunk upright on the same axis
    // as its model. Only lay the branches back for an aerial view.
    if(f.y<0.)up=vec3(0.,1.,0.);
  #endif
  // Which portraits were taken from nearest to here. Turned over, each serves the opposite side as well.
  vec2 to = normalize(f.xz); float c = cos(turn), s = sin(turn), u = atan(to.x*c - to.y*s, to.x*s + to.y*c)*(VIEWS/${PI.toFixed(7)});
  #ifdef ONE_VIEW
    float k = floor(u + .5 + (rnd - .5)*.4), next = k;
  #else
    float k = floor(u), next = k + 1.;
    #if defined(TREE_DEPTH) || defined(FINE_TREE)
      // Outside the angular transition only one view contributes. Put
      // that view first so a single depth and colour pair is enough.
      if(u-k>=.66) k=next;
    #endif
  #endif
  vec2 both = mod(vec2(k, next), 2.*VIEWS), row = mod(both, VIEWS), over = 1. - 2.*step(VIEWS, both);
  float across=position.x;
  #ifdef FIT_TREE
    // Both views are inside the same strip. Mirror its outline with the
    // first view. Leave room for the sweep of the nearest leaves.
    if(position.z>0.){
      ivec2 seam=ivec2(int(position.y*8.+.5),4*kind+int(row.x));
      vec2 edges=texelFetch(uEdges,seam,0).rg-.5;
      across=over.x*(position.x*over.x<0.?edges.x:edges.y);
      #ifdef TREE_DEPTH
        across=clamp(across+position.x*.06,-.5,.5);
      #endif
    }
  #endif
  vec3 p = side*across*instanceMatrix[0].x*size + up*position.y*sy;
  p.xz += instanceMatrix[1].xz*position.y;
  p = o + T*p;
  #ifndef LOWLY
    // Keep the original bend along the card between its base and top.
    p.xz += galeAt(o.xz)*bendAt(sy)*position.y;
  #endif
  #ifdef TREE_DEPTH
    #if defined(BOUGH_LIGHT) || defined(WILLOW_KIND)
      // Keep middle-distance crowns rounded, easing back to the original
      // lighting through the close mesh and distant skyline transitions.
      float strength=smoothstep(.014,.055,instanceMatrix[0].x/max(1.,far))*
        smoothstep(44.,66.,far/instanceMatrix[2].y)*(1.-smoothstep(230.,400.,far));
    #else
      float strength=smoothstep(.08,.27,instanceMatrix[0].x/max(1.,far));
    #endif
    vOrbit=vec4(sin((u-vec2(k,next))*(3.1415927/VIEWS))*over,strength,0.);
    #ifdef WILLOW_KIND
      if(kind==WILLOW_KIND)vOrbit.w=strength;
    #endif
  #elif defined(FINE_TREE)
    vOrbit=vec4(0.);
  #endif
  #ifdef FINE_TREE
    // Let tiny trees merge into the distant wood. The optional orbit
    // uses xyz independently of the size of the detail in the picture.
    vOrbit.w=smoothstep(.02,.066,sy/max(1.,far))*(1.-smoothstep(230.,400.,far));
  #endif
  vec3 at = vec3(instanceMatrix[2].z + .5, across*.99, .004 + .992*position.y);
  vUv = vec4((at.x + at.y*over.x)/float(KINDS), (row.x + at.z)/VIEWS, (at.x + at.y*over.y)/float(KINDS), (row.y + at.z)/VIEWS);
  vBoth = vec4(over, smoothstep(.34, .66, u - k), smoothstep(uShow.x, uShow.y, far/instanceMatrix[2].y));
  #ifdef STREAMED
    // Keep the entire tree until both parts of the detailed model arrive.
    vBoth.w = max(vBoth.w,1.-uLoaded[kind]);
  #endif
  #ifdef LOWLY
    vBoth.w *= 1. - smoothstep(uGone.x, uGone.y, far/instanceMatrix[0].z);
  #endif

  // The light of three's Lambert model and of the leaves (valley-01/materials.js). The card's own axes are
  // enough to say how the sun and the sky stand to every spray on it.
  vec3 toward = vec3(to.x, 0., to.y), sky = vec3(.2104,.8417,.5050)*T, sunny = uSunDir*T;
  vL = vec3(dot(side, sunny), sunny.y, dot(toward, sunny)); vH = vec3(dot(side, sky), sky.y, dot(toward, sky));
  float tone = instanceMatrix[2].x, VL = max(dot(normalize(p - cameraPosition), uSunDir), 0.);
  vT0 = (a.rgb + (b.rgb - a.rgb)*.6*rnd)*tone; vT1 = (b.rgb - a.rgb)*.4*tone;
  vThrough = vec4(tr.rgb*tr.a, .10 + .80*VL*VL*VL);
  #ifdef STREAMED
    vThrough.a = VL;
  #endif
  #ifdef LOWLY
    vLight = vec2(mix(1., b.w, wood), 2.9*a.w)*.3183099;
  #else
    // Beyond the shadow map a wood is dark between its stems and light on top.
    float low = mix(1., .12 + .88*position.y, .72*wood*smoothstep(46., 120., far));
    if (tilt != 0.) low *= tone; // under the curl
    vLight = vec2(mix(1., b.w, wood)*low, 2.9*a.w*(.42 + .58*low))*.3183099;
  #endif
  // Across a valley a snowy wood shows the dark beneath its boughs more than the white on top of them.
  vOwn = vec3(rnd, instanceMatrix[0].w*(.72 + .5*fract(rnd*7.3))*mix(1., .58, smoothstep(140., 480., far)), instanceMatrix[1].w);
  #ifdef STREAMED
    vLight.x = smoothstep(24., 90., far); // haze lies on close leaves as their own shader has it
    #ifdef CANOPY_SHADE
      vLight.y = smoothstep(52., 86., far);
    #endif
    vOwn.x = instanceMatrix[0].z; vOwn.y = instanceMatrix[0].w*mix(1., .58, smoothstep(140., 480., far));
    // Where on the model this corner lies, in its own metres, and where the sun's shadow map sees it.
    vec3 fr = uFrame[kind];
    vSpot = vec4(across*2.*fr.x, mix(fr.y, fr.z, position.y), fr.x, fr.z);
    vSunAt = vec4(9., 9., 0., low); vSunIn = vec3(0.);
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vSunAt.xyz = (directionalShadowMatrix[0]*vec4(p, 1.)).xyz;
      vSunIn = (directionalShadowMatrix[0]*vec4(T*toward*(.5*instanceMatrix[0].x*size), 0.)).xyz;
    #endif
  #endif
  vAir = airAt(p);
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
  if (vBoth.w <= 0.) gl_Position = vec4(2., 2., 2., 1.);
}`;

const FRAGMENT=/* glsl */`
varying vec4 vUv, vBoth, vAir, vThrough; varying vec3 vL, vH, vT0, vT1, vOwn; varying vec2 vLight;
uniform sampler2D uPlate, uRelief; uniform vec3 uSunC; ${TURN} ${SNOW} ${CROWN}
#if defined(TREE_DEPTH) || defined(FINE_TREE)
  varying vec4 vOrbit;
  #ifdef WILLOW_KIND
    uniform sampler2D uWillow;
  #endif
  // Use broad relief for displacement: moving each leaf by its own depth
  // would stretch across holes. Limit the shift to 3% of one view.
  void orbitView(inout vec2 uv,vec2 dx,vec2 dy,float turn,float weight,out vec4 paint,out vec4 relief,out float surface){
    surface=.5;
    if(weight>0.){
      surface=textureLod(uRelief,uv,4.).b;
      float shift=(surface-.5)*turn;
      uv.x+=shift*inversesqrt(1.+shift*shift*1112.)*weight/float(KINDS);
    }
    paint=textureGrad(uPlate,uv,dx,dy);
    #ifdef WILLOW_KIND
      // Only the willow has an open middle-distance canopy. Transfer the
      // same mirrored angle, leaf displacement and filter footprint. Let
      // a little of the gaps remain in the colour of the finest sprays.
      if(vOrbit.w>0.){
        const vec2 scale=vec2(float(KINDS),1.);
        vec4 spray=textureGrad(uWillow,uv*scale-vec2(float(WILLOW_KIND),0.),dx*scale,dy*scale);
        spray.rgb/=mix(.24,1.,spray.a);
        paint=mix(paint,spray,vOrbit.w);
      }
    #endif
    #ifdef FINE_TREE
      // Keep the original coverage. Inside a spray, read its colour and
      // normal from a finer mip without undersampling the cutout edges.
      float inside=vOrbit.w*smoothstep(.55,.93,paint.a)*(1.-smoothstep(.001,.012,paint.r-paint.g));
      float width=1.-.39*inside;
      relief=textureGrad(uRelief,uv,dx*width,dy*width);
      if(inside>0.){
        vec3 fine=textureGrad(uPlate,uv,dx*width,dy*width).rgb;
        // The relief alpha identifies leaves from the same shoot. Retain
        // the local variation without shifting a species' overall tint.
        float branch=relief.a-textureGrad(uRelief,uv,2.*dx,2.*dy).a;
        paint.rgb=mix(paint.rgb,fine*(1.+clamp(1.38*branch,-.32,.36)),inside);
      }
    #else
      relief=textureGrad(uRelief,uv,dx,dy);
    #endif
  }
#endif
#ifdef STREAMED
  varying vec4 vSpot, vSunAt; varying vec3 vSunIn; ${LEAFLIGHT}
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    uniform sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
  #endif
  // The sun on a spray: the shadow map's word where it reaches, elsewhere what the crown and its neighbours let by.
  float sunOn(vec3 at, float wood){
    // A flat picture only knows roughly where its sprays are, so none is shaded by what lies within 70 cm of it.
    vec3 c = vec3(at.x, at.y - .55*vSpot.w, at.z)/vec3(vSpot.z, .5*vSpot.w, vSpot.z);
    float sun = mix(.7, mix(mix(.2, .95, smoothstep(-.4, .5, dot(c, vL))), .8, wood), vLight.x)*vSunAt.w;
    #if !defined(ONE_VIEW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vec3 sc = vSunAt.xyz + vSunIn*(at.z/vSpot.z);
      float rim = max(abs(sc.x - .5), abs(sc.y - .5));
      float away = smoothstep(.42, .5, rim);
      #ifdef CANOPY_SHADE
        away = max(away, vLight.y);
      #endif
      if (away < 1.) sun = mix(texture(directionalShadowMap[0], vec3(sc.xy, sc.z - .006)), sun, away);
    #endif
    return sun;
  }
#endif
void main(){
  #if defined(TREE_DEPTH) || defined(FINE_TREE)
    // Keep roots fixed. Hold the original texture footprint through
    // a sidestep so a change in relief never changes the mip choice.
    float orbit=vOrbit.z*smoothstep(.12,.48,vSpot.y/vSpot.w);
    float weight=orbit*(1.-smoothstep(.76,.94,abs(vSpot.x/vSpot.z)));
    vec4 dx=dFdx(vUv)*(1.-.24*orbit),dy=dFdy(vUv)*(1.-.24*orbit);
    vec4 t,q;
    float surface;
    vec2 uv=vUv.xy;
    orbitView(uv,dx.xy,dy.xy,vOrbit.x,weight,t,q,surface);
    #ifdef BOUGH_LIGHT
      vec3 view=vec3(uv,vBoth.x);
    #endif
  #else
    vec4 t = texture2D(uPlate, vUv.xy), q = texture2D(uRelief, vUv.xy);
  #endif
  q.x = .5 + (q.x - .5)*vBoth.x;
  #ifndef ONE_VIEW
    // Walking around a tree, one portrait passes its sprays on to the next, a few at a time.
    #if defined(TREE_DEPTH) || defined(FINE_TREE)
    if(vBoth.z>0.){
      vec4 t2,q2;
      float surface2;
      vec2 uv2=vUv.zw;
      orbitView(uv2,dx.zw,dy.zw,vOrbit.y,weight,t2,q2,surface2);
    #else
      vec4 t2 = texture2D(uPlate, vUv.zw), q2 = texture2D(uRelief, vUv.zw);
    #endif
    q2.x = .5 + (q2.x - .5)*vBoth.y;
    vec2 give = clamp((min(vec2(1.), 1.6*vec2(1. - vBoth.z, vBoth.z))*1.14 - vec2(q.a, q2.a))/.14, 0., 1.);
    t.a *= give.x; t2.a *= give.y;
    float k = step(t.a, t2.a); t = mix(t, t2, k); q = mix(q, q2, k);
    #if defined(TREE_DEPTH) || defined(FINE_TREE)
      surface=mix(surface,surface2,k);
      #ifdef BOUGH_LIGHT
        view=mix(view,vec3(uv2,vBoth.y),k);
      #endif
    }
    #endif
  #endif
  #if !defined(ONE_VIEW) || defined(LOWLY)
    if (vBoth.w < 1.) t.a = min(t.a, 1.)*mix(.3, 1., clamp((vBoth.w*1.14 - q.a)/.14, 0., 1.));
  #endif
  #ifdef SOFT_EDGE
    float edge = clamp((t.a - .4)/max(fwidth(t.a), 1e-4) + .5, 0., 1.);
    if (edge <= 0.) discard;
  #else
    if (t.a < .4) discard;
  #endif
  #ifdef STREAMED
    vec2 n = q.xy*2. - 1.; vec3 N = vec3(n, sqrt(max(.02, 1. - dot(n, n)))), at = vec3(vSpot.xy, (q.b*2. - 1.)*vSpot.z);
    float wood = smoothstep(.001, .012, t.r - t.g), sun = sunOn(at, wood), NL = dot(N, vL);
    // Timber stands in the light of the ground and the rocks, with the air of its place.
    vec3 bark = uSunC*(sun*max(NL, 0.)) + mix(vec3(.23,.245,.13), vec3(.6,.75,.9), .5 + .5*dot(N, vH))*(2.9*(.42 + .58*vSunAt.w));
    vec3 leaf = linearToOutputTexel(vec4(t.rgb, 1.)).rgb;
    #ifdef SEASONS
      t.rgb = mix(t.rgb, vec3(.80,.86,.94), smoothstep(.25, .78, vOwn.y*smoothstep(-.05, .62, N.y)));
    #endif
    gl_FragColor = vec4(t.rgb*bark*(.3183*wood*vAir.a) + vAir.rgb*max(wood, vLight.x), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float sky = clamp(.27 + .039*at.y + .09*length(at.xz), .22, 1.);
    vec3 tint = leafTint(sky, q.a)*(.42 + .58*vSunAt.w);
    #ifdef BOUGH_LIGHT
      // Sample the next spray towards the sun. A projecting branch catches
      // light while the one immediately underneath it remains in shadow.
      const vec2 grid=vec2(float(KINDS),${VIEWS_OF_TREE}.);
      vec2 cell=view.xy*grid;
      vec2 ray=vec2(view.z*vL.x,vL.y*2.*vSpot.z/vSpot.w);
      // Half a texel at mip 4 is 1/40 of a view. Keep the whole filter
      // inside its own portrait even when looking past the outer leaves.
      vec2 tip=floor(cell)+clamp(fract(cell)+ray*.055,.027,.973);
      float cover=textureLod(uRelief,tip/grid,4.).b;
      float open=smoothstep(-.077,.080,q.b-cover+.055*vL.z);
      vec3 bulge=vec3(at.x/vSpot.z,2.7*(at.y/vSpot.w-.64),q.b-.35);
      float face=smoothstep(-.48,.63,dot(vL,bulge));
      float lit=.57*open+.43*face;
      vec3 shade=mix(vec3(.18,.30,.39),vec3(1.58,1.55,1.22),lit*(.35+.65*lit));
      shade*=mix(vec3(.68,.87,1.),vec3(1.12,1.12,1.02),vOwn.x);
      tint*=mix(vec3(1.),shade,vOrbit.z);
    #elif defined(WILLOW_KIND)
      tint*=mix(vec3(1.),vec3(.83,.9,.95)+.24*smoothstep(.43,.78,q.b),vOrbit.z);
    #elif defined(TREE_DEPTH) && !defined(FINE_TREE)
      // Cooler, recessed foliage under each bough, sunlight at the tips.
      float outer=smoothstep(.39,.75,q.b+.62*(q.b-surface));
      vec3 shade=mix(vec3(.33,.46,.54),vec3(1.34,1.30,1.16),outer);
      tint*=mix(vec3(1.),shade,weight);
    #endif
    #ifdef SEASONS
      tint = leafSeason(tint, q.a, vOwn.x, vOwn.z, vOwn.y, N.y, sky);
    #endif
    leaf *= leaf*(leafLight(sky, sun, NL, vThrough.a, uSunC)*tint*vAir.a + vAir.rgb*(5.56*(1. - vLight.x)))*(1. - wood);
    gl_FragColor.rgb = sqrt(gl_FragColor.rgb*gl_FragColor.rgb + leaf);
    #ifdef WILLOW_KIND
      // Thin tips and dark needles pick up light from the surrounding
      // canopy. Preserve the cutouts, the bark and the seasonal colours.
      float rim=1.-smoothstep(.37,.88,t.a);
      float shade=1.-smoothstep(.16,.43,gl_FragColor.g);
      float scatter=vAir.a*vOrbit.z*(1.-wood)*(.095+.18*shade+.29*rim);
      #ifdef SEASONS
        scatter*=1.-max(vOwn.y,vOwn.z);
      #endif
      vec3 canopy=vec3(.39,.46,.29)*(.72+.04*uSunC.r);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,canopy,scatter);
    #endif
  #else
  vec2 n = q.xy*2. - 1.; vec3 N = vec3(n, sqrt(max(.02, 1. - dot(n, n))));
  // The brown timber in a portrait never turns gold or transmits light like a leaf.
  float wood = smoothstep(.001, .012, t.r - t.g), NL = dot(N, vL), open = q.b;
  vec3 c = t.rgb*mix(vT0 + vT1*q.a, vec3(.82), wood)*mix(.62, 1., open);
  #ifdef SEASONS
    float tone = dot(c, vec3(.30,.55,.15)), own = .6*vOwn.x + .4*q.a;
    c = turned(c, fract(own*.45 + vOwn.x*1.7), vOwn.z*(1. - wood));
    c = snowOn(c, tone, snowLies(vOwn.y, own, N.y, tone, open));
  #endif
  #ifdef LOWLY
    float sun = vLight.x;
  #else
    float sun = crownSun(open, 0.)*vLight.x;
  #endif
  vec3 lit = uSunC*sun*(max(NL, 0.) + vThrough.rgb*((1. - wood)*(vThrough.a + .22*max(-NL, 0.))));
  lit += mix(vec3(.23,.245,.13), vec3(.6,.75,.9), .5 + .5*dot(N, vH))*(vLight.y*mix(.32, 1., open));
  gl_FragColor = vec4(c*lit*vAir.a + vAir.rgb, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #endif
  #ifdef SOFT_EDGE
    gl_FragColor.a = edge;
  #endif
}`;

// kinds are the models, each with the traits of its foliage: tintA, tintB, trans, amb, under. show is the range
// [from, to] in metres over which a card of full size fills in. Undergrowth also has a range over which it goes.
export function* createCards({ parent, name='valley-cards', kinds, Q, shared, seasons, painted, show, gone=null, pixels, plates, loaded }) {
  const phone=Q.name==='phone', high=Q.name==='high', BLOCK=phone ? 164 : 104;
  const quad=new THREE.BufferGeometry();
  quad.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3)); quad.setIndex([0,1,2,1,3,2]);
  const { frames, colour, relief, horizon, strip, parallax }=plates ?? (yield* portraits(kinds,pixels));
  if (!phone) colour.anisotropy=high ? 4 : 1;
  const each=f=>({ value:kinds.map(k=>new THREE.Vector4(...f(k.traits))) }), uSunC=shared.uSunC ?? { value:new THREE.Color(7,5.95,4.48) };
  const { uGale, uShock }={ ...surroundings(), ...shared };
  const uniforms={ ...Object.fromEntries(['uSunDir','uFogCool','uFogWarm','uFogP','uTime'].map(n=>[n,shared[n]])), uGale, uShock, uSunC, uPlate:{value:colour}, uRelief:{value:relief},
    uTintA:each(t=>[...t.tintA,t.amb]), uTintB:each(t=>[...t.tintB,t.under]), uTrans:each(t=>t.trans), uGone:{ value:new THREE.Vector2(...(gone ?? [1e5,2e5])) }, uAxis:{ value:new THREE.Vector2(BREAKER.ax,BREAKER.az) } };
  const soft=high && Q.a2c, canopy=Q.fullWorld && loaded;
  const boughs=canopy && Q.extraHigh && plates.boughLight;
  const willow=canopy && Q.extraHigh ? plates.willow : null;
  const sideFeatures={...(strip && {FIT_TREE:1}),...((parallax || boughs || willow) && {TREE_DEPTH:1}),
    ...(canopy && Q.extraHigh && plates.fine && {FINE_TREE:1}),
    ...(boughs && {BOUGH_LIGHT:1}),...(willow && {WILLOW_KIND:willow.kind})};
  if(willow)uniforms.uWillow={value:willow.sprays};
  if(strip) uniforms.uEdges={ value:strip.bounds };
  if(loaded) Object.assign(uniforms,THREE.UniformsUtils.clone(THREE.UniformsLib.lights),{ uLoaded:{value:loaded}, uFrame:{ value:frames.map(f=>new THREE.Vector3(f.half,f.low,f.high)) } });
  const plate=(range,far,turning)=>new THREE.ShaderMaterial({
    name:name+(far ? '-far' : '')+(turning ? '-season' : ''), side:THREE.DoubleSide, alphaToCoverage:soft,
    defines:{ KINDS:kinds.length, ...(!far && sideFeatures), ...(loaded && {STREAMED:1}), ...(canopy && {CANOPY_SHADE:1}), ...(far && { ONE_VIEW:1 }), ...(turning && { SEASONS:1 }), ...(soft && { SOFT_EDGE:1 }), ...(gone && { LOWLY:1 }), ...(phone && !gone && { FEW_PIXELS:1 }) },
    ...(far && horizon ? {
      uniforms:{ ...uniforms, uHorizon:{ value:horizon.sheet } },
      vertexShader:horizon.vertexShader, fragmentShader:horizon.fragmentShader,
    } : {
      uniforms:{ ...uniforms, uShow:{ value:range } }, lights:!!loaded, vertexShader:VERTEX, fragmentShader:FRAGMENT,
    }),
  });
  const range=new THREE.Vector2(...show), mats=[false,true].map(far=>[false,true].map(turning=>plate(range,far,turning)));
  const spare=[], group=new THREE.Group(); group.name=name; group.userData.materials=mats.flat(); parent.add(group);
  // Where a whole block can use the small sheet or one side view.
  const FAR=gone ? -1 : high ? 420 : phone ? 170 : 260;
  const blocks=[], moving=[], season=[0,0,0,0];

  // One block. Rows of 16 numbers stay in planting order and are dealt out anew as the eye goes round.
  function block(rows, away=null, host=group) {
    const n=rows.length/16, from=Float32Array.from(rows), b=new THREE.InstancedMesh(quad,mats[0][0],n);
    let bounds=canopy && new THREE.Box3();
    let x0=1e9, x1=-1e9, y0=1e9, y1=-1e9, z0=1e9, z1=-1e9, turning=false;
    for (let i=0; i<n; i++) {
      const o=i*16, r=from[o]*.5;
      if(from[o+15]!==1)bounds=null;
      if(bounds){
        // The tall side card can lean back 45 degrees. From above, the
        // horizon portrait projects the full height and width about its centre.
        const x=from[o+12], z=from[o+14], h=from[o+5], y=from[o+13]+h*.5;
        const tall=hypot(r,h*.5), wide=hypot(r,max(tall,h*.708))+hypot(from[o+4],from[o+6]);
        const {min:a,max:b}=bounds;
        a.set(min(a.x,x-wide),min(a.y,y-tall),min(a.z,z-wide));
        b.set(max(b.x,x+wide),max(b.y,y+tall),max(b.z,z+wide));
      }
      x0=min(x0,from[o+12]-r); x1=max(x1,from[o+12]+r); z0=min(z0,from[o+14]-r); z1=max(z1,from[o+14]+r); y0=min(y0,from[o+13]); y1=max(y1,from[o+13]+from[o+5]*1.1);
      if (from[o+15]!==1) { const h=from[o+5]*1.1; x0=min(x0,from[o+12]-h); x1=max(x1,from[o+12]+h); z0=min(z0,from[o+14]-h); z1=max(z1,from[o+14]+h); y0=min(y0,from[o+13]-h); }
      turning ||= from[o+3]>.004 || from[o+7]>.004;
    }
    b.name=name+'-block'; b.renderOrder=3; b.matrixAutoUpdate=false; b.instanceMatrix.setUsage(gone ? THREE.StaticDrawUsage : THREE.DynamicDrawUsage); b.instanceMatrix.array.set(from);
    b.boundingSphere=new THREE.Sphere(new THREE.Vector3((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),hypot(x1-x0,y1-y0,z1-z0)/2+1);
    const own=away && plate(new THREE.Vector2(...away),false,turning); if (own) { spare.push(own); b.material=own; }
    host.add(b);
    return { mesh:b, n, from, bounds, box:[x0,x1,z0,z1], turning, own, keys:new Float32Array(n), order:null, side:-1, x:1e9, z:1e9, whole:null, parts:false, eyeX:NaN, eyeZ:NaN, d:0 };
  }

  // The footprint stays fixed even when the ground lifts. Keep the last
  // distance per block so a turn can reveal one skipped on earlier steps.
  function distance(b,x,z) {
    if (b.eyeX===x && b.eyeZ===z) return b.d;
    b.eyeX=x; b.eyeZ=z;
    const box=b.box;
    return b.d=hypot(max(box[0]-x,0,x-box[1]),max(box[2]-z,0,z-box[3]));
  }

  // Nearest first: whatever stands behind the first crowns is then never shaded.
  function arrange(b, eyeX, eyeZ, dx, dz, close) {
    const { n, from, keys, mesh }=b, out=mesh.instanceMatrix.array;
    b.order ||= Uint32Array.from({ length:n },(_,i)=>i);
    for (let i=0; i<n; i++) { const x=from[i*16+12]-eyeX, z=from[i*16+14]-eyeZ; keys[i]=close ? x*x+z*z : x*dx+z*dz; }
    b.order.sort((p,q)=>keys[p]-keys[q]);
    for (let i=0; i<n; i++) { const p=b.order[i]*16; for (let e=0; e<16; e++) out[i*16+e]=from[p+e]; }
    mesh.instanceMatrix.needsUpdate=true;
  }

  return {
    group, frames,
    // trees: typed or plain lists from plantForest. size(i) gives [scale, height scale]. Trees beyond the
    // painted season map bring their own snow, autumn and woodland.
    sow(trees, model, size, away=null, host=group) {
      const cells=new Map(), E=new Array(16);
      for (let i=0; i<trees.x.length; i++) {
        const k=model(trees.kind[i]), { half, low, high:top }=frames[k], [s,tall]=size(trees,i), x=trees.x[i], z=trees.z[i];
        if (trees.snow) { season[0]=trees.snow[i]; season[1]=trees.autumn[i]; season[2]=trees.wood[i]; } else seasonAt(seasons,x,z,season);
        const sy=(top-low)*tall, tone=trees.tone ? trees.tone[i] : 1;
        const { broad }=kinds[k];
        E[0]=2*half*s; E[1]=trees.a[i]; E[2]=loaded?(trees.h?.[i]??.5):1; E[3]=season[0]*(broad ? .85 : 1);
        E[4]=trees.leanX[i]*sy; E[5]=sy; E[6]=trees.leanZ[i]*sy; E[7]=(trees.autumn?.[i] ?? season[1])*(broad || !painted ? 1 : .19);
        E[8]=tone; E[9]=grade(s)*(kinds[k].range??1); E[10]=k; E[11]=season[2];
        E[12]=x; E[13]=trees.y[i]+low*tall; E[14]=z; E[15]=1;
        const tilt=trees.tilt?.[i]; if (tilt) { const [ax,az]=trees.axis, off=low*tall*Math.sin(tilt); E[12]-=az*off; E[13]=trees.y[i]+low*tall*Math.cos(tilt); E[14]+=ax*off; E[15]=1+tilt; }
        const wide=trees.snow ? 420 : BLOCK, single=away || trees.root;
        const a=single ? 0 : floor(x/wide), b=single ? 0 : floor(z/wide), key=a*4096+b;
        if (!cells.has(key)) cells.set(key,{ rows:[], of:floor(a/2)*4096+floor(b/2) });
        cells.get(key).rows.push(...E);
      }
      const made=[...cells.values()].map(c=>({ of:c.of, b:block(c.rows,away,host) }));
      // One small stand on moving ground. Keep the low edge of each
      // portrait attached to its own trunk even after sorting by distance.
      if (trees.root && made.length) {
        const {b}=made[0], low=trees.y.map((y,i)=>b.from[i*16+13]-y);
        b.bounds=null;
        b.mesh.boundingSphere.radius+=4;
        moving.push(()=>{
          const matrix=b.mesh.instanceMatrix;
          for(let i=0;i<b.n;i++) {
            const j=b.order?.[i] ?? i;
            matrix.array[i*16+13]=b.from[j*16+13]=trees.y[j]+low[j];
          }
          matrix.needsUpdate=true;
        });
      }
      // In the distance four neighbours are drawn as one.
      if (!away && !trees.snow) for (const of of new Set(made.map(m=>m.of))) {
        const parts=made.filter(m=>m.of===of).map(m=>m.b); if (parts.length<2) continue;
        const all=new Float32Array(parts.reduce((n,p)=>n+p.from.length,0)); let o=0;
        for (const p of parts) { all.set(p.from,o); o+=p.from.length; }
        const whole=block(all,null,host); whole.parts=true; whole.mesh.visible=false; for (const p of parts) p.whole=whole;
        blocks.push(whole); // before its parts, which look at it
      }
      blocks.push(...made.map(m=>m.b));
      return made.map(m=>m.b.mesh);
    },
    // One block that comes and goes with the walker, its rows of 16 numbers filled in already.
    put(rows) { const b=block(rows); blocks.push(b); return b; },
    drop(b) { blocks.splice(blocks.indexOf(b),1); group.remove(b.mesh); b.mesh.dispose(); },
    // Ground and woods are drawn together from the nearest on, so that each hides what the other need not draw.
    update(x, z, lifted=false, frustum=null, through=false,hidden=null) {
      if(lifted) for(const follow of moving) follow();
      // Both eyes share the opaque instance buffer. Sorting it for the
      // other bank and back again on every frame only changes overdraw.
      let turns=gone || (canopy && through) ? 0 : phone ? 1 : 3;
      for (const b of blocks) {
        const { mesh, box }=b;
        // Only a merged block needs its distance before culling. Its
        // children must know which level won even when it is off screen.
        if (b.parts) mesh.visible=distance(b,x,z)>FAR; else if (b.whole) mesh.visible=b.whole.d<=FAR; else if(canopy) mesh.visible=true;
        if (frustum && mesh.visible && b.bounds && !frustum.intersectsBox(b.bounds)) mesh.visible=false;
        if (hidden && mesh.visible && b.bounds && !b.own && hidden(b)) mesh.visible=false;
        if (!mesh.visible && !b.own) continue;
        const d=b.parts ? b.d : distance(b,x,z);
        if(strip) mesh.geometry=d<68 ? strip.geometry : quad;
        mesh.renderOrder=orderAt(max(d,26)-9);
        if (!b.own) mesh.material=mats[d>FAR ? 1 : 0][b.turning ? 1 : 0];
        if (!turns || (b.x===x && b.z===z)) continue;
        // Sorted again after a few steps, or once the block is seen from another side.
        const cx=(box[0]+box[1])/2, cz=(box[2]+box[3])/2, close=d<60;
        const side=close ? 16 : round((atan2(cz-z,cx-x)/PI+1)*8)%16;
        if (side===b.side && !(close && hypot(b.x-x,b.z-z)>14)) continue;
        const l=hypot(cx-x,cz-z) || 1;
        arrange(b,x,z,(cx-x)/l,(cz-z)/l,close);
        b.side=side; b.x=x; b.z=z; turns--;
      }
    },
    sunC:uSunC,
    count:()=>blocks.reduce((n,b)=>n+(b.parts ? 0 : b.n),0),
    dispose() {
      horizon?.sheet.dispose(); strip?.geometry.dispose(); strip?.bounds.dispose(); willow?.sprays.dispose();
      for (const m of [...mats.flat(),...spare,colour,relief,quad]) m.dispose();
      for (const b of blocks) b.mesh.dispose();
    },
  };
}

// Where something d metres away comes among the ground tiles and tree blocks.
export const orderAt=d=>2+min(.99,abs(d)/5000);
