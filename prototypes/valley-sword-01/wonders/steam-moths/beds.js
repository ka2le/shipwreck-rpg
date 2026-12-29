import { Color, InstancedMesh, MeshLambertMaterial } from 'three';
import { Geo, place } from '../../../valley-01/util.js';
import { VENTS } from '../../environment/valley/stones.js';

const {sin,cos,hypot,PI}=Math;
// Pairs of damp cracks around the three low, open chimneys, in clock hours
// measured from east. Leave the steep spires and the snails' seats alone.
const cracks=new Map([
  [91,[[2,3],[5,4],[7,10]]],
  [101,[[3,9],[5,4]]],
  [79,[[1,3],[5,10]]]
]);

// A cluster of irregular fluted cups. The large one carries the moth.
const cap=.111;
function cups() {
  const g=new Geo({color:3});
  const rings=[
    [-.09,.018,0x542639],[.046,.012,0xaa6062],[.098,.054,0xf3a861],
    [.119,.061,0xffdb94],[.125,.059,0xffeed2],[.115,.043,0xe66a36],
    [cap,0,0x7d203a]
  ];
  const colours=rings.map(([, ,hex])=>new Color(hex).toArray());
  for(const [x,z,s] of [[0,0,1],[.078,.047,.63],[.02,.089,.37],[-.081,-.015,.71]]) {
    const points=[], n=s===1 ? 12 : 7;
    for(const [y,r] of rings) for(let j=0;j<n;j++) {
      const a=-j*2*PI/n, w=s*r*(1+.1*sin(3*a+5*s)+.06*cos(a*5));
      points.push(x+w*cos(a),y*s+w*.11*sin(a*4+s),z+w*sin(a));
    }
    g.surface(rings.length,n,points,true,()=>[0,0],i=>[colours[i]]);
  }
  return g.build();
}

export function beds(scene,land) {
  const homes=[], patches=[];
  for(const [cx,cz,strength] of VENTS) {
    function bed(hour) {
      const angle=hour*PI/6;
      const x=cx+1.12*strength*cos(angle), z=cz+1.12*strength*sin(angle);
      const {y,snow,level}=land.probe(x,z);
      if(snow>.18 || y<=level || land.season(x,z,snow).hot<.4) return;
      // Use the rendered cap, including detail-dependent chips and lean.
      const top=land.holds.under(x,z,Infinity);
      if(top<y+.2 || top>y+1.2) return;
      const scale=.95+.2*sin(hour+cx);
      return {x,z,y:top+cap*scale,matrix:place(x,top,z,angle*5+cz,scale)};
    }
    for(const [from,to] of cracks.get(cx) ?? []) {
      const a=bed(from), b=bed(to);
      if(!a || !b) continue;
      patches.push(a.matrix,b.matrix);
      homes.push({...a,key:cx+':'+from,cx,cz,other:b});
    }
  }
  const mesh=new InstancedMesh(cups(),new MeshLambertMaterial({vertexColors:true}),patches.length);
  patches.forEach((m,i)=>mesh.setMatrixAt(i,m));
  mesh.name='steam-cups';
  mesh.receiveShadow=true;
  mesh.visible=false;
  scene.add(mesh);
  return {
    find(offer,player) {
      mesh.visible=homes.some(h=>hypot(player.x-h.cx,player.z-h.cz)<25);
      if(mesh.visible) for(const h of homes) offer(h);
    },
    reset() { mesh.visible=false; },
    dispose() { mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); }
  };
}
