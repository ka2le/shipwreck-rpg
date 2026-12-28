// Looking from one land into the other. An eye before a gap stands at the same place before the gap on the other side.
// What that eye sees is drawn into a picture first, only as much of it as the gap shows, and cut off where the gap is.
import * as T from 'three';
import { local, place } from './places.js';

const { min, max, floor, ceil, sign }=Math, UP=new T.Vector3(0,1,0), turn=new T.Quaternion(), L={}, P={};

// Puts the camera out where the camera eye would be on the other side. from and to are { x, y, z, turn }.
export function across(eye,from,to,out) {
  local(from,eye.position.x,eye.position.z,L); place(to,L.u,L.v,P);
  out.position.set(P.x,eye.position.y-from.y+to.y,P.z);
  out.quaternion.copy(eye.quaternion).premultiply(turn.setFromAxisAngle(UP,to.turn-from.turn));
  out.fov=eye.fov; out.aspect=eye.aspect; out.near=eye.near;
  out.updateProjectionMatrix();
  out.updateMatrixWorld();
  return L.v;
}

// The part of the picture that a box covers, in clip coordinates: [left, bottom, right, top], null if it is out of sight.
const corner=new T.Vector4(), both=new T.Matrix4();
export function cover(camera,box,matrix) {
  both.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(matrix);
  let a=1, b=1, c=-1, d=-1, behind=0;
  for (let i=0; i<8; i++) {
    corner.set(i&1 ? box.max.x : box.min.x,i&2 ? box.max.y : box.min.y,i&4 ? box.max.z : box.min.z,1).applyMatrix4(both);
    if (corner.w<.05) { behind++; continue; }
    const x=corner.x/corner.w, y=corner.y/corner.w;
    a=min(a,x); b=min(b,y); c=max(c,x); d=max(d,y);
  }
  if (behind===8) return null;
  // With one end of it behind the eye there is no telling how far the rest reaches.
  if (behind) return [-1,-1,1,1];
  a=max(a,-1); b=max(b,-1); c=min(c,1); d=min(d,1);
  return a<c && b<d ? [a,b,c,d] : null;
}

// Narrows a projection to one part of the picture and lays its near plane into the gap (Lengyel's oblique frustum), so
// that nothing on this side of it is drawn and no shader has to know. plane is in the camera's own space.
const crop=new T.Matrix4(), far=new T.Vector4(), back=new T.Matrix4();
export function slant(projection,[a,b,c,d],plane) {
  crop.set(2/(c-a),0,0,-(c+a)/(c-a), 0,2/(d-b),0,-(d+b)/(d-b), 0,0,1,0, 0,0,0,1);
  projection.premultiply(crop);
  back.copy(projection).invert();
  far.set(sign(plane.x),sign(plane.y),1,1).applyMatrix4(back);
  const e=projection.elements, k=2/plane.dot(far);
  e[2]=plane.x*k-e[3]; e[6]=plane.y*k-e[7]; e[10]=plane.z*k-e[11]; e[14]=plane.w*k-e[15];
}

export function createView(renderer) {
  const size=new T.Vector2(), plane=new T.Plane(), cut=new T.Vector4(), kept=new T.Matrix4(), normal=new T.Vector3(), spot=new T.Vector3();
  const blank=new T.DataTexture(new Uint8Array(4),1,1); blank.needsUpdate=true;
  const uniforms={ uLive:{ value:blank },uLiveAt:{ value:new T.Vector4(0,0,1,1) } };
  let target;
  function fit() {
    renderer.getDrawingBufferSize(size);
    if (target?.width===size.x && target.height===size.y) return;
    target?.dispose();
    // The picture is finished like the canvas itself, so that both lands are drawn by the same programs either way.
    target=new T.WebGLRenderTarget(size.x,size.y,{ internalFormat:'RGBA8',colorSpace:T.SRGBColorSpace,samples:renderer.getContextAttributes().antialias ? 4 : 0,generateMipmaps:false });
    target.isXRRenderTarget=true;
  }
  // Another gap may come into the picture that is being drawn. It cannot look into that same picture.
  function render(scene,camera) {
    uniforms.uLive.value=blank;
    renderer.setRenderTarget(target);
    try { renderer.render(scene,camera); } finally { renderer.setRenderTarget(null); uniforms.uLive.value=target.texture; }
  }
  return {
    uniforms,
    // How many pixels something one metre wide covers one metre before the eye.
    scale(camera) { renderer.getDrawingBufferSize(size); return size.y*.5*camera.projectionMatrix.elements[5]; },
    // A picture nobody looks at, only so that everything in it is ready when somebody does. reach is how far it goes.
    touch(scene,camera,reach=camera.far) {
      fit();
      target.viewport.set(0,0,8,8); target.scissor.set(0,0,8,8); target.scissorTest=true;
      const { far }=camera;
      camera.far=reach; camera.updateProjectionMatrix();
      try { render(scene,camera); } finally { camera.far=far; camera.updateProjectionMatrix(); }
    },
    // Draws scene for camera, as far as it can be seen through a gap at { x, y, z, turn }. side is where the land that is
    // shown lies: 1 on the open side of the gap, -1 on the other. part comes from cover().
    draw(scene,camera,at,side,part) {
      fit();
      const x=max(0,floor((part[0]*.5+.5)*size.x)-2), y=max(0,floor((part[1]*.5+.5)*size.y)-2);
      const w=min(size.x,ceil((part[2]*.5+.5)*size.x)+2)-x, h=min(size.y,ceil((part[3]*.5+.5)*size.y)+2)-y;
      if (w<2 || h<2) return;
      normal.set(Math.sin(at.turn),0,Math.cos(at.turn)).multiplyScalar(side);
      spot.set(at.x,at.y,at.z);
      // Right in the gap the plane would touch the eye. A hand's breadth of this side does no harm there.
      const near=normal.dot(spot)-normal.dot(camera.position);
      if (near<.055) spot.addScaledVector(normal,near-.055);
      plane.setFromNormalAndCoplanarPoint(normal,spot).applyMatrix4(camera.matrixWorldInverse);
      kept.copy(camera.projectionMatrix);
      cut.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
      slant(camera.projectionMatrix,[x/size.x*2-1,y/size.y*2-1,(x+w)/size.x*2-1,(y+h)/size.y*2-1],cut);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      target.viewport.set(0,0,w,h); target.scissor.set(0,0,w,h); target.scissorTest=true;
      const { info }=renderer, { autoReset }=info;
      info.autoReset=false;
      try { render(scene,camera); } finally {
        info.autoReset=autoReset;
        camera.projectionMatrix.copy(kept); camera.projectionMatrixInverse.copy(kept).invert();
      }
      uniforms.uLiveAt.value.set(x,y,1/size.x,1/size.y);
    },
    dispose() { target?.dispose(); blank.dispose(); }
  };
}
