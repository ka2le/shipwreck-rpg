import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

// A simple shadow catcher and soft light for checking assets at different scales.
export function stage({span, background, floor, light = 2.45}) {
  return (scene, renderer) => {
    const studio = new RoomEnvironment(), generator = new T.PMREMGenerator(renderer);
    scene.environment = generator.fromScene(studio,.05,.1,100,{size:64}).texture;
    scene.environmentIntensity = .43;
    studio.dispose();
    generator.dispose();
    scene.background = new T.Color(background);
    scene.fog = new T.Fog(background, span*3, span*6);
    const ground = new T.Mesh(new T.PlaneGeometry(span*40,span*40),
      new T.MeshStandardMaterial({color:floor, roughness:.74}));
    ground.rotation.x = -Math.PI/2;
    ground.receiveShadow = true;
    ground.position.y = -span*.001;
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
    };
  };
}
