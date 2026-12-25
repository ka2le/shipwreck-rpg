// The two stars and the pointing hand.
import {egg,brick,limb,ring,blend,carve,dye,flat,pose,tint,ease,rgb} from '../clay.js';
import {solid,glass,stick,trail,eye,cheeks,laugh,cocoa} from './face.js';

const {cos,sin,PI,hypot,abs}=Math, size=[320,320];

function star(main,rim,light,proud) {
  const point=a=>limb([[0,0,0,.50],[cos(a)*.92,sin(a)*.92,0,.145]],main,1);     // one true cone, no rings
  const lump=flat(blend(.15,...[0,1,2,3,4].map(i=>point(PI/2+i*PI*.4))),.72);
  const body=dye(blend(.18,lump,egg([0,0,.02],[.53,.53,.37],main)),(x,y,z,o)=>{
    tint(o,rim,ease(.10,-.10,z)*.9+ease(.75,1.08,hypot(x,y))*.25+ease(.15,-1.0,y)*.45);
    tint(o,light,ease(.62,.05,hypot(x+.10,(y-.16)*1.1))*ease(.1,.3,z)*.55);
    cheeks(.315,-.085,.085,.8)(x,y,z,o);
  });
  const turn=[.05,-.17,0], solids=[];
  if(proud) {
    solids.push(solid(pose(laugh(body,0,-.095,.125,.15,{deep:.10,curl:1.1}),[0,0,0],turn),{cell:.011}));
    for(const s of [-1,1]) solids.push(solid(pose(stick(body,s*.175,.075,eye(.088,.122,{look:[-s*.06,0]}),{straight:.6,sink:.008}),[0,0,0],turn),{...glass,cell:.006}));
  } else {
    solids.push(solid(pose(body,[0,0,0],turn),{cell:.011}));
    solids.push(solid(pose(trail(body,[[-.115,-.105,.012],[-.06,-.150,.019],[.06,-.150,.019],[.115,-.105,.012]],cocoa,.004),[0,0,0],turn),{cell:.006}));
    for(const s of [-1,1]) solids.push(solid(pose(trail(body,[[s*.265,.045,.013],[s*.23,.098,.021],[s*.175,.118,.023],[s*.12,.098,.021],[s*.085,.045,.013]],cocoa,.004),[0,0,0],turn),{cell:.006}));
  }
  return {size,solids,camera:{turn:0,tilt:4,look:[0,0,0],away:9,margin:.035},halo:{color:proud ? 0x9a4a10 : 0x6b3a78,size:.013,strength:proud ? .5 : .62}};
}
export const proud=()=>star(rgb(0xffbd18),rgb(0xf58a0b),rgb(0xffe078),true);
export const calm=()=>star(rgb(0xffefc8),rgb(0xf7b978),rgb(0xfffdf4),false);

// A right hand in a soft glove, seen from the back, about to tap.
export function hand() {
  const glove=rgb(0xfffaf1), plum=rgb(0x7a2f8a), gold=rgb(0xffc63c);
  const finger=(x,top,bend,r)=>limb([[x*.9,.02,.02,r],[x,top-.16,.07,r],[x,top,-.02,r*.98],[x*.97,top-.10,-bend,r*.9]],glove);
  const curled=blend(.035,finger(.045,.47,.26,.165),finger(.315,.41,.25,.158),finger(.555,.28,.23,.140));
  const pointer=limb([[-.235,.0,.02,.19],[-.245,.40,.07,.190],[-.250,.74,.04,.183],[-.250,1.04,-.03,.182]],glove);
  const thumb=limb([[-.06,-.40,.05,.19],[-.34,-.24,.13,.180],[-.50,.0,.15,.165],[-.475,.20,.15,.150]],glove);
  const palm=blend(.1,brick([.14,-.10,.0],[.50,.40,.23],.21,glove),egg([.12,-.16,.08],[.46,.36,.22],glove));
  const fist=blend(.045,palm,curled,pointer,thumb,limb([[.12,-.36,0,.32],[.12,-.66,0,.29]],glove));
  const fold=rgb(0xc9a9d6), crease=(...p)=>trail(fist,p,fold,.0,6);
  const mitt=carve(.035,fist,blend(.001,crease([-.085,.50,.012],[-.075,.32,.019],[-.06,.15,.010]),crease([.190,.48,.012],[.195,.30,.019],[.19,.12,.010]),crease([.445,.38,.012],[.440,.22,.018],[.425,.06,.010])));
  const cuff=flat(blend(.03,ring([0,0,0],.27,.13,plum),ring([0,.085,0],.27,.12,plum)),.86);
  const trim=flat(ring([0,.21,0],.315,.042,gold),.86);
  const at=[.12,-.80,0], turn=[.10,.16,.70];
  const put=n=>pose(n,[0,0,0],turn);
  return {size,solids:[solid(put(mitt),{cell:.013}),solid(put(pose(cuff,at)),{cell:.013}),solid(put(pose(trim,at)),{cell:.009,rough:.25})],
    // The interface hangs the hand from its fingertip, 19% in and 19% down.
    camera:{turn:0,tilt:6,look:[0,0,0],away:9,margin:.045,room:[.10,0,0,.10],shift:[.008,.056]},halo:{color:0x492255,size:.020,strength:.62}};
}
