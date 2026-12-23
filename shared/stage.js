import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

// A simple shadow catcher and soft light for checking assets at different scales.
export function stage({span, background, floor, light = 2.45, shadows = [], terrain}) {
  return (scene, renderer) => {
    const studio = new RoomEnvironment(), generator = new T.PMREMGenerator(renderer);
    scene.environment = generator.fromScene(studio,.05,.1,100,{size:64}).texture;
    scene.environmentIntensity = .29;
    studio.dispose();
    generator.dispose();
    scene.background = new T.Color(background);
    scene.fog = new T.Fog(background, span*3, span*6);
    const stone = document.createElement('canvas');
    stone.width = stone.height = 512;
    const ctx = stone.getContext('2d');
    ctx.fillStyle = '#aaa';
    ctx.fillRect(0,0,512,512);
    let seed = 256;
    for (let n=8; n<=512; n*=2) {
      const grain = document.createElement('canvas');
      grain.width = grain.height = n;
      const tile = grain.getContext('2d'), pixels = tile.createImageData(n,n);
      for (let i=0; i<pixels.data.length; i+=4) {
        seed = Math.imul(seed,1664525)+1013904223 >>> 0;
        const c = 80+(seed>>>25);
        pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = c;
        pixels.data[i+3] = 255;
      }
      tile.putImageData(pixels,0,0);
      ctx.globalAlpha = .32;
      ctx.drawImage(grain,0,0,512,512);
    }
    const map = new T.CanvasTexture(stone);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(40,40);
    map.anisotropy = 4;
    const ground = new T.Mesh(new T.PlaneGeometry(span*40,span*40),
      new T.MeshStandardMaterial({color:floor, map, bumpMap:map, bumpScale:.003*span, roughness:.84}));
    ground.rotation.x = -Math.PI/2;
    ground.receiveShadow = true;
    ground.position.y = -span*.001;
    // Soft occlusion beneath the belly and props supplements the directional light.
    const patch = document.createElement('canvas');
    patch.width = patch.height = 128;
    const ink = patch.getContext('2d'), fade = ink.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0,'#000e');
    fade.addColorStop(.58,'#0008');
    fade.addColorStop(1,'#0000');
    ink.fillStyle = fade;
    ink.fillRect(0,0,128,128);
    const shadow = new T.MeshBasicMaterial({map:new T.CanvasTexture(patch),transparent:true,depthWrite:false});
    for (const [x,z,width,depth,angle=0] of shadows) {
      const plane = new T.Mesh(new T.PlaneGeometry(width,depth),shadow);
      plane.position.set(x,0,z);
      plane.rotation.set(-Math.PI/2,0,-angle);
      scene.add(plane);
    }
    const extra = terrain?.(ground.material);
    if (extra) scene.add(extra);
    const sky = new T.HemisphereLight(0xfff6e5,0xaabbd1,1.05);
    const sun = new T.DirectionalLight(0xffe6c6,light);
    sun.position.set(-1.3,1.6,1).multiplyScalar(span);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(1024);
    Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.01,far:5*span});
    sun.shadow.bias = -.0002;
    sun.shadow.normalBias = span*.001;
    sun.shadow.radius = 3;
    const rim = new T.DirectionalLight(0xc0e5ff,2);
    rim.position.set(1,1,-1.7);
    scene.add(sky,sun,rim,ground);
    return (_time,camera) => {
      const d = camera.position.length();
      scene.fog.near = d + span;
      scene.fog.far = d + span*3.5;
      ground.visible = camera.position.y>0;
      if (extra) extra.visible = ground.visible;
    };
  };
}
