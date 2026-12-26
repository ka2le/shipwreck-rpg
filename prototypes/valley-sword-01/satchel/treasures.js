// What can be found and carried. The trinkets do nothing but shine. Only a potion is of any use.
// often says how readily the sky gives one up. small things fit in a mole's paw. size is the
// longest side in metres when it lies on the ground, larger than life so that it shows among ferns.
export const TREASURES=[
  {id:'coin',      name:'Ship coin',        often:10,  small:true, size:.24, story:'Stamped with a harbour that no map shows.'},
  {id:'pearl',     name:'Pearl brooch',     often:7,   small:true, size:.25, story:'The pearl stays cold, even in the sun.'},
  {id:'seaglass',  name:'Sea-glass brooch', often:7,   small:true, size:.28, story:'Somebody wore it until the pin bent.'},
  {id:'key',       name:'Cabin key',        often:6,   small:true, size:.31, story:'The door it opens is still up there.'},
  {id:'ring',      name:'Signet ring',      often:5,   small:true, size:.23, story:'The crest is a ship sailing upside down.'},
  {id:'bell',      name:'Brass bell',       often:5,   size:.31, story:'It has lost its tongue and hums all the same.'},
  {id:'cup',       name:'Porcelain cup',    often:5,   size:.29, story:'It fell a mile and did not chip.'},
  {id:'float',     name:'Glass float',      often:5,   size:.33, story:'The breath inside is older than you are.'},
  {id:'locket',    name:'Silver locket',    often:4,   small:true, size:.31, story:'Two portraits. One has been scratched out.'},
  {id:'compass',   name:'Brass compass',    often:3,   size:.31, story:'The needle points straight up.'},
  {id:'spyglass',  name:'Spyglass',         often:3,   size:.44, story:'It is focused on something very far above.'},
  {id:'bottle',    name:'Ship in a bottle', often:2.5, size:.42, story:'The tiny sails fill when the wind rises.'},
  {id:'nautilus',  name:'Nautilus cup',     often:1.6, artefact:true, size:.38, story:'Hold it close and you hear another sea.'},
  {id:'idol',      name:'Tide idol',        often:1.6, artefact:true, size:.36, story:'Eight arms and a very patient smile.'},
  {id:'crown',     name:'Coral crown',      often:1.3, artefact:true, size:.38, story:'It was grown, not carved.'},
  {id:'astrolabe', name:'Golden astrolabe', often:1.3, artefact:true, size:.37, story:'It charts stars that lie below the waves.'}
];
export const POTION={id:'potion',name:'Healing potion',size:.3,heals:45};
export const CARRIED=3; // potions in the bag at the start

const known=new Map([...TREASURES,POTION].map(thing=>[thing.id,thing]));
export const thing=id=>known.get(id);

// Something the walker has yet to find turns up twice as readily as another of the same.
export function draw(random,{small=false,found}={}) {
  const odds=TREASURES.filter(t=>!small || t.small).map(t=>[t,t.often*(found?.has(t.id) ? 1 : 2)]);
  let k=random()*odds.reduce((sum,[,w])=>sum+w,0);
  for(const [t,w] of odds) if((k-=w)<0) return t;
  return odds[0][0];
}
