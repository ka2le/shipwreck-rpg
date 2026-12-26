import { BufferGeometry, LOD } from 'three';
import { Geo } from '../../../valley-01/util.js';
import { still } from './relics.js';
import { bankStain } from './patina.js';

// From the other shore keep the bent timbers and the breaks in the rib cage
// at the same positions, but skip fine subdivisions and small torn fibres.
// Both levels use the same vertex buffers. The flight course keeps its mesh.
export class Remains extends Geo {
  constructor(land) {
    super({aBark:4});
    this.land=land;
    this.far=[];
  }
  surface(rows,cols,P,closed,uv,ex) {
    const base=this.count;
    super.surface(rows,cols,P,closed,uv,ex);
    if (!this.land.paint || (rows<=4 && cols<=5)) return;
    const width=closed ? cols+1 : cols;
    const across=cols>=12 ? 3 : cols>=7 ? 2 : 1;
    const along=rows>=13 ? 3 : rows>=5 ? 2 : 1;
    for (let i=0;i<rows-1;i+=along) for (let j=0;j<width-1;j+=across) {
      const a=base+i*width+j, b=a+Math.min(width-1-j,across);
      const step=Math.min(rows-1-i,along)*width;
      this.far.push(a,b,a+step,b,b+step,a+step);
    }
  }
  addTo(parent,material,name,level,matrix) {
    const mesh=this.build();
    if (matrix) mesh.applyMatrix4(matrix);
    if (!this.land.paint) return still(parent,mesh,material,name);
    bankStain(mesh,this.land,level);
    const far=new BufferGeometry();
    for (const [k,v] of Object.entries(mesh.attributes)) far.setAttribute(k,v);
    far.setIndex(this.far);
    far.boundingSphere=mesh.boundingSphere.clone();
    const lod=new LOD(), {x,y,z}=mesh.boundingSphere.center;
    lod.position.set(x,y,z);
    for (const [g,label,range] of [[mesh,name,0],[far,name+'-far',116]]) {
      const m=still(lod,g,material,label);
      m.matrix.makeTranslation(-x,-y,-z);
      m.visible=range===0;
      lod.addLevel(m,range,.13);
    }
    parent.add(lod);
  }
}
