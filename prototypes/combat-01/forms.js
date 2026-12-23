import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const up = new T.Vector3(0,1,0)

// Batch the fixed pieces of each rigid body into one faceted, vertex-coloured mesh.
export class Forms {
  pieces = []
  add(geo, color, at, size, angles) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.deleteAttribute('uv')
    if (size) g.scale(...size)
    if (angles) g.applyQuaternion(angles.isQuaternion ? angles : new T.Quaternion().setFromEuler(new T.Euler(...angles)))
    if (at) g.translate(...at)
    g.computeVertexNormals()
    const c = new T.Color(color)
    const col = new Float32Array(g.attributes.position.count * 3)
    for (let i=0; i<col.length; i+=3) c.toArray(col, i)
    g.setAttribute('color', new T.BufferAttribute(col,3))
    this.pieces.push(g)
  }
  box(color, at, size, angles) { this.add(new T.BoxGeometry(), color, at, size, angles) }
  ball(color, at, size, detail=0, angles) {
    this.add(new T.IcosahedronGeometry(1,detail), color, at, size, angles)
  }
  post(color, at, top, base, height, sides=8, angles, scale) {
    this.add(new T.CylinderGeometry(top,base,height,sides,1,false,Math.PI/sides), color, at, scale, angles)
  }
  rod(color, from, to, start, end=start, sides=7) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to)
    this.post(color, a.clone().lerp(b,.5).toArray(), end, start, a.distanceTo(b), sides,
      new T.Quaternion().setFromUnitVectors(up, b.sub(a).normalize()))
  }
  face(color, ...vertices) {
    const geo = new T.BufferGeometry()
    const data = vertices.length === 4 ? [0,1,2,2,3,0].flatMap(i=>vertices[i]) : vertices.flat()
    geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
    this.add(geo,color)
  }
  mesh(options = {}) {
    const g = mergeGeometries(this.pieces)
    const mesh = new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true, flatShading:true, ...options}))
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }
}
