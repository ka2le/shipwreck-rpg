import { BufferAttribute, BufferGeometry, MathUtils, Mesh, MeshBasicMaterial, Sphere, Vector3 } from 'three';

// Project one soft ellipse per joint onto the level stone. A lifting pad
// casts a wider, paler shadow. All eleven patches share a single draw.
export function contactShadow(model, bones) {
  const radii = [
    [.33,.47], [.33,.53], [.172,.39],
    [.141,.23], [.098,.21], [.141,.275], [.095,.213],
    [.148,.14], [.075,.156], [.119,.25], [.106,.24]
  ];
  const vertices = [], colors = [], indices = [];
  const sides = 12;
  for (let i = 0; i < bones.length; ++i) {
    const center = vertices.length/3;
    for (let j = 0; j <= sides; ++j) {
      vertices.push(0,.002,0);
      colors.push(.008,.006,.003,0);
      if (j) indices.push(center, center+1+j%sides, center+j);
    }
  }
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(vertices), 3);
  const color = new BufferAttribute(new Float32Array(colors), 4);
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', color);
  geometry.setIndex(indices);
  geometry.boundingSphere = new Sphere(new Vector3(), 1.3);
  const shadow = new Mesh(geometry, new MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1
  }));
  shadow.name = 'Grip shadows';
  model.add(shadow);

  return distance => {
    shadow.visible = distance < 13;
    if (!shadow.visible) return;
    shadow.material.opacity = 1 - MathUtils.smoothstep(distance, 9, 13);
    for (let i = 0; i < bones.length; ++i) {
      const {x,y,z} = bones[i].position;
      const [rx, rz] = radii[i];
      const center = i*(sides+1);
      const lift = Math.max(0, y - (i < 3 ? .125 : 0));
      const angle = bones[i].rotation.y + (i === 10 ? .58 : 0);
      const u = Math.cos(angle), v = Math.sin(angle);
      const cx = x + (i === 2 ? .171*v : 0);
      const cz = z + (i === 2 ? .171*u : 0);
      position.setXYZ(center, cx,.002,cz);
      color.setW(center, .67 / (1 + lift*17));
      for (let j = 0; j < sides; ++j) {
        const a = j*Math.PI*2/sides;
        const dx = (rx+lift*.42)*Math.cos(a);
        const dz = (rz+lift*.42)*Math.sin(a);
        position.setXYZ(center+1+j, cx+u*dx+v*dz,.002,cz+u*dz-v*dx);
      }
    }
    position.needsUpdate = color.needsUpdate = true;
  };
}
