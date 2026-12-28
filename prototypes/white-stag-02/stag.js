import { Color, DoubleSide } from 'three';
import { smooth } from '../valley-01/util.js';
import { fringe, paint } from './coat.js';
import { crown, lightCrown } from './crown.js';

const {abs,hypot,sin}=Math;
const ivory=new Color(0xfffcf4), down=new Color(0x9ca7b5), frost=new Color(0x46495a);
const ear=new Color(0xc87a61), amber=new Color(0xfaaf49);

function dye(c,x,y,z,ny){
  if(z>1.41){
    const orbit=hypot((z-1.6)*.75,y-1.39,abs(x)-.13);
    c.lerp(frost,.83*smooth(.107,.036,orbit));
    return;
  }
  if(y>1.43&&z>1.28&&abs(x)>.117){
    c.lerp(ear,smooth(.74,.13,c.g)).lerp(frost,smooth(1.53,1.61,y));
    return;
  }
  const dorsal=smooth(1.31,1.62,y)*smooth(.66,.34,z);
  const legs=smooth(.99,.48,y), shade=smooth(.1,-.74,ny);
  const ruff=smooth(.46,.79,z)*smooth(1.46,1.16,y);
  const chest=smooth(.1,.01,abs(z-.52+.29*(y-1.31)+.032*sin(15*y)))*smooth(1.09,1.57,y);
  const shadow=smooth(.35,.03,abs(x))*smooth(1.07,.75,y);
  c.copy(ivory).lerp(down,.44*dorsal+.62*shade+.52*legs)
    .lerp(frost,.65*smooth(.52,.14,y)+.19*chest)
    .multiplyScalar(1-.48*shadow-.22*ruff);
}

export function winterStag(body){
  const skins=Object.fromEntries(body.children.filter(m=>m.isSkinnedMesh).map(m=>[m.material.name,m]));
  const {Rime,Guard,Gloss,Mineral}=skins;
  crown(Mineral,Gloss);
  Rime.material.bumpScale=.12;
  Rime.material.side=DoubleSide;
  paint(Rime.geometry,dye);
  paint(Guard.geometry,dye);
  paint(Gloss.geometry,(c,x,y,z)=>{
    if(z<1.78&&c.r>.09&&c.r<.58)c.copy(amber);
    else if(c.r>.76)c.multiplyScalar(2.4);
  });
  fringe(Rime,12400,(x,y,z)=>{
    if(z>1.39||y<.56)return 0;
    const mane=smooth(.47,.86,z)*smooth(1.47,1.18,y);
    const tail=smooth(-.87,-1,z);
    return .035+.16*mane+.078*tail;
  });
  const ears=['EarL','EarR'].map(name=>body.getObjectByName(name));
  const lids=['LidL','LidR'].map(name=>body.getObjectByName(name));
  return {
    map:Rime.material.map,
    illuminate:reduced=>lightCrown(Mineral.material,reduced),
    pose(stretch){
      for(const lid of lids)lid.scale.set(1.16,1.36*lid.scale.y,1.3);
      for(const ear of ears)ear.scale.setScalar(1.19);
      Mineral.material.emissive.set(0x7ddbeb).multiplyScalar(.07+.22*stretch);
      Rime.material.emissive.set(0xc6f4ff).multiplyScalar(.028+.105*stretch);
    }
  };
}
