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
const coral=(s,dir)=>gate(s,dir,'coral');
const candy=(s,dir)=>gate(s,dir,'candy');

export const levels=[
  {id:'forest', name:'Forest Trail', turns:[
    gate(34,'Right'),gate(72,'Up'),gate(110,'Left'),gate(148,'Down'),
    gate(225,'Down','deck'),gate(257,'Left','mast'),gate(304,'Up','kites'),gate(349,'Right','kites'),
  ], beyond:[
    gate(404,'Left','kites'),gate(448,'Up','kites'),gate(494,'Right'),gate(540,'Down'),
    gate(595,'Up'),gate(644,'Left'),gate(686,'Down'),gate(734,'Right'),
  ]},
  {id:'weave', name:'Monster Grove', turns:[
    root(34,'Left'),root(68,'Right'),root(102,'Left'),root(152,'Up'),
    root(196,'Down'),root(251,'Right'),root(290,'Left'),root(322,'Right'),root(355,'Down'),
  ], beyond:[
    root(410,'Right'),root(454,'Down'),root(492,'Left'),root(534,'Up'),root(580,'Right'),
    root(621,'Up'),root(657,'Left'),root(699,'Down'),root(742,'Up'),
  ]},
  {id:'rush', name:'Snow Peaks', turns:[
    ice(34,'Up'),ice(70,'Left'),ice(106,'Up'),ice(148,'Right'),ice(185,'Down'),
    ice(222,'Down'),ice(259,'Left'),ice(298,'Up'),ice(331,'Right'),ice(362,'Up'),
  ], beyond:[
    ice(414,'Left'),ice(452,'Down'),ice(489,'Right'),ice(521,'Up'),ice(561,'Left'),
    ice(598,'Right'),ice(634,'Down'),ice(670,'Up'),ice(705,'Left'),ice(740,'Right'),
  ]},
  {id:'reef', name:'Coral Reef', turns:[
    coral(38,'Right'),coral(76,'Down'),coral(114,'Up'),coral(152,'Left'),coral(192,'Down'),
    coral(230,'Right'),coral(268,'Left'),coral(306,'Up'),coral(346,'Down'),
  ], beyond:[
    coral(400,'Up'),coral(445,'Left'),coral(488,'Down'),coral(528,'Right'),coral(565,'Up'),
    coral(610,'Right'),coral(655,'Down'),coral(697,'Left'),coral(739,'Up'),
  ]},
  {id:'candy', name:'Candy Land', turns:[
    candy(36,'Left'),candy(74,'Right'),candy(112,'Up'),candy(150,'Down'),candy(188,'Right'),
    candy(226,'Left'),candy(264,'Up'),candy(302,'Down'),candy(340,'Right'),
  ], beyond:[
    candy(406,'Up'),candy(449,'Left'),candy(492,'Down'),candy(532,'Right'),candy(575,'Left'),
    candy(616,'Up'),candy(660,'Down'),candy(702,'Right'),candy(740,'Up'),
  ]},
].map(({beyond,...level})=>({...level,longTurns:level.turns.concat(beyond)}));
