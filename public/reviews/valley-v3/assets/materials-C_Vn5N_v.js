import{V as B,Q as Z,h as ee,n as te,c as re,F as T,B as ae,ag as H,C,K as E,D as I,Y as ie}from"./three.module-DtAEeITB.js";const P=Math.PI*2,J=(o,e,r)=>o<e?e:o>r?r:o,W=(o,e,r)=>o+(e-o)*r,de=(o,e,r)=>{const t=J((r-o)/(e-o),0,1);return t*t*(3-2*t)},ve=o=>(o=(o+Math.PI)%P,o<0&&(o+=P),o-Math.PI);function Q(o){let e=o>>>0;return()=>{e=e+1831565813|0;let r=Math.imul(e^e>>>15,1|e);return r=r+Math.imul(r^r>>>7,61|r)^r,((r^r>>>14)>>>0)/4294967296}}function he(o){const e=Q(o);return e.range=(r,t)=>r+(t-r)*e(),e.pick=r=>r[Math.floor(e()*r.length)],e.sign=()=>e()<.5?-1:1,e.gauss=()=>(e()+e()+e()+e()-2)*.9,e}function ge(o){const e=Q(o^2654435769),r=Array.from({length:256},(m,p)=>p);for(let m=255;m>0;m--){const p=Math.floor(e()*(m+1)),g=r[m];r[m]=r[p],r[p]=g}const t=new Uint8Array(512);for(let m=0;m<512;m++)t[m]=r[m&255];const f=new Float32Array(256),c=new Float32Array(256),a=new Float32Array(256);for(let m=0;m<256;m++){const p=e()*P;f[m]=Math.cos(p),c[m]=Math.sin(p),a[m]=e()*2-1}const n=(m,p,g,b,h,x)=>{const v=f[m]*h+c[m]*x,z=f[p]*(h-1)+c[p]*x,L=f[g]*h+c[g]*(x-1),y=f[b]*(h-1)+c[b]*(x-1),F=h*h*h*(h*(h*6-15)+10),R=x*x*x*(x*(x*6-15)+10),A=v+(z-v)*F,N=L+(y-L)*F;return(A+(N-A)*R)*1.42},l=(m,p)=>{const g=Math.floor(m),b=Math.floor(p),h=g&255,x=b&255,v=t[h]+x,z=t[h+1]+x;return n(t[v],t[z],t[v+1],t[z+1],m-g,p-b)},s=(m,p,g,b)=>{const h=Math.floor(m),x=Math.floor(p),v=(h%g+g)%g,z=(x%b+b)%b,L=v+1===g?0:v+1,y=z+1===b?0:z+1;return n(t[t[v]+z],t[t[L]+z],t[t[v]+y],t[t[L]+y],m-h,p-x)};return{n2:l,n3:(m,p,g)=>{const b=Math.floor(m),h=Math.floor(p),x=Math.floor(g);let v=m-b,z=p-h,L=g-x;v=v*v*(3-2*v),z=z*z*(3-2*z),L=L*L*(3-2*L);const y=(A,N,V)=>a[t[t[t[b+A&255]+(h+N&255)]+(x+V&255)]],F=W(W(y(0,0,0),y(1,0,0),v),W(y(0,1,0),y(1,1,0),v),z),R=W(W(y(0,0,1),y(1,0,1),v),W(y(0,1,1),y(1,1,1),v),z);return W(F,R,L)},tile:s,fbm:(m,p,g=4)=>{let b=0,h=.5,x=1;for(let v=0;v<g;v++)b+=h*l(m*x+v*17.3,p*x-v*9.1),h*=.5,x*=2.03;return b},ridge:(m,p,g=4)=>{let b=0,h=.5,x=1,v=1;for(let z=0;z<g;z++){let L=1-Math.abs(l(m*x+z*11.7,p*x+z*5.3));L*=L,b+=h*L*v,v=J(L*1.6,0,1),h*=.5,x*=2.07}return b},tfbm:(m,p,g,b=4)=>{let h=0,x=.5,v=g;for(let z=0;z<b;z++)h+=x*s(m*v+z*3.7,p*v+z*1.9,v,v),x*=.5,v*=2;return h}}}function xe(o){const e=o.slice().sort((f,c)=>f[0]-c[0]),r=e.length,t=e.map((f,c)=>{const a=e[Math.max(0,c-1)],n=e[Math.min(r-1,c+1)];return(n[1]-a[1])/(n[0]-a[0])});return f=>{if(f<=e[0][0])return e[0][1];if(f>=e[r-1][0])return e[r-1][1];let c=0;for(;f>e[c+1][0];)c++;const a=e[c+1][0]-e[c][0],n=(f-e[c][0])/a,l=n*n,s=l*n;return(2*s-3*l+1)*e[c][1]+(s-2*l+n)*a*t[c]+(3*l-2*s)*e[c+1][1]+(s-l)*a*t[c+1]}}class pe{constructor(e={}){this.p=[],this.n=[],this.u=[],this.i=[],this.count=0,this.x=Object.keys(e).map(r=>({name:r,size:e[r],a:[]}))}v(e,r,t,f,c,a,n,l,...s){this.p.push(e,r,t),this.n.push(f,c,a),this.u.push(n,l);for(let u=0;u<this.x.length;u++){const d=this.x[u];for(let i=0;i<d.size;i++)d.a.push(s[u][i])}return this.count++}tri(e,r,t){this.i.push(e,r,t)}surface(e,r,t,f,c,a){const n=f?r+1:r,l=this.count;for(let s=0;s<e;s++){const u=Math.min(e-1,s+1),d=Math.max(0,s-1);for(let i=0;i<n;i++){const w=f?i%r:i,m=f?(w+r-1)%r:Math.max(0,w-1),p=f?(w+1)%r:Math.min(r-1,w+1),g=(s*r+m)*3,b=(s*r+p)*3,h=(d*r+w)*3,x=(u*r+w)*3,v=(s*r+w)*3,z=t[b]-t[g],L=t[b+1]-t[g+1],y=t[b+2]-t[g+2],F=t[x]-t[h],R=t[x+1]-t[h+1],A=t[x+2]-t[h+2];let N=L*A-y*R,V=y*F-z*A,S=z*R-L*F;const _=Math.hypot(N,V,S);_>1e-12?(N/=_,V/=_,S/=_):(N=0,V=1,S=0);const j=c(s,i);this.v(t[v],t[v+1],t[v+2],N,V,S,j[0],j[1],...a(s,i))}}for(let s=0;s<e-1;s++)for(let u=0;u<n-1;u++){const d=l+s*n+u,i=d+1,w=d+n,m=w+1;this.i.push(d,i,w,i,m,w)}}build(){const e=new re;e.setAttribute("position",new T(this.p,3)),e.setAttribute("normal",new T(this.n,3)),e.setAttribute("uv",new T(this.u,2));for(const r of this.x)e.setAttribute(r.name,new T(r.a,r.size));return e.setIndex(new ae(this.count>65535?new Uint32Array(this.i):new Uint16Array(this.i),1)),e.computeBoundingSphere(),e}}function be(o,e,r,t,f,c){const a=e.length,n=new Float32Array(a*t*3),l=new Float32Array(a),s=new B,u=new B,d=new B;for(let i=0;i<a;i++){s.subVectors(e[Math.min(i+1,a-1)],e[Math.max(i-1,0)]).normalize(),i===0&&(Math.abs(s.y)>.9?u.set(1,0,0):u.set(0,1,0)),u.addScaledVector(s,-u.dot(s)).normalize(),d.crossVectors(s,u),i&&(l[i]=l[i-1]+e[i].distanceTo(e[i-1]));for(let w=0;w<t;w++){const m=w/t*P,p=r(i/(a-1),m),g=Math.cos(m)*p,b=Math.sin(m)*p,h=(i*t+w)*3;n[h]=e[i].x+u.x*g+d.x*b,n[h+1]=e[i].y+u.y*g+d.y*b,n[h+2]=e[i].z+u.z*g+d.z*b}}o.surface(a,t,n,!0,(i,w)=>f(i/(a-1),w/t,l[i]),(i,w)=>c(i/(a-1),w/t*P))}const O=new B(0,1,0),$=new Z,Y=new Z,oe=new B,ne=new B,q=new B;function we(o,e,r,t,f,c=null,a=0,n=f,l=f){return $.setFromAxisAngle(O,t),c&&a>0&&(q.copy(c).lerp(O,1-a).normalize(),Y.setFromUnitVectors(O,q),$.premultiply(Y)),new ee().compose(oe.set(o,e,r),$,ne.set(f,n,l))}function ze(o,e,r,t,f,{cast:c=!1,receive:a=!0,order:n=0,name:l=""}={}){const s=new Map;for(const u of t){const d=Math.floor(u.x/f)+":"+Math.floor(u.z/f);s.has(d)||s.set(d,[]),s.get(d).push(u)}for(const u of s.values()){const d=new te(e,r,u.length);for(let i=0;i<u.length;i++)d.setMatrixAt(i,u[i].m);d.name=l,d.castShadow=c,d.receiveShadow=a,d.renderOrder=n,d.matrixAutoUpdate=!1,d.computeBoundingSphere(),d.boundingSphere.radius+=.7,o.add(d)}}const X={x:.15,z:15.6,yaw:-.03,pitch:.045},se=1.62,K=-42*Math.PI/180,U=40*Math.PI/180,D={x:Math.sin(K)*Math.cos(U),y:Math.sin(U),z:-Math.cos(K)*Math.cos(U)},G={az:.07,w:.165,top:.3},Le=[[28,-.8],[20,-.3],[16,.1],[12,.24],[8,.36],[5,.15],[2,-.55],[-2,-1.35],[-6,-1],[-10,.5],[-14,2],[-18,2.7],[-26,3]],ye=[[60,3.2],[26,1.2],[20,.3],[16,0],[12,-.12],[8,-.34],[4,-.5],[0,-.4],[-4,-.1],[-9,.35],[-14,.72],[-18,.66],[-21,0],[-26,-3.4],[-36,-9],[-60,-17],[-110,-24],[-200,-28]],ce=[{x:.2,z:11.2,r:1.45,s:1},{x:-2.2,z:7.3,r:1.05,s:.8},{x:3.7,z:8.2,r:1.1,s:.7},{x:-.9,z:4.4,r:1.5,s:.95},{x:5,z:4.6,r:1.2,s:.6},{x:-4.4,z:-1.6,r:1.3,s:.7},{x:1.3,z:-5.4,r:2.1,s:.9},{x:-1.8,z:-9.6,r:1.4,s:.7},{x:2.5,z:-15.6,r:4.6,s:.75},{x:-8.4,z:10.8,r:1.1,s:.5},{x:9.6,z:.4,r:1.3,s:.5}],Me=[{x:-.5,z:12.7,a:.62,b:.34},{x:.95,z:9,a:.5,b:.36},{x:-.85,z:3.1,a:.85,b:.52},{x:-1.85,z:-3.9,a:.7,b:.45},{x:1.1,z:-11.7,a:.7,b:.45},{x:-4.9,z:1.4,a:.9,b:.7}],Be=[{id:"elder",x:-5.2,z:8.4,R:1.25,H:18,lean:[.9,-.6],nf:11,seed:11,h0:.46,limbs:7,spread:1.05,butt:[{a:-.42,L:2.5,h:3.5,c:.3},{a:-1.25,L:2.2,h:2.9,c:-.34},{a:-2.2,L:1.8,h:2.4,c:.2},{a:2.95,L:2.1,h:3,c:-.2},{a:1.95,L:1.9,h:2.6,c:.3},{a:1,L:2.6,h:3.4,c:-.26},{a:.3,L:1.6,h:2.3,c:.22}],arches:[{a:-.84,h:1.6,reach:3,lift:.5,r:.17},{a:.64,h:1.25,reach:2.7,lift:.38,r:.14},{a:-1.75,h:1.1,reach:2.4,lift:.4,r:.13}],authored:[{pts:[[-4.9,5.7,8.2],[-3.4,6.9,7.1],[-1.4,7.3,5.6],[.8,6.7,4.3],[2.4,6.9,2.8],[3.7,8.3,1.8]],r0:.4,r1:.09,strands:16}]},{id:"gatekeeper",x:5.5,z:2.4,R:1.05,H:16.5,lean:[-.7,.3],nf:9,seed:23,h0:.5,limbs:7,spread:1,butt:[{a:3,L:2.2,h:3.1,c:.32},{a:-2.35,L:1.9,h:2.7,c:-.28},{a:-1.4,L:1.7,h:2.3,c:.25},{a:-.3,L:1.6,h:2.4,c:-.2},{a:.9,L:1.8,h:2.5,c:.2},{a:2,L:1.9,h:2.8,c:-.25}],arches:[{a:-2.75,h:1.4,reach:2.6,lift:.45,r:.15},{a:-1.9,h:1,reach:2.2,lift:.4,r:.12}],authored:[{pts:[[5.2,5.2,2.5],[4.1,6.3,3.1],[3.2,8.1,2.7],[2,8.8,1.6],[.7,8.6,.4],[-.8,9.6,-.7]],r0:.34,r1:.07,strands:10}]},{id:"right-frame",x:7.8,z:8.5,R:.85,H:15.5,lean:[-.8,.7],nf:8,seed:37,h0:.5,limbs:6,spread:.95,butt:[{a:-2.5,L:1.6,h:2.3,c:.3},{a:-1.2,L:1.4,h:2,c:-.2},{a:.4,L:1.3,h:1.9,c:.2},{a:2,L:1.5,h:2.2,c:-.3},{a:3,L:1.2,h:1.8,c:.2}],arches:[{a:-2.9,h:.9,reach:1.9,lift:.35,r:.11}],authored:[{pts:[[7.5,4.7,8.7],[6.2,5.6,9.7],[4.7,5.6,10.9],[3.5,5,11.8]],r0:.2,r1:.04,strands:7}]},{id:"left-mid",x:-6.6,z:-5.4,R:.95,H:16.5,lean:[.5,.6],nf:9,seed:41,h0:.56,limbs:7,spread:.95,butt:[{a:-.5,L:1.9,h:2.8,c:.3},{a:-1.7,L:1.6,h:2.3,c:-.3},{a:-2.8,L:1.5,h:2.2,c:.2},{a:2.1,L:1.6,h:2.4,c:-.2},{a:.8,L:1.8,h:2.6,c:.25}],arches:[{a:-.05,h:1.1,reach:2.2,lift:.4,r:.13}],authored:[]},{id:"right-far",x:7.6,z:-9,R:1,H:17,lean:[-.4,.8],nf:10,seed:53,h0:.56,limbs:7,spread:.95,butt:[{a:2.9,L:1.9,h:2.8,c:-.3},{a:-2.2,L:2,h:2.8,c:.3},{a:-1,L:1.6,h:2.3,c:-.2},{a:.4,L:1.5,h:2.2,c:.2},{a:1.6,L:1.7,h:2.4,c:-.2}],arches:[{a:-2.6,h:1,reach:2.2,lift:.4,r:.13}],authored:[]},{id:"left-slope",x:-11.9,z:1,R:.9,H:16,lean:[.9,.2],nf:8,seed:61,h0:.45,limbs:6,spread:1,butt:[{a:-.2,L:1.7,h:2.5,c:.3},{a:-1.4,L:1.6,h:2.2,c:-.2},{a:1.1,L:1.5,h:2.2,c:.2},{a:2.6,L:1.2,h:1.9,c:.2}],arches:[],authored:[]},{id:"behind-left",x:-4.1,z:21.4,R:1,H:16,lean:[.4,-.6],nf:9,seed:71,h0:.45,limbs:6,spread:.95,butt:[{a:1.5,L:1.8,h:2.6,c:.3},{a:.4,L:1.8,h:2.5,c:-.3},{a:-.9,L:1.5,h:2.2,c:.2},{a:2.6,L:1.7,h:2.4,c:-.2}],arches:[{a:1,h:1,reach:2,lift:.4,r:.12}],authored:[]},{id:"behind-right",x:5.4,z:20.9,R:.9,H:15.5,lean:[-.4,-.4],nf:8,seed:83,h0:.46,limbs:6,spread:.95,butt:[{a:1.7,L:1.6,h:2.3,c:-.3},{a:2.8,L:1.7,h:2.4,c:.3},{a:.5,L:1.5,h:2.1,c:.2},{a:-1.6,L:1.3,h:1.9,c:-.2}],arches:[],authored:[]}],Ne=[["elder",[[-5.2,3.8,8.4],[-4,4.35,9.3],[-3.1,4.05,10.6],[-1.85,3.86,11.3],[-.99,3.75,11.8],[-.062,3.51,12.25]],2.14],["right-frame",[[7.8,3.8,8.5],[6.3,4.3,8.1],[4.5,4.06,8.7],[3.32,3.6,9.6],[2.25,4.33,9.35],[.7,4.01,9.48]],2.62],["gatekeeper",[[5.5,3.3,2.4],[4.4,4.3,3],[3.1,4.1,3.4],[2.85,3.96,4.4],[2.12,3.73,4.6]],1.64],["left-mid",[[-6.6,4.2,-5.4],[-5.3,4.8,-4.2],[-3.8,4.4,-3.6],[-2.2,3.7,-2.6],[-1,3.42,-2]],2.26],["right-far",[[7.6,4.9,-9],[5.3,5.1,-9.6],[3.7,4.8,-8.7],[2.8,3.8,-8.9],[1.6,3.33,-8.2]],2.04],["left-slope",[[-11.9,5,1],[-10,5.3,.3],[-9,4.9,-.6],[-7.6,4.05,-1.7]],1.85],["behind-left",[[-4.1,4.1,21.4],[-3.9,4.55,19.5],[-3.2,4.27,17.1],[-2.15,3.36,16.9]],1.92]],Fe=[[[-3.95,4.4,9.33],[-1,3.75,11.78],.72,.026],[[6.3,4.3,8.1],[2.25,4.33,9.35],1.2,.03],[[-1.4,7.3,5.6],[3.2,8.1,2.7],1.3,.036],[[-3.1,4.05,10.6],[-3.5,0,11.5],0,.028],[[4.4,4.3,3],[3.55,0,4.5],0,.034],[[7.1,5,9],[5.5,0,10],.35,.03]],Ae=[["elder",[-.3,-1.5,-1.8,.18]],["right-frame",[-2.05,-2.62,-1.62]],["gatekeeper",[-2.15,-1.62,-2.95]],["left-mid",[-.75,-.2]]],We=[[2.7,9.55],[3.6,10.9],[-1.65,9.2],[-2.6,11.2],[1.75,6.6],[-1.5,5.2],[4.2,12.6],[-1.7,13.6]],De=[[-3.9,1,.24,12.5,.7,-.3],[-8.7,3.6,.34,14,.3,.6],[-9.6,-2.4,.3,13.5,.8,.2],[-5,-11.6,.33,13.5,-.6,.2],[-10.4,-12.2,.4,14.5,.4,.4],[4.9,-3.4,.22,12,.6,.5],[10.4,-2.6,.36,14,-.5,.3],[6.9,-14.4,.27,12.5,.6,.1],[11.2,-14.2,.38,14.5,-.3,.4],[11.3,4.4,.33,13.5,-.6,-.2],[4.8,13.9,.2,11,-.5,.3],[-7.9,14.6,.32,13.5,.4,-.3],[-11.2,9,.36,14,.6,.3],[10.9,12.8,.34,13.5,-.4,.2]],Re=[[-1.95,6,.5,.72,.4],[1.85,5.2,.66,.78,2.1],[2.5,6.2,.36,.7,4],[-3.2,2.7,.85,.7,1.2],[1.2,-1.7,.78,.75,3.3],[-3.6,-6.8,.8,.7,.9],[3.7,-8,1.05,.72,5.1],[-1.2,-12.5,.66,.7,2.7],[6.2,-17.6,1.5,.75,.2],[-1.6,-18.2,1.3,.8,1.9],[-.2,-19.9,.85,.7,4.4],[2.7,13.2,.3,.7,1],[-2.35,14,.36,.66,5.6],[-9.6,6.6,1.1,.7,2.2],[9.2,-6,1.2,.7,3.9],[-7.3,-15.4,1.2,.75,.7]],Ve={from:[3.05,9.9],to:[7,12.2],r:.4},Ee=[{x:1.9,z:11.2,dir:[-1,.1],len:1.82,h:1.36,droop:.26},{x:-1.62,z:7.9,dir:[1,-.16],len:2,h:1.28,droop:.24},{x:-3.15,z:-3.8,dir:[1,.12],len:1.95,h:1.4,droop:.28}],Ge=[[-1,13.3,.72],[1.2,12.7,.78],[-.92,11.7,.8],[-1.05,10.2,.86],[1.18,10.2,.8],[-.72,9,.74],[1.22,8.2,.84],[-.82,6.7,.8],[1.12,6.6,.72],[-1.95,13,1.12],[2.25,12.2,1.1],[-2.5,11.9,1],[2.9,13.9,.95],[-2.1,9.6,.95]],Pe=[[-2.45,10.7,7],[-1.95,3.7,9],[2.35,-2.7,8],[.4,-14.6,9],[5,6.6,6]];function Se(o,e,r,t=0){const f=Math.max(0,e),c=o-D.x/D.y*f,a=r-D.z/D.y*f;let n=0;for(const l of ce){const s=Math.hypot(c-l.x,a-l.z),u=l.r+t,d=l.r*.55;if(s<u){const i=s<=d?1:1-(s-d)/(u-d);i>n&&(n=i)}}return n}function _e(o,e,r,t){const f=o-X.x,c=r-X.z;if(c>-1.2)return!1;const a=Math.hypot(f,c),n=t/a,l=Math.max(0,Math.abs(Math.atan2(f,-c)-G.az)-n);if(l>G.w)return!1;const s=Math.atan2(e-se,a),u=G.top*Math.sqrt(1-l/G.w*(l/G.w));return s-n*.8<u&&s+n>-.05}function Te(o){return{uTime:{value:0},uSunDir:{value:new B(D.x,D.y,D.z).normalize()},uFogCool:{value:new C().setRGB(.36,.47,.5)},uFogWarm:{value:new C().setRGB(1.05,.84,.54)},uFogP:{value:new H(.0115,.02,0,.4)},uNoise:{value:o.noise},uField:{value:null},uFieldR:{value:new H(0,0,1,1)}}}const le=`
varying vec3 vWP; varying vec3 vWN;
uniform float uTime;
float groveGust(vec2 p){ return .58 + .42*sin(dot(p, vec2(.19,.13)) - uTime*.62 + 1.7*sin(p.y*.11 + uTime*.17)); }
`,fe=`
uniform vec3 uSunDir; uniform vec3 uFogCool; uniform vec3 uFogWarm; uniform vec4 uFogP;
vec3 groveAir(vec3 c, vec3 wp){
  vec3 d = wp - cameraPosition; float r = length(d); vec3 v = d / max(r, .001);
  float dy = d.y * uFogP.y;
  float I = abs(dy) < .001 ? 1. : (1. - exp(-dy)) / dy;
  float dens = uFogP.x * exp(-(cameraPosition.y - uFogP.z) * uFogP.y) * clamp(I, 0., 6.);
  float f = min(1. - exp(-r * dens), .96);
  float s = clamp(dot(v, uSunDir), 0., 1.); s *= s;
  vec3 fc = mix(uFogCool, uFogWarm, s*s*.8 + s*.12) * mix(uFogP.w, 1., smoothstep(6., 62., r));
  return mix(c, fc, f);
}
`,me=`
varying vec3 vWP; varying vec3 vWN;
uniform float uTime; uniform sampler2D uNoise;
${fe}
mat3 groveFrame(vec3 N, vec3 p, vec2 uv){
  vec3 a = dFdx(p), b = dFdy(p); vec2 u = dFdx(uv), v = dFdy(uv);
  vec3 bp = cross(b, N), ap = cross(N, a);
  vec3 T = bp*u.x + ap*v.x, B = bp*u.y + ap*v.y;
  float m = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20));
  return mat3(T*m, B*m, N);
}
`;function M(o,e,r,t){return o.includes(e)?o.replace(e,()=>r):(console.warn(`[grove] shader hook "${e}" not found for ${t}`),o)}function k(o,e,r,t){return o.onBeforeCompile=f=>{Object.assign(f.uniforms,r,t.uniforms||{});let c=f.vertexShader,a=f.fragmentShader;c=M(c,"#include <common>",`#include <common>
${le}
${t.vHead||""}`,e),c=M(c,"#include <project_vertex>",`
      vec4 gw = vec4(transformed, 1.);
      vec3 gn = objectNormal; vec3 org = vec3(0.);
      #ifdef USE_INSTANCING
        gw = instanceMatrix * gw; gn = mat3(instanceMatrix) * gn; org = instanceMatrix[3].xyz;
      #endif
      gw = modelMatrix * gw; vWN = normalize(mat3(modelMatrix) * gn);
      float rnd = fract(sin(dot(org.xz, vec2(12.9898,78.233))) * 43758.5453);
      ${t.vMove||""}
      vWP = gw.xyz;
      vec4 mvPosition = viewMatrix * gw;
      gl_Position = projectionMatrix * mvPosition;`,e),t.vShadow&&(c=M(c,"#include <worldpos_vertex>",`#include <worldpos_vertex>
${t.vShadow}`,e)),a=M(a,"#include <common>",`#include <common>
${me}
${t.fHead||""}`,e),t.fColor&&(a=M(a,"#include <map_fragment>",t.fColor,e)),t.fAlpha&&(a=M(a,"#include <alphatest_fragment>",`${t.fAlpha}
#include <alphatest_fragment>`,e)),t.fNormal&&(a=M(a,"#include <normal_fragment_maps>",t.fNormal,e)),t.fLight&&(a=M(a,"#include <lights_fragment_begin>",`#include <lights_fragment_begin>
{${t.fLight}}`,e)),t.fAmb&&(a=M(a,"#include <lights_fragment_end>",`#include <lights_fragment_end>
{${t.fAmb}}`,e)),a=M(a,"#include <tonemapping_fragment>",`gl_FragColor.rgb = groveAir(gl_FragColor.rgb, vWP);
#include <tonemapping_fragment>`,e),f.vertexShader=c,f.fragmentShader=a},o.customProgramCacheKey=()=>"grove-"+e,o}function ke(o,e,r,t){const f=r.name!=="high",c=f?`#define GROVE_LOW
`:"",a=d=>({value:d}),n={};n.ground=k(new E,"ground"+f,e,{uniforms:{uLitter:a(o.litter),uLitterN:a(o.litterN),uMoss:a(o.moss),uEarth:a(o.earth)},vHead:"attribute vec4 aGround; varying vec4 vG;",vMove:"vG = aGround;",vShadow:`#ifdef USE_SHADOWMAP
      { float g = groveGust(worldPosition.xz);
        worldPosition.xz += vec2(sin(uTime*.9 + worldPosition.x*.35), sin(uTime*.73 + worldPosition.z*.41 + 1.3)) * .045 * g; }
    #endif`,fHead:`${c}varying vec4 vG;
      uniform sampler2D uLitter, uLitterN, uMoss, uEarth;
      vec3 groveEnv(vec3 r){
        float gap = exp(-r.x*r.x*7.) * smoothstep(-.1, -.8, r.z);
        vec3 sky = mix(vec3(.78,.86,.88), vec3(.34,.5,.72), clamp(r.y*1.3, 0., 1.));
        float lv = texture2D(uNoise, r.xz/(r.y + .4)*.55).a + (texture2D(uMoss, r.xz/(r.y + .4)*.6).a - .4)*.5;
        return mix(vec3(.02,.032,.018), sky, clamp(smoothstep(.52,.7,lv) + gap, 0., 1.));
      }`,fColor:`
      vec2 gp = vWP.xz;
      vec4 gLit = texture2D(uLitter, gp*.416), gLN = texture2D(uLitterN, gp*.416);
      vec4 gMs = texture2D(uMoss, gp*1.21 + .37), gEa = texture2D(uEarth, gp*.71);
      vec3 gMac = texture2D(uNoise, gp*.047).rgb;
      float litW = smoothstep(.34, .60, 1. - vG.x*.80 + (gMac.r - .5)*.9 + (gLit.a - .5)*.5 - .12);
      float mosW = smoothstep(.44, .70, vG.z + (gMac.g - .5)*.75 + (gMs.a - .45)*.4 - (gLit.a - .5)*litW*.55);
      vec3 cE = mix(vec3(.022,.0155,.011), vec3(.118,.088,.061), gEa.r);
      vec3 cL = gLit.rgb*mix(.72, 1.2, gMac.b);
      vec3 cM = mix(vec3(.012,.024,.006), mix(vec3(.088,.132,.026), vec3(.142,.136,.032), gMac.b), gMs.r);
      vec3 cG = mix(mix(cE, cL, litW), cM, mosW);
      float damp = clamp(vG.y*1.1 + (gMac.r - .5)*.5 + vG.x*.3, 0., 1.);
      float pud = smoothstep(.70, .80, vG.y + (.45 - gEa.a)*.38 - litW*.05);
      float dampW = damp*(1. - mosW*.65);
      cG *= mix(1., .56, dampW);
      diffuseColor.rgb = mix(cG, vec3(.011,.010,.007), pud*.86);`,fNormal:`
      vec2 gN2 = mix(mix(gEa.gb, gLN.gb, litW), gMs.gb, mosW)*2. - 1.;
      gN2 *= (1. - pud)*1.1;
      vec3 gNw = normalize(vWN); gNw = normalize(vec3(gNw.x + gN2.x, gNw.y, gNw.z + gN2.y));
      gNw = normalize(mix(gNw, vec3(sin(uTime*1.1 + gp.x*9.)*.006, 1., cos(uTime*.9 + gp.y*11.)*.006), pud));
      normal = normalize((viewMatrix*vec4(gNw, 0.)).xyz);`,fLight:`
      vec3 V = normalize(vViewPosition), H = normalize(directLight.direction + V);
      float NH = max(dot(normal, H), 0.), NV = max(dot(normal, V), 0.);
      float F = .03 + .97*pow(1. - NV, 5.);
      float g = mix(dampW*.6, 1., pud);
      reflectedLight.directDiffuse += directLight.color*g*mix(pow(NH, 30.)*.05, pow(NH, 380.)*1.1, pud);
      vec3 Rw = reflect(normalize(vWP - cameraPosition), gNw); Rw.y = abs(Rw.y);
      reflectedLight.directDiffuse += groveEnv(Rw)*F*g*mix(.42, 1., pud);
      float rim = pow(1. - NV, 3.)*mosW; // light caught in moss fuzz
      reflectedLight.directDiffuse += directLight.color*cM*rim*.22;`,fAmb:"reflectedLight.indirectDiffuse *= vG.w*(.55 + .6*mix(mix(gEa.a, gLit.a, litW), gMs.a, mosW));"}),n.bark=k(new E,"bark"+f,e,{uniforms:{uBark:a(o.bark),uMoss:a(o.moss)},vHead:"attribute vec4 aBark; varying vec4 vB; varying vec2 vUv0;",vMove:"vB = aBark; vUv0 = uv;",fHead:`${c}varying vec4 vB; varying vec2 vUv0; uniform sampler2D uBark, uMoss;`,fColor:`
      // Where fins flare the grain is split into finer copies. The higher ridge wins each crossing,
      // so scales interlock and never fade through one another.
      vec4 b1 = texture2D(uBark, vUv0), b2 = texture2D(uBark, vUv0*vec2(2.,1.4) + vec2(0.,.31)), fiber = texture2D(uBark, vUv0*vec2(4.,2.) + vec2(.09,.43));
      float g1 = smoothstep(.3, .7, clamp(vB.x*2., 0., 1.) + (b2.a - b1.a)*.3), g2 = smoothstep(.3, .7, clamp(vB.x*2. - 1., 0., 1.) + (fiber.a - b2.a)*.3);
      vec4 bk = mix(mix(b1, b2, g1), fiber, g2);
      bk.r = clamp(bk.r*.82 + fiber.r*.24 - .045,0.,1.);
      bk.gb += (fiber.gb-.5)*.24;
      vec2 mu = vWP.xz*1.13 + vWP.y*vec2(.93,.71);
      vec4 bm = texture2D(uMoss, mu);
      vec3 bz = texture2D(uNoise, vWP.xz*.11 + vWP.y*vec2(.052,.083)).rgb;
      vec3 bWN = normalize(vWN);
      float mw = smoothstep(.44, .76, bWN.y*.40 + vB.z + (bz.g - .5)*.95 + (bm.a - .45)*.35 - bk.a*.24 + .08);
      vec3 cB = mix(vec3(.019,.0135,.010), vec3(.094,.072,.052), smoothstep(.08, .52, bk.r));
      cB = mix(cB, vec3(.212,.187,.152), smoothstep(.5, .92, bk.r))*mix(.7, 1.22, bz.r)*(.82 + .36*vB.w);
      float li = smoothstep(.60, .72, bz.b + (bk.a - .5)*.28);
      cB = mix(cB, mix(vec3(.15,.185,.135), vec3(.27,.285,.225), bm.r), li*.5);
      vec3 cM = mix(vec3(.011,.022,.006), mix(vec3(.082,.125,.024), vec3(.15,.142,.032), bz.b), bm.r);
      diffuseColor.rgb = mix(cB, cM, mw);`,fNormal:`
      { vec3 N0 = normalize(vNormal);
        mat3 fr = groveFrame(N0, -vViewPosition, vUv0);
        vec2 n1 = (bk.gb*2. - 1.)*(1. - mw*.8)*vec2(1. + vB.x, 1.);
        vec3 nn = N0 + (fr[0]*n1.x + fr[1]*n1.y)*1.15;
        #ifndef GROVE_LOW
          mat3 fm = groveFrame(N0, -vViewPosition, mu);
          vec2 n2 = (bm.gb*2. - 1.)*mw; nn += (fm[0]*n2.x + fm[1]*n2.y)*.9;
        #endif
        normal = normalize(nn); }`,fLight:`
      vec3 V = normalize(vViewPosition), H = normalize(directLight.direction + V);
      float NV = max(dot(normal, V), 0.), NH = max(dot(normal, H), 0.);
      reflectedLight.directDiffuse += directLight.color*pow(NH, 22.)*.030*(1. - mw)*bk.a;
      float wrap = clamp(dot(normal, directLight.direction)*.6 + .4, 0., 1.);
      reflectedLight.directDiffuse += directLight.color*cM*mw*(pow(1. - NV, 3.)*.35 + wrap*.05);`,fAmb:`reflectedLight.indirectDiffuse *= vB.y*mix(.42 + .75*bk.a, .6 + .55*bm.a, mw);
      float fr0 = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 4.);
      reflectedLight.indirectDiffuse += vec3(.10,.135,.15)*fr0*.32*vB.y;`}),n.rock=k(new E,"rock"+f,e,{uniforms:{uRock:a(o.rock),uMoss:a(o.moss)},fHead:`${c}uniform sampler2D uRock, uMoss;`,fColor:`
      // Stone is seen from every side at walking distance: three projections, so no face smears.
      vec3 rWN = normalize(vWN), rp = vWP*1.04, rw = rWN*rWN; rw *= rw; rw /= rw.x + rw.y + rw.z;
      vec4 rX = texture2D(uRock, rp.zy), rY = texture2D(uRock, rp.xz + .31), rZ = texture2D(uRock, rp.xy + .67);
      vec4 rk = rX*rw.x + rY*rw.y + rZ*rw.z;
      vec4 bm = texture2D(uMoss, vWP.xz*1.1 + vWP.y*vec2(.9,.7));
      vec3 bz = texture2D(uNoise, vWP.xz*.17 + vWP.y*vec2(.09,.12)).rgb;
      float mw = smoothstep(.50, .74, rWN.y*.62 + (bz.g - .5)*1.1 + (bm.a - .45)*.4 - (rk.a - .5)*.3 + .08);
      vec3 cR = mix(vec3(.022,.023,.024), vec3(.205,.20,.19), rk.r)*mix(.65, 1.15, bz.r);
      cR = mix(cR, vec3(.25,.26,.20), smoothstep(.62,.7,bz.b + (rk.a-.5)*.2)*.5);
      vec3 cM = mix(vec3(.011,.022,.006), mix(vec3(.085,.128,.025), vec3(.145,.14,.032), bz.b), bm.r);
      diffuseColor.rgb = mix(cR, cM, mw);`,fNormal:`
      { vec3 bump = vec3(0., rX.b - .5, rX.g - .5)*rw.x + vec3(rY.g - .5, 0., rY.b - .5)*rw.y + vec3(rZ.g - .5, rZ.b - .5, 0.)*rw.z;
        bump = mix(bump, vec3(bm.g - .5, 0., bm.b - .5), mw);
        normal = normalize((viewMatrix*vec4(rWN + bump*2.1, 0.)).xyz); }`,fLight:`
      vec3 V = normalize(vViewPosition), H = normalize(directLight.direction + V);
      reflectedLight.directDiffuse += directLight.color*pow(max(dot(normal, H), 0.), 40.)*.07*(1. - mw);
      reflectedLight.directDiffuse += directLight.color*cM*mw*pow(1. - max(dot(normal, V), 0.), 3.)*.3;`,fAmb:"reflectedLight.indirectDiffuse *= (.45 + .7*mix(rk.a, bm.a, mw))*(.62 + .38*smoothstep(-.5,.5,rWN.y));"});const l=(d,i)=>{const w=!!i.solid,m=w?new E({side:I}):new E({map:i.map,alphaTest:i.alphaTest||.45,side:I,alphaToCoverage:t&&r.a2c}),p=`${i.field?`#define GROVE_FIELD
`:""}${i.fade?`#define GROVE_FADE
`:""}${i.boughs?`#define GROVE_BOUGH
`:""}`,g={uWind:a(new H(...i.wind)),uFade:a(new B(...i.fade||[0,1,0])),uFieldK:a(i.field||0),uLoose:a(i.joined?0:1),uTintA:a(new C().setRGB(...i.tintA)),uTintB:a(new C().setRGB(...i.tintB)),uTrans:a(new H(...i.trans)),uAmb:a(i.amb||1),uGloss:a(i.gloss||0)};w||(g.uMapSize=a(new ie(i.map.image.width,i.map.image.height))),i.boughs&&Object.assign(g,i.boughs);const b=!!i.close&&r.close;return k(m,`leaf-${w}-${!!i.field}-${!!i.fade}-${!!i.boughs}-${b}`,e,{uniforms:g,vHead:`${p}
        attribute vec4 aFx; varying vec3 vFx; varying float vEm;
        ${w?"attribute vec3 aCol; varying vec3 vCol;":""}
        uniform vec4 uWind; uniform vec3 uFade; uniform float uFieldK, uLoose;
        #ifdef GROVE_FIELD
          uniform sampler2D uField; uniform vec4 uFieldR;
        #endif
        #ifdef GROVE_BOUGH
          attribute vec4 aBr; uniform vec4 uBough[3]; uniform vec3 uBoughP[3];
        #endif`,vMove:`
        vFx = vec3(mix(rnd, aFx.y, .4), rnd, aFx.z); vEm = aFx.w; ${w?"vCol = aCol;":""}
        #ifdef GROVE_FADE
          float keep = 1. - smoothstep(uFade.x, uFade.y, distance(org.xz, cameraPosition.xz) + rnd*uFade.z);
          gw.xyz = org + (gw.xyz - org)*keep;
        #endif
        #ifdef GROVE_BOUGH
        { int bi = int(aBr.x + .5); vec4 st = uBough[bi]; vec3 rel = gw.xyz - uBoughP[bi];
          float an = st.x*(.45 + .55*aBr.y)*step(.0005, aBr.y), ca = cos(an), sa = sin(an);
          rel = vec3(ca*rel.x + sa*rel.z, rel.y + st.y*aBr.y*aBr.y, ca*rel.z - sa*rel.x);
          rel.xz += normalize(vec2(rel.z, -rel.x) + 1e-5)*st.z*aBr.z*.032; // leaves trail the wood
          rel += vec3(sin(uTime*11. + aBr.w*40.), cos(uTime*13. + aBr.w*31.), sin(uTime*9. + aBr.w*23.))*aBr.z*st.w*.022;
          gw.xyz = uBoughP[bi] + rel; }
        #endif
        { float ph = (aFx.y*uLoose + rnd)*6.2832, g = groveGust(gw.xz);
          float s1 = sin(uTime*uWind.y + ph + dot(gw.xz, vec2(.35,.27)));
          float s2 = sin(uTime*uWind.y*2.7 + ph*1.9 + gw.y*2.);
          vec3 mv = vec3(vec2(.83,.55)*(s1*.65 + s2*.3 + .35)*uWind.x, sin(uTime*uWind.y*.8 + ph*1.3)*uWind.z).xzy;
          mv += vec3(s2, sin(uTime*7.1 + ph*5. + gw.x*9.), -s2)*uWind.w;
          gw.xyz += mv*g*aFx.x; }
        #ifdef GROVE_FIELD
        { vec2 fuv = (mix(org.xz, gw.xz, .6) - uFieldR.xy)*uFieldR.zw;
          vec4 fd = texture2D(uField, fuv); float b = min(aFx.x*uFieldK, 1.2);
          gw.xz += fd.xy*b; gw.y -= (length(fd.xy)*.55 + fd.z*.25)*b; }
        #endif`,fHead:`${c}${b?`#define GROVE_CLOSE
`:""}varying vec3 vFx; varying float vEm; ${w?"varying vec3 vCol;":"uniform vec2 uMapSize;"}
        uniform vec3 uTintA, uTintB; uniform vec4 uTrans; uniform float uAmb, uGloss;`,fColor:`${w?"diffuseColor.rgb = vCol;":"#include <map_fragment>"}
        #ifdef GROVE_CLOSE
          float gH = dot(diffuseColor.rgb, vec3(.35,.5,.15)); vec2 gDh = vec2(dFdx(gH), dFdy(gH));
          if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, gH*vec3(.96,1.12,.78), .42); // leaves are paler beneath
        #endif
        diffuseColor.rgb *= mix(uTintA, uTintB, vFx.x)*mix(.62, 1., vFx.z);`,fAlpha:w?null:`{ vec2 q = vMapUv*uMapSize, a = dFdx(q), b = dFdy(q);
        diffuseColor.a *= 1. + max(0., .5*log2(max(dot(a,a), dot(b,b)) + 1e-6))*.24; }`,fNormal:`normal = normalize(vNormal);
        #ifdef GROVE_CLOSE
        { float k = .003*(1. - smoothstep(1.5, 5., vViewPosition.z));
          vec3 p = -vViewPosition, sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(max(abs(det), 1e-12)*normal - sign(det)*k*(gDh.x*r1 + gDh.y*r2)); }
        #endif`,fLight:`
        vec3 L = directLight.direction, V = normalize(vViewPosition);
        float NL = dot(normal, L), VL = max(dot(-V, L), 0.);
        reflectedLight.directDiffuse += directLight.color*diffuseColor.rgb*uTrans.rgb*uTrans.a
          *(.10 + .22*max(-NL, 0.) + .80*VL*VL*VL)*RECIPROCAL_PI;
        float S = pow(abs(dot(normal, normalize(L + V))), 34.);
        reflectedLight.directDiffuse += directLight.color*S*uGloss;`,fAmb:`reflectedLight.indirectDiffuse *= uAmb*mix(.32, 1., vFx.z);
        float fr0 = pow(1. - abs(dot(normal, normalize(vViewPosition))), 4.);
        reflectedLight.indirectDiffuse += vec3(.09,.125,.14)*fr0*uGloss*6.*vFx.z;
        totalEmissiveRadiance += diffuseColor.rgb*vEm;`})},s=[1.5,1.32,.5];n.canopy=l("canopy",{map:o.sprays,wind:[.09,.8,.05,.012],tintA:[.78,.86,.8],tintB:[1.2,1.1,.88],trans:[...s,2.7],amb:1.48,gloss:.012,alphaTest:.42}),n.shrub=l("shrub",{map:o.plants,field:.45,wind:[.05,1.15,.03,.01],tintA:[.74,.86,.84],tintB:[1.18,1.08,.82],trans:[...s,2.2],amb:1.15,gloss:.02}),n.fern=l("fern",{map:o.plants,field:.95,wind:[.045,.95,.05,.004],tintA:[.76,.9,.86],tintB:[1.24,1.1,.78],trans:[...s,2.5],amb:1.1,gloss:.022,alphaTest:.4}),n.carpet=l("carpet",{map:o.plants,field:.5,fade:r.fadeSmall,wind:[.008,1.5,.006,.002],tintA:[.72,.92,.88],tintB:[1.2,1.12,.86],trans:[...s,1.6],gloss:.02}),n.fallen=l("fallen",{map:o.plants,fade:r.fadeSmall,wind:[0,1,0,0],tintA:[.55,.5,.5],tintB:[1.15,1.05,.95],trans:[1.2,.9,.5,.9],gloss:.05}),n.hanging=l("hanging",{map:o.plants,wind:[.17,.72,.01,.006],tintA:[.82,.9,.86],tintB:[1.12,1.08,.9],trans:[1.35,1.25,.8,2.2],amb:1.25,gloss:.004});const u={map:o.leaves,close:!0,alphaTest:.4};return n.trail=l("trail",{...u,wind:[.009,1.35,.005,.005],tintA:[.82,.93,.84],tintB:[1.42,1.23,.76],trans:[...s,2.65],amb:1.31,gloss:.024}),n.spray=l("spray",{...u,joined:!0,wind:[.05,.95,.04,.007],tintA:[.78,.9,.82],tintB:[1.26,1.14,.8],trans:[...s,2.65],amb:1.36,gloss:.02}),n.leaf=l("leaf",{...u,joined:!0,field:.5,wind:[.045,1.15,.028,.008],tintA:[.74,.88,.82],tintB:[1.2,1.1,.8],trans:[...s,2.2],amb:1.18,gloss:.022}),n.pinna=l("pinna",{...u,joined:!0,field:.95,wind:[.045,.95,.05,.004],tintA:[.8,.94,.86],tintB:[1.26,1.12,.78],trans:[...s,2.5],amb:1.12,gloss:.02}),n.ivy=l("ivy",{...u,wind:[.012,1.2,.004,.003],tintA:[.84,.94,.86],tintB:[1.5,1.3,.8],trans:[...s,1.8],amb:1.2,gloss:.026}),n.epiphyte=l("epiphyte",{map:o.plants,wind:[.022,1,.022,.003],tintA:[.8,.94,.82],tintB:[1.22,1.12,.78],trans:[...s,2.5],amb:1.2,gloss:.02,alphaTest:.4}),n.moss=l("moss",{solid:!0,field:.1,fade:r.fadeMoss,wind:[.002,1.6,0,0],tintA:[.78,.92,.8],tintB:[1.3,1.12,.74],trans:[...s,1.4],amb:1.15,gloss:.004}),n.grass=l("grass",{solid:!0,field:1.05,fade:r.fadeGrass,wind:[.07,2.1,.01,.008],tintA:[.75,.9,.85],tintB:[1.25,1.12,.8],trans:[...s,2],gloss:.03}),n.solid=l("solid",{solid:!0,field:.7,wind:[.03,1.3,.02,0],tintA:[.88,.94,.98],tintB:[1.1,1.05,.98],trans:[1.1,1.1,1,1.6],gloss:.02}),n.makeBough=d=>l("bough",{...u,boughs:d,wind:[.018,1.35,.016,.005],tintA:[.88,.94,.84],tintB:[1.3,1.16,.82],trans:[...s,2.7],amb:1.15,gloss:.03}),n}export{fe as A,Ee as B,pe as G,Be as H,Ae as I,Ve as L,Pe as M,ge as N,Ge as P,he as R,X as S,P as T,ke as a,D as b,Te as c,de as d,J as e,xe as f,ze as g,_e as h,G as i,Re as j,De as k,W as l,Q as m,Me as n,Le as o,we as p,ye as q,Fe as r,be as s,ce as t,Se as u,Ne as v,ve as w,We as x};
