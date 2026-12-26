// A mark can be a single dab, or a ribbon following a succession of points.
// Ground cover and tree species read the same map as the ground and the weather.
import { clamp, lerp, smooth } from '../../../valley-01/util.js';

export const BRUSHES = {
  greenwood: { name:'Old greenwood', color:'#336c49', forest:.92 },
  fern:      { name:'Tree fern dell', color:'#6f9d43', forest:.78 },
  willow:    { name:'Willow fen', color:'#57978b', forest:.53 },
  meadow:    { name:'Fireweed meadow', color:'#c7b55c', forest:.16 },
  amber:     { name:'Amber oaks', color:'#d57a30', forest:.91, autumn:1 },
  heath:     { name:'Bilberry heath', color:'#966a87', forest:.33 },
  cedar:     { name:'Mountain cedar', color:'#275459', forest:.95 },
  snow:      { name:'Snow forest', color:'#89afc4', forest:.76, snow:1 },
  glacier:   { name:'Open snow', color:'#e4f2fb', forest:.09, snow:1 },
  basalt:    { name:'Hot basalt', color:'#643d36', forest:.1, hot:1 },
  bluff:     { name:'Raise bluff', color:'#b89975', lift:1.04 },
  ravine:    { name:'Cut ravine', color:'#372937', lift:-.88 },
};

const mark=(brush,radius,points,strength=1)=>({ brush, radius, points, strength });
export const STROKES = [
  // Wide strokes leave room for the seed to choose stands and openings on each bank.
  mark('cedar',225,[[-480,-120],[-500,-530],[-525,-910],[-450,-1280]]),
  mark('greenwood',195,[[-190,-103],[-90,-294],[-165,-547],[-160,-840]]),
  mark('cedar',192,[[365,-154],[452,-401],[501,-659],[350,-979],[87,-1268]]),
  mark('fern',158,[[24,-114],[62,-258],[163,-370]]),
  mark('heath',160,[[-228,-837],[80,-933],[211,-899]]),
  mark('snow',191,[[-432,-1095],[-178,-1187],[10,-1270],[284,-1320],[541,-1120]]),
  mark('glacier',92,[[-252,-1271],[-51,-1309],[70,-1220]]),

  // The headwaters, the descent, then ribbons of meadow interleaving the lake woods.
  mark('fern',64,[[-70,-132],[-89,-232],[-104,-333]]),
  mark('greenwood',44,[[-97,-278],[-122,-367],[-55,-378]]),
  mark('willow',35,[[39,-118],[70,-239],[80,-327],[109,-424]]),
  mark('cedar',48,[[-10,-127],[-23,-199],[-4,-264]]),
  mark('meadow',74,[[-13,-325],[48,-374],[74,-417],[171,-447]]),
  mark('willow',51,[[-132,-494],[-106,-624],[-32,-672],[57,-706],[155,-700],[220,-619],[217,-513]]),
  mark('willow',40,[[6,-407],[95,-446],[193,-469]]),
  mark('meadow',44,[[-106,-574],[-77,-640],[-45,-706]]),
  mark('greenwood',66,[[18,-742],[40,-877],[10,-988]]),
  mark('willow',45,[[113,-719],[129,-819],[171,-950],[146,-1055]]),
  mark('fern',37,[[128,-847],[115,-944]]),
  mark('basalt',42,[[90,-1080],[95,-1114],[137,-1157]]),
  mark('heath',54,[[167,-1222],[192,-1290],[221,-1351]]),

  // The western slopes have copper leaves falling on either side of an exposed ridge.
  mark('amber',150,[[-251,-498],[-358,-594],[-356,-745],[-448,-827]]),
  mark('heath',49,[[-408,-474],[-388,-537],[-414,-617]]),
  mark('meadow',28,[[-303,-555],[-257,-600]],.67),
  mark('greenwood',47,[[-397,-651],[-366,-709]],.72),
  mark('cedar',67,[[-459,-853],[-428,-964],[-377,-1039]]),
  mark('fern',44,[[-227,-780],[-170,-911],[-123,-1039]]),
  mark('snow',158,[[-364,-1111],[-211,-1119],[-46,-1142]]),

  // A continuous tongue of winter reaches the road from the high eastern glacier.
  mark('snow',125,[[273,-319],[337,-401],[444,-453],[550,-683],[508,-821],[416,-993],[377,-1148]]),
  mark('snow',56,[[185,-315],[215,-371],[243,-398]]),
  mark('glacier',36,[[165,-327],[171,-309],[197,-333]]),
  mark('glacier',53,[[239,-381],[268,-397],[302,-428]]),
  mark('glacier',55,[[406,-850],[434,-911]]),
  mark('heath',70,[[248,-495],[288,-591],[403,-635]]),
  mark('greenwood',43,[[425,-708],[409,-754]]),
  mark('meadow',35,[[264,-575],[278,-626]]),

  // Headlands, projecting spurs, cirques and fans of stone, shaped before the paths.
  mark('bluff',31,[[-193,-161],[-161,-202],[-156,-235],[-176,-286]]),
  mark('bluff',18,[[-141,-205],[-134,-228],[-116,-261]]),
  mark('bluff',12,[[-123,-218],[-130,-237]],.78),
  mark('ravine',18,[[-134,-180],[-159,-224],[-144,-283]]),
  mark('bluff',36,[[121,-129],[119,-217],[97,-267]]),
  mark('bluff',20,[[23,-154],[35,-189]]),
  mark('bluff',24,[[-68,-379],[-29,-346]],.69),
  mark('bluff',27,[[161,-215],[215,-265],[258,-249]]),
  mark('bluff',35,[[223,-273],[291,-298],[331,-338]]),
  mark('bluff',17,[[226,-305],[239,-317]]),
  mark('bluff',28,[[346,-440],[378,-505],[337,-546]]),
  mark('bluff',23,[[316,-700],[371,-735],[361,-806]]),
  mark('ravine',21,[[381,-758],[410,-808],[349,-897]]),
  mark('bluff',30,[[-293,-357],[-254,-429],[-223,-416]]),
  mark('bluff',30,[[-376,-539],[-354,-592],[-376,-665]]),
  mark('bluff',27,[[-273,-602],[-247,-690],[-286,-760]]),
  mark('ravine',17,[[-441,-576],[-408,-684],[-433,-761]]),
  mark('bluff',38,[[-298,-799],[-217,-856],[-182,-927]]),
  mark('bluff',37,[[67,-831],[58,-948],[18,-993]]),
  mark('bluff',24,[[225,-791],[220,-947]]),
  mark('bluff',27,[[337,-978],[363,-1049],[306,-1104]]),
  mark('bluff',36,[[-236,-1099],[-206,-1032]]),
  mark('ravine',21,[[-281,-1036],[-206,-973],[-147,-969]]),
  mark('bluff',29,[[-147,-1341],[-137,-1269]]),
  mark('bluff',22,[[115,-1284],[149,-1342]]),
];

// Rasterize into a small, seed-specific field once. The cost of querying a tile or
// growing a cell is then independent of how many strokes have gone into the valley.
export function paintDistricts({ n2 }, { x:x0,z:z0,nx,nz,step }, strokes=STROKES) {
  const size=nx*nz, channel=()=>new Float32Array(size);
  const biome=new Uint8Array(size), names=['',...Object.keys(BRUSHES)];
  const cover=channel(), forest=channel(), snow=channel(), autumn=channel(), hot=channel(), lift=channel();
  const depth=channel(), touched=[];
  const { floor,ceil,hypot,min,max }=Math;
  for (const {brush,radius:r,points,strength=1} of strokes) {
    const b=BRUSHES[brush], id=names.indexOf(brush);
    if (id<=0 || !points.length || !(r>0) || !(strength>0)) continue;
    // Keep only the strongest dab in each stroke, including where the line folds back.
    for (let k=0;k<max(1,points.length-1);k++) {
      const [x,z]=points[k], [u,v]=points[k+1] || points[k], dx=u-x, dz=v-z, inv=1/max(.001,dx*dx+dz*dz);
      const reach=r*1.23;
      const left=max(0,floor((min(x,u)-reach-x0)/step)), right=min(nx-1,ceil((max(x,u)+reach-x0)/step));
      const top=max(0,floor((min(z,v)-reach-z0)/step)), bottom=min(nz-1,ceil((max(z,v)+reach-z0)/step));
      for (let j=top;j<=bottom;j++) for (let i=left;i<=right;i++) {
        const X=x0+i*step, Z=z0+j*step, t=clamp(((X-x)*dx+(Z-z)*dz)*inv,0,1);
        const d=hypot(X-x-dx*t,Z-z-dz*t)/r;
        if (d>=1.23) continue;
        const f=1.23-d, o=j*nx+i;
        if (depth[o]===0) touched.push(o);
        depth[o]=max(depth[o],f);
      }
    }
    for (const o of touched) {
      const x=x0+(o%nx)*step, z=z0+floor(o/nx)*step, d=1.23-depth[o];
      depth[o]=0;
      const rough=.16*n2(x*.032+4,z*.032)+.07*n2(x*.089,z*.089+19);
      const edge=clamp(strength,0,1)*smooth(-76,-116,z);
      if (b.lift) {
        const shelf=smooth(1,.4,d+rough);
        const beds=.12*n2(x*.081+9,z*.12)+.07*n2(x*.15,z*.1);
        lift[o]+=edge*b.lift*min(r,58)*shelf*(1.15-.53*d+rough*.5+beds);
      } else {
        const a=edge*smooth(1,.52,d+rough);
        if (a>.4 || !biome[o] && a>.15) biome[o]=id;
        cover[o]=lerp(cover[o],1,a); forest[o]=lerp(forest[o],b.forest,a);
        snow[o]=lerp(snow[o],b.snow||0,a); autumn[o]=lerp(autumn[o],b.autumn||0,a);
        hot[o]=lerp(hot[o],b.hot||0,a);
      }
    }
    touched.length=0;
  }
  const sample={ brush:'', cover:0, forest:0, snow:0, autumn:0, hot:0, lift:0 };
  let lastX,lastZ;
  return function paint(x,z) {
    if (lastX===x && lastZ===z) return sample;
    lastX=x; lastZ=z;
    const u=clamp((x-x0)/step,0,nx-1.001), v=clamp((z-z0)/step,0,nz-1.001);
    const i=floor(u), j=floor(v), a=j*nx+i, s=u-i, t=v-j;
    const blend=f=>lerp(lerp(f[a],f[a+1],s),lerp(f[a+nx],f[a+nx+1],s),t);
    sample.brush=names[biome[a+(s>.5?1:0)+(t>.5?nx:0)]];
    sample.cover=blend(cover); sample.forest=blend(forest); sample.snow=blend(snow);
    sample.autumn=blend(autumn); sample.hot=blend(hot); sample.lift=blend(lift);
    return sample;
  };
}
