import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

function surface(width, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

// Out-of-focus meadow just beyond the animal. No geometry or moving foliage.
function meadow(random) {
  const ctx = surface(1024, 640);
  const wash = ctx.createLinearGradient(0, 0, 900, 400);
  wash.addColorStop(0, '#283728');
  wash.addColorStop(.7, '#8a8b51');
  wash.addColorStop(1, '#525b36');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 1024, 640);
  const layer = surface(1024, 640);
  for (let i=0; i<1700; i++) {
    const x = random()*1150-65, y = random()*760, h = 16+random()*145;
    layer.fillStyle = ['#22382b63','#bfbb6e68','#e8d68e55','#10241b60'][i%4];
    layer.beginPath();
    layer.moveTo(x,y);
    layer.quadraticCurveTo(x,y-h*.78,x+random()*110-55,y-h);
    layer.lineTo(x+random()*4,y);
    layer.fill();
    if (i%7===0) {
      layer.fillStyle = '#fff6c879';
      layer.beginPath();
      layer.arc(x,y,1+random()*6,0,Math.PI*2);
      layer.fill();
    }
  }
  ctx.filter = 'blur(6px)';
  ctx.drawImage(layer.canvas,-8,-8,1040,656);
  const texture = new T.CanvasTexture(ctx.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

// Long grey striations with finer uneven streaks, pores and healed scratches.
function grain(random) {
  const ctx = surface(1024);
  ctx.fillStyle = '#777';
  ctx.fillRect(0,0,1024,1024);
  for (let n=8; n<=1024; n*=2) {
    const noise = surface(n, n/2);
    const data = noise.createImageData(n,n/2);
    for (let i=0; i<data.data.length; i+=4) {
      const grey = random()*255;
      data.data[i] = data.data[i+1] = data.data[i+2] = grey;
      data.data[i+3] = 255;
    }
    noise.putImageData(data,0,0);
    ctx.globalAlpha = .13;
    ctx.drawImage(noise.canvas,0,0,1024,1024);
  }
  ctx.globalAlpha = 1;
  for (let i=0; i<300; i++) {
    const x=random()*1024, z=random()*1024, len=8+random()**5*310;
    ctx.strokeStyle = i%2 ? '#f5f3e443' : '#1c1e2140';
    ctx.lineWidth = .4+random()**3*2;
    ctx.beginPath();
    ctx.moveTo(x,z);
    ctx.quadraticCurveTo(x+len*.17,z+len*.47,x+len*.22+random()*10,z+len);
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(ctx.canvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(2,2);
  texture.anisotropy = 4;
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

// Project the actual lowest parts of the sculpt once. The wider, softer shadow
// fades with height, while the flattened grips leave a narrow dark edge.
function contact(model, size) {
  const ctx = surface(1024), mask = surface(1024);
  ctx.fillStyle = 'white';
  ctx.fillRect(0,0,1024,1024);
  const p = new T.Vector3();
  model.updateMatrixWorld(true);
  for (const [height,blur,opacity] of [[.16,12,.73],[.023,3,.9]]) {
    mask.clearRect(0,0,1024,1024);
    model.traverse(node => {
      if (!node.isMesh) return;
      const position = node.geometry.attributes.position;
      for (let i=0; i<position.count; i++) {
        p.fromBufferAttribute(position,i).applyMatrix4(node.matrixWorld);
        if (p.y < height) mask.fillRect(510+p.x*1024/size,510+p.z*1024/size,4,4);
      }
    });
    ctx.filter = 'blur('+blur+'px)';
    ctx.globalAlpha = opacity;
    ctx.drawImage(mask.canvas,0,0);
  }
  return new T.CanvasTexture(ctx.canvas);
}

export function whale(scene, renderer) {
  let seed = 957;
  const random = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296;
  const field = meadow(random), under = new T.Color('#273632');
  const studio = new RoomEnvironment(), generator = new T.PMREMGenerator(renderer);
  scene.environment = generator.fromScene(studio,.04,.1,100,{size:64}).texture;
  scene.environmentIntensity = .32;
  studio.dispose();
  generator.dispose();
  const size = 4, skin = grain(random);
  const mesh = new T.PlaneGeometry(size,size,96,60).rotateX(-Math.PI/2);
  const position = mesh.attributes.position;
  for (let i=0; i<position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    // Keep the entire footprint tangent to the animal's support plane.
    const side = Math.max(0,Math.abs(x+.12)-.45);
    const end = Math.max(0,Math.abs(z)-.83);
    position.setY(i,-.001-side**2*.94-end**2*.37);
  }
  mesh.computeVertexNormals();
  const hide = new T.Mesh(mesh,new T.MeshPhysicalMaterial({
    color: 0x777e89, map: skin, bumpMap: skin, bumpScale: .002,
    roughnessMap: skin, roughness: 1.9, specularIntensity: .18
  }));
  hide.receiveShadow = true;
  const sky = new T.HemisphereLight(0xfff6e8,0x9ca5c3,1.24);
  const sun = new T.DirectionalLight(0xffdfb1,2.8);
  sun.position.set(2.6,2,-.8);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  Object.assign(sun.shadow.camera,{left:-1,right:1,top:1,bottom:-1,near:.1,far:6});
  sun.shadow.bias = -.00012;
  sun.shadow.normalBias = .001;
  sun.shadow.radius = 6;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const fill = new T.DirectionalLight(0xe4f0ff,1.05);
  fill.position.set(-2,2,2);
  const rim = new T.DirectionalLight(0xffe6c1,1.25);
  rim.position.set(.9,.48,-2.4);
  scene.add(hide,sky,sun,fill,rim);
  return (_time,camera,model) => {
    if (model && !hide.material.aoMap) {
      hide.material.aoMap = contact(model,size);
      hide.material.needsUpdate = true;
    }
    hide.visible = camera.position.y>0;
    const aspect = camera.aspect / 1.6;
    field.repeat.set(Math.min(1,aspect), Math.min(1,1/aspect));
    field.offset.set((1-field.repeat.x)/2,(1-field.repeat.y)/2);
    scene.background = hide.visible ? field : under;
  };
}
