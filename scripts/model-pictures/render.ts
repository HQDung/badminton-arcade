// Takes the pictures of the safari's animals, cars and goods, and of the cemetery's ghosts, from the game's own models.
// Not part of the game: see README.md in this folder.
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { ghostGroups, ghostModels, ghostSpread } from '../../src/games/cemetery/rendering/cemeteryGhostParts'
import { ghostIds, type GhostId } from '../../src/games/cemetery/gameplay/cemeteryGhosts'
import { cemeteryModelUrls } from '../../src/games/cemetery/rendering/cemeteryModels'
import { spiritGroups, spiritModels } from '../../src/games/cemetery/rendering/cemeterySpiritParts'
import { spiritIds, type SpiritId } from '../../src/games/cemetery/gameplay/cemeterySpirits'
import { flatWorld } from '../../src/flatTone'
import { makeGeometry } from '../../src/geometry'
import { move, spun } from '../../src/itemShapes'
import { personPieces } from '../../src/peopleShapes'
import { animalIds, carIds, cars, wheelRadius, type AnimalId, type CarId } from '../../src/safariKinds'
import { groupShapes, safariModelUrls } from '../../src/safariModels'
import { groupsOf } from '../../src/safariParts'
import { wheelPieces } from '../../src/safariShapes'
import { bendTrunk, trunkLinks, writeFan, writeTrunk } from '../../src/safariSpray.hot'

const canvas = document.querySelector('canvas')!
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, premultipliedAlpha: false })
const goods = ['fruit', 'fish', 'air', 'zebra', 'shoes'] as const
type Shown = AnimalId | CarId | typeof goods[number] | 'foot' | GhostId | SpiritId
// Parts that only show once a trick is under way.
const hidden = ['disguise', 'tongue', 'mouth', 'mouthtop']
flatWorld()

async function shoot(id: Shown, width: number, height: number): Promise<string> {
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(0, 0, 0, 0)
  new HemisphericLight('sky', new Vector3(0, 1, 0), scene)
  const geometry = makeGeometry(scene), paint = geometry.paint('picture', '#ffffff')
  const load = (name: keyof typeof safariModelUrls) => LoadAssetContainerAsync(safariModelUrls[name], scene, { pluginExtension: '.glb' })
  const lay = (shape: { positions: number[]; normals: number[]; colors: number[]; indices: number[] }) => {
    const mesh = geometry.shaped('part', 0, 0, 0, { ...shape, uvs: [] }, paint)
    mesh.setVerticesData('color', shape.colors)
    return mesh
  }
  let turn = 0.72, tilt = 1.2
  const spirit = (spiritIds as readonly string[]).includes(id), ghost = (ghostIds as readonly string[]).includes(id)
  if (spirit || ghost) {
    const asset = await LoadAssetContainerAsync(cemeteryModelUrls[id as GhostId], scene, { pluginExtension: '.glb' })
    asset.addAllToScene()
    const groups: readonly string[] = spirit ? spiritGroups : ghostGroups, colors: Readonly<Record<string, string>> = spirit ? spiritModels[id as SpiritId].colors : ghostModels[id as GhostId].colors
    for (const mesh of asset.meshes) {
      const [group, colour] = mesh.material?.name.split(' ') ?? []
      if (!group) continue
      mesh.position.x = -groups.indexOf(group) * ghostSpread
      mesh.setEnabled(!hidden.includes(group))
      mesh.material = geometry.paint(`${id} ${colour}`, colors[colour], ['eye', 'glow', 'faint', 'ember', 'lamp'].includes(colour) ? 1 : 0.2)
    }
    // The lantern walk is a file only from the side.
    turn = id === 'ruoc' ? 0.8 : id === 'gieng' ? 0.6 : 0.3
    tilt = 1.42
  } else if ((goods as readonly string[]).includes(id)) {
    lay(groupShapes(await load('goods'), goods)[goods.indexOf(id as 'fruit')])
  } else if (id === 'foot') {
    // The ranger who walks: a straw hat, a tan shirt, shorts and boots.
    geometry.item('ranger', [...personPieces({ shirt: '#c8875a', pants: '#7a4a35', skin: '#eab896', shoes: '#5b3a2a' }),
      spun('#e2b96f', [[0.13, 1.56], [0.31, 1.545], [0.34, 1.565], [0.31, 1.575], [0.205, 1.59], [0.195, 1.7], [0.15, 1.765], [0, 1.785]], 0, 0, 0, 28),
      spun('#a4472f', [[0.2, 1.592], [0.212, 1.6], [0.208, 1.64], [0.196, 1.645]], 0, 0, 0, 28)], 0, 0, 0, paint)
    turn = 0.5
  } else if ((carIds as readonly string[]).includes(id)) {
    lay(groupShapes(await load(id as CarId), ['body'])[0])
    const { wheels: [front, frontZ, back, backZ], track } = cars[id as CarId]
    for (const [size, z] of [[front, frontZ], [back, backZ]]) for (const side of [-1, 1]) {
      geometry.item('wheel', move(wheelPieces(wheelRadius), 0, 0, 0, 0, size), side * track, wheelRadius * size, z, paint)
    }
  } else {
    const groups = groupsOf(id as AnimalId)
    groupShapes(await load(id as AnimalId), groups).forEach((shape, i) => {
      if (groups[i] === 'trunk' || (groups[i] as string) === 'fan') {
        const links = groups[i] === 'trunk' ? trunkLinks : 1, at = new Float32Array(16 * links)
        if (links > 1) { bendTrunk(0, 0, 0, 0, 1, 0.12, 0); writeTrunk(at, 0, 0, 1) } else writeFan(at, 0, 0, 0, 0, 0, 1, 1)
        for (let k = 0; k < links; k++) lay({ ...shape, positions: [...shape.positions], normals: [...shape.normals] }).bakeTransformIntoVertices(Matrix.FromArray(at, k * 16))
      } else lay(shape)
    })
  }
  const camera = new ArcRotateCamera('eye', Math.PI / 2 + turn, tilt, 40, Vector3.Zero(), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  camera.minZ = 0.1
  const view = camera.getViewMatrix(true), low = new Vector3(99, 99, 99), high = new Vector3(-99, -99, -99)
  for (const mesh of scene.meshes) {
    if (!mesh.isEnabled()) continue
    const matrix = mesh.computeWorldMatrix(true).multiply(view), points = mesh.getVerticesData('position')
    for (let i = 0; points && i < points.length; i += 3) {
      const p = Vector3.TransformCoordinates(new Vector3(points[i], points[i + 1], points[i + 2]), matrix)
      low.minimizeInPlace(p); high.maximizeInPlace(p)
    }
  }
  const half = Math.max((high.x - low.x) / 2, (high.y - low.y) / 2 * width / height) * 1.05
  const [x, y] = [(low.x + high.x) / 2, (low.y + high.y) / 2]
  engine.setSize(width * 3, height * 3)
  camera.orthoLeft = x - half; camera.orthoRight = x + half
  camera.orthoBottom = y - half * height / width; camera.orthoTop = y + half * height / width
  await scene.whenReadyAsync()
  scene.render(); scene.render()
  const big = new Image()
  await new Promise((done) => { big.onload = done; big.src = canvas.toDataURL('image/png') })
  scene.dispose()
  const out = document.createElement('canvas')
  out.width = width; out.height = height
  const ink = out.getContext('2d')!
  ink.imageSmoothingQuality = 'high'
  ink.drawImage(big, 0, 0, width, height)
  return out.toDataURL('image/webp', 0.86)
}

const wanted: [Shown, string, number, number][] = [
  ...(['foot', ...carIds, ...goods] as Shown[]).map((id): [Shown, string, number, number] => [id, 'shop', 288, 180]),
  ...animalIds.map((id): [Shown, string, number, number] => [id, 'album', 160, 160]),
  ...[...ghostIds, ...spiritIds].map((id): [Shown, string, number, number] => [id, 'book', 160, 160]),
]
const only = new URLSearchParams(location.search).get('only')?.split(',')
for (const [id, folder, width, height] of wanted) {
  if (only && !only.includes(id)) continue
  const link = document.createElement('a'), image = document.createElement('img')
  image.src = await shoot(id, width, height)
  link.href = image.src
  link.download = `${id}.webp`
  link.dataset.folder = folder
  link.append(image, `${folder}/${id}`)
  document.body.append(link)
}
document.body.dataset.done = 'yes'
