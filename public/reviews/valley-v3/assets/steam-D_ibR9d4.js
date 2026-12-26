import{u as j,an as k,l as C,A as F,n as I,w as N,G as L,h as O,V as z,M as P}from"./three.module-DtAEeITB.js";function T(r,t){const i=[];function e(n,c,f,h,o){const a=r.getObjectByName(n);if(!a)throw new Error("Missing vent joint "+n);i.push({node:a,mouth:new z(c,f,h),width:o})}if(t)[[-.91,.355,1.842,1.01,.344],[-.154,.402,1.77,.805,.303],[.572,.358,1.606,.586,.259],[1.186,.274,1.586,.471,.19]].forEach(([c,f,h,o,a],v)=>{for(const u of[-1,1])e("flue"+v+"_"+u,c+.35*o,h+.97*o,-u*(f+.247*o),a)});else{e("Vent0",.11,1.39,0,.39),e("Vent1",.173,1.117,0,.39),e("Vent2",.206,.865,0,.32);for(const n of[-1,1])e(n<0?"Vent3":"Vent5",.094,1.158,-.399*n,.315),e(n<0?"Vent4":"Vent6",.119,.929,-.384*n,.29)}return i}function X(r,t){const[i,e,n,c]=r?[3.48,4.01,4.37,5.475]:[2,2.98,3.37,4.45];return P.smoothstep(t,i,e)*(1-P.smoothstep(t,n,c))}function D(r,t){return Y(r,T(r,t),t,i=>X(t,i))}function Y(r,t,i,e){const c=new j,f=new k(new Float32Array(t.length*14*2),2);c.setAttribute("density",f);const h=new C({transparent:!0,depthWrite:!1,blending:F,vertexShader:`
      attribute vec2 density;
      varying vec2 coord;
      varying vec2 mist;
      void main(){
        coord = uv * 2. - 1.;
        mist = density;
        vec4 eye = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.);
        eye.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
        gl_Position = projectionMatrix * eye;
      }`,fragmentShader:`
      varying vec2 coord;
      varying vec2 mist;
      void main(){
        float falloff = max(0., 1. - dot(coord, coord));
        vec3 hue = mix(vec3(.71,.85,.96),vec3(1.,.34,.075),mist.y);
        gl_FragColor = vec4(hue,falloff*falloff*mist.x);
      }`}),o=new I(c,h,t.length*14);o.frustumCulled=!1;const a=new N(16737572,0,2.4),v=new L;v.add(o,a);const u=new O,d=new z;function S(x,p){const M=x.name==="Nest defense"?p+3:p;r.updateMatrixWorld(),t.forEach(({node:B,mouth:E,width:w},l)=>{d.copy(E).applyMatrix4(B.matrixWorld),l===0&&(a.position.copy(d),a.position.y+=.2,a.intensity=.16+4*e(M,x));const G=i?Math.floor(l/2)*.056:[0,3.1,5.7,1.8,4.2,2.4,5][l]/24,U=M-G;for(let s=0;s<14;s++){const V=l*14+s,y=s?(2*p+s/13+l*.29)%1:0,m=e(U-y*.5,x),g=y*(1.55+3.4*m)*w,b=l*7.3+s*2.4,W=g*(.15+.16*Math.sin(b+5*y)),A=w*(s?.48+y*(1.3+1.6*m):1.9+m);u.makeScale(A,A*(s?1.45:.89),1),u.setPosition(d.x+W,d.y+g,d.z+g*(.13*Math.cos(b)+d.z*.19)),o.setMatrixAt(V,u);const _=s?(.064+.115*m)*(1-y):.24+.41*m;f.setXY(V,_,s?Math.max(0,1-y*5):1)}}),f.needsUpdate=o.instanceMatrix.needsUpdate=!0}return{group:v,update:S}}export{D as s,Y as v};
