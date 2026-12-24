// Metres across and above the trail in the pilot's frame. The ship
// has a tighter passage past the mast and a lower opening under the deck.
export function lane(dir, kind) {
  const width=kind==='mast'?2.05:2.9;
  switch(dir) {
    case 'Left': return {x:-width,y:0};
    case 'Right': return {x:width,y:0};
    case 'Up': return {x:0,y:2.35};
    case 'Down': return {x:0,y:kind==='deck'?-2.25:-1.55};
  }
}

const gate=(s,dir,kind='tree')=>({s,dir,kind,...lane(dir,kind)});
const root=(s,dir)=>gate(s,dir,'root');
const ice=(s,dir)=>gate(s,dir,'ice');

export const levels=[
  {id:'forest', name:'Forest Trail', turns:[
    gate(34,'Right'),gate(72,'Up'),gate(110,'Left'),gate(148,'Down'),
    gate(225,'Down','deck'),gate(257,'Left','mast'),gate(304,'Up','kites'),gate(349,'Right','kites'),
  ]},
  {id:'weave', name:'Monster Grove', turns:[
    root(34,'Left'),root(68,'Right'),root(102,'Left'),root(152,'Up'),
    root(196,'Down'),root(251,'Right'),root(290,'Left'),root(322,'Right'),root(355,'Down'),
  ]},
  {id:'rush', name:'Snow Peaks', turns:[
    ice(34,'Up'),ice(70,'Left'),ice(106,'Up'),ice(148,'Right'),ice(185,'Down'),
    ice(222,'Down'),ice(259,'Left'),ice(298,'Up'),ice(331,'Right'),ice(362,'Up'),
  ]},
];
