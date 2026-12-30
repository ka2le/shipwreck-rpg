import versions from './reviews.json';
import './studies.css';

const current = [
  ['valley-sword-01', 'Full world', 'Explore the valley, fight and follow the storm.'],
  ['valley-sword-01', 'Full world – Teleport', 'Choose any destination in the valley. Finds stay in this tab.', '?travel'],
  ['stormline-01', 'Stormline – Assault the valley', 'Breach guarded checkpoints with a rifle and sidearm.'],
  ['frame-warp-02', 'Frame warp while walking – Test 2', 'Walk past a tree and press F to compare the motion.'],
  ['frame-warp-01', 'Frame warp while turning – Test 1', 'Hold the right arrow and press F to compare turns with and without frame warp.'],
  ['walking-mountain-03', 'Watch a mountain shift – Test 3', 'Follow the waterfalls as the ridge slides through the snowy pass.'],
  ['night-cave-03', 'Enter the night inside a rock – Test 3', 'Descend through the narrow opening and explore the moonlit chamber.'],
  ['sleeping-hill-03', 'Climb the sleeping hillside – Test 3', 'Look down between the ponds for a breath of vapour.'],
  ['root-door-03', 'Shrink at the root door – Test 3', 'Follow the stepping stones past the beetles to the amber acorn.'],
  ['season-tree-03', 'Turn the seasons around a tree – Test 3', 'Circle right into autumn and see what stays on the ground in winter.'],
  ['looped-hill-02', 'Walk upside down on a curling hill – Test 2', 'Stop between the golden birches and look up at the river.'],
  ['tree-portal-02', 'Walk between the portal trees – Test 2', 'Pass between the oaks, turn around and walk into the snow.'],
  ['white-stag-02', 'Watch the white rabbit become a stag – Test 2', 'Step closer and watch the light travel up its antlers.', '?start=rabbit'],
  ['rising-falls-02', 'Ride the waterfall uphill – Test 2', 'Step off the log and ride the spray to the rim.'],
  ['wind-walk-02', 'Walk on the wind – Test 2', 'Follow the sunlit leaves around both bends above the river.'],
  ['night-cave-02', 'Enter the night inside a rock – Test 2', 'Walk downhill through the stone to a pool under the stars.'],
  ['walking-mountain-02', 'Watch a mountain shift – Test 2', 'Watch the summit slide as birds rise from the cliffs and lake.'],
  ['sky-jellies-02', 'Watch giant jellyfish swim overhead – Test 2', 'Look above the clouds for the blue jellyfish and its glowing threads.'],
  ['wind-walk-01', 'Walk on the wind – Test 1', 'Follow the leaves out over the gorge. Stop above the river.'],
  ['night-cave-01', 'Enter the night inside a rock – Test 1', 'Step through the boulder and wade into the moonlit lake.'],
  ['walking-mountain-01', 'Watch a mountain walk – Test 1', 'Watch the double summit just to the right of the sun.'],
  ['sky-jellies-01', 'Watch giant jellyfish swim overhead – Test 1', 'Walk left along the shore as the blue jellyfish crosses the lake.'],
  ['sleeping-hill-02', 'Climb the sleeping hillside – Test 2', 'Look down from the ridge, then walk around the pools.'],
  ['root-door-02', 'Shrink at the root door – Test 2', 'Circle the oak at full height or step off the path among the beetles.'],
  ['season-tree-02', 'Turn the seasons around a tree – Test 2', 'Walk around the flowering oak to see frost, autumn leaves and fruit.'],
  ['sleeping-hill-01', 'Climb the sleeping hillside – Test 1', 'Follow the birches uphill, then stand still on the ridge.'],
  ['root-door-01', 'Shrink at the root door – Test 1', 'Walk past the beetles and through the little wooden door.'],
  ['season-tree-01', 'Turn the seasons around a tree – Test 1', 'Circle the elder, then walk backwards to rewind the years.'],
  ['looped-hill-01', 'Walk upside down on a curling hill – Test 1', 'Follow the path past the golden birches and over the lip.'],
  ['tree-portal-01', 'Walk between the portal trees – Test 1', 'Pass between the oaks, then turn around.'],
  ['white-stag-01', 'Watch the white rabbit become a stag – Test 1', 'Approach the rabbit and watch its ears as it leaps.', '?start=rabbit'],
  ['rising-falls-01', 'Ride the waterfall uphill – Test 1', 'Step off the log into the current facing the falls.'],
  ['treegen-03', 'TreeGen on the lake trail – Test 3', 'Compare optimized trees with the originals.'],
  ['mat-flight', 'Ellie & Lumi’s Flying Mat', 'Pick a picture and help two friends catch the stars. No reading needed.'],
  ['all-creatures-01', 'All creatures – Hostility test', 'Switch attacks on or off in one clearing.'],
  ['pelican-plant-eats-player-01', 'Pelican plant eats player – Test 1', 'Step into the petals, then try backing away.']
];
const walks = [
  ['treegen-02', 'TreeGen on the lake trail – Test 2'],
  ['treegen-01', 'TreeGen on the lake trail – Test 1'],
  ['', 'Forest walk – Branch contact'],
  ['living-grove-01', 'Wildlife walk without combat'],
  ['grove-sword-01', 'Forest sword fights'],
  ['combat-01', 'Sword contact – Sparring test']
];
const models = [
  ['meadow-01', 'Compare creature concepts'],
  ['pelican-bloom-01', 'Pelican plant folds shut'],
  ['reef-snail-01', 'Compare grazing snails'],
  ['wreck-mole-01', 'Wreck mole reaches for a coin'],
  ['octo-rat-02', 'Octo-rat grip on a whale'],
  ['octo-rat-01', 'Octo-rat movement – Test 1'],
  ['ventback-02', 'Ventback guards its eggs'],
  ['creatures-01', 'Compare two Ventback models']
];

export function setupStudies(dialog, scene, close, travel=false) {
  const root = scene ? '../../' : './';
  const published = location.pathname.includes('/reviews/') ? root+'../../' : root;
  const nav = dialog.querySelector('nav');
  const add = (parent,tag,text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  };
  const section = (column,title,items) => {
    const group = add(column,'section');
    if (title) add(group,'h3',title);
    for (const [slug,label,hint,query=''] of items) {
      const link = add(group,'a',label);
      link.href = slug ? root+'prototypes/'+slug+'/'+query : root;
      if (hint) add(link,'small',hint);
      // Re-selecting a paused walk must keep the player's position and query.
      if (scene === slug && (query === '?travel') === travel) {
        link.id = 'grove-link';
        link.setAttribute('aria-current','page');
        link.onclick = event => {event.preventDefault(); close();};
      }
    }
    return group;
  };
  const left = add(nav,'div'), right = add(nav,'div');
  section(left,null,current).className = 'playtests';
  section(left,'Earlier walks and combat',walks);
  section(right,'Creature models',models);
  if (versions.length) {
    const archive = add(right,'section');
    archive.id = 'reviews';
    add(archive,'h3','Earlier versions');
    if (published !== root) add(archive,'a','Current studies').href = published+'#studies';
    // Vite serves static snapshots by filename. Pages also accepts the directory URL.
    for (const {slug,title} of versions) add(archive,'a',title).href = published+'reviews/'+slug+'/index.html';
  }
  dialog.querySelector('#close').onclick = close;
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
}
