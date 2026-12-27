import { Float32BufferAttribute, Uint8BufferAttribute, Vector3 } from 'three';
import { exportTree } from './generate.mjs';

// Young Fagus under the old trees. Keep its curved leader and opposite
// shelves inside the valley's original 0.85 m footprint.
const height = 2.25;
const stroke = points => points.map(p => p.map(n => n / height));
const trunk = {
  points: stroke([[.01,.31,-.02],[-.04,.67,-.05],[-.019,.94,-.039],[.055,1.31,-.068],
    [.088,1.53,.014],[.058,1.8,.069],[.113,2.01,.09],[.151,2.17,.064]]),
  taper: .102,
};
const branches = [];
function limb(t, width, ...points) {
  branches.push({ id: branches.length+1, t, width, points: stroke(points), taper: .126, shoots: 0 });
}
limb(.272,.78, [-.1,.07,.07],[-.31,.102,.136],[-.51,.044,.216]);
limb(.314,.73, [.19,.085,.064],[.32,.132,.204],[.51,.122,.247]);
limb(.423,.84, [.033,.115,-.198],[-.042,.175,-.344],[-.066,.15,-.547]);
limb(.475,.88, [-.173,.103,.08],[-.345,.146,.256],[-.55,.092,.387]);
limb(.524,.76, [.173,.115,-.052],[.315,.153,-.206],[.541,.121,-.267]);
limb(.592,.78, [.098,.094,.144],[.197,.168,.34],[.191,.141,.49]);
limb(.635,.83, [-.182,.087,-.103],[-.33,.142,-.211],[-.544,.147,-.254]);
limb(.731,.91, [.139,.098,-.047],[.323,.154,-.058],[.453,.151,-.025]);
limb(.772,.82, [-.108,.066,.148],[-.255,.148,.268],[-.411,.149,.303]);
limb(.814,.82, [-.098,.124,-.183],[-.147,.156,-.375]);
limb(.887,.92, [.086,.103,.132],[.136,.174,.241]);
limb(.929,.97, [-.118,.088,.068],[-.248,.103,.041]);

// A second fan on one side of the stronger shelves.
function fork(parent,t,...points) {
  branches.push({ id: branches.length+1, parent, t, width:.98, points:stroke(points), taper:.19, shoots:0 });
}
fork(1,.4,[-.115,.055,-.052],[-.256,.073,-.16]);
fork(4,.47,[-.147,.044,-.076],[-.288,.057,-.109]);
fork(5,.38,[.12,.08,.063],[.286,.073,.154]);
fork(7,.47,[.024,.084,-.141],[-.07,.064,-.292]);
fork(9,.41,[-.129,.087,-.048],[-.241,.134,-.114]);

// Recover each shortened woody axis from its reduced, seam-duplicated
// rings. Measure along the actual mesh so even the petioles touch wood.
function axes(wood) {
  const pos = wood.attributes.position, indices = wood.index.array, paths = [];
  let start = 0, last = 0;
  const point = i => new Vector3().fromBufferAttribute(pos,i);
  for (let i=0; i<=indices.length; i+=3) {
    if (i===indices.length || indices[i]>last) {
      const stride = indices[start+5]-indices[start];
      const line = [];
      for (let j=indices[start]; j<=last; j+=stride) {
        const center = new Vector3();
        for (let k=0; k<stride-1; k++) center.add(point(j+k));
        line.push(center.divideScalar(stride-1));
      }
      paths.push(line);
      if (i===indices.length) break;
      start=i;
    }
    last=Math.max(last,indices[i],indices[i+1],indices[i+2]);
  }
  if (paths.length!==branches.length+1) throw Error('Unexpected stem layout');
  return paths;
}

function dress(model, {seed}) {
  const [wood,crown] = model.children.map(m=>m.geometry);
  const paths=axes(wood);
  const roll = () => (seed = Math.imul(1664525,seed)+1013904223>>>0) / 4294967296;
  const up = new Vector3(0,1,0);
  const positions=[], normals=[], uv=[], color=[], wind=[], indices=[];
  function leaf(base, axis, length, bronze, simple) {
    const start=positions.length/3, width=length*(.55+.14*roll());
    const side=axis.clone().cross(up).normalize().applyAxisAngle(axis,1.45*(roll()-.5));
    const face=side.clone().cross(axis).normalize();
    const phase=Math.round(255*(.45+.13*(roll()-.5)));
    const tint=.76+.49*roll(), bend=.074+.085*roll(), fold=.05+.085*roll();
    const tile=bronze ? 1 : (roll()<.45 ? 0 : 2);
    const step=simple ? 2 : 1, cols=simple ? 2 : 3;
    for(let i=0;i<3;i++) for(let j=-1;j<=1;j+=step){
      const t=i*.5;
      const p=base.clone().addScaledVector(axis,t*length)
        .addScaledVector(side,j*width*.5)
        .addScaledVector(up,bend*length*(i===1?1:0))
        .addScaledVector(face,(simple?0:Math.abs(j)*width*fold)*(i===1?1:.36));
      const n=face.clone().addScaledVector(side,-j*fold*2)
        .addScaledVector(axis,(i-1)*bend*2).addScaledVector(up,.17).normalize();
      positions.push(...p);
      normals.push(...n);
      uv.push((tile%2)*.5+.25+j*.248, Math.floor(tile/2)*.5+.008+t*.486);
      const value=tint*(.71+.42*t);
      color.push(value,value,value);
      wind.push(Math.round(t*222),phase,0,0);
      if(i && j>-1){
        const k=start+i*cols+(j+1)/step;
        indices.push(k-cols-1,k-cols,k,k-cols-1,k,k-1);
      }
    }
  }
  // Alternate ranks, flattening into the light near the branch tips.
  paths.forEach((line,index)=>{
    const lengths=[0];
    for(let i=1;i<line.length;i++) lengths.push(lengths[i-1]+line[i-1].distanceTo(line[i]));
    const leader=index===0, reach=lengths.at(-1), count=leader ? 7 : Math.round(reach*20.8);
    const green=roll()>.61;
    for(let j=0;j<count;j++){
      const t=j===count-1?1:(j+.12+.54*roll())/(count-1);
      const d=(leader ? .888+.112*t : .18+.82*t)*reach;
      let i=1;
      while(i<line.length-1 && lengths[i]<d) i++;
      const base=line[i-1].clone().lerp(line[i],(d-lengths[i-1])/(lengths[i]-lengths[i-1]));
      const heading=leader ? j*2.445 : Math.atan2(line[i].z-line[i-1].z,line[i].x-line[i-1].x);
      const yaw=heading+(j%2?1:-1)*(.94+.59*roll())*(1-.83*t**5);
      const slope=leader ? .35+.7*roll() : -.81+.97*roll()+.28*(t-.5);
      const axis=new Vector3(Math.cos(yaw),slope,Math.sin(yaw)).normalize();
      const length=(.119+.043*roll())*(1-.17*t**7);
      leaf(base,axis,length,t>.9 && (!green || leader), index>12 || (index && j%3===0));
    }
  });

  // Soft copper on the unfurling terminal blades. Their veins and margins
  // come from the second TreeGen oval leaf tile.
  const {data,width,height:size}=model.maps.leaf.albedo.image;
  for(let y=0;y<size/2;y++) for(let x=width/2;x<width;x++){
    const i=4*(y*width+x);
    data[i]=Math.min(255,Math.round(data[i]*1.49));
    data[i+1]=Math.round(data[i+1]*(.77-.17*y/size));
    data[i+2]=Math.round(data[i+2]*.75);
  }
  const top=Math.max(...positions.filter((v,i)=>i%3===1)), scale=height/top;
  wood.scale(1,scale,1);
  for(const [name,values,n] of [['position',positions,3],['normal',normals,3],['color',color,3],['uv',uv,2]])
    crown.setAttribute(name,new Float32BufferAttribute(values,n));
  crown.setAttribute('wind',new Uint8BufferAttribute(wind,4,true));
  crown.setIndex(indices);
  crown.scale(1,scale,1);
}

await exportTree(new URL('./beechling.glb',import.meta.url), {
  lod:.016, maxTriangles:2100, barkSize:512, normalSize:256, skirt:.14, trim:false, dress:false,
  recipe:{
    species:'European Beech', seed:179, height, radius:.022, branchSketch:{trunk,branches},
    baseRoots:'off', surfaceRoots:0, flare:.2, curveRes:.25, ringRes:.355, trunkNoise:.055,
    bark:'#777675', lichen:.12, weathering:.25, ridges:.21, barkDevelopment:.62,
    leaf:'#4a802b', tips:'#a8b858', resolution:512, barkResolution:512,
  },
  transform:dress,
});
