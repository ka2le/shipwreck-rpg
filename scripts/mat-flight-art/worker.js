// One pair of hands in the studio: shapes clay, then helps to light it.
import {skin} from './clay.js';
import {createTracer,CHANNELS} from './trace.js';
import {toys} from './toys/index.js';

const made=new Map(), toy=name=>made.get(name) || made.set(name,toys[name]()).get(name);
let row=null;
onmessage=({data})=>{
  if(data.shape) {
    const {name,solid,coarse}=data.shape, s=toy(name).solids[solid], m=skin(s.node,s.cell*coarse);
    postMessage({...data.shape,mesh:m},[m.p.buffer,m.n.buffer,m.c.buffer,m.i.buffer]);
  } else if(data.world) {
    // Close-up colours come straight from the paint, not from the triangles.
    const {world}=data, painted=world.painted ? toy(world.name).solids : [];
    row=createTracer({...world,solids:world.solids.map((s,i)=>({...s,c:painted[i]?.node.c}))});
    postMessage({ready:true});
  } else {
    const {turn,film,width,height}=data, out=new Float32Array(width*CHANNELS);
    for(let y;(y=Atomics.add(turn,0,1))<height;) { row(y,out); film.set(out,y*width*CHANNELS); }
    postMessage({done:true});
  }
};
