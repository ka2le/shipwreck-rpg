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
const ship=[gate(225,'Down','deck'),gate(257,'Left','mast')];

export const levels=[
  {id:'forest', name:'Forest Trail', turns:[
    gate(34,'Right'),gate(72,'Up'),gate(110,'Left'),gate(148,'Down'),
    ...ship,gate(304,'Up','kites'),gate(349,'Right','kites'),
  ]},
  {id:'weave', name:'Tree Weave', turns:[
    gate(34,'Left'),gate(67,'Right'),gate(110,'Left'),gate(148,'Down'),gate(190,'Right'),
    ...ship,gate(306,'Right','kites'),gate(348,'Left','kites'),
  ]},
  {id:'rush', name:'Sky Rush', turns:[
    gate(34,'Up'),gate(72,'Left'),gate(110,'Up'),gate(148,'Down'),gate(190,'Up'),
    ...ship,gate(300,'Left','kites'),gate(330,'Up','kites'),gate(361,'Right','kites'),
  ]},
];
