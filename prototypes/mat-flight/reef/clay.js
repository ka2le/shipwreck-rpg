import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU, clamp, lerp } from '../../valley-01/util.js';

// Surfaces, light and plants for the coral reef and the candy hills. Every
// point has a colour, plus a second colour with its distance inside a painted
// edge, so icing, stripes and scales stay crisp on just a few triangles. Close
// up, the rock, moss, earth and bark of the valley give every surface a grain.
const V=T.Vector3, {sin,cos,floor,ceil,min,max,PI}=Math;
const pot=new Map();
export const hue=c=>{
  if(c.isColor) return c;
  if(!pot.has(c)) pot.set(c,new T.Color(c));
  return pot.get(c);
};
export const tone=(a,b,t)=>new T.Color().lerpColors(hue(a),hue(b),clamp(t,0,1));
// Shapes that grow in many colours hold a strength and a paleness instead.
// Each copy brings its own dye.
export const dye=(strength,pale=0)=>new T.Color(strength,pale,0);

// Rings of points from one end of a shape to the other. The seam is shared,
// so a highlight wraps all the way around.
export function loft(rings,sides,sample,{open=false,loop=false}={}) {
  const p=[],color=[],cap=[],index=[];
  for(let i=0;i<rings;i++) for(let j=0;j<sides;j++) {
    const [x,y,z,c='#fff',d='#fff',edge=-1]=sample(i/(loop?rings:rings-1),j/(open?sides-1:sides),i,j);
    const a=hue(c), b=hue(d);
    p.push(x,y,z);
    color.push(a.r,a.g,a.b);
    cap.push(b.r,b.g,b.b,edge);
  }
  for(let i=0;i<(loop?rings:rings-1);i++) for(let j=0;j<(open?sides-1:sides);j++) {
    const a=i*sides, b=(i+1)%rings*sides, k=(j+1)%sides;
    index.push(a+j,a+k,b+j,a+k,b+k,b+j);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));
  g.setAttribute('cap',new T.Float32BufferAttribute(cap,4));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function dress(g,tint,cap) {
  const p=g.attributes.position, n=g.attributes.normal, color=[], over=[];
  for(let i=0;i<p.count;i++) {
    const at=[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)];
    const a=hue(typeof tint==='function'?tint(...at):tint), [c,edge]=cap?cap(...at):['#fff',-1], b=hue(c);
    color.push(a.r,a.g,a.b);
    over.push(b.r,b.g,b.b,edge);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));
  g.setAttribute('cap',new T.Float32BufferAttribute(over,4));
  return g;
}

export const ball=([x,y,z],[w,h=w,d=w],tint,steps=16,cap)=>
  dress(new T.SphereGeometry(1,steps,ceil(steps*.7)),tint,cap).scale(w,h,d).translate(x,y,z);
export const block=(w,h,d,r,tint,cap,steps=3)=>dress(new RoundedBoxGeometry(w,h,d,steps,r),tint,cap);

// A tube with round ends through knots of x, y, z and radius.
export function tube(knots,tint,{steps=10,sides=10,ends=3,twist=0,cap}={}) {
  const line=new T.CatmullRomCurve3(knots.map(k=>new V(k[0],k[1],k[2])));
  const {tangents,normals,binormals}=line.computeFrenetFrames(steps,false);
  const points=Array.from({length:steps+1},(_,i)=>line.getPointAt(i/steps));
  const girth=u=>{
    const k=line.getUtoTmapping(u)*(knots.length-1), i=min(floor(k),knots.length-2);
    return lerp(knots[i][3],knots[i+1][3],k-i);
  };
  const rows=[], first=knots[0][3], last=knots.at(-1)[3];
  for(let e=0;e<ends;e++) rows.push([0,-first*cos(e/ends*PI/2),first*sin(e/ends*PI/2)]);
  for(let i=0;i<=steps;i++) rows.push([i,0,girth(i/steps)]);
  for(let e=1;e<=ends;e++) rows.push([steps,last*sin(e/ends*PI/2),last*cos(e/ends*PI/2)]);
  return loft(rows.length,sides,(_,v,k)=>{
    const [i,slide,r]=rows[k], u=i/steps, a=(v+twist*u)*TAU;
    const p=points[i].clone().addScaledVector(tangents[i],slide)
      .addScaledVector(normals[i],cos(a)*r).addScaledVector(binormals[i],sin(a)*r);
    return [p.x,p.y,p.z,typeof tint==='function'?tint(u,v,p):tint,...(cap?cap(u,v,p):[])];
  });
}

// Turned on a wheel, from the foot upward. shape(r,y,angle) may press folds into it.
export function turned(profile,tint,{sides=24,steps=0,cap,shape}={}) {
  const rows=steps?new T.SplineCurve(profile.map(p=>new T.Vector2(...p))).getPoints(steps).map(p=>[max(0,p.x),p.y]):profile;
  return loft(rows.length,sides,(u,v,i)=>{
    const a=v*TAU, [r,y]=shape?shape(...rows[i],a,u):rows[i];
    const x=r*cos(a), z=-r*sin(a);
    return [x,y,z,typeof tint==='function'?tint(x,y,z,u,a):tint,...(cap?cap(x,y,z,u,a):[])];
  });
}

export function join(parts) {
  for(const g of parts) {
    if(!g.index) g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    for(const name of ['uv','uv1']) g.deleteAttribute(name);
  }
  return mergeGeometries(parts);
}

// Glossy eyes that look toward -z, like Ellie's and Lumi's.
export function eye([x,y,z],r,yaw=0,pitch=0,steps=14) {
  return join([
    ball([0,0,0],[r,r*1.13,r*.6],'#fffaf0',steps), ball([0,-r*.02,-r*.26],[r*.76,r*.88,r*.5],'#2a1626',steps),
    ball([-r*.24,r*.36,-r*.68],[r*.25,r*.28,r*.14],'#ffffff',8), ball([r*.26,-r*.34,-r*.68],[r*.12,r*.12,r*.08],'#ffffff',6)
  ]).rotateX(pitch).rotateY(yaw).translate(x,y,z);
}

const color=([c,k=1])=>({value:new T.Color(c).multiplyScalar(k)});

// Light, haze and one static shadow map for a whole world. The haze is the
// colour of the sky behind it, so distant shapes melt into the picture.
export function clayWorld({tex={},sun,light,sky,bounce,glow,high,horizon,low,fog,glsl,uniforms}) {
  const shared={
    uTime:{value:0}, uL:{value:new V(...sun).normalize()}, uFog:{value:new T.Vector2(...fog)},
    uSun:color(light), uSky:color(sky), uFloor:color(bounce), uGlow:color(glow),
    uHigh:color(high), uHorizon:color(horizon), uLow:color(low),
    uShade:{value:null}, uShadeM:{value:new T.Matrix4()}, uShadeStep:{value:new T.Vector2()},
    uRide:{value:new T.Vector4(0,-1e3,0,0)},
    uNoise:{value:tex.noise}, uRock:{value:tex.rock}, uMoss:{value:tex.moss}, uEarth:{value:tex.earth}, uBark:{value:tex.bark}, ...uniforms
  };
  const head=`
    uniform float uTime;
    uniform vec2 uFog,uShadeStep;
    uniform vec3 uL,uSun,uSky,uFloor,uGlow,uHigh,uHorizon,uLow;
    uniform vec4 uRide,uClay;
    uniform sampler2D uNoise,uRock,uMoss,uEarth,uBark;
    // A tile seen from three sides, so that no slope smears it. Gives its shade
    // and its height, and leans the normal along its relief.
    vec2 skin(sampler2D t,vec3 p,float bump,inout vec3 n){
      vec3 w=n*n; w*=w; w/=w.x+w.y+w.z;
      vec4 a=texture2D(t,p.zy), b=texture2D(t,p.xz+.31), c=texture2D(t,p.xy+.67);
      n=normalize(n+bump*(vec3(0.,a.b-.5,a.g-.5)*w.x+vec3(b.g-.5,0.,b.b-.5)*w.y+vec3(c.g-.5,c.b-.5,0.)*w.z));
      return a.ra*w.x+b.ra*w.y+c.ra*w.z;
    }
    ${glsl}`;
  // The skin of a surface: which tile, how many to the metre, how rough, how
  // dark and light, how deep its hollows, how much of it shows on the bare and
  // on the painted part. What moves carries its own along.
  // Numbers go in as uniforms, so that many surfaces share one program.
  const grain=({map,own=false})=>`
        { vec3 n=N; vec2 k=skin(${map},${own?'vO':'vP'}*uSkin.x,uSkin.y,n); float on=mix(uHollow.y,uHollow.z,cap);
          N=normalize(mix(N,n,on)); base*=mix(1.,mix(uSkin.z,uSkin.w,k.x),on); shade*=1.-uHollow.x*on*(1.-k.y); }`;
  const grit=({size=1,bump=1.4,dark=.7,light=1.25,hollow=.4,cover=[1,1]}={})=>({uSkin:{value:new T.Vector4(size,bump,dark,light)},uHollow:{value:new T.Vector3(hollow,...cover)}});
  // gloss of the clay, gloss of the painted part, tightness of the highlight, how far light sinks in
  // A soft edge covers part of a pixel. The canvas itself stays opaque there, or
  // the page behind the game would shine through as a white fringe.
  const fringe={blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor};
  // Thin leaves let the sun through. What has a reach shrinks away at the end of it.
  const clay=({gloss=.3,paint=gloss,shine=40,jelly=0,skin,thin=0,reach=0,sway=0,bend='',surface='',finish='',extra={},...look}={})=>new T.ShaderMaterial({
    vertexColors:true, ...(look.alphaToCoverage?fringe:{}), ...look,
    uniforms:{...shared,uClay:{value:new T.Vector4(gloss,paint,shine,jelly)},uLive:{value:new T.Vector4(reach,sway,thin,0)},...grit(skin),...extra},
    vertexShader:`
      attribute vec4 cap;
      uniform float uTime;
      uniform vec4 uLive;
      varying vec3 vP,vN,vC,vO;
      varying vec4 vCap;
      varying vec2 vU;
      void main(){
        vec3 p=position,n=normal;
        mat4 m=modelMatrix;
        float id=0.;
        vC=color;
        #ifdef USE_INSTANCING
          m=modelMatrix*instanceMatrix; id=float(gl_InstanceID);
        #endif
        #ifdef USE_INSTANCING_COLOR
          vC=mix(instanceColor*color.r,vec3(1.,.94,.84),color.g);
        #endif
        vCap=cap; vO=p; vU=uv;
        ${reach?'p*=1.-smoothstep(uLive.x*.7,uLive.x,distance(m[3].xz,cameraPosition.xz));':''}
        ${bend}
        vec4 w=m*vec4(p,1.);
        mat3 r=mat3(m);
        vN=r*(n/vec3(dot(r[0],r[0]),dot(r[1],r[1]),dot(r[2],r[2])));
        vP=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      precision highp sampler2DShadow;
      uniform sampler2DShadow uShade;
      uniform mat4 uShadeM;
      varying vec3 vP,vN,vC,vO;
      varying vec4 vCap;
      varying vec2 vU;
      uniform vec4 uLive,uSkin;
      uniform vec3 uLeafSize,uStem;
      uniform vec3 uHollow;
      uniform sampler2D uLeaf;
      ${head}
      float daylight(vec3 p,vec3 n){
        vec3 q=(uShadeM*vec4(p+n*.13,1.)).xyz;
        vec2 e=uShadeStep;
        float s=.25*(texture(uShade,vec3(q.xy+e*vec2(-.9,-.35),q.z))+texture(uShade,vec3(q.xy+e*vec2(.35,-.9),q.z))
          +texture(uShade,vec3(q.xy+e*vec2(.9,.35),q.z))+texture(uShade,vec3(q.xy+e*vec2(-.35,.9),q.z)));
        // The mat glides over everything, so its shadow is drawn from its outline.
        float up=uRide.y-p.y;
        vec2 d=p.xz+uL.xz/uL.y*up-uRide.xz;
        float a=cos(uRide.w),b=sin(uRide.w);
        d=abs(vec2(a*d.x-b*d.y,b*d.x+a*d.y));
        float soft=.12+.13*up, edge=length(max(d-vec2(1.,.7),0.))-.22;
        return s*(up>.2?mix(.35,1.,smoothstep(-soft,soft,edge)):1.);
      }
      void main(){
        vec3 N=normalize(vN);
        #ifdef DOUBLE_SIDED
          if(!gl_FrontFacing) N=-N;
        #endif
        vec3 V=cameraPosition-vP;
        float far=length(V);
        V/=far;
        float w=max(fwidth(vCap.a),1e-4), cap=smoothstep(-w,w,vCap.a);
        vec3 base=mix(vC,vCap.rgb,cap);
        float gloss=mix(uClay.x,uClay.y,cap), alpha=1., shade=1.;
        ${skin?grain(skin):''}
        ${surface}
        float open=daylight(vP,N), facing=dot(N,uL), key=clamp((facing+.14)/1.14,0.,1.)*open;
        vec3 c=base*(uSun*key*(1.+glimmer(vP,N))+mix(uFloor,uSky,N.y*.5+.5)*(.6+.4*open)*shade);
        // Light that sinks in comes back richer, so a shaded side never turns grey.
        c+=base*base*uGlow*(1.-key)*shade;
        ${thin?'c+=base*uSun*open*uLive.z*max(-facing,0.);':''}
        float edge=pow(1.-max(dot(N,V),0.),3.);
        c+=base*uClay.w*(.3+.7*edge);
        vec3 R=reflect(-V,N);
        float spot=max(dot(R,uL),0.);
        c+=mix(uFloor,uSky,smoothstep(-.3,.6,R.y))*(.05+.6*edge)*gloss*shade;
        c+=uSun*(pow(spot,uClay.z)+.12*pow(spot,6.))*gloss*open;
        ${finish}
        c=mix(c,air(-V),1.-exp(-pow(max(far-uFog.y,0.)*uFog.x,2.)));
        gl_FragColor=vec4(c,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  // Leaves and grass of the valley in new colours. The drawing on a leaf only
  // tells light from dark, and its edge is as sharp as the pixels allow.
  // Flowers have a stem: whatever is drawn in green keeps that colour.
  const leaf=({map,mean=.2,thin=.6,reach,sway=.07,stem,...look}={})=>clay({side:T.DoubleSide,gloss:.1,thin,reach,sway,alphaToCoverage:!!map,
    ...(map?{extra:{uLeaf:{value:map},uLeafSize:{value:new T.Vector3(map.image.width,map.image.height,1/mean)},uStem:{value:hue(stem??'#fff')}}}:{}), ...look,
    bend:`
      float lift=p.y*m[1].y, gust=uTime*1.4+m[3].x*.7+m[3].z*.5;
      p.x+=sin(gust+lift)*uLive.y*p.y*(.4+p.y); p.z+=cos(gust*.83+lift)*.7*uLive.y*p.y*(.4+p.y);`,
    surface:map?`
      vec4 t=texture2D(uLeaf,vU);
      vec2 dx=dFdx(vU*uLeafSize.xy), dy=dFdy(vU*uLeafSize.xy);
      t.a*=1.+.25*max(0.,.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-6)));
      alpha=clamp((t.a-.42)/max(fwidth(t.a),1e-3)+.5,0.,1.);
      if(alpha<.03) discard;
      ${stem?'base=mix(base*.6,uStem,smoothstep(0.,.05,t.g-max(t.r,t.b)));':''}
      base*=clamp(dot(t.rgb,vec3(.35,.55,.1))*uLeafSize.z,.45,2.);`:''});
  // Drawn after everything solid, and only where nothing solid is.
  function dome(paint) {
    const m=new T.Mesh(new T.SphereGeometry(900,32,20),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{...shared},
      vertexShader:`varying vec3 ray; void main(){ ray=position; gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww; }`,
      fragmentShader:`varying vec3 ray; ${head}
        void main(){
          vec3 r=normalize(ray), c=air(r);
          ${paint}
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    m.renderOrder=3;
    m.frustumCulled=false;
    return m;
  }
  // Everything on layer 1 stands still, so one look from the sun is enough. It
  // is drawn a few shapes at a time, and only once its shaders are ready.
  async function bake(renderer,scene,[x0,x1],[y0,y1],[z0,z1],[width,height],breathe) {
    const cam=new T.OrthographicCamera(), centre=new V((x0+x1)/2,(y0+y1)/2,(z0+z1)/2), box=new T.Box3();
    cam.up.set(0,0,-1);
    cam.position.copy(centre).addScaledVector(shared.uL.value,120);
    cam.lookAt(centre);
    cam.updateMatrixWorld();
    for(const x of [x0,x1]) for(const y of [y0,y1]) for(const z of [z0,z1]) box.expandByPoint(cam.worldToLocal(new V(x,y,z)));
    Object.assign(cam,{left:box.min.x,right:box.max.x,bottom:box.min.y,top:box.max.y,near:-box.max.z-20,far:-box.min.z+5});
    cam.updateProjectionMatrix();
    cam.layers.set(1);
    const depthTexture=new T.DepthTexture(width,height,T.UnsignedIntType);
    depthTexture.compareFunction=T.LessEqualCompare;
    depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter;
    const target=new T.WebGLRenderTarget(width,height,{format:T.RedFormat,depthTexture});
    const flat=new T.MeshBasicMaterial({side:T.DoubleSide}), still=[], trial=new T.Scene(), dot=new T.PlaneGeometry(), dyes=new T.InstancedMesh(dot,flat,1);
    const aside=work=>{ const old=renderer.getRenderTarget(), wipe=renderer.autoClear; renderer.setRenderTarget(target); try { work(); } finally { renderer.setRenderTarget(old); renderer.autoClear=wipe; } };
    dyes.setColorAt(0,hue('#fff'));
    trial.add(new T.Mesh(dot,flat),new T.InstancedMesh(dot,flat,1),dyes);
    aside(()=>renderer.compile(trial,cam));
    while(renderer.info.programs.some(p=>!p.isReady())) await new Promise(done=>setTimeout(done,16));
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{ if(o.isMesh && o.layers.isEnabled(1)) still.push(o); });
    for(const o of still) o.layers.disable(1);
    for(let i=0;i<still.length;i+=10) {
      await breathe();
      const few=still.slice(i,i+10);
      for(const o of few) o.layers.enable(1);
      scene.overrideMaterial=flat;
      try { aside(()=>{ renderer.autoClear=!i; renderer.render(scene,cam); }); }
      finally { scene.overrideMaterial=null; }
      for(const o of few) o.layers.disable(1);
    }
    for(const o of still) o.layers.enable(1);
    // A restored WebGL context has no pixels in the shadow texture. Restore
    // the same static layer, including stretches now outside the rider's view.
    scene.userData.restoreShadows=()=>{
      const hidden=[];
      for(const o of still) for(let p=o;p;p=p.parent) {
        if(!p.visible) { hidden.push(p); p.visible=true; }
      }
      scene.overrideMaterial=flat;
      try { aside(()=>renderer.render(scene,cam)); }
      finally {
        scene.overrideMaterial=null;
        for(const p of hidden) p.visible=false;
      }
    };
    shared.uShade.value=depthTexture;
    shared.uShadeStep.value.set(1.5/width,1.5/height);
    shared.uShadeM.value.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.4993, 0,0,0,1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  return {shared,clay,leaf,dome,bake};
}

// A plant of the valley, ready for a dye. Of its own colours only light and
// dark are kept, and it is a little darker down by the root.
export function wild(source) {
  const g=new T.BufferGeometry(), {position,normal,uv,aCol}=source.geometry.attributes, count=position.count;
  const light=i=>aCol?.35*aCol.getX(i)+.55*aCol.getY(i)+.1*aCol.getZ(i):1, color=[], cap=[];
  let most=1e-4, tall=1e-4;
  for(let i=0;i<count;i++) { most=max(most,light(i)); tall=max(tall,position.getY(i)); }
  for(let i=0;i<count;i++) { color.push((.5+.5*clamp(position.getY(i)/tall*1.6,0,1))*(.45+.55*light(i)/most),0,0); cap.push(0,0,0,-1); }
  g.setAttribute('position',position);
  g.setAttribute('normal',normal);
  g.setAttribute('uv',uv??new T.Float32BufferAttribute(count*2,2));
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));
  g.setAttribute('cap',new T.Float32BufferAttribute(cap,4));
  g.setIndex(source.geometry.index);
  return g;
}

// Marks a shape that keeps its own colours when the rest of it takes a dye.
export function fast(g) {
  const {color,cap}=g.attributes;
  for(let i=0;i<cap.count;i++) if(cap.getW(i)<0) cap.setXYZW(i,color.getX(i),color.getY(i),color.getZ(i),1);
  return g;
}

// The other way around: give a shape its dye once and for all.
export function dyed(g,c) {
  const {color}=g.attributes, k=new T.Color(), pale=new T.Color(1,.94,.84);
  for(let i=0;i<color.count;i++) {
    k.copy(hue(c)).multiplyScalar(color.getX(i)).lerp(pale,color.getY(i));
    color.setXYZ(i,k.r,k.g,k.b);
  }
  return g;
}

// Lets the picture move on when a piece of work has taken long enough.
const pause=breathe=>{ let since=performance.now(); return async()=>{ if(performance.now()-since>9) { await breathe(); since=performance.now(); } }; };

// Copies of a shape, split by stretch of the route. What lies behind the
// camera or beyond the haze is never sent to the screen, and a stretch far
// ahead uses the lite shape. Few things seen from afar need long stretches.
export function garden(scene,usual=30) {
  const beds=[], plots=[];
  function bed(geometry,material,{lite,cast=true,reach=95,close=34,cell=usual}={}) {
    const items=[];
    if(lite) lite.name=geometry.name+' far';
    beds.push({geometry,material,lite,cast,reach,close,cell,items});
    return (matrix,color)=>items.push([matrix,color]);
  }
  async function plant(breathe) {
    const rest=pause(breathe);
    for(const {geometry,material,lite,cast,reach,close,cell,items} of beds) {
      await rest();
      const cells=new Map();
      for(const item of items) {
        const k=floor(item[0].elements[14]/cell);
        if(!cells.has(k)) cells.set(k,[]);
        cells.get(k).push(item);
      }
      for(const list of cells.values()) {
        const m=new T.InstancedMesh(geometry,material,list.length);
        m.name=geometry.name;
        list.forEach(([matrix,c],i)=>{
          m.setMatrixAt(i,matrix);
          if(c) m.setColorAt(i,hue(c));
        });
        m.computeBoundingSphere();
        if(cast) m.layers.enable(1);
        const near=max(...list.map(([o])=>o.elements[14]));
        scene.add(m);
        if(!lite) { plots.push({m,near,from:-1e9,to:reach}); continue; }
        const far=new T.InstancedMesh(lite,material,0);
        far.instanceMatrix=m.instanceMatrix;
        far.instanceColor=m.instanceColor;
        far.count=list.length;
        far.boundingSphere=m.boundingSphere;
        scene.add(far);
        plots.push({m,near,from:-1e9,to:close},{m:far,near,from:close,to:reach});
      }
    }
    beds.length=0;
  }
  return {bed,plant,view:({z})=>{ for(const {m,near,from,to} of plots) m.visible=z-near>=from && z-near<to; }};
}

// Where things stand: metres along a route, to the right of it and back
// toward the pilot. Past either end the trail carries straight on.
export function workshop(scene,{at,heading},length) {
  const near=s=>clamp(s,0,length);
  function spot(s,x=0,back=0) {
    const k=near(s), a=heading(k), p=at(k), z=back+k-s;
    return new V(p.x+x*cos(a)+z*sin(a),p.y,p.z-x*sin(a)+z*cos(a));
  }
  function frame(s) {
    const g=new T.Group();
    g.position.copy(spot(s));
    g.rotation.y=heading(near(s));
    g.updateMatrixWorld();
    scene.add(g);
    return g;
  }
  // Anything made here stands still and casts a shadow.
  function shape(g,material,parent=scene,x=0,y=0,z=0,turn=0,size=1) {
    const m=new T.Mesh(g,material);
    m.position.set(x,y,z);
    m.rotation.y=turn;
    m.scale.setScalar(size);
    m.layers.enable(1);
    parent.add(m);
    return m;
  }
  return {spot,frame,shape,yaw:s=>heading(near(s))};
}

// The ground follows the route, with its finest squares under the mat. A tint
// is one colour, or two with the distance inside the edge of the second.
export async function groundStrips(route,columns,[from,to],step,material,tint,breathe) {
  const strips=[], per=48, h=route.height, rest=pause(breathe);
  for(let a=from;a>to;a-=per*step) {
    await rest();
    const rows=per+1, g=loft(rows,columns.length,(u,v,i,j)=>{
      const z=a-i*step, x=route.courseX(-z)+columns[j], y=h(x,z);
      return [x,y,z,...[tint(x,y,z,columns[j])].flat()];
    },{open:true});
    // Take the slope from the height itself, so two strips meet without a crease.
    const p=g.attributes.position, n=g.attributes.normal, v=new V();
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i), z=p.getZ(i);
      v.set(h(x-.3,z)-h(x+.3,z),.6,h(x,z-.3)-h(x,z+.3)).normalize();
      n.setXYZ(i,v.x,v.y,v.z);
    }
    g.computeBoundingSphere();
    const m=new T.Mesh(g,material);
    m.renderOrder=1;
    strips.push(m);
  }
  return strips;
}
