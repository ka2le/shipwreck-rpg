import * as T from 'three';
import { Rand, place } from '../valley-01/util.js';

// Hang fruit and icicles from the undersides of real limbs. Vary their
// lengths together from the point of attachment as the weather turns.
export function pendants(tree,wood,season) {
  const rand=Rand(9273);
  const {position,normal}=wood.geometry.attributes;
  const buds=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    if(normal.getY(i)>-.38 || y<2.34 || Math.hypot(x,z)<1.17 || rand()>.17)continue;
    buds.push({x,y,z,seed:rand(),length:rand.range(.22,.64)});
  }
  const fruit=new T.SphereGeometry(1,12,10);
  const p=fruit.attributes.position;
  const rind=[];
  for(let i=0;i<p.count;i++){
    const h=p.getY(i), d=1+.21*h;
    const cheek=.5+.5*p.getX(i), top=Math.max(0,h), glow=.38+.64*cheek+.18*h;
    rind.push(glow,glow*(.21+1.4*top+cheek*.26),.65*glow);
    p.setXYZ(i,p.getX(i)*d,h-.21*h**7,p.getZ(i)*d);
  }
  fruit.setAttribute('color',new T.Float32BufferAttribute(rind,3));
  fruit.computeVertexNormals();
  // Fruit, stalk, and a taper with its thick end against the bark.
  function hang(shape,ice,stalk=false){
    const material=new T.MeshStandardMaterial({roughness:ice ? .16 : .35,vertexColors:shape===fruit});
    material.customProgramCacheKey=()=>ice?'oak-ice':'oak-fruit';
    material.onBeforeCompile=shader=>{
      shader.uniforms.season=season;
      shader.vertexShader='uniform vec4 season;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed*=smoothstep(.19,.89,${ice?'season.w':'season.y+.24*season.z'});
      `);
    };
    const mesh=new T.InstancedMesh(shape,material,buds.length);
    const tint=new T.Color();
    for(const [i,{x,y,z,seed,length}] of buds.entries()) {
      const r=ice ? .042+.022*seed : .045+.034*seed;
      const h=ice?length:r*1.79;
      mesh.setMatrixAt(i,place(x,y+.008,z,seed*6.28,r,null,0,h,r));
      if(ice)tint.setRGB(.42+.4*seed,.74+.21*seed,1);
      else if(stalk)tint.setRGB(.16,.09,.015);
      else tint.setRGB(.78,.087+.36*seed**3,.032);
      mesh.setColorAt(i,tint);
    }
    mesh.receiveShadow=true;
    tree.add(mesh);
    return mesh;
  }
  const icicles=hang(new T.CylinderGeometry(.68,.012,1,7).translate(0,-.5,0),true);
  const apples=hang(fruit.translate(0,-2.14,0),false);
  const stems=hang(new T.CylinderGeometry(.062,.04,1.58,4).translate(0,-.79,0),false,true);
  return ({y:summer,z:fall,w:winter})=>{
    apples.visible=stems.visible=summer+.24*fall>.19;
    icicles.visible=winter>.19;
  };
}
