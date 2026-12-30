// A rifle burst of two, three or four body hits, or one well-placed
// pistol shot to the helmet. Only a heavy survives a rifle headshot.
export const ROLES={
  scout:{hp:68,damage:7},
  rifle:{hp:96,damage:9},
  heavy:{hp:135,damage:10}
};

const rifle='rifle', scout='scout', heavy='heavy';

// Positions and defences in metres from the objective, right then forward.
// First guard stands in the sights. Keep both sides of the entry open to
// attack, with a choice of full-height shelter or a low firing position.
const line={
  positions:[[0,-1.7],[-4,-3],[3.6,-1],[-2,3.8],[5.6,1],[-6.4,3]]
};
const hook={
  positions:[[0,0],[-4,-4],[4.4,1.8],[-1.9,-1.4],[6,-3.6],[-5,4.4]],
  cover:[
    [-4,-5.7,2.4,1.14,1],[-6.1,-3.4,1.5,2.06,1.42],
    [5.1,-.4,2.72,1.1,1.12],[-2,2,1.54,1.96,1.4],[1.6,4.5,2.24,1.2,.9]
  ]
};
const crossing={
  positions:[[0,-2],[-5.3,-1.5],[3.9,-4],[2.5,3],[-3.4,5.1],[6.8,2.7]],
  cover:[
    [-5.4,-3.4,2.28,1.2,.96],[5.7,-5.4,1.56,2,1.45],
    [3.4,-.9,1.65,1.92,1.26],[-3,1.95,2.26,1.16,.94],
    [.15,5,1.7,1.95,1.4],[6.6,.82,1.86,1.15,1]
  ]
};
const wedge={
  positions:[[0,-4],[-3.3,.1],[3.5,.4],[-6.4,3],[6.7,3.6],[-2,5.3]],
  cover:[
    [-3.4,-2,2.36,1.14,.86],[3.4,-2,2.36,1.14,.86],
    [-6.6,.7,1.74,2.1,1.28],[6.6,.7,1.74,2.1,1.28],[.1,3.2,2.8,1.18,1.1]
  ]
};
// At the wreck only the old trail stays dry. The two rear guards have
// shelter behind the masts, with the shallows open on either side.
const causeway={
  positions:[[0,-3],[-2.25,-4.6],[2.5,-1.7],[-2.2,3.8],[2,5.2]],
  cover:[
    [-2.5,-6.2,1.56,1.1,.94],[2.6,-3.3,1.62,1.15,.88],
    [-2.35,1.25,1.46,2.1,1.4],[2.18,2.5,1.5,2.12,1.25]
  ]
};
const fort={
  positions:[[0,-2.8],[-3.7,-4],[4.1,-4],[-8,.5],[7.3,1.4],[-3.2,4.5],[3.2,5]],
  cover:[
    [-5,-6,2.2,1.14,1],[4.7,-6,2.35,1.12,1],
    [-6.7,-2.9,1.6,2.22,1.48],[6.8,-1.5,1.6,2.22,1.48],
    [-3.3,2.55,2.8,1.15,1.14],[3.3,2.65,2.8,1.15,1.14],
    [0,5.28,1.85,2.18,1.6]
  ]
};

function post(area,id,name,x,z,yaw,distance,squad,plan,side=1) {
  const positions=plan.positions.slice(0,squad.length).map(([u,v])=>[side*u,v]);
  const site={area,id,name,x,z,yaw,distance,squad,positions};
  if(plan.cover) {
    const boxes=[
      [2.78,3-distance,1.68,2.04,1.4],[-3.4,4-distance,2.25,1.18,1],
      ...plan.cover
    ];
    // Cases sit square to the world. Put the longer firing edge across the
    // trail when attacking east or west.
    const across=Math.abs(Math.sin(yaw))>.707;
    site.cover=boxes.map(([u,v,w,h,d])=>[side*u,v,across?d:w,h,across?w:d]);
  }
  return site;
}

export const CHECKPOINTS=[
  // Descend the spur, then turn west into Fern Cut at the Elder.
  post('moonbell','moonbell','Moonbell Ridge',-14,-177,.07,12.5,[scout,rifle,rifle,scout],line),
  post('moonbell','elder','Elder Gate',-19,-218,0,16,[rifle,scout,rifle,rifle],wedge,-1),
  post('fern','fern','Fern Gorge',-89,-234,.71,17,[rifle,scout,scout,rifle],hook),
  post('fern','silk','Silk Glen',-91,-279,.18,15,[scout,rifle,rifle,rifle],crossing,-1),
  post('meadow','meadow','Meadow Stair',-5,-330,-.69,20,[rifle,scout,rifle,scout,rifle],line),
  post('meadow','beck','Beck Ford',52,-323,-1.48,16,[scout,rifle,heavy,scout],hook,-1),

  // Follow the snow to the pass, then sweep back along the lakeside.
  post('winter','winter','Winter Hollow',163,-325,-1.45,17,[rifle,rifle,scout,heavy],wedge),
  post('winter','pass','Snow Pass',255,-390,-.97,21,[heavy,scout,rifle,rifle,scout],crossing),
  post('shore','jellies','Sky Jelly Point',204,-471,1.74,18,[scout,rifle,rifle,heavy,rifle],hook),
  post('shore','hull','The Wreck',34,-388,-.77,16,[rifle,scout,rifle,rifle,heavy],causeway),
  post('shore','wave','Earth Wave',-117,-434,-1,19,[rifle,scout,scout,heavy,rifle],crossing,-1),

  // Cut through the amber woods. Return to the lake by the seasonal oak.
  post('amber','autumn','Autumn Trail',-244,-519,1.05,16,[rifle,heavy,scout,scout,rifle],line),
  post('amber','amber','Amber Glen',-319,-670,1.22,22,[heavy,scout,rifle,rifle,scout,rifle],hook,-1),
  post('deepwood','hill','Sleeping Hill',-210,-749,-1.63,17,[scout,heavy,rifle,rifle,rifle],crossing),
  post('shore','oak','Seasonal Oak',-81,-673,.04,18,[rifle,scout,heavy,scout,rifle,scout],wedge),
  post('deepwood','night','Night Rock',42,-769,-.99,16,[scout,rifle,heavy,scout,rifle],hook),

  // Turn east across the delta. The stepped pools lead to the cedar cut.
  post('river','delta','Willow Delta',124,-756,-.96,21,[rifle,heavy,rifle,scout,scout,rifle],crossing,-1),
  post('rimstone','rimstone','Rimstone Pools',300,-632,-1.59,19,[rifle,scout,scout,heavy,rifle,rifle],wedge,-1),
  post('rimstone','basin','Upper Basin',420,-640,-1.7,20,[heavy,rifle,scout,scout,rifle,heavy],hook),
  post('rime','cedars','Cedar Cut',415,-854,-.87,18,[scout,rifle,rifle,heavy,heavy,scout],crossing),
  post('rime','rimefold','Rimefold',451,-1039,.24,22,[rifle,heavy,scout,rifle,scout,heavy],line),
  post('rime','col','Ice Col',308,-1214,.77,23,[heavy,rifle,rifle,scout,scout,heavy,rifle],fort),

  // Follow the upper river down to the springs. Climb Whiteback to the
  // standing stones and the last defence of the garden beyond the snow.
  post('river','falls','Plunge Pool',206,-1352,-.33,19,[scout,rifle,heavy,scout,rifle,heavy],hook,-1),
  post('river','steam','Steam Vents',95,-1110,.13,17,[rifle,heavy,rifle,scout,scout,heavy],crossing,-1),
  post('whiteback','thaw','Thaw Stair',-68,-1078,1.75,21,[scout,heavy,rifle,rifle,heavy,scout],wedge),
  post('whiteback','whiteback','Whiteback',-143,-1218,-1.34,18,[heavy,scout,heavy,rifle,rifle,rifle],hook),
  post('whiteback','garden','Garden Gate',-54,-1309,0,22,[heavy,rifle,rifle,scout,scout,heavy,heavy],fort,-1)
];
