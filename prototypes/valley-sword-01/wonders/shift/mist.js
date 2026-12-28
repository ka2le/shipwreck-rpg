import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';

// Keep the valley sky and weather. These banks lie entirely inside the
// pass, with a higher one behind the summit and spray across its foot.
export function mist(root,shared,summit) {
  const uTime={value:0}, uRidge={value:summit};
  function bank(z,y,width,height,opacity,layer) {
    const material=new ShaderMaterial({
      uniforms:{uNoise:shared.uNoise,uTime,uRidge,uOpacity:{value:opacity}},
      transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 vBank;
        varying vec3 vWorld;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          vWorld=p.xyz;
          vBank=2.*uv-1.;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`
        varying vec2 vBank;
        varying vec3 vWorld;
        uniform sampler2D uNoise;
        uniform vec3 uRidge;
        uniform float uTime,uOpacity;
        void main(){
          vec2 uv=vec2(vWorld.x*.00165+vWorld.z*.0015,vBank.y*.287);
          uv+=uTime*vec2(-.004,.0006);
          vec4 cloud=texture2D(uNoise,uv);
          vec4 eddy=texture2D(uNoise,uv*2.7+.17*cloud.gb+uTime*vec2(.0003,.0009));
          // A little more vapour wells up under each group of falls.
          float dx=vWorld.x-uRidge.x;
          float d=min(abs(dx+158.),min(abs(dx+32.),abs(dx-132.)));
          float spray=(1.-smoothstep(0.,68.,d))*(.5+.5*eddy.b);
          float h=vBank.y+.17*sin(7.6*uv.x)-.12*spray;
          float n=dot(cloud.rg,vec2(.62,.15))+dot(eddy.ra,vec2(.17,.08));
          float body=n+.15*spray-.62*abs(h);
          float edge=1.-smoothstep(.59,1.,max(abs(vBank.x),abs(vBank.y)));
          float a=edge*uOpacity*smoothstep(.15,.55,body);
          vec3 c=mix(vec3(.21,.32,.45),vec3(.76,.83,.88),.57+.56*h+.38*(n-.5));
          c=mix(c,vec3(1.34,1.14,.91),.54*smoothstep(.12,.42,h+.55*(eddy.r-.5)));
          gl_FragColor=vec4(c,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const sheet=new Mesh(new PlaneGeometry(width,height),material);
    sheet.position.set(-56,y,z);
    sheet.renderOrder=layer;
    root.add(sheet);
  }
  bank(-1860,252,2050,278,.74,2);
  bank(-1576,185,1730,155,.90,4);
  bank(-1515,215,1450,85,.54,5);
  return t=>uTime.value=t;
}
