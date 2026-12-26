import { exportTree } from './generate.mjs';

await exportTree(new URL('./bilberry.glb', import.meta.url), {
  recipe: {
    species:'Bilberry', seed:348, height:.81, branches:13, spread:.88, forks:4, radius:.022, leafSize:.275,
    leaf:'#50834b', bark:'#73613b', surfaceRoots:0, resolution:512, barkResolution:256,
    branchCards:'crossed', cardSpan:'shoot', cardLeaves:24, cardThickness:1.55, cardFan:.88,
    organ:'fruit', organDensity:.04, organColour:'#607fbb', organSize:.53, irregularity:.93,
  },
  lod:.025, skirt:false, dress:false, barkSize:128, normalSize:128, maxTriangles:2100,
  transform(model) {
    // The valley shader samples a single atlas. Bake the waxy sheen from
    // TreeGen's normals into the leaves before exporting.
    const {albedo,normal} = model.maps.leaf;
    const rgba = albedo.image.data, n = normal.image.data;
    for (let i=0; i<rgba.length; i+=4) {
      if (!rgba[i+3]) continue;
      const light = (.48*(n[i]-128) - .30*(n[i+1]-128) + .823*(n[i+2]-128))/127;
      const sheen = 28*Math.pow(Math.max(0,light),32);
      for (let c=0; c<3; c++) rgba[i+c] = Math.min(255, rgba[i+c]+sheen);
    }

    // Bend the inner stems toward each other and sink the entire stool.
    for (const {geometry} of model.children) {
      const {position,wind} = geometry.attributes;
      for (let i=0; i<position.count; i++) {
        const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
        const exposure = 1+.10*Math.sin(x*5-z*3)+.075*Math.sin(z*9);
        const tuck = 1-.52*Math.exp(-8*(x*x+z*z));
        position.setXYZ(i, (x*1.07+z*.12)*tuck, y*exposure*.94-.058, z*.92*tuck);
        // Small stiff shoots flex less than the hanging leaves of the trees.
        if (wind) wind.setX(i,wind.getX(i)*(.15+.20*Math.max(0,y)));
      }
    }
  },
});
