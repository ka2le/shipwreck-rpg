import * as T from 'three';
import { Geo, TAU, clamp } from '../valley-01/util.js';

const {cos,sin,abs,pow,sign,hypot}=Math;
const sides=88;
const shoulder=.28;

// A single weathered shell. The rings run from the throat over the lip and
// down the back, closing the boulder completely on the far side of the grove.
const rings=[
  [1.04,1.63,0],[1.09,1.68,.37],[1.13,1.59,1.11],[1.22,1.71,1.56],
  [1.36,1.78,1.82],[1.66,1.99,2.01],[2.25,2.19,1.93],[2.71,2.44,1.53],
  [2.95,2.54,.87],[3.14,2.59,.23],[3.09,2.62,-.52],[2.88,2.52,-1.23],
  [2.36,2.33,-1.96],[1.62,1.98,-2.36],[.73,1.06,-2.56],[0,0,-2.63]
];

function shell(noise) {
  const shape=new Geo(),points=[],edge=[],profile=[];
  for(const [i,[rx,ry,z]] of rings.entries()) {
    const row=[],radius=Math.min(1,rx/2);
    for(let j=0;j<sides;j++) {
      const t=-TAU*j/sides;
      const round=v=>sign(v)*pow(abs(v),.78);
      const x=rx*round(cos(t)),y=ry*round(sin(t));
      const split=noise.n3(x*1.56,y*1.56,z*1.56)*.091+noise.n3(x*.6,y*.6,z*.6)*.123;
      const k=radius*(split+.072*sin(5*t+y*.42)+.083*sin(3*t-.13)+.085*sin(9*t+y));
      const px=x*(1+k*.41)+radius*(.21*y-.12);
      const py=1.04+y*(1+k*.31)+.046*x;
      const pz=z+Math.min(1,abs(z))*radius*(split+.15*sin(t*4+.62)+.19*cos(t*3+.3));
      points.push(px,py,pz);
      if(!i) edge.push(new T.Vector2(px,py));
      if(j===0||j===sides/2) row.push([px,pz]);
    }
    profile.push(row);
  }
  shape.surface(rings.length,sides,points,true,()=>[0,0],()=>[]);
  return {model:shape.build(),aperture:new T.ShapeGeometry(new T.Shape(edge)),profile};
}

// Project back to the exposed contours of the two shoulders. The back is
// rounded and solid, so walking around the stone never changes worlds.
function contour(profile) {
  const segments=[];
  for(const side of [0,1]) {
    for(let j=1;j<profile.length;j++) {
      const [x,z]=profile[j-1][side],[ex,ez]=profile[j][side];
      const u=ex-x,v=ez-z;
      segments.push({x,z,u,v,len:u*u+v*v});
    }
  }
  return (p,dir)=>{
    if(abs(p.x)>4||abs(p.z)>3.2)return;
    for(const {x,z,u,v,len} of segments) {
      const t=clamp(((p.x-x)*u+(p.z*dir-z)*v)/len,0,1);
      const a=x+t*u,b=z+t*v,dx=p.x-a,dz=p.z*dir-b,d=hypot(dx,dz);
      if(d<shoulder) {
        p.x=a+dx*shoulder/d;
        p.z=(b+dz*shoulder/d)*dir;
      }
    }
  };
}

export function passage(scene,day,night,noise,renderer) {
  const {model,aperture,profile}=shell(noise);
  // The last ring converges at a pole. Its tangent vanishes there.
  const normal=model.attributes.normal;
  for(let i=normal.count-sides-1;i<normal.count;i++)normal.setXYZ(i,0,0,-1);
  for(const world of [day,night]) {
    const stone=new T.Mesh(model,world.mats.rock);
    stone.castShadow=stone.receiveShadow=true;
    stone.scale.z=world.dir;
    world.scene.add(stone);
  }

  // The other landscape shares the eye, projection and threshold. Only draw
  // its visible slice, clipping its own solid back out of the viewer's way.
  const size=new T.Vector2(),target=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  });
  const door=new T.Mesh(aperture,new T.ShaderMaterial({
    uniforms:{other:{value:target.texture},size:{value:size}},
    side:T.DoubleSide,
    vertexShader:`
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=max(gl_Position.z,-gl_Position.w);
      }`,
    fragmentShader:`
      uniform sampler2D other;
      uniform vec2 size;
      void main(){
        gl_FragColor=texture2D(other,gl_FragCoord.xy/size);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  door.frustumCulled=false;
  scene.add(door);
  const clip=new T.Plane(),vp=new T.Matrix4(),bounds=new T.Box3().setFromObject(door).expandByScalar(.06);
  const frustum=new T.Frustum(),corner=new T.Vector3();
  function draw(camera,here,other) {
    if(here.scene.parent!==scene) {
      scene.remove(other.scene);
      scene.add(here.scene);
      scene.background=here.scene.background;
    }
    const {x,z}=camera.position;
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    door.visible=z*here.dir>=0 && abs(x)<1.4+abs(z)*1.25 &&
      frustum.setFromProjectionMatrix(vp).intersectsBox(bounds);
    if(!door.visible)return;

    renderer.getDrawingBufferSize(size);
    const scale=abs(z)>4.8 ? .78 : 1;
    target.setSize(Math.ceil(size.x*scale),Math.ceil(size.y*scale));
    // Effective when the mouth fills only a few percent of the screen.
    let x0=1,y0=1,x1=0,y1=0;
    for(const u of [-1.4,1.4]) for(const v of [-1,3.1]) {
      corner.set(u,v,0).applyMatrix4(vp);
      if(corner.z>1||abs(z)<.06) { x0=y0=0;x1=y1=1;break; }
      const u1=clamp(.5+.5*corner.x,0,1),v1=clamp(.5+.5*corner.y,0,1);
      x0=Math.min(x0,u1);x1=Math.max(x1,u1);
      y0=Math.min(y0,v1);y1=Math.max(y1,v1);
    }
    target.scissor.set(Math.floor(x0*target.width)-2,Math.floor(y0*target.height)-2,
      Math.ceil((x1-x0)*target.width)+4,Math.ceil((y1-y0)*target.height)+4);
    target.scissorTest=true;
    const previous=renderer.clippingPlanes;
    clip.normal.set(0,0,other.dir);
    // Pad the clipped floor by a texel at grazing angles. A filtered sample
    // just below the sill would otherwise pick up the sky under the ground.
    clip.constant=clamp(z*z*1.3/target.height,.01,.19);
    renderer.clippingPlanes=[clip];
    renderer.setRenderTarget(target);
    renderer.render(other.scene,camera);
    renderer.setRenderTarget(null);
    renderer.clippingPlanes=previous;
  }
  return {draw,collide:contour(profile)};
}
