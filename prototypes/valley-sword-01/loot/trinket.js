import * as T from 'three';
import { smooth, TAU } from '../../valley-01/util.js';
import { thing } from '../satchel/treasures.js';
import { glowMap } from './glow.js';
import { coin, fallTime } from './race.js';

// With a stock of treasure the prize can be any small one. Without, it is the coin that came with the mole.
export function trinket(root,scene,wrist,player,stock) {
  const disc = scene.getObjectByName('Coin');
  const jewel = new T.Mesh(new T.IcosahedronGeometry(.015,1),new T.MeshStandardMaterial());
  const prize = new T.Group();
  disc.position.copy(coin).negate();
  disc.material.emissive.setHex(0xff930e);
  const piece = stock?.piece('coin');
  if(piece) {
    disc.removeFromParent();
    prize.add(piece);
  } else prize.add(disc,jewel);
  jewel.position.z = .002;
  jewel.scale.z = .53;
  const map = glowMap();
  const shine = new T.Sprite(new T.SpriteMaterial({map,color:0xffcb54,depthWrite:false,blending:T.AdditiveBlending}));
  const shade = new T.Mesh(new T.PlaneGeometry(.53,.29),
    new T.MeshBasicMaterial({map,color:0x251807,transparent:true,opacity:.8,depthWrite:false}));
  root.add(prize,shine,shade);
  const pinch = coin.clone();
  for(let o=wrist;o!==scene;o=o.parent) pinch.sub(o.position);
  const destination = new T.Vector3(), origin = new T.Vector3();
  let last;
  return item=>{
    prize.visible = !!item;
    shine.visible = shade.visible = !!item && !item.owner;
    if(!item) return;
    const {x,y,z,site,age,owner} = item;
    if(last!==item) {
      last = item;
      root.add(prize);
      prize.scale.setScalar(site.scale);
      if(piece) {
        piece.become(item.kind);
        piece.scale.setScalar(thing(item.kind).size/site.scale);
      }
      jewel.visible = item.name!=='Ship coin';
      const pearl = item.name==='Pearl brooch';
      jewel.material.flatShading = !pearl;
      jewel.material.color.setHex(pearl ? 0xfffaf2 : 0x18e8bc);
      jewel.material.emissive.setHex(pearl ? 0x877669 : 0x036956);
      jewel.material.roughness = .21;
      jewel.material.needsUpdate = true;
      shade.quaternion.copy(site.rotation);
      shade.rotateX(-Math.PI/2);
      shade.position.set(x,y+.005,z);
      origin.set(0,coin.y*site.scale,0).applyQuaternion(site.rotation);
      origin.x += x;
      origin.y += y;
      origin.z += z;
    }
    if(owner==='mole') {
      if(prize.parent!==wrist) {
        wrist.add(prize);
        prize.position.copy(pinch);
        prize.quaternion.identity();
        prize.scale.setScalar(1);
        disc.material.emissiveIntensity = .22;
      }
      return;
    }
    const t = age-fallTime;
    const bounce = .165*Math.abs(Math.sin(t*9.5))*(1-smooth(.09,.56,t));
    const u = Math.max(0,-t/fallTime);
    // The rim flashes through the last second of free fall beneath the eye.
    const rise = item.source ? item.source.y-origin.y : 6.16;
    const height = t<0 ? (rise+6.16*(1-u))*u : bounce;
    prize.position.copy(origin);
    if(item.source && t<0) prize.position.lerp(item.source,u*u);
    prize.position.y = origin.y+height;
    prize.quaternion.copy(site.rotation);
    prize.rotateX(t<0 ? t*14 : -.54*Math.sin(t*15)*(1-smooth(0,.84,t)));
    prize.rotateZ(t<0 ? t*TAU : Math.sin(t*10)*.38*(1-smooth(.12,.95,t)));
    if(piece && t>=0) {
      // It hangs over the leaves and turns, until a paw comes up for it.
      const hang = smooth(.45,1.2,t)*(1-smooth(0,.4,item.reached ?? 0));
      prize.position.y += hang*(.26+.03*Math.sin(t*2));
      prize.quaternion.identity();
      prize.rotateY(t*1.3);
    }
    if(owner==='player' && piece) { prize.visible = false; return; }
    if(owner==='player') {
      const s = smooth(0,.27,item.sinceClaim);
      destination.set(player.x,player.y-.42,player.z);
      prize.position.lerp(destination,s);
      prize.rotateY(s*TAU);
      prize.scale.setScalar(site.scale*(1-s*s));
      return;
    }
    // Let the struck rim catch the light even deep under the canopy.
    const flash = t<0 ? 1 : Math.max(1-smooth(0,.56,t),Math.max(0,Math.sin(t*4))**6);
    disc.material.emissiveIntensity = .38+flash*.76;
    shine.position.copy(prize.position);
    shine.position.y += t<0 ? .19 : .05;
    shine.scale.set(.36+.24*flash,t<0 ? 1.24 : .58+.25*flash,1);
    shine.material.opacity = .39+.46*flash;
    shade.material.opacity = .95*(1-smooth(0,1.1,height));
  };
}
