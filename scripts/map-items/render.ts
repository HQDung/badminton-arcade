// Draws the small 3D items of the city map and shows them as WebP pictures.
// Not part of the game: see README.md in this folder.
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { items } from './items'
import { setScene } from './shapes'

const canvas = document.querySelector('canvas')!
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, premultipliedAlpha: false })
const big = 768
const small = 192
const rim = 5

const loadImage = (src: string) => new Promise<HTMLImageElement>((done) => { const i = new Image(); i.onload = () => done(i); i.src = src })

async function shoot(id: string): Promise<string> {
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(0, 0, 0, 0)
  scene.ambientColor = new Color3(1, 1, 1)
  setScene(scene)
  items[id]()
  const sky = new HemisphericLight('sky', new Vector3(-.2, 1, .5), scene)
  sky.intensity = .72
  sky.groundColor = new Color3(.52, .46, .56)
  sky.specular = Color3.Black()
  const sun = new DirectionalLight('sun', new Vector3(.62, -1.05, -.62), scene)
  sun.position = new Vector3(-6, 10, 6)
  sun.intensity = .62
  const shadow = new ShadowGenerator(1024, sun)
  shadow.usePercentageCloserFiltering = true
  shadow.bias = .002
  shadow.normalBias = .02
  shadow.darkness = .35
  for (const mesh of scene.meshes as Mesh[]) { shadow.addShadowCaster(mesh); mesh.receiveShadows = true }
  for (const material of scene.materials) (material as StandardMaterial).maxSimultaneousLights = 2

  // Every item is seen from the same side, looks equally large, and stands on
  // the lower edge of its picture.
  const camera = new ArcRotateCamera('camera', Math.PI / 2 - .5, 1.12, 20, Vector3.Zero(), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  camera.minZ = .1
  camera.getViewMatrix(true)
  const view = camera.getViewMatrix()
  let [x0, x1, y0, y1] = [9, -9, 9, -9]
  for (const mesh of scene.meshes) {
    mesh.computeWorldMatrix(true)
    const points = mesh.getVerticesData('position')!
    for (let i = 0; i < points.length; i += 3) {
      const p = Vector3.TransformCoordinates(Vector3.TransformCoordinates(new Vector3(points[i], points[i + 1], points[i + 2]), mesh.getWorldMatrix()), view)
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
    }
  }
  const [w, h] = [x1 - x0, y1 - y0]
  const half = Math.max(w, h, Math.sqrt(w * h) * 1.17) / 2 * small / (small - 2 * rim - 6)
  const [cx, cy] = [(x0 + x1) / 2, y0 - half * (2 * (rim + 3) / small - 1)]
  camera.orthoLeft = cx - half; camera.orthoRight = cx + half
  camera.orthoBottom = cy - half; camera.orthoTop = cy + half
  await scene.whenReadyAsync()
  scene.render(); scene.render()
  const raw = await loadImage(canvas.toDataURL())
  scene.dispose()

  // Smaller in two steps, then a white edge so it stands clear of the map.
  const at = (size: number) => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; return { c, g } }
  const mid = at(big / 2); mid.g.drawImage(raw, 0, 0, big / 2, big / 2)
  const flat = at(small); flat.g.drawImage(mid.c, 0, 0, small, small)
  const white = at(small); white.g.drawImage(flat.c, 0, 0); white.g.globalCompositeOperation = 'source-in'; white.g.fillStyle = '#fff'; white.g.fillRect(0, 0, small, small)
  const out = at(small)
  for (let a = 0; a < 32; a++) out.g.drawImage(white.c, Math.cos(a * Math.PI / 16) * rim, Math.sin(a * Math.PI / 16) * rim)
  out.g.drawImage(flat.c, 0, 0)
  return out.c.toDataURL('image/webp', .9)
}

const pictures: Record<string, string> = {}
for (const id of Object.keys(items)) {
  pictures[id] = await shoot(id)
  const link = document.createElement('a')
  link.href = pictures[id]; link.download = `${id}.webp`; link.title = id
  link.append(Object.assign(new Image(), { src: pictures[id] }), id)
  document.body.append(link)
}
Object.assign(window, { pictures })
