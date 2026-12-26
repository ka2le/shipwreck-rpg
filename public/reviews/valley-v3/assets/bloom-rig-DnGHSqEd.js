import{G as te,c as se,F as O,l as ne,D as ae,d as ie,V,M as X}from"./three.module-DtAEeITB.js";function ce(b,j){const f=new te;f.name="Nectar chamber",f.position.set(.428,.408,0),f.rotation.z=.65,f.visible=!1;const R=[],D=[],y=[],h=[];function k(o,c,s){for(let n=0;n<=o;n++)for(let a=0;a<=c;a++){const[u,l,m,z,T,I]=s(n/o,a/c),g=y.length;R.push(u,l,m),D.push(z,T),y.push(I),n&&a&&h.push(g-c-2,g-c-1,g-1,g-1,g-c-1,g)}}const P=Math.PI*2;k(j?36:64,j?96:160,(o,c)=>{const s=P*c,n=s+o*.45+.06*Math.sin(o*7+s*3),u=(1+.09*Math.sin(n*9)+.032*Math.sin(n*18)+.017*Math.cos(n*36))*(1+.11*Math.sin(o*16)-.43*o*o)*(1-o**12),l=.032*Math.exp(-((o-.05)**2)/.001);return[-o*.51,Math.sin(s)*(.13*u+l),Math.cos(s)*(.085*u+l*.48),c,o,0]});for(let o=0;o<11;o++){const c=o*P/11;k(22,12,(s,n)=>{const a=n*2-1,u=c+.45*s+.43*a*Math.sin(Math.PI*(.18+.82*s))**.73,l=(.89-.86*s**1.25)*(.84+.19*a*a-.065*Math.exp(-a*a*55));return[-(.51+s*.345-.065*Math.sin(Math.PI*s)+.02*Math.cos(o*4))*.51,Math.sin(u)*.12*l,Math.cos(u)*.079*l,n,s,1]})}for(let o=0;o<64;o++){const c=.24+.39*(o*37%67)/67,s=o*2.39996,n=.0011+.003*(.5+.5*Math.cos(o*27))**2;k(5,7,(a,u)=>{const l=(a-.5)*Math.PI,m=u*P;return[-.51*c+n*1.6*Math.sin(l),.084*Math.sin(s)+n*Math.cos(l)*Math.cos(m),.054*Math.cos(s)+n*.67*Math.cos(l)*Math.sin(m),u,a,2]})}const w=new se;w.setAttribute("position",new O(R,3)),w.setAttribute("uv",new O(D,2)),w.setAttribute("kind",new O(y,1)),w.setIndex(h);const M={honeycomb:{value:b},squeeze:{value:0},time:{value:0}},x=new ne({side:ae,uniforms:M,vertexShader:`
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
      }`,fragmentShader:`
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
      }`});return f.add(new ie(w,x)),{root:f,update(o,c,s){M.time.value=o,M.squeeze.value=c,f.visible=s>.01,f.scale.set(1,s,s)}}}const{lerp:_,smoothstep:d}=X,{atan2:N,cos:oe,sin:v,hypot:$}=Math,ee=b=>N(v(b),oe(b));function le(b,j,{bites:f,quality:R,reduced:D}){const y=b.scene,h=new te,k=[],P=[],w=b.animations.find(e=>e.name==="Brace").tracks[0].createInterpolant(),M=y.getObjectByName("Bill"),x=y.getObjectByName("Pouch"),o=ce(x.material.map,R==="phone"),c=.1;h.name="Pelican hinge",h.position.y=c,y.add(h),h.add(M,x,o.root),M.position.y=x.position.y=-c,y.traverse(e=>{e.material?.name==="Dew"&&e.morphTargetInfluences&&P.push(e),e.morphTargetInfluences&&e!==M&&e!==x&&k.push(e)});const s=new V,n=new V,a=new V,u=new V;let l=0,m=0,z=0,T=0,I=0,g=0,Y,Z,C,H,L;const A=D?.12:1;function B(e,t){const i=w.evaluate(e);for(const r of k)r.morphTargetInfluences.splice(0,i.length,...i);const p=w.evaluate(t);for(const r of[M,x])r.morphTargetInfluences.splice(0,p.length,...p)}function F(e,t,i,p,r,G=r){h.position.y=c+.045*G;for(const S of k)S.scale.y=1-(S.material.name==="Florets"?.35:.63)*G;h.rotation.set(0,e,t,"YXZ"),h.scale.set(i,1,p);for(const S of P)S.visible=r<.1;x.material.emissiveIntensity=1+r*2.7,M.material.emissive.setRGB(.42*r,.065*r,.004*r)}function U(e){l+=e;const t=.3+.235*(1-oe(2.1*l+.28*v(1.7*l)));B(t,t)}function E(){o.root.visible=!1,F(0,0,1,1,0),l=m=z=0,U(0)}function J(e){j.worldToLocal(a.set(e.x,e.y,e.z)),m+=ee(N(-a.z,a.x)-m),z=X.clamp(N(a.y-c*y.scale.x,$(a.x,a.z))-.58,-.34,.1)}function K(){Y=h.rotation.y,Z=h.rotation.z,C=h.scale.x,H=h.scale.z,L=(h.position.y-c)/.045}function Q(){T=N(s.x-n.x,s.z-n.z),I=N(n.y-s.y,$(s.x-n.x,s.z-n.z))}function W(e,t){const i=o.root;i.localToWorld(s.set(-e,.004*A*v(7*t),.002*A*v(5*t))),i.localToWorld(n.set(-.435,.005,0)),Q(),g=.044*A*v(6*t)}const q={origin:j.position,place(e){q.id=e,E(),f.add(q)},leave(){f.remove(q)},reset:E,state:()=>f.motion(q),update(e){q.state()==="Feeding"&&U(e)},focus(e){m=0,J(e)},warn(e,t){J(e);const i=d(t,.5,1);F(m*t,(z+.025)*t+.12*v(Math.PI*t),1-.14*t,1+.8*t,t),B(_(.5,1.05,t),_(.64,.3,i)),K()},grab(e,t){const i=Math.min(1,t),p=d(i,0,.39),r=d(i,.22,1);F(m,z+.025*(1-p)+.3*r,.86+.345*p-.2*r,1.8+.41*p,1-r*.7,1),B(1.05+1.25*r,.3),o.update(i*.82,0,d(i,.14,.4)),W(-.11+.17*r,i);const G=d(i,0,.34),S=d(i,.19,.53);T=e.yaw+ee(T-e.yaw)*G,I=_(e.pitch,I,G),s.lerp(a.set(e.x,e.y+e.bob,e.z),1-S)},swallow(e){e=Math.min(e,1);const t=.88*Math.exp(-((e-.49)**2)/.024)+.34*Math.exp(-((e-.87)**2)/.008);F(m,z+.3+.055*A*v(e*8),1.005-.1*t,2.21-.36*t,.3,1),B(2.3+.36*v(Math.PI*e),.3),o.update(.82+1.65*e,t,1),W(.06+.06*v(e*Math.PI)-.017*t,1+1.65*e)},spit(e,t){const i=d(t,0,.36),p=X.clamp((t-.23)/.77,0,1);if(F(m,z+.3-.28*i,1.005+.12*i,2.21,.3+.44*i,1),B(2.3-1.6*i,.3),o.update(2.47+t,0,1-d(t,.24,.49)),W(.06-.136*d(t,0,.23),2.65+t),p>0){u.lengthSq()===0&&u.copy(s);const r=1-(1-p)**1.4;s.copy(u).lerp(a.set(e.x,e.y,e.z),r),s.y+=(D?.46:1.55)*4*p*(1-p),n.lerp(q.origin,d(p,0,.54)),n.y+=1.75*d(p,0,.54),Q(),g=.072*A*v(p*Math.PI*2)}else u.setScalar(0);K()},recover(e){const t=1-e;F(Y*t,Z*t,_(1,C,t),_(1,H,t),.72*t,L*t),B(.3+.59*t,.3+.48*v(Math.PI*e)),o.root.visible=!1},get pitch(){return I},view(e){e.position.copy(s),e.rotation.set(I,T,g,"YXZ")}};return q}export{le as b};
