// The models of the safari's animals, cars and goods. An animal is not drawn until its GLB
// arrives; if one is missing, slow or broken its block stand-in shows instead.
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization'
import { animalIds, animalKinds, carIds, type AnimalId, type CarId } from './safariKinds'
import { habitatIds } from './safariLand'
import { groupsOf, jeepPaint, modelSpread, parkedJeepPaint, type Shape } from './safariParts'
import type { SafariStage } from './safariStage'

export const safariModelNames = [...animalIds, ...carIds, 'goods'] as const
export type SafariModel = typeof safariModelNames[number]

// Written out per file so the bundler can see every asset.
export const safariModelUrls: Record<SafariModel, string> = {
  baotuyet: new URL('./assets/safari/soft/baotuyet.glb', import.meta.url).href,
  buggy: new URL('./assets/safari/soft/buggy.glb', import.meta.url).href,
  canhcut: new URL('./assets/safari/soft/canhcut.glb', import.meta.url).href,
  casau: new URL('./assets/safari/soft/casau.glb', import.meta.url).href,
  cay: new URL('./assets/safari/soft/cay.glb', import.meta.url).href,
  chuottui: new URL('./assets/safari/soft/chuottui.glb', import.meta.url).href,
  cong: new URL('./assets/safari/soft/cong.glb', import.meta.url).href,
  cuu: new URL('./assets/safari/soft/cuu.glb', import.meta.url).href,
  dadieu: new URL('./assets/safari/soft/dadieu.glb', import.meta.url).href,
  denui: new URL('./assets/safari/soft/denui.glb', import.meta.url).href,
  gaudo: new URL('./assets/safari/soft/gaudo.glb', import.meta.url).href,
  gaunau: new URL('./assets/safari/soft/gaunau.glb', import.meta.url).href,
  gautrang: new URL('./assets/safari/soft/gautrang.glb', import.meta.url).href,
  gautruc: new URL('./assets/safari/soft/gautruc.glb', import.meta.url).href,
  goods: new URL('./assets/safari/soft/goods.glb', import.meta.url).href,
  haicau: new URL('./assets/safari/soft/haicau.glb', import.meta.url).href,
  hama: new URL('./assets/safari/soft/hama.glb', import.meta.url).href,
  heovoi: new URL('./assets/safari/soft/heovoi.glb', import.meta.url).href,
  ho: new URL('./assets/safari/soft/ho.glb', import.meta.url).href,
  honghac: new URL('./assets/safari/soft/honghac.glb', import.meta.url).href,
  hotrang: new URL('./assets/safari/soft/hotrang.glb', import.meta.url).href,
  huou: new URL('./assets/safari/soft/huou.glb', import.meta.url).href,
  jeep: new URL('./assets/safari/soft/jeep.glb', import.meta.url).href,
  khi: new URL('./assets/safari/soft/khi.glb', import.meta.url).href,
  lacda: new URL('./assets/safari/soft/lacda.glb', import.meta.url).href,
  nai: new URL('./assets/safari/soft/nai.glb', import.meta.url).href,
  okapi: new URL('./assets/safari/soft/okapi.glb', import.meta.url).href,
  rongdat: new URL('./assets/safari/soft/rongdat.glb', import.meta.url).href,
  ruabien: new URL('./assets/safari/soft/ruabien.glb', import.meta.url).href,
  ruadat: new URL('./assets/safari/soft/ruadat.glb', import.meta.url).href,
  saola: new URL('./assets/safari/soft/saola.glb', import.meta.url).href,
  sutu: new URL('./assets/safari/soft/sutu.glb', import.meta.url).href,
  tegiac: new URL('./assets/safari/soft/tegiac.glb', import.meta.url).href,
  tete: new URL('./assets/safari/soft/tete.glb', import.meta.url).href,
  trau: new URL('./assets/safari/soft/trau.glb', import.meta.url).href,
  vang: new URL('./assets/safari/soft/vang.glb', import.meta.url).href,
  voi: new URL('./assets/safari/soft/voi.glb', import.meta.url).href,
  volt: new URL('./assets/safari/soft/volt.glb', import.meta.url).href,
  vooc: new URL('./assets/safari/soft/vooc.glb', import.meta.url).href,
}

// The model's surfaces by group, each moved back to its own origin. Colours go into
// the corners, so a whole herd is drawn with one material.
export function groupShapes(asset: AssetContainer, groups: readonly string[], recolor: (hex: string) => string = (hex) => hex): Shape[] {
  const shapes = groups.map((): Shape => ({ positions: [], normals: [], colors: [], indices: [] }))
  const point = new Vector3()
  for (const mesh of asset.meshes) {
    const positions = mesh.getVerticesData('position')
    const normals = mesh.getVerticesData('normal')
    const indices = mesh.getIndices()
    if (!positions || !normals || !indices || !mesh.material) continue
    const [group, hex] = mesh.material.name.split(' ')
    const place = groups.indexOf(group)
    if (place < 0) throw new Error(`Unknown part ${mesh.material.name}`)
    const shape = shapes[place]
    const world = mesh.computeWorldMatrix(true)
    const { r, g, b } = (mesh.material as PBRMaterial).albedoColor
    const other = recolor(hex)
    const tint = other === hex ? [r, g, b] : [1, 3, 5].map((i) => parseInt(other.slice(i, i + 2), 16) / 255)
    // Every surface lists all corners of the model; only its own are taken along.
    const kept = new Map<number, number>()
    const corner = (from: number) => {
      const known = kept.get(from)
      if (known !== undefined) return known
      const made = shape.positions.length / 3
      kept.set(from, made)
      const i = from * 3
      Vector3.TransformCoordinatesFromFloatsToRef(positions[i], positions[i + 1], positions[i + 2], world, point)
      shape.positions.push(point.x - place * modelSpread, point.y, point.z)
      Vector3.TransformNormalFromFloatsToRef(normals[i], normals[i + 1], normals[i + 2], world, point)
      shape.normals.push(point.x, point.y, point.z)
      shape.colors.push(tint[0], tint[1], tint[2], 1)
      return made
    }
    // glTF winds its faces the other way round from the blocks.
    for (let i = 0; i < indices.length; i += 3) shape.indices.push(corner(indices[i]), corner(indices[i + 2]), corner(indices[i + 1]))
  }
  return shapes
}

const asked = new Set<string>()
// Only fills the browser's cache; a failure is met again by the load itself.
function fetchAhead(url: string) {
  if (asked.has(url) || !url.startsWith('http')) return
  asked.add(url)
  void fetch(url).then((response) => response.arrayBuffer()).catch(() => { asked.delete(url) })
}

async function load(scene: Scene, name: SafariModel): Promise<AssetContainer | null> {
  try {
    const asset = await LoadAssetContainerAsync(safariModelUrls[name], scene, { pluginExtension: '.glb' })
    if (!scene.isDisposed) return asset
    asset.dispose()
  } catch { /* The blocks stay. */ }
  return null
}

// How long one file may take before the animals still waiting show as blocks.
const patienceMs = 15_000

// One after another, the first habitat's animals first, so the walk stays smooth.
export async function dressSafari(scene: Scene, stage: Pick<SafariStage, 'awaitModels' | 'showAnimal' | 'dressAnimal' | 'dressCar' | 'dressGood'>) {
  stage.awaitModels()
  const dressed = new Set<AnimalId>()
  const giveUp = () => { if (!scene.isDisposed) for (const id of animalIds) if (!dressed.has(id)) stage.showAnimal(id) }
  const order = [...animalIds].sort((a, b) => habitatIds.indexOf(animalKinds[a].home) - habitatIds.indexOf(animalKinds[b].home))
  const queue = [...carIds, ...order, 'goods'] as SafariModel[]
  for (const [index, name] of queue.entries()) {
    // The next few come over the network meanwhile; they are still unpacked one by one.
    for (const next of queue.slice(index + 1, index + 4)) fetchAhead(safariModelUrls[next])
    const slow = setTimeout(giveUp, patienceMs)
    const asset = await load(scene, name)
    clearTimeout(slow)
    if (scene.isDisposed) return
    const animal = (animalIds as readonly string[]).includes(name) ? name as AnimalId : undefined
    if (!asset) { if (animal) stage.showAnimal(animal); continue }
    try {
      if (name === 'goods') {
        const goods = ['fruit', 'fish', 'air', 'zebra', 'shoes']
        const shapes = groupShapes(asset, goods)
        for (const id of ['fruit', 'fish', 'zebra'] as const) stage.dressGood(id, shapes[goods.indexOf(id)])
      } else if ((carIds as readonly string[]).includes(name)) {
        stage.dressCar(name as CarId, groupShapes(asset, ['body'])[0])
        if (name === 'jeep') stage.dressCar('parked', groupShapes(asset, ['body'], (hex) => hex === jeepPaint ? parkedJeepPaint : hex)[0])
      } else if (animal) { stage.dressAnimal(animal, groupShapes(asset, groupsOf(animal))); dressed.add(animal) }
    } catch (error) {
      if (animal) stage.showAnimal(animal)
      console.warn(`Safari model ${name} unusable.`, error)
    } finally {
      asset.dispose()
    }
  }
}
