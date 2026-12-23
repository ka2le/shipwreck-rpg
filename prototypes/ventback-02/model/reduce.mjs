import { readFileSync, writeFileSync } from 'node:fs'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'

await MeshoptSimplifier.ready
const b = readFileSync(0)
const [vertices, count, limit, preserveFloor] = new Uint32Array(b.buffer, b.byteOffset, 4)
const positions = new Float32Array(b.buffer, b.byteOffset+16, 3*vertices)
const traits = new Float32Array(b.buffer, b.byteOffset+16+12*vertices, 6*vertices)
const faces = new Uint32Array(b.buffer, b.byteOffset+16+36*vertices, count)
const fixed = Uint8Array.from({ length: vertices }, (_,i) => (preserveFloor && positions[3*i+1] < .003) ? 1 : 0)
const [result] = MeshoptSimplifier.simplifyWithAttributes(
  faces, positions, 3, traits, 6, [.004, .004, .004, .013, .013, .013], fixed, 3*limit, .024,
)
writeFileSync(1,result)
