// The last light over the west peaks. Keep the valley sky sphere, noise atlas
// and clock, so the sky follows the same winds all the way up the pass.
export function dusk(scene,world,shared) {
  world.look({sun:2.9,sky:1.55,exposure:.76,mist:.0085});
  const sky=scene.getObjectByName('sky');
  sky.material.fragmentShader=/* glsl */`
    #include <common>
    #include <dithering_pars_fragment>
    uniform float uTime;
    uniform vec3 uSunDir;
    uniform sampler2D uNoise;
    varying vec3 vD;
    void main(){
      vec3 d=normalize(vD);
      float y=max(0.,d.y);
      vec3 west=normalize(vec3(uSunDir.x,.31,uSunDir.z));
      float light=max(0.,dot(west,d));
      vec3 color=mix(vec3(.57,.51,.51),vec3(.063,.15,.29),smoothstep(.15,.55,y));
      color=mix(color,vec3(.008,.025,.089),smoothstep(.46,1.,y));
      color+=vec3(1.,.51,.24)*pow(light,5.)*(1.-smoothstep(.30,.66,y));
      vec2 p=d.xz/(y+.11);
      vec2 q=p*vec2(.44,.55)+uTime*vec2(.002,-.0006);
      float low=texture2D(uNoise,q).r;
      vec2 eddy=texture2D(uNoise,q*.49).gb;
      float folds=texture2D(uNoise,q*2.6+.12*eddy).g;
      float cirrus=texture2D(uNoise,q*3.1*vec2(.35,1.)-.15*eddy).r;
      float cloud=.53*low+.27*folds+.20*cirrus;
      float coverage=smoothstep(.41,.64,cloud)*smoothstep(.07,.20,y)*(1.-.77*smoothstep(.38,.80,y));
      vec3 edge=mix(vec3(.49,.50,.66),vec3(2.4,1.08,.56),pow(light,3.));
      vec3 shade=mix(vec3(.082,.12,.23),vec3(.52,.32,.4),pow(light,4.));
      color=mix(color,mix(edge,shade,smoothstep(.48,.69,cloud)),coverage*.81);
      color+=vec3(1.,.56,.31)*(.56*pow(light,46.)+2.2*pow(light,500.));
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <dithering_fragment>
    }`;
  sky.material.needsUpdate=true;
  shared.uFogWarm.value.setRGB(.82,.43,.29);
  return ()=>shared.uFogCool.value.setRGB(.21,.29,.45);
}
