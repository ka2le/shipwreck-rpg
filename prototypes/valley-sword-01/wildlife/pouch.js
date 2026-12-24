import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial } from 'three';

// The mouth lies between the two gold rails. The chamber extends from
// their lip along local -X, down through the receptacle of the flower.
export function makePouch(honeycomb,phone) {
  const root=new Group();
  root.name='Nectar chamber';
  root.position.set(.428,.408,0);
  root.rotation.z=.65;
  root.visible=false;
  const positions=[],uv=[],kind=[],triangles=[];
  function sheet(rows,cols,fn) {
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      const [x,y,z,u,v,k]=fn(i/rows,j/cols);
      const n=kind.length;
      positions.push(x,y,z);
      uv.push(u,v);
      kind.push(k);
      if(i && j) triangles.push(n-cols-2,n-cols-1,n-1,n-1,n-cols-1,n);
    }
  }
  const tau=Math.PI*2;
  // Swollen ridges continue from the lip down the translucent pouch.
  sheet(phone?36:64,phone?96:160,(t,u)=>{
    const a=tau*u, h=a+t*.45+.06*Math.sin(t*7+a*3);
    const fold=1+.09*Math.sin(h*9)+.032*Math.sin(h*18)+.017*Math.cos(h*36);
    const r=fold*(1+.11*Math.sin(t*16)-.43*t*t)*(1-t**12);
    const lip=.032*Math.exp(-((t-.05)**2)/.001);
    return [-t*.51, Math.sin(a)*(.13*r+lip), Math.cos(a)*(.085*r+lip*.48),u,t,0];
  });
  // Overlapping inner bracts curve into a star when the pouch squeezes.
  for(let n=0;n<11;n++) {
    const offset=n*tau/11;
    sheet(22,12,(v,u)=>{
      const w=u*2-1;
      const a=offset+.45*v+.43*w*Math.sin(Math.PI*(.18+.82*v))**.73;
      const r=(.89-.86*v**1.25)*(.84+.19*w*w-.065*Math.exp(-w*w*55));
      const t=.51+v*.345-.065*Math.sin(Math.PI*v)+.02*Math.cos(n*4);
      return [-t*.51,Math.sin(a)*.12*r,Math.cos(a)*.079*r,u,v,1];
    });
  }
  // Drops of sap on the folds share their travelling pressure wave.
  for(let n=0;n<64;n++) {
    const t=.24+.39*((n*37)%67)/67, a=n*2.39996;
    const r=.0011+.003*(.5+.5*Math.cos(n*27))**2;
    sheet(5,7,(v,u)=>{
      const h=(v-.5)*Math.PI, b=u*tau;
      return [-.51*t+r*1.6*Math.sin(h), .084*Math.sin(a)+r*Math.cos(h)*Math.cos(b),
        .054*Math.cos(a)+r*.67*Math.cos(h)*Math.sin(b),u,v,2];
    });
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setAttribute('kind',new Float32BufferAttribute(kind,1));
  geometry.setIndex(triangles);
  const uniforms={honeycomb:{value:honeycomb}, squeeze:{value:0}, time:{value:0}};
  const surface=new ShaderMaterial({
    side:DoubleSide, uniforms,
    vertexShader:`
      uniform float squeeze,time;
      attribute float kind;
      varying vec3 pos;
      varying vec2 st;
      varying float part,fold;
      void main(){
        vec3 p=position;
        st=uv;
        part=kind;
        float depth=-p.x/.51;
        float wave=sin(23.*depth-9.*time);
        float pressure=exp(-pow(abs(depth-.53-.19*sin(4.*time))*5.,2.));
        float k=1.+.065*wave-(.18+.4*pressure)*squeeze;
        fold=pressure*squeeze;
        if(kind>.5 && kind<1.5){
          float tip=pow(uv.y,2.);
          p.x+=tip*(.048*wave+.082*squeeze);
          k+=tip*(.4-1.1*squeeze);
        }
        float twist=.13*sin(time*3.+depth*6.)+.18*squeeze;
        float c=cos(twist),s=sin(twist);
        p.yz=mat2(c,s,-s,c)*p.yz*k;
        pos=(modelViewMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      uniform sampler2D honeycomb;
      uniform float squeeze;
      varying vec3 pos;
      varying vec2 st;
      varying float part,fold;
      void main(){
        vec3 eye=normalize(-pos);
        vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
        vec3 sun=normalize(vec3(-.25,.8,.42));
        float glint=pow(max(0.,dot(n,normalize(sun+eye))),34.);
        float rim=pow(1.-abs(dot(n,eye)),3.);
        vec3 nectar=texture2D(honeycomb,vec2(.94-.83*st.y,.5+.49*cos(st.x*12.56637))).rgb;
        vec3 pigment;
        if(part<.5){
          float ribs=sin(56.5487*st.x+st.y*4.);
          pigment=nectar*vec3(1.65,.83,.43)*(.75+.17*ribs);
          pigment+=vec3(.5,.2,.04)*exp(-pow(abs(st.y-.05)*45.,2.));
        }else if(part<1.5){
          float mid=abs(st.x-.5)*2.;
          float grain=.8+.2*sin(st.x*73.+st.y*4.);
          pigment=mix(vec3(.045,.15,.035),vec3(.82,.31,.024),smoothstep(.2,.87,st.y));
          pigment*=grain*(.62+nectar.r*.7);
          pigment+=vec3(.74,.53,.17)*(exp(-mid*24.)+.7*pow(mid,10.));
        }else{
          pigment=vec3(.52,.28,.09)*(.2+rim*3.);
          glint*=4.;
        }
        vec3 col=pigment*(.72+.35*dot(n,sun)+.35*fold);
        col*=vec3(1.,1.-.44*squeeze,1.-.36*squeeze);
        col+=vec3(1.,.72,.38)*(.42*glint+.13*rim);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  root.add(new Mesh(geometry,surface));
  return {
    root,
    update(time,squeeze,spread){
      uniforms.time.value=time;
      uniforms.squeeze.value=squeeze;
      root.visible=spread>.01;
      root.scale.set(1,spread,spread);
    }
  };
}
