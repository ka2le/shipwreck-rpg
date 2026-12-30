// Smooth the finished picture instead of multisampling it. On an integrated GPU multisampling takes a
// quarter of the frame and only reaches the outlines of solid shapes. This pass costs about a millisecond
// and also calms the cut-out edges of leaves, where most of the stair-steps are. On a phone, whose picture is
// enlarged, it keeps the far woods from twinkling.
import * as THREE from 'three';

export function createEdges(renderer,direct=false) {
  const size=new THREE.Vector2(), camera=new THREE.Camera(), scene=new THREE.Scene();
  const material=new THREE.ShaderMaterial({ name:'edges', depthTest:false, depthWrite:false, toneMapped:false,
    uniforms:{ uFrame:{ value:null }, uPixel:{ value:new THREE.Vector2() } },
    vertexShader:'varying vec2 vUv; void main(){ vUv = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    // Four samples between the pixels show which way an edge runs. The colour is then averaged along it,
    // first closely and then farther out, unless the farther average leaves the range of the surroundings.
    fragmentShader:/* glsl */`
      uniform sampler2D uFrame; uniform vec2 uPixel; varying vec2 vUv;
      float luma(vec2 at){ return dot(texture2D(uFrame, at).rgb, vec3(.299,.587,.114)); }
      void main(){
        vec3 here = texture2D(uFrame, vUv).rgb; vec2 h = uPixel*.5;
        float m = dot(here, vec3(.299,.587,.114));
        float nw = luma(vUv + vec2(-h.x,h.y)), ne = luma(vUv + h) + .0026, sw = luma(vUv - h), se = luma(vUv + vec2(h.x,-h.y));
        float low = min(m, min(min(nw,ne), min(sw,se))), high = max(m, max(max(nw,ne), max(sw,se)));
        gl_FragColor = vec4(here, 1.);
        if (high - low > max(.045, high*.12)) {
          vec2 along = normalize(vec2(sw + se - nw - ne, nw + sw - ne - se) + 1e-5);
          vec3 near = texture2D(uFrame, vUv - along*h).rgb + texture2D(uFrame, vUv + along*h).rgb;
          vec2 reach = clamp(along/(min(abs(along.x), abs(along.y))*8.), -2., 2.)*uPixel*2.;
          vec3 wide = near*.25 + (texture2D(uFrame, vUv - reach).rgb + texture2D(uFrame, vUv + reach).rgb)*.25;
          float l = dot(wide, vec3(.299,.587,.114));
          gl_FragColor.rgb = l < low || l > high ? near*.5 : wide;
        }
      }` });
  const sheet=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const mesh=new THREE.Mesh(sheet,material); mesh.frustumCulled=false; scene.add(mesh);
  let frame=null, target=null, prior=null, copies=0;
  return {
    // On Light and Balanced the scene and the hands share the same
    // full-resolution colour attachment, ready to sample in the edge pass.
    begin() {
      if(!direct) return;
      renderer.getDrawingBufferSize(size);
      prior=renderer.getRenderTarget();
      if(target?.width===size.x && target.height===size.y) {
        renderer.setRenderTarget(target);
        return;
      }
      target?.dispose();
      try {
        target=new THREE.WebGLRenderTarget(size.x,size.y,{internalFormat:'RGBA8',colorSpace:THREE.SRGBColorSpace});
        target.isXRRenderTarget=true; // match the canvas tone mapping and output colour space
        renderer.setRenderTarget(target);
        const gl=renderer.getContext();
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete edges framebuffer');
        material.uniforms.uFrame.value=target.texture;
        material.uniforms.uPixel.value.set(1/size.x,1/size.y);
      } catch(error) {
        renderer.setRenderTarget(prior);
        target?.dispose();
        target=null;
        direct=false;
        console.warn('Using the canvas copy for edge smoothing.',error);
      }
    },
    draw() {
      if(target) renderer.setRenderTarget(prior);
      else {
        renderer.getDrawingBufferSize(size);
        if (frame?.image.width!==size.x || frame.image.height!==size.y) {
          frame?.dispose();
          frame=new THREE.FramebufferTexture(size.x,size.y);
          frame.minFilter=frame.magFilter=THREE.LinearFilter; frame.generateMipmaps=false;
          material.uniforms.uFrame.value=frame; material.uniforms.uPixel.value.set(1/size.x,1/size.y);
        }
        renderer.copyFramebufferToTexture(frame);
        copies++;
      }
      // The counters keep describing the scene.
      const { autoClear, info }=renderer, { autoReset }=info, { calls, triangles }=info.render;
      renderer.autoClear=info.autoReset=false;
      renderer.render(scene,camera);
      renderer.autoClear=autoClear; info.autoReset=autoReset;
      info.render.calls=calls; info.render.triangles=triangles;
    },
    report:()=>({direct:!!target,copies}),
    dispose() { target?.dispose(); frame?.dispose(); material.dispose(); sheet.dispose(); },
  };
}
