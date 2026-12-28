// The sky over the hollow: a low moon, a curtain of northern light, thin cloud and stars. The dome shows it and the ice
// mirrors it, so it is one function of the direction.
export const MOON=[-.05,.225,1];
export const NIGHT=/* glsl */`
uniform sampler2D uGrain; uniform float uTime;
vec3 nightSky(vec3 d, float fine) {
  float h = max(d.y, 0.);
  vec3 sky = mix(vec3(.43,.29,.47), vec3(.062,.088,.26), smoothstep(0., .27, h));
  sky = mix(sky, vec3(.006,.011,.054), smoothstep(.21, .62, h));
  vec2 at = d.xz/(h + .14);
  float cloud = texture2D(uGrain, at*vec2(.07,.17) + uTime*vec2(.0006,.0002)).g, mist = texture2D(uGrain, at*vec2(.28,.65) + uTime*.0011).b;
  sky += smoothstep(.49, .7, .7*cloud + .3*mist)*vec3(.15,.12,.24)*(.8 - h);
  // Two curtains, the nearer one brighter. Their folds wander slowly.
  for (int i = 0; i < 2; i++) {
    float k = float(i), w = uTime*(.05 + .03*k) + k*2.1;
    float hem = h - .27 - .16*k - .055*sin(d.x*(6. - 2.*k) + d.z*3. + w) - .04*cos(d.x*13. - w*1.4);
    float strands = texture2D(uGrain, vec2(d.x*1.7 + .17*h + .03*sin(w), d.z*.99 + k*.37)).r;
    float veil = smoothstep(-.03, .025, hem)*exp(-(5.2 - 1.6*k)*max(hem, 0.))*strands*(1. - .55*k);
    sky += (mix(vec3(.02,.50,.36), vec3(.24,.16,.52), smoothstep(.02, .34, hem)))*veil*(.55 + .45*smoothstep(-.4, .7, d.z));
  }
  vec2 grid = at*86., star = floor(grid); float spark = fract(sin(dot(star, vec2(21.112,6.17)))*27517.);
  sky += fine*step(.993, spark)*(.6 + .4*sin(uTime*(1. + 3.*fract(spark*771.)) + spark*900.))*smoothstep(.14, .34, h)*(1. - smoothstep(0., .135, length(fract(grid) - .5)));
  vec3 m = d - normalize(vec3(${MOON.map(v=>v.toFixed(3)).join()})); float r = length(m);
  sky += vec3(.26,.46,.88)*exp(-24.*max(0., r - .076)) + vec3(.08,.12,.24)*exp(-5.*r);
  float seas = texture2D(uGrain, m.xy*4.6 + .3).r + texture2D(uGrain, m.xy*11.).g*.36;
  return mix(sky, vec3(1.18,1.59,2.)*(.14 + seas*1.27), 1. - smoothstep(.055 + .02*fine, .1 - .0235*fine, r));
}`;
