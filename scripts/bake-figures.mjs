/**
 * Kenney 캐릭터 묶음을 말로 쓸 수 있게 하나의 GLB로 굽는다.
 *
 *   node scripts/bake-figures.mjs "<Mini Characters>/Models/GLB format" character src/assets/mini-characters.glb
 *   node scripts/bake-figures.mjs "<Cube Pets>/Models/GLB format" animal src/assets/cube-pets.glb
 *
 * 원본은 하나마다 애니메이션이 수십 개 들어 있어 모두 합치면 5~10MB가 된다.
 * 말은 서 있기만 하면 되므로 idle 첫 자세의 정점만 남기고 정점 형식도 줄인다.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { AnimationMixer, Matrix3, Matrix4, Vector3, Vector4 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// three의 파일 로더가 쓰는 브라우저 이벤트. node에는 없다.
globalThis.ProgressEvent ??= class extends Event {}

const [source, prefix, output] = process.argv.slice(2)
if (!output) throw new Error('사용법: bake-figures.mjs <GLB 폴더> <파일 이름 앞부분> <출력 파일>')
/** 깜빡일 때만 보이는 감은 눈은 뺀다. */
const HIDDEN = new Set(['eyes-closed'])

/** node에는 이미지 디코더가 없으므로 텍스처 참조를 떼고 읽는다. */
function readGlb(path) {
  const file = readFileSync(path)
  const jsonLength = file.readUInt32LE(12)
  const json = JSON.parse(file.toString('utf8', 20, 20 + jsonLength))
  delete json.images
  delete json.textures
  json.materials = [{}]
  const bin = file.subarray(20 + jsonLength + 8)
  json.buffers[0].uri = `data:application/octet-stream;base64,${bin.toString('base64')}`
  return new GLTFLoader().parseAsync(JSON.stringify(json), '')
}

function bake(gltf) {
  const mixer = new AnimationMixer(gltf.scene)
  mixer.clipAction(gltf.animations.find((a) => a.name === 'idle')).play()
  mixer.update(0)
  gltf.scene.updateMatrixWorld(true)
  const out = { position: [], normal: [], uv: [], index: [] }
  gltf.scene.traverse((mesh) => {
    if (!mesh.isMesh || HIDDEN.has(mesh.name)) return
    const { position, normal, uv, skinIndex, skinWeight } = mesh.geometry.attributes
    const first = out.position.length / 3
    const v = new Vector3()
    const joints = new Vector4()
    const weights = new Vector4()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      if (mesh.isSkinnedMesh) mesh.applyBoneTransform(i, v)
      v.applyMatrix4(mesh.matrixWorld)
      out.position.push(v.x, v.y, v.z)
      out.uv.push(uv.getX(i), uv.getY(i))
      if (!mesh.isSkinnedMesh) {
        v.fromBufferAttribute(normal, i).applyNormalMatrix(new Matrix3().getNormalMatrix(mesh.matrixWorld))
        out.normal.push(v.x, v.y, v.z)
        continue
      }
      joints.fromBufferAttribute(skinIndex, i)
      weights.fromBufferAttribute(skinWeight, i)
      const skin = new Matrix4().multiplyScalar(0)
      for (let k = 0; k < 4; k++) {
        const j = joints.getComponent(k)
        const bone = new Matrix4().multiplyMatrices(mesh.skeleton.bones[j].matrixWorld, mesh.skeleton.boneInverses[j])
        bone.elements.forEach((e, n) => { skin.elements[n] += e * weights.getComponent(k) })
      }
      v.fromBufferAttribute(normal, i).applyMatrix3(new Matrix3().setFromMatrix4(skin)).normalize()
      out.normal.push(v.x, v.y, v.z)
    }
    for (const i of mesh.geometry.index.array) out.index.push(first + i)
  })
  return out
}

const chunks = []
let offset = 0
const json = {
  asset: { version: '2.0', generator: 'bake-figures', copyright: 'Kenney (www.kenney.nl), CC0 1.0' },
  extensionsUsed: ['KHR_mesh_quantization'],
  extensionsRequired: ['KHR_mesh_quantization'],
  scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [],
  materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0 } }],
  textures: [{ source: 0 }], images: [{ mimeType: 'image/png' }],
}
function view(data, extra = {}) {
  const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...extra })
  const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4)
  chunks.push(bytes, padding)
  offset += bytes.length + padding.length
  return json.bufferViews.length - 1
}
function accessor(data, componentType, type, count, extra, stride) {
  json.accessors.push({
    bufferView: view(data, { target: stride ? 34962 : 34963, ...(stride && { byteStride: stride }) }),
    componentType, type, count, ...extra,
  })
  return json.accessors.length - 1
}

const names = readdirSync(source).filter((f) => f.startsWith(`${prefix}-`) && f.endsWith('.glb')).sort()
const baked = []
for (const file of names) baked.push([file, bake(await readGlb(join(source, file)))])
/** 정수로 줄인 좌표 ±1이 나타내는 실제 길이. 노드 크기로 되돌린다. */
const RANGE = Math.ceil(baked.reduce((m, [, { position }]) => position.reduce((n, v) => Math.max(n, Math.abs(v)), m), 0))
for (const [file, { position, normal, uv, index }] of baked) {
  const count = position.length / 3
  const p = new Int16Array(count * 4)
  const n = new Int8Array(count * 4)
  const t = new Uint16Array(count * 2)
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      const value = position[i * 3 + k]
      const q = Math.round((value / RANGE) * 32767)
      p[i * 4 + k] = q
      min[k] = Math.min(min[k], q)
      max[k] = Math.max(max[k], q)
      n[i * 4 + k] = Math.round(normal[i * 3 + k] * 127)
    }
    for (let k = 0; k < 2; k++) {
      if (uv[i * 2 + k] < 0 || uv[i * 2 + k] > 1) throw new Error(`${file}: UV가 범위를 벗어남`)
      t[i * 2 + k] = Math.round(uv[i * 2 + k] * 65535)
    }
  }
  const mesh = {
    name: file.slice(prefix.length + 1, -4),
    primitives: [{
      attributes: {
        POSITION: accessor(p, 5122, 'VEC3', count, { normalized: true, min, max }, 8),
        NORMAL: accessor(n, 5120, 'VEC3', count, { normalized: true }, 4),
        TEXCOORD_0: accessor(t, 5123, 'VEC2', count, { normalized: true }, 4),
      },
      indices: accessor(new Uint16Array(index), 5123, 'SCALAR', index.length, {}),
      material: 0,
    }],
  }
  json.meshes.push(mesh)
  json.scenes[0].nodes.push(json.nodes.length)
  json.nodes.push({ name: mesh.name, mesh: json.meshes.length - 1, scale: [RANGE, RANGE, RANGE] })
  console.log(mesh.name, `정점 ${count}`, 'x/y/z', min.map((m, k) => `${((m / 32767) * RANGE).toFixed(2)}~${((max[k] / 32767) * RANGE).toFixed(2)}`).join(' '))
}
json.images[0].bufferView = view(readFileSync(join(source, 'Textures/colormap.png')))

json.buffers = [{ byteLength: offset }]
let text = Buffer.from(JSON.stringify(json))
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)])
const header = Buffer.alloc(20)
header.write('glTF', 0)
header.writeUInt32LE(2, 4)
header.writeUInt32LE(28 + text.length + offset, 8)
header.writeUInt32LE(text.length, 12)
header.write('JSON', 16)
const binHeader = Buffer.alloc(8)
binHeader.writeUInt32LE(offset, 0)
binHeader.write('BIN\0', 4)
writeFileSync(output, Buffer.concat([header, text, binHeader, ...chunks]))
console.log(`모델 ${names.length}개, ${Math.round((28 + text.length + offset) / 1024)}KB`)
