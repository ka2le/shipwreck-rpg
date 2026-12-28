import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Uint16BufferAttribute, Vector3 } from 'three';
import { lerp, smooth, TAU } from '../valley-01/util.js';

// Beam, brow, bez, trez and high forks. Knots are centimetres from the
// poll, X out, Y up, Z forward, followed by the radius at that knot.
const paths=[
  [[8,9,13,6.6],[13,22,10,7.3],[22,34,2,5.2],[39,48,-15,5.5],[58,57,-31,5],
    [77,72,-46,5.5],[88,90,-56,4.4],[94,114,-60,2.4],[91,133,-57,.18]],
  [[14,22,9,5.2],[20,25,29,4.2],[32,29,51,3.8],[43,38,64,3.1],[47,51,73,2],[46,66,74,.24]],
  [[29,28,47,3.4],[32,36,51,2.7],[29,48,53,1.8],[23,56,52,.18]],
  [[39,34,60,3.2],[51,37,67,2.4],[60,44,74,1.5],[63,54,78,.16]],
  [[25,37,-1,4.1],[29,45,11,3.4],[34,58,18,2.7],[35,72,17,1.8],[32,81,13,.22]],
  [[46,52,-21,4.4],[54,64,-8,3.7],[54,77,5,3.1],[49,92,11,1.9],[45,101,20,.17]],
  [[55,56,-29,4.6],[53,57,-42,3.7],[45,64,-58,3.1],[36,78,-66,2.1],[33,91,-67,.23]],
  [[47,62,-55,2.9],[49,72,-68,2],[52,81,-74,.16]],
  [[71,66,-41,5.2],[78,80,-25,4.1],[78,98,-17,3.2],[72,113,-13,1.8],[61,124,-7,.16]],
  [[78,91,-20,3.2],[87,101,-12,2.2],[91,114,2,.19]],
  [[80,76,-49,4.6],[80,85,-67,3.5],[75,96,-79,2.7],[70,111,-87,1.7],[70,123,-85,.13]],
  [[88,90,-55,3.9],[98,99,-51,2.8],[104,110,-40,1.8],[106,121,-26,.21]]
];

export function crown(mesh,gloss) {
  // The Rime Antler's garden spirals are in the same primitive as its
  // nostrils and eyes. Only keep geometry below the old antlers.
  const {geometry:g}=gloss;
  const face=[];
  for(let i=0;i<g.index.count;i+=3){
    if(g.attributes.position.getY(g.index.getX(i))<1.55)
      face.push(g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2));
  }
  g.setIndex(face);

  const p=[], uv=[], color=[], index=[], joints=[], weights=[], growth=[];
  const poll=mesh.skeleton.bones.findIndex(b=>b.name==='Poll');
  const base=new Color(0x356475), opal=new Color(0xbde9ed), sun=new Color(0xffcc75);
  const ivory=new Color(0xfffce9), tint=new Color();
  const axis=new Vector3(), v=new Vector3(), facets=12;
  for(const s of [-1,1]) for(const knots of paths){
    const path=new CatmullRomCurve3(knots.map(([x,y,z])=>
      new Vector3(s*x*.01,1.38+y*.01+s*.034*Math.sin(z*.09)*smooth(40,120,y),1.44+z*.01)));
    const rows=Math.ceil(path.getLength()*18)+4;
    const {normals,binormals}=path.computeFrenetFrames(rows);
    for(let i=0;i<=rows;i++){
      const t=i/rows, f=t*(knots.length-1), k=Math.min(knots.length-2,Math.floor(f));
      const radius=.01*lerp(knots[k][3],knots[k+1][3],f-k);
      path.getPoint(t,axis);
      for(let j=0;j<facets;j++){
        const a=TAU*j/facets;
        const ridge=.07*Math.cos(5*a+3*t)+.046*Math.sin(3*a+t*7);
        v.copy(normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(binormals[i],Math.sin(a));
        v.multiplyScalar(radius*(1+ridge)).add(axis);
        tint.copy(base).lerp(opal,smooth(1.48,2.34,v.y))
          .lerp(sun,smooth(.52,.92,t)).lerp(ivory,smooth(.85,1,t));
        tint.multiplyScalar((1+ridge*2.7)*(.68+.74*smooth(.06,.68,t)));
        const id=p.length/3, next=j===facets-1?id+1-facets:id+1;
        if(i<rows)index.push(id,next,id+facets,next,next+facets,id+facets);
        p.push(v.x,v.y,v.z);
        growth.push(.77*t+.23*smooth(1.57,2.77,v.y));
        uv.push(v.z*2+v.x,v.y*2.6-v.x);
        color.push(tint.r,tint.g,tint.b);
        joints.push(poll,0,0,0);
        weights.push(1,0,0,0);
      }
    }
  }
  const shape=new BufferGeometry();
  shape.setAttribute('position',new Float32BufferAttribute(p,3));
  shape.setAttribute('color',new Float32BufferAttribute(color,3));
  shape.setAttribute('uv',new Float32BufferAttribute(uv,2));
  shape.setAttribute('aGrowth',new Float32BufferAttribute(growth,1));
  shape.setAttribute('skinIndex',new Uint16BufferAttribute(joints,4));
  shape.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
  shape.setIndex(index);
  shape.computeVertexNormals();
  mesh.geometry.dispose();
  mesh.geometry=shape;
  mesh.material.bumpScale=.12;
  mesh.material.roughness=.42;
}

// Follow the moving seam with a second, narrower pulse. The tips keep
// a little of the light after the pulse has left the body.
export function lightCrown(material,reduced) {
  const seam=material.onBeforeCompile;
  material.customProgramCacheKey=()=>reduced?'opal':'growing-opal';
  material.onBeforeCompile=shader=>{
    seam(shader);
    shader.vertexShader='attribute float aGrowth; varying float vBeam;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vBeam=aGrowth;');
    shader.fragmentShader='varying float vBeam;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float wave = 1.-smoothstep(0.,.26,abs((uChange-.31)*1.92-vBeam));
        float tip = smoothstep(.49,.92,vBeam);
        totalEmissiveRadiance += vec3(.86,.64,.27)*tip;
        totalEmissiveRadiance += vec3(2.4,1.56,.54)*wave*${reduced?'.16':'1.'};
      `);
  };
}
