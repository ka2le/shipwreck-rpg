// Repeatable first walks. Neither uses the travelling sword or writes it back,
// even if someone changes destination mid-draw or repeats while forging.
const trials = {
  'fourth-stone': {opened:['briar'], trial:true},
  'fairy-ring': {sword:true, stock:{rat:5,thornprowler:5,barkjaw:5}},
};

export function practice(selected, gear) {
  let saved, current;
  return {
    get active() { return current; },
    start(id) {
      const trial=selected && Object.hasOwn(trials,id) ? id : null;
      if(trial) {
        if(!current) saved=gear.snapshot();
        current=trial;
        gear.restore(JSON.stringify(trials[trial]));
      } else if(current) {
        current=null;
        gear.restore(saved);
      }
    }
  };
}
