import * as T from 'three';
import { Geo, place, smooth, sweep } from '../valley-01/util.js';
import { districtTrees } from '../valley-sword-01/environment/valley/crowns.js';

export const x0=.23, seam=10.82;
const half=2.76;
const trees=[{x:x0-half,yaw:.34,scale:1.55},{x:x0+half,yaw:3.26,scale:1.43}];
const limbHeight=x=>4.34+.23*Math.sin(x*1.16+.42)+.11*x;

export function plantOaks(forest, winter, height, quality, seed) {
  const wood=forest.getObjectByName('grove-wood-near').material;
  const leaves=forest.getObjectByName('canopy').material;
  const [,oak]=districtTrees({Q:{name:quality},seed,tex:{sprays:leaves.map}});
  const pair=new T.Group();
  const crowns=new T.InstancedMesh(oak.leaves,leaves,2);
  crowns.castShadow=crowns.receiveShadow=true;
  pair.add(crowns);
  trees.forEach(({x,yaw,scale},i)=>{
    const foot=height(x,seam), matrix=place(x,foot-.17,seam,yaw,scale);
    crowns.setMatrixAt(i,matrix);
    // Both oaks sit on a raised bank. Let each root follow its bank down
    // into the path instead of bridging the hollow above the walker's feet.
    for(const [parent,ground] of [[forest,height],[winter.scene,winter.height]]) {
      const shape=oak.wood.clone().applyMatrix4(matrix);
      const p=shape.attributes.position;
      for(let j=0;j<p.count;j++) {
        const weight=smooth(2,.05,p.getY(j)-foot);
        if(!weight) continue;
        const u=p.getX(j),v=p.getZ(j);
        const sink=.3*smooth(1.3,2.1,Math.hypot(u-x,v-seam));
        p.setY(j,p.getY(j)+weight*(ground(u,v)-foot-sink));
      }
      const oakWood=new T.Mesh(shape,wood);
      oakWood.castShadow=oakWood.receiveShadow=true;
      parent.add(oakWood);
    }
  });
  // The cut ends inside a low, wandering limb and inside both boles.
  const g=new Geo({aBark:4});
  const axis=Array.from({length:31},(_,i)=>{
    const x=-half+2*half*i/30;
    return new T.Vector3(x+x0,limbHeight(x),seam+.1*Math.sin(x*2));
  });
  sweep(g,axis,(t,a)=>(.48-.32*t)*(.97+.08*Math.sin(a*4+t*8)+.065*Math.cos(t*20)),15,
    (t,u,l)=>[2*u,l/2.3],(t,a)=>[[.21,.66+.24*Math.cos(a),.34+.27*Math.cos(a),.42]]);
  const limb=new T.Mesh(g.build(),wood);
  limb.castShadow=limb.receiveShadow=true;
  pair.add(limb);
  forest.add(pair);
  winter.scene.add(pair.clone());
}

export function aroundTrunks(p) {
  for(const tree of trees) {
    const dx=p.x-tree.x,dz=p.z-seam,d=Math.hypot(dx,dz),r=tree.scale*.75+.28;
    if(d<r) {
      p.x=tree.x+dx*r/d;
      p.z=seam+dz*r/d;
    }
  }
  return p;
}

export function crosses(p,ox,oz,winter) {
  if(winter ? oz<seam || p.z>=seam : oz>=seam || p.z<seam) return false;
  const x=ox+(p.x-ox)*(seam-oz)/(p.z-oz);
  return Math.abs(x-x0)<half;
}

export function opening(renderer,height) {
  const g=new Geo();
  for(let i=0;i<=80;i++) {
    const d=half*(i/40-1), x=x0+d, low=height(x,seam), high=limbHeight(d);
    const j=g.v(x,low-.08,seam,0,0,1,d,-.08);
    g.v(x,high,seam,0,0,1,d,high-low);
    if(i) { g.tri(j-2,j,j+1); g.tri(j-2,j+1,j-1); }
  }
  const screen=new T.Vector2();
  const target=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  });
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{other:{value:target.texture},screen:{value:screen},time:{value:0}},
    vertexShader:`
      varying vec2 ground;
      void main(){
        ground=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        // As the eye steps through, keep the opening in front of the near plane.
        gl_Position.z=max(gl_Position.z,-gl_Position.w);
      }`,
    fragmentShader:`
      varying vec2 ground;
      uniform sampler2D other;
      uniform vec2 screen;
      uniform float time;
      void main(){
        vec2 st=gl_FragCoord.xy/screen;
        float phase=ground.x*21.+time*2.7;
        float rim=(1.-smoothstep(.004,.024,abs(ground.y-.005)))*(.46+.44*sin(phase));
        st.y+=rim*sin(phase*1.8)*.0011;
        gl_FragColor=texture2D(other,st);
        gl_FragColor.rgb+=vec3(.18,.31,.29)*rim;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(g.build(),mat);
  mesh.renderOrder=-5;
  mesh.frustumCulled=false;
  const frustum=new T.Frustum(), vp=new T.Matrix4();
  const bounds=new T.Box3().setFromObject(mesh).expandByScalar(.06);
  const clip=new T.Plane(new T.Vector3(0,0,1),-seam);
  function draw(camera,time,other,winter) {
    const side=winter?-1:1;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    mesh.visible=side*(camera.position.z-seam)<0 && frustum.intersectsBox(bounds);
    if(!mesh.visible)return;
    renderer.getDrawingBufferSize(screen);
    target.setSize(screen.x,screen.y);
    mat.uniforms.time.value=time;
    // Both landscapes use the same coordinates. Keep the eye and projection
    // identical, cutting away all the ground this side of the tree line.
    clip.normal.z=side;
    clip.constant=-seam*side;
    const previous=renderer.clippingPlanes;
    renderer.clippingPlanes=[clip];
    renderer.setRenderTarget(target);
    renderer.render(other,camera);
    renderer.setRenderTarget(null);
    renderer.clippingPlanes=previous;
  }
  return {mesh,draw};
}
