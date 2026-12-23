// The repository's Three.js dependency includes the meshoptimizer simplifier.
// Receive one indexed surface at a time and emit only the surviving triangles.
import { readFileSync, writeFileSync } from 'node:fs'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'

await MeshoptSimplifier.ready
const b = readFileSync(0)
const [vertices, count, limit] = new Uint32Array(b.buffer, b.byteOffset, 3)
const positions = new Float32Array(b.buffer, b.byteOffset+12, 3*vertices)
const attributes = new Float32Array(b.buffer, b.byteOffset+12+12*vertices, 6*vertices)
const faces = new Uint32Array(b.buffer, b.byteOffset+12+36*vertices, count)
const contacts = Uint8Array.from({ length: vertices }, (_,i) => positions[3*i+1] === 0 ? 1 : 0)
const [result] = MeshoptSimplifier.simplifyWithAttributes(
  faces, positions, 3, attributes, 6, [.007, .007, .007, .024, .024, .024], contacts,
  3*limit, .045,
)
writeFileSync(1,result)
