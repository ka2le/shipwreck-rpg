// The map below the grove. Every place, path and stream is set by hand here; land.js turns it into one
// height field. Metres. -Z leads away from the grove and heights share the grove's zero.
export const LAKE = -93;

// The old skyline was drawn from peaks 640 m away. Scaled three times about the first eye position the
// same peaks draw the same line, and now stand on ground that can be walked to.
export const RANGE = 3;
export const PEAKS = [ // azimuth, distance, height, width, as in the first vista
  [.078,640,182,172], [-.085,725,150,150], [.215,690,152,160], [.37,600,122,190], [-.25,650,142,185],
  [-.46,600,118,205], [.6,640,118,215], [-.76,580,104,230], [.92,600,104,230], [-1.05,600,96,230],
].map(([a,r,h,w])=>({x:Math.sin(a)*r,z:-Math.cos(a)*r,h,w,a}));
// Summits that close the ring behind the grove: x, z, height, width in the same reduced units.
export const BEHIND = [
  [-105,215,150,165], [92,238,164,175], [-248,96,132,170], [262,84,138,175], [-6,318,176,190], [-300,-60,120,150], [312,-78,124,155],
].map(([x,z,h,w],i)=>({x,z,h,w,a:2+i*.7}));

// The flat floor is an oval. Everything outside it climbs.
export const FLOOR = { x:40, z:-640, a:250, b:310 };

export const PLACES = {
  overlook: { x:-8.35, z:-68.5 },
  elder:    { x:-18.6, z:-234, y:-46 },     // on the sightline of the first vista's impossible tree
  cross:    { x:8, z:-352 },
  hull:     { x:60, z:-412, dx:.733, dz:-.68, half:25 },
  bones:    { x:-158, z:-468, dx:-.78, dz:-.626, y:-87.6 },
  hollow:   { x:166, z:-318, y:-90.2, r:31 }, // a patch of winter in the spring meadows
  amber:    { x:-335, z:-600, r:188 },      // where it is always autumn
  lantern:  { x:-446, z:-828, y:-9 },
  nest:     { x:-54, z:-1296, y:92 },       // the highest ground on foot
  vents:    { x:96, z:-1112, y:-46, r:35 },
  fall:     { x:218, z:-1352, y:4, r:36, lip:82 },
};

// Crests with their own height: x, z, y. They fall away at a set angle on both sides.
export const RIDGES = [
  { fall:.60, round:24, pts:[[-6,-94,-20],[-9,-150,-34],[-18.6,-234,-46]] },                       // Elder's spur
  { fall:.66, round:13, pts:[[-470,-868,-6],[-398,-1030,42],[-268,-1158,68],[-148,-1226,76],[-54,-1296,92]] }, // Whiteback
  { fall:.80, round:10, pts:[[-54,-1296,90],[-74,-1420,122],[-60,-1610,240]] },
  { fall:.62, round:15, pts:[[530,-790,18],[490,-930,38],[432,-1040,57],[352,-1112,59],[302,-1192,45]] },      // Rimefold
];
// Levelled ground: x, z, radius, height, width of the slope around it.
export const PADS = [
  [-18.6,-234,17,-46,20], [-158,-468,24,-87.6,28], [166,-318,13,-90.2,27], [96,-1112,27,-46,30],
  [-446,-828,10,-9,18], [-54,-1296,7,92,13], [218,-1352,33,4,15], [8,-352,9,-88.4,20],
];

export const SNOWFIELDS = [ // fixed winter: x, z, radius
  [166,-318,31], [6,-1196,196], [424,-1012,112], [-330,-1090,120],
];
export const WARM = [ [96,-1112,35], [66,-1088,11], [128,-1086,12] ]; // basalt keeps these clear of it
export const CRUST = { ax:300, az:-640, bx:432, bz:-664, r:44 };

// Rimstone basins from the topmost down: x, z, half-widths. Their levels come from the slope.
export const BASINS = [
  [430,-668,9,7], [414,-655,8,6.4], [409,-673,7.4,7], [397,-662,8.6,6.6], [384,-650,7.4,6], [381,-670,9,7],
  [366,-658,9,7.4], [351,-647,8.4,6.6], [349,-668,7.8,6.4], [335,-656,10,7.4], [318,-644,9.4,7.4], [315,-664,8.4,7], [298,-652,12,9],
];

// Still water with a level of its own: x, z, half-widths, level, depth. Ice carries a walker.
export const TARNS = [
  { id:'plunge', x:219, z:-1378, rx:14, rz:10.5, y:3.55, depth:1.5 },
  { id:'ice', x:160, z:-298, rx:11, rz:8, y:-90.5, depth:0 },
];

// Streams run from their source to the lake: x, z, half-width.
export const STREAMS = [
  { id:'river', pts:[[218.5,-1367,6],[217,-1349,5],[214,-1326,4.6],[196,-1286,4.4],[212,-1214,4.6],[178,-1130,5],[152,-1036,5.2],[168,-944,5.4],[142,-856,5.8],[150,-780,6.2],[118,-716,7.4],[98,-650,9]] },
  { id:'beck', pts:[[31,-88,1.1],[37,-118,1.4],[53,-158,1.6],[59,-204,1.8],[75,-250,2],[73,-300,2.3],[90,-344,2.6],[99,-384,2.9],[108,-424,3.4],[100,-474,5]] },
];

// Two former loops above the delta. These guides never carry water. The
// survey may discard a whole loop if its ground no longer suits a dry bed.
export const OLD_BENDS = [
  { id:'east', pts:[[170,-797,2.4],[182,-800,3.8],[191,-795,3.6],[192,-782,4.2],[187,-773,3.2],[186,-763,3.8],[174,-754,3.4],[160,-755,2.6]] },
  { id:'west', pts:[[108,-790,2],[96,-789,3.4],[83,-782,3.3],[82,-770,4],[91,-760,2.9],[102,-754,2.3]] },
];

// Trails. Those that share a point meet there. half is the half-width of the tread.
export const TRAILS = [
  { id:'elder-walk', half:1.2, pts:[[-8.35,-68.5],[-11.6,-77],[-9,-88],[2,-101],[10,-117],[5,-135],[-9,-150],[-20,-167],[-24,-187],[-19.6,-207],[-17.7,-225.5],
    [-18.6,-234],[-16.2,-243.5],[-8,-253],[11,-259],[32,-266],[47,-281],[38,-299],[12,-303],[-14,-310],[-21,-328],[-9,-345],[8,-352]] },
  { id:'quiet-side', half:.8, pts:[[-1.6,-54.8],[.2,-57.2],[1.9,-60.8],[1.2,-64.6],[-1.5,-68.6],[-5.4,-74.6],[-9.6,-82.4],[-9,-88]] },
  { id:'shore-way', half:1.2, pts:[[8,-352],[22,-373],[38,-391.5],[60,-412],[82,-432.5],[110,-437],[152,-441],[197,-468],[226,-518],[238,-575],[222,-634],[186,-682],[142,-706],[112,-712],
    [82,-704],[30,-697],[-30,-680],[-78,-644],[-108,-590],[-114,-532],[-126,-490],[-134,-449],[-112,-414],[-70,-391],[-28,-371],[8,-352]] },
  { id:'winter-way', half:1, pts:[[8,-352],[46,-338],[82,-331],[122,-324],[150,-319],[166,-318],[186,-333],[206,-366],[216,-408],[213,-444],[197,-468]] },
  { id:'fern-cut', half:.9, pts:[[-19.6,-207],[-36,-209],[-58,-214],[-82,-232],[-88,-270],[-103,-316],[-118,-370],[-112,-414]] },
  { id:'amber-way', half:1.2, pts:[[-134,-449],[-158,-468],[-184,-488],[-222,-506],[-264,-530],[-300,-572],[-318,-622],[-298,-668],[-318,-716],[-370,-742],[-416,-776],[-446,-828]] },
  { id:'amber-round', half:.9, pts:[[-264,-530],[-292,-502],[-342,-498],[-386,-530],[-398,-586],[-372,-636],[-318,-622]] },
  { id:'high-way', half:1, pts:[[-446,-828],[-440,-880],[-420,-958],[-398,-1030],[-332,-1094],[-268,-1158],[-206,-1194],[-148,-1226],[-98,-1260],[-54,-1296]] },
  { id:'thaw-stair', half:1, pts:[[-148,-1226],[-92,-1216],[-46,-1186],[-70,-1146],[-126,-1130],[-140,-1088],[-90,-1064],[-32,-1078],[24,-1096],[66,-1108],[96,-1112]] },
  { id:'river-way', half:1.1, pts:[[112,-712],[128,-776],[118,-852],[140,-926],[132,-990],[116,-1050],[96,-1112],[134,-1146],[164,-1178],[186,-1232],[172,-1284],[196,-1326],[208,-1344]] },
  { id:'rime-way', half:1.1, pts:[[238,-575],[268,-604],[292,-632],[322,-632],[352,-634],[384,-637],[420,-642],[446,-676],[442,-742],[464,-812],[486,-880],[490,-930],[464,-986],[432,-1040],[392,-1080],[352,-1112],[318,-1160],[302,-1192],[276,-1246],[246,-1296],[224,-1330],[208,-1344]] },
];

// Places that ask a walker to stop, with the direction worth facing. Used by the notes and the tests.
export const VIEWS = [
  { id:'overlook', x:-8.35, z:-69.5, yaw:-.12 }, { id:'elder-door', x:-15.5, z:-245, yaw:-.24 },
  { id:'hull', x:34.5, z:-383, yaw:-.64, pitch:-.07 }, { id:'lake-south', x:110, z:-438, yaw:.25 },
  { id:'bones', x:-132, z:-446, yaw:.9 }, { id:'amber', x:-300, z:-572, yaw:.5 },
  { id:'lantern', x:-444, z:-826, yaw:-2.55 }, { id:'nest', x:-54, z:-1294, yaw:3.1 },
  { id:'vents', x:96, z:-1100, yaw:.2 }, { id:'fall', x:206, z:-1336, yaw:-.6 },
  { id:'rimefold', x:432, z:-1040, yaw:2.35 }, { id:'basins', x:292, z:-632, yaw:-1.3 },
];
