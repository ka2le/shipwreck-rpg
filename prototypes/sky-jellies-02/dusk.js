import * as THREE from 'three';

// The last sun sits just over the pass. High cirrus catches a little of
// the warm light while the upper sky deepens behind the bells.
const evening=/* glsl */`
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
    vec3 color=mix(vec3(.48,.38,.45),vec3(.044,.094,.227),smoothstep(.12,.56,y));
    color=mix(color,vec3(.006,.013,.047),smoothstep(.39,1.,y));
    color+=vec3(.91,.34,.12)*pow(light,5.)*(1.-smoothstep(.24,.62,y));
    vec2 p=d.xz/(y+.15);
    vec2 q=p*vec2(.52,.38)+uTime*vec2(.00068,-.00015);
    vec2 wind=texture2D(uNoise,q*.63).rg-.5;
    float veil=texture2D(uNoise,q+wind*.13).r;
    float comb=texture2D(uNoise,q*vec2(4.,1.4)+wind*.39).g;
    float silk=texture2D(uNoise,q*vec2(8.,1.3)+wind*.54).r;
    float cirrus=smoothstep(.47,.71,.47*veil+.32*comb+.21*silk);
    color+=mix(vec3(.054,.07,.131),vec3(.74,.37,.31),pow(light,5.))*
      cirrus*(1.-.91*smoothstep(.46,.93,y));
    color+=vec3(1.,.51,.21)*(.77*pow(light,34.)+3.1*pow(light,642.));
    // The first faint points of starlight only show well above the horizon.
    vec2 field=d.xz/(d.y+1.23)*198.;
    vec2 cell=floor(field);
    vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
    h+=dot(h,h.yzx+33.33);
    vec3 rnd=fract((h.xxy+h.yzz)*h.zyx);
    float star=length(fract(field)-.22-rnd.xy*.56);
    float radius=.05+.73*fwidth(field.x);
    float dust=1.-smoothstep(.015,radius,star);
    color+=vec3(.15,.22,.33)*dust*smoothstep(.978,1.,rnd.z)*smoothstep(.46,.89,y);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <dithering_fragment>
  }`;

// This thin layer passes in front of the swimmers. Sample the cloud deck
// where the eye ray meets it, so it moves relative to the stars as we walk.
const banks=/* glsl */`
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform sampler2D uNoise;
  varying vec3 vD;
  void main(){
    vec3 d=normalize(vD);
    float west=max(0.,dot(d,normalize(vec3(uSunDir.x,.31,uSunDir.z))));
    float height=max(0.,154.-cameraPosition.y);
    vec2 at=cameraPosition.xz+d.xz*(height/max(.076,d.y));
    vec2 q=(at+vec2(.95,-1.69)*uTime)*vec2(.00161,.00112);
    vec3 eddy=texture2D(uNoise,q*.4).rgb-.5;
    vec3 form=texture2D(uNoise,q+.14*eddy.xy).rgb;
    float detail=texture2D(uNoise,q*2.7+.23*form.rg).b;
    float n=.41*form.r+.18*form.g+.21*detail+.2*(eddy.b+.5);
    float cover=smoothstep(.445,.645,n)*smoothstep(.11,.29,d.y)*
      (1.-.96*smoothstep(.38,.76,d.y))*smoothstep(0.,94.,height);
    vec3 edge=mix(vec3(.29,.27,.39),vec3(2.07,1.05,.54),pow(west,4.));
    vec3 shade=mix(vec3(.021,.048,.125),vec3(.41,.164,.142),pow(west,6.));
    vec3 color=mix(edge,shade,smoothstep(.46,.615,n+.038*eddy.g));
    gl_FragColor=vec4(color,.86*cover);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function dusk(scene,world,shared) {
  world.look({sun:2.55,sky:1.41,exposure:.76,mist:.0085});
  const sky=scene.getObjectByName('sky');
  sky.material.fragmentShader=evening;
  sky.material.needsUpdate=true;
  const bank=new THREE.Mesh(
    new THREE.SphereGeometry(1,40,14,0,Math.PI*2,.41,1.12),
    new THREE.ShaderMaterial({
      vertexShader:sky.material.vertexShader,fragmentShader:banks,
      uniforms:sky.material.uniforms,side:THREE.BackSide,transparent:true,depthWrite:false
    })
  );
  bank.renderOrder=-1;
  sky.add(bank);
  shared.uFogWarm.value.setRGB(.82,.43,.29);
  return ()=>shared.uFogCool.value.setRGB(.21,.29,.45);
}
