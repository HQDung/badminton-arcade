// Everybody in a waiting room, standing side by side in the look they really wear. Made like characterPreview.ts, for several.
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Viewport } from '@babylonjs/core/Maths/math.viewport'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from './athlete'
import { readAppearance } from './characterAppearance'
import { renderRow, type RowFigure } from './characterPreview.hot'
import { flatWorld } from './flatTone'
import { makeGeometry } from './geometry'
import { loadTun } from './tunModel'

export type InRow = { id: string; look?: string | null; ready: boolean }
/** How far apart two of them stand, and how much of the world the picture is high. */
const apart = 1.15, high = 2.3
/** Each further row stands this far off, out of sight of the others, and has a camera of its own. In CSS pixels: how high one is, and how far below the last (houseRoom.css). */
const aside = 60, rowHigh = 208, rowDown = 208

export function mountRow(canvas: HTMLCanvasElement, places: number, rows: number, reduced: boolean) {
  if (!Engine.isSupported) throw new Error('WebGL unavailable')
  const engine = new Engine(canvas, true, { alpha: true, premultipliedAlpha: false, stencil: true }, false)
  engine.setHardwareScalingLevel(1 / Math.min(2, Math.max(1, window.devicePixelRatio || 1)))
  flatWorld()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(0, 0, 0, 0)
  // From far off with a long lens and a little from above, as the rings lie, so that whoever stands at the edge is as upright as those in the middle.
  const cameras = Array.from({ length: rows }, (_, row) => {
    const camera = new FreeCamera(`row ${row}`, new Vector3(row * aside, 4.4, -14), scene)
    camera.minZ = 1
    camera.setTarget(new Vector3(row * aside, high / 2 - 0.12, 0))
    return camera
  })
  const key = new HemisphericLight('row key', new Vector3(-0.6, 1, -0.7), scene), fill = new HemisphericLight('row fill', new Vector3(0.7, 0.3, 1), scene)
  key.diffuse = new Color3(1, 0.93, 0.83)
  key.groundColor = new Color3(0.42, 0.47, 0.68)
  key.intensity = 0.95
  fill.diffuse = new Color3(0.57, 0.75, 1)
  fill.intensity = 0.42
  const geometry = makeGeometry(scene)
  type Standing = RowFigure & { id: string; look: string | null; ready: boolean; root: TransformNode }
  const row: (Standing | null)[] = Array.from({ length: places * rows }, () => null)
  // As wide as all the seats together and a little to each side for a racket (houseRoom.css makes the canvas wider by as much).
  const fit = () => {
    engine.resize()
    const tall = canvas.clientHeight || rowHigh, seen = Math.min(rows, 1 + Math.round((tall - rowHigh) / rowDown))
    cameras.forEach((camera, row) => {
      camera.viewport = new Viewport(0, 1 - (row * rowDown + rowHigh) / tall, 1, rowHigh / tall)
      camera.fov = 2 * Math.atan(Math.max(high, (apart * places + 0.25) / engine.getAspectRatio(camera)) / 2 / 14)
    })
    scene.activeCameras = cameras.slice(0, seen)
  }
  fit()
  const resize = new ResizeObserver(fit)
  resize.observe(canvas)
  engine.runRenderLoop(() => renderRow(scene, row, reduced, engine.getDeltaTime() / 1000))
  return {
    show(people: readonly InRow[]) {
      for (let i = 0; i < row.length; i++) {
        const one = people[i], was = row[i]
        if (was && was.id !== one?.id) {
          was.root.dispose()
          row[i] = null
        }
        if (!one) continue
        const look = one.look ?? null
        let now = row[i]
        if (!now) {
          const root = new TransformNode(`row ${i}`, scene), athlete = makeAthlete(scene, geometry, root, true)
          // Seen from the front the first seat is on the left.
          root.position.set(((places - 1) / 2 - i % places) * apart + Math.floor(i / places) * aside, 0, -athlete.baseZ)
          now = row[i] = { id: one.id, look: null, ready: one.ready, root, athlete, cheer: 1 }
          athlete.setAppearance(readAppearance(null))
          void loadTun(scene, athlete, () => athlete.walk(0, false)).catch(() => {})
        }
        if (now.look !== look) now.athlete.setAppearance(readAppearance(now.look = look))
        if (one.ready && !now.ready) now.cheer = 0
        now.ready = one.ready
        now.athlete.walk(0, false)
      }
    },
    dispose() {
      resize.disconnect()
      engine.stopRenderLoop()
      engine.dispose()
    },
  }
}
