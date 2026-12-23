// Preserve contours and keep the furred surface light enough to skin in game.
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js'
import { readFileSync, writeFileSync } from 'node:fs'

await simplify.ready
const [_, __, input, output, triangles] = process.argv
const bytes = readFileSync(input)
const count = bytes.readUInt32LE(0)
const vertices = new Float32Array(bytes.buffer, bytes.byteOffset + 4, count * 3)
const normals = new Float32Array(bytes.buffer, bytes.byteOffset + 4 + 12 * count, count * 3)
const indices = new Uint32Array(bytes.buffer, bytes.byteOffset + 4 + 24 * count, (bytes.length - 4 - 24 * count) / 4)
const [kept] = simplify.simplifyWithAttributes(indices, vertices, 3, normals, 3, [.006, .006, .006], null, 3 * Number(triangles), 1)
writeFileSync(output, kept)
