import { verifyGoku } from './verify-goku.mjs'
import { verifyHarry } from './verify-harry.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Ray } from '@babylonjs/core/Culling/ray.js'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js'

const repoAssets = fileURLToPath(new URL('../src/assets/', import.meta.url))
const assets = process.argv[2] ?? repoAssets
const reference = process.argv[3]
const previousModels = ['court/umpire-chair', 'club/juice-stand']
const models = [...previousModels, 'court/shuttle', 'court/zinnia-racket', 'club/zinnia-sling', 'court/amber-shuttle', 'fishing/lagoon', 'fishing/voyage', 'fishing/gear']
models.push('skyline/harbor')
for (const name of ['card', 'deflector', 'crystal', 'wand', 'rabbit', 'quoit', 'lock', 'ball', 'shoe', 'chicken', 'plate', 'unicycle', 'chair', 'pole', 'balloon', 'stick', 'spinner', 'tophat', 'rose', 'scarf', 'trapeze', 'seesaw', 'armchair', 'cabinet', 'motorbike', 'hoop', 'rollball', 'torch', 'finery', 'pillow', 'dartwheel', 'plunger', 'cannon', 'jumpcloth', 'seaband', 'crown', 'barbell', 'dove', 'raven', 'mirror', 'pie']) models.push('circus/' + name)
for (const name of ['bird', 'ring']) models.push('flappy-bird/' + name)
models.push('race/kart-items')
models.push('race/kart-racers')
models.push('concert/singer')
models.push('concert/stage')
for (const name of ['phong', 'dinh', 'nhai', 'luoi', 'chui', 'den', 'do', 'chuong', 'giay', 'non', 'gieng', 'domdom', 'trang', 'bong', 'em', 'nhang', 'thay', 'ruoc']) models.push('cemetery/' + name)
for (const name of 'buggy canhcut casau cay cuu dadieu denui gaunau gautrang gautruc goods hama heovoi ho honghac huou jeep khi lacda nai sutu tegiac trau vang voi volt'.split(' ')) models.push('safari/' + name)
for (const name of 'duaHau ot sauRieng chuoi chomChom sen zombie zombie-toc gate key'.split(' ')) models.push('door/' + name)
for (const name of 'exterior lobby floor-1 floor-2 floor-3 xi-dach holdem tien-len bowling pool darts chess xiangqi dominoes carrom air-hockey'.split(' ')) models.push('casilo/' + name)
const engine = new NullEngine()

function near(actual, expected, label, tolerance = 0.00001) {
  assert.equal(actual.length, expected.length, label)
  actual.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) <= tolerance,
    `${label}[${i}]: ${value} != ${expected[i]}`))
}

async function inspect(path, spec, name) {
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  try {
    const bytes = await readFile(path)
    const asset = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: '.glb' })
    asset.addAllToScene()
    assert.equal(asset.textures.length, 0)
    const origin = Vector3.FromArray(spec.sceneOrigin)
    const anchor = new TransformNode('model origin', scene)
    anchor.position.copyFrom(origin)
    for (const root of asset.rootNodes) root.parent = anchor

    const meshes = asset.meshes.filter(mesh => mesh.getTotalVertices())
    const minimum = new Vector3(Infinity, Infinity, Infinity)
    const maximum = new Vector3(-Infinity, -Infinity, -Infinity)
    const geometry = new Map()
    let triangles = 0
    for (const mesh of meshes) {
      const material = mesh.material
      assert.ok(material)
      const specMaterial = spec.materials.find(({ name }) => name === material.name)
      assert.ok(specMaterial, `Unexpected material: ${material.name}`)
      near(material.albedoColor.asArray(), specMaterial.color, material.name)
      near([material.metallic, material.roughness, material.alpha],
        [specMaterial.metallic, specMaterial.roughness, 1], material.name)

      const positions = mesh.getVerticesData('position')
      const normals = mesh.getVerticesData('normal')
      assert.equal(positions.length, normals.length)
      assert.ok(positions.every(Number.isFinite))
      // A glTF primitive without an index list draws its corners in order, three to a triangle.
      const listed = mesh.getIndices()
      const indices = listed?.length ? listed : Array.from({ length: positions.length / 3 }, (_, corner) => corner)
      assert.equal(indices.length % 3, 0)
      triangles += indices.length / 3
      for (let i = 0; i < normals.length; i += 3) {
        near([Math.hypot(normals[i], normals[i + 1], normals[i + 2])], [1], 'normal length')
      }
      mesh.computeWorldMatrix(true)
      const { minimumWorld, maximumWorld } = mesh.getBoundingInfo().boundingBox
      minimum.minimizeInPlace(minimumWorld)
      maximum.maximizeInPlace(maximumWorld)
      const corners = geometry.get(material.name) ?? []
      for (const index of indices) {
        assert.ok(index * 3 + 2 < positions.length)
        for (const values of [positions, normals]) {
          for (let axis = 0; axis < 3; axis++) corners.push(values[index * 3 + axis] || 0)
        }
      }
      geometry.set(material.name, corners)
    }
    assert.equal(triangles, spec.triangles)
    assert.equal(geometry.size, spec.materials.length)
    near(minimum.subtract(origin).asArray(), spec.bounds.min, 'minimum')
    near(maximum.subtract(origin).asArray(), spec.bounds.max, 'maximum')

    const probes = spec.surfaceProbes ?? [{
      anchor: spec.anchors.seatTop ? 'seatTop' : 'counterTop',
      direction: [0, -1, 0], distance: 0.06,
    }]
    for (const { anchor, direction, distance, material } of probes) {
      const surface = Vector3.FromArray(spec.anchors[anchor]).add(origin)
      const cast = Vector3.FromArray(direction)
      const ray = new Ray(surface.subtract(cast.scale(distance)), cast, distance + 0.04)
      const hit = scene.pickWithRay(ray, mesh => meshes.includes(mesh))
      assert.ok(hit.hit, `Missing surface for ${name}/${anchor}`)
      near(hit.pickedPoint.asArray(), surface.asArray(), anchor)
      assert.ok(Vector3.Dot(hit.getNormal(true), cast) <= -0.9, `${anchor} must face the ray`)
      if (material) assert.equal(hit.pickedMesh.material.name, material)
    }

    for (const name of spec.nodeAnchors ?? []) {
      const node = asset.transformNodes.find(item => item.name === name)
      assert.ok(node, `Missing ${name} node`)
      node.computeWorldMatrix(true)
      near(node.getAbsolutePosition().asArray(), spec.anchors[name].map((value, i) => value + spec.sceneOrigin[i]), name)
    }
    const axes = anchor.getWorldMatrix()
    const points = Object.fromEntries(Object.entries(spec.anchors).map(([key, point]) => {
      const world = Vector3.TransformCoordinates(Vector3.FromArray(point), axes)
      near(world.asArray(), point.map((value, i) => value + spec.sceneOrigin[i]), key)
      return [key, world.asArray().map(value => Number(value.toFixed(5)))]
    }))
    return { geometry, bytes: bytes.length, triangles, points }
  } finally {
    scene.dispose()
  }
}


async function inspectConcert(path, spec, name) {
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  try {
    const bytes = await readFile(path)
    const forma = await readFile(join(repoAssets, name.replace(/\/[^/]+$/, ''), spec.forma))
    const digest = value => createHash('sha256').update(value).digest('hex')
    assert.equal(bytes.length, spec.glbBytes, `${name} GLB bytes`)
    assert.equal(forma.length, spec.formaBytes, `${name} Forma bytes`)
    assert.equal(digest(bytes), spec.glbSha256, `${name} GLB SHA-256`)
    assert.equal(digest(forma), spec.formaSha256, `${name} Forma SHA-256`)
    const jsonLength = bytes.readUInt32LE(12)
    const raw = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength))
    assert.equal(raw.materials, undefined, `${name} raw materials`)
    assert.equal(raw.textures, undefined, `${name} raw textures`)
    for (const mesh of raw.meshes) {
      for (const primitive of mesh.primitives) assert.ok(primitive.attributes.COLOR_0 !== undefined, `${name} vertex colours`)
    }
    const asset = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: '.glb' })
    asset.addAllToScene()
    assert.equal(asset.textures.length, 0, `${name} textures`)
    const meshes = asset.meshes.filter(mesh => mesh.getTotalVertices())
    const names = meshes.map(mesh => mesh.name).sort()
    assert.deepEqual(names, [...spec.nodeNames].sort(), `${name} nodes`)
    let triangles = 0
    for (const mesh of meshes) {
      const indices = mesh.getIndices()
      assert.ok(indices, `${name}/${mesh.name} indices`)
      assert.equal(indices.length % 3, 0, `${name}/${mesh.name} triangles`)
      triangles += indices.length / 3
    }
    assert.equal(triangles, spec.triangles, `${name} triangle count`)
    const { min, max } = asset.rootNodes[0].getHierarchyBoundingVectors(true)
    near(min.asArray(), spec.bounds.min, `${name} minimum`)
    near(max.asArray(), spec.bounds.max, `${name} maximum`)
    return { bytes: bytes.length, triangles }
  } finally {
    scene.dispose()
  }
}

async function inspectConcertCrowd() {
  const directory = join(assets, 'concert')
  const spec = JSON.parse(await readFile(join(repoAssets, 'concert/crowd-props.json'), 'utf8'))
  const props = [
    ...spec.banner.files.map(file => ({ file, nodes: spec.banner.faceNodes, triangles: spec.banner.triangles })),
    spec.phone,
  ]
  for (const { file, nodes, triangles } of props) {
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    try {
      const source = await readFile(join(repoAssets, 'concert/forma', file.replace('.glb', '.forma')), 'utf8')
      assert.ok(source.includes('extrude2d('), file)
      const strict = await LoadAssetContainerAsync(await readFile(join(directory, file)), scene, { pluginExtension: '.glb' })
      assert.ok(strict.meshes.some(mesh => mesh.getTotalVertices() > 0), file)
      strict.dispose()
      const smooth = await LoadAssetContainerAsync(await readFile(join(directory, 'soft', file)), scene, { pluginExtension: '.glb' })
      const meshes = smooth.meshes.filter(mesh => mesh.getTotalVertices())
      assert.deepEqual(meshes.map(mesh => mesh.name).sort(), [...nodes].sort(), file)
      let count = 0
      for (const mesh of meshes) {
        assert.ok(mesh.getVerticesData('uv')?.length, mesh.name)
        assert.ok(mesh.getVerticesData('normal')?.length, mesh.name)
        count += mesh.getTotalIndices() / 3
      }
      assert.equal(count, triangles, file)
      smooth.dispose()
      console.log('concert/' + file, count, 'triangles with normals and UVs')
    } finally {
      scene.dispose()
    }
  }
}

async function inspectSoftKitModels() {
  const readSoft = async (file) => {
    const bytes = await readFile(join(repoAssets, file))
    assert.equal(bytes.toString('utf8', 0, 4), 'glTF', `${file} magic`)
    const jsonLength = bytes.readUInt32LE(12)
    const doc = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength)), bin = bytes.subarray(28 + jsonLength)
    const points = []
    for (const mesh of doc.meshes ?? []) for (const primitive of mesh.primitives) {
      const material = doc.materials[primitive.material].name, accessor = doc.accessors[primitive.attributes.POSITION], view = doc.bufferViews[accessor.bufferView]
      const offset = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0), stride = view.byteStride ?? 12
      for (let i = 0; i < accessor.count; i++) points.push({
        material, x: bin.readFloatLE(offset + i * stride), y: bin.readFloatLE(offset + i * stride + 4), z: bin.readFloatLE(offset + i * stride + 8),
      })
    }
    return { bytes: bytes.length, doc, points }
  }
  const pbr = (material) => material.pbrMetallicRoughness

  const ship = await readSoft('club/soft/wooden-court-ship.glb')
  assert.equal(ship.doc.asset.generator, 'scripts/soft/kit.mjs', 'ship generator')
  const shipMaterials = new Map(ship.doc.materials.map((material) => [material.name, material]))
  for (const [name, color, roughness] of [['sail', [0.78, 0.54, 0.34], 0.9], ['sail_shade', [0.46, 0.28, 0.16], 0.9], ['mast', [0.25, 0.105, 0.045], 0.86]]) {
    const material = shipMaterials.get(name)
    assert.ok(material, `ship missing material ${name}`)
    near(pbr(material).baseColorFactor.slice(0, 3), color, `ship ${name} colour`)
    assert.ok(Math.abs(pbr(material).roughnessFactor - roughness) < 1e-6, `ship ${name} roughness`)
  }
  const mast = ship.points.filter(({ material, x, z }) => material === 'mast' && Math.abs(x) <= 0.4 && z >= 10.2 && z <= 11.2)
  assert.ok(mast.length > 20, 'ship forward mast exists')
  assert.ok(Math.max(...mast.map(({ y }) => y)) > 6.2, 'ship forward mast height')
  assert.ok(Math.min(...mast.map(({ y }) => y)) < 0, 'ship forward mast foot')
  const sails = ship.points.filter(({ material }) => material === 'sail')
  assert.ok(sails.some(({ y, z }) => z > 10.8 && y > 1.8 && y < 5), 'ship forward sail exists')
  assert.ok(sails.some(({ y, z }) => z < -10 && y > 3.6 && y < 8.8), 'ship aft sail exists')
  const shipForma = await readFile(join(repoAssets, 'club/forma/wooden-court-ship.forma'), 'utf8')
  assert.match(shipForma, /mat\("sail",\s*color=\(0\.78,\s*0\.54,\s*0\.34\)/, 'ship Forma sail colour')
  assert.match(shipForma, /mat\("mast",\s*color=\(0\.25,\s*0\.105,\s*0\.045\)/, 'ship Forma mast colour')
  assert.ok(shipForma.includes('4.400,9.900') && shipForma.includes('0.000,-10.700'), 'ship Forma masts')
  console.log('club/soft/wooden-court-ship', ship.bytes, 'bytes; forward mast, sails, colours and Forma source match')

  const post = await readSoft('court/soft/gear-post.glb')
  assert.equal(post.doc.asset.generator, 'scripts/soft/kit.mjs', 'gear-post generator')
  assert.equal(post.doc.materials.length, 1, 'gear-post material count')
  assert.equal(post.doc.materials[0].name, 'square powder coat', 'gear-post material')
  near(pbr(post.doc.materials[0]).baseColorFactor.slice(0, 3), [0.68, 0.76, 0.71], 'gear-post colour')
  assert.ok(Math.abs(pbr(post.doc.materials[0]).roughnessFactor - 0.87) < 1e-6, 'gear-post roughness')
  const xs = post.points.map(({ x }) => x), ys = post.points.map(({ y }) => y), zs = post.points.map(({ z }) => z)
  assert.ok(Math.max(...xs) > 0.176 && Math.max(...xs) < 0.18 && Math.min(...xs) > -0.18 && Math.min(...xs) < -0.176, 'gear-post section')
  assert.ok(Math.max(...zs) > 0.176 && Math.max(...zs) < 0.18 && Math.min(...ys) > -0.001 && Math.max(...ys) > 1.549 && Math.max(...ys) < 1.551, 'gear-post bounds')
  const gearForma = await readFile(join(repoAssets, 'court/architecture/forma/gear-post.forma'), 'utf8')
  assert.match(gearForma, /\(0\.172,0\)/, 'gear-post Forma base')
  assert.match(gearForma, /\(0\.178,0\.018\)/, 'gear-post Forma profile')
  assert.match(gearForma, /color=\(0\.68,\s*0\.76,\s*0\.71\),\s*metallic=0,\s*roughness=0\.87\)/, 'gear-post Forma colour')
  console.log('court/soft/gear-post', post.bytes, 'bytes; steel profile, colour and Forma source match')
}

try {
  await verifyGoku(assets)
  await verifyHarry(assets)
  await inspectConcertCrowd()
  await inspectSoftKitModels()
  for (const name of models) {
    const spec = JSON.parse(await readFile(join(repoAssets, name + '.json'), 'utf8'))
    if (name.startsWith('concert/')) {
      const result = await inspectConcert(join(assets, name + '.glb'), spec, name)
      console.log(name, result.bytes, 'bytes;', result.triangles, 'triangles;', spec.nodeNames.length, 'nodes')
      continue
    }
    if (name === 'fishing/lagoon') {
      const rigBytes = await readFile(join(repoAssets, 'fishing/lagoon.rig.json'))
      const rig = JSON.parse(rigBytes)
      const digest = bytes => createHash('sha256').update(bytes).digest('hex')
      assert.equal(digest(await readFile(join(assets, name + '.glb'))), rig.glbSha256)
      assert.equal(digest(await readFile(join(repoAssets, 'fishing/forma/lagoon.forma'))), rig.formaSha256)
      assert.equal(digest(rigBytes), spec.rigSha256)
      assert.equal(spec.glbSha256, rig.glbSha256)
      assert.equal(spec.formaSha256, rig.formaSha256)
    }
    const result = await inspect(join(assets, name + '.glb'), spec, name)
    if (reference && previousModels.includes(name)) {
      const old = await inspect(join(reference, name + '.glb'), spec, name)
      assert.deepEqual(result.geometry, old.geometry, `${name} triangle positions/normals by material`)
    }
    console.log(name, result.bytes, 'bytes;', result.triangles, 'triangles;', result.points)
  }
} finally {
  engine.dispose()
}
