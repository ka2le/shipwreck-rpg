import {DoubleSide, Mesh, MeshStandardMaterial} from 'three';
import {Geo, smooth} from '../../../prototypes/valley-01/util.js';
import {v, dye} from '../scavenger/surfaces.js';

const {abs,sin,cos,PI}=Math;

// Arch each vane over its shaft, taper to a rounded tip, then split a
// barb at the edge. The atlas holds a separate barred flight feather.
function fan(material,light,rng) {
  const geo=new Geo({color:3});
  function plume(a,b,bend,across,width,color,barred=false,short=false) {
    const n=short ? (light ? 4 : 6) : (light ? 7 : 12);
    const m=light ? 2 : 4;
    const points=[], colors=[];
    const fold=v().crossVectors(across,b.clone().sub(a)).normalize();
    const notch=rng.range(.56,.92), split=rng.sign();
    for(let i=0;i<=n;i++) {
      const t=i/n, mid=a.clone().lerp(b,t).addScaledVector(bend,4*t*(1-t));
      const w=width*(.03+.97*sin(PI*t**1.39)**(short ? .52 : .35));
      for(let j=0;j<=m;j++) {
        const u=j/m*2-1;
        const cut=split===u && abs(t-notch)<.04 ? .26 : 0;
        const p=mid.clone().addScaledVector(across,u*w*(1-cut-.035*rng()))
          .addScaledVector(fold,-w*u*u*.28);
        points.push(p.x,p.y,p.z);
        const edge=smooth(.68,1,t)*.22;
        const c=dye(color).lerp(dye(0xffcd90),edge*(short?.44:.26))
          .multiplyScalar((.54+.72*sin(2*t))*rng.range(.94,1.08));
        colors.push(c.toArray());
      }
    }
    geo.surface(n+1,m+1,points,false,(i,j)=>[(barred?.5:0)+.017+.466*j/m,.482-.475*i/n],
      (i,j)=>[colors[i*(m+1)+j]]);
  }
  function finish(name,pivot) {
    const geometry=geo.build();
    geometry.translate(-pivot.x,-pivot.y,-pivot.z);
    const mesh=new Mesh(geometry,material);
    mesh.name=name;
    mesh.position.copy(pivot);
    return mesh;
  }
  return {plume,finish};
}

function wing(side,material,light,rng) {
  const {plume,finish}=fan(material,light,rng);
  const p=(x,y,z)=>v(x,y,z*side);
  // Overlapping primaries, secondaries, then the shorter coverts,
  // wrapping over the thickest part of the shoulder.
  for(let i=0;i<12;i++){
    const t=i/11, s=sin(PI*t);
    const a=p(.039-.039*t,.321+.067*t,.103-.024*t);
    const b=p(-.401+.173*t+.009*rng(),.146+.186*t-.022*s,.065+.049*t);
    const d=p(-.018,.027-.009*t,.077-.049*t);
    const across=v(-.389*side,.836*side,-.5*t).normalize();
    plume(a,b,d,across,.027-.007*t,rng.pick([0x72482f,0x6d4231,0x48322a,0x885738]));
  }
  for(let row=0;row<3;row++){
    for(let i=0;i<9;i++){
      const t=i/8, r=row/2, noise=.012*rng.gauss();
      const a=p(.014+.077*sin(PI*t),.331+.081*t,.092-.022*t);
      const b=p(-.254+.176*r+.014*t,.257+.119*t+.047*r+noise,.144-.061*t*t-.008*r+.013*sin(t*PI));
      const bend=p(.002,.036-.029*t,.058+.007*r-.024*t);
      const across=v(-.37*side,.87*side,-.79*t).normalize();
      const shade=rng.pick([0x995632,0xa9683c,0x935438,0x7d4733,0xba7a44]);
      plume(a,b,bend,across,.027-.006*r,shade,false,true);
    }
  }
  return finish('Overlapping coverts',p(.018,.376,.096));
}

export function plumage(light,rng){
  const material=new MeshStandardMaterial({
    name:'Barbs and quills',side:DoubleSide,roughness:.82,vertexColors:true
  });
  const wings=[-1,1].map(side=>wing(side,material,light,rng));
  const tail=fan(material,light,rng);
  for(let i=-4;i<=4;i++) {
    const t=i/4,s=1-t*t;
    const a=v(-.244+.016*t,.282,.045*t);
    const b=v(-.457-.025*s+.044*t,.574+.052*s+.033*t,.093*t);
    const bend=v(.024+.01*t,.011,.017*t);
    const across=v(.69,.46,.81-.41*t).normalize();
    tail.plume(a,b,bend,across,.043, i%2 ? 0xd19262 : 0xf1ba86,true);
  }
  const crest=fan(material,light,rng);
  const cinnamon=[0x8e3717,0xb75425,0x883519,0xcf6c32,0xad4722,0xdf8349];
  for(let i=0;i<74;i++){
    const t=i/73, a=t*3.53-1.765, edge=abs(sin(a));
    const span=rng.range(.172,.307);
    const p=v(.224+rng.range(-.027,.023),.545+.042*cos(a),.062*sin(a));
    const q=v(p.x-span,.442+cos(a)*rng.range(.093,.17)+.019*rng.gauss(),
      .104*sin(a)+rng.range(-.014,.014));
    const bend=v(.007,rng.range(.025,.049)-.015*edge,sin(a)*.018);
    const across=v(-.11,.91*sin(a),-.91*cos(a)).normalize();
    crest.plume(p,q,bend,across,rng.range(.004,.016),rng.pick(cinnamon),false,true);
  }
  return {wings,tail:tail.finish('Nine barred rectrices',v(-.242,.288,0)),
    crest:crest.finish('Cinnamon hackles',v(.213,.551,0))};
}
