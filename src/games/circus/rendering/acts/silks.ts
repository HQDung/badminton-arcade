import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { count } from '../../../../circusShapes'
import { bar } from '../../../../itemShapes'
import type { Piece } from '../../../../peopleShapes'
import type { Ring } from '../../../../roundShapes'
import type { Show } from '../../gameplay/show'
import { onWay, wayPoints, type Silks } from '../../gameplay/silks'
import { corners, drawSilks, half, knots, middle, type Band, type SilksScene, type Way } from './silks.hot'
import { actRoot, dressed, type ActView, type Backstage } from './view'

const pink = '#e4688c', green = '#2f9c95'
/** Whoever was too slow: wound up in silk from the feet to the shoulders, and only the head looks out. */
function cocoonPieces(): Piece[] {
  const wide = (t: number) => 0.13 + 0.25 * Math.sin(Math.min(1, t * 0.86 + 0.14) * Math.PI) ** 0.8
  const body: Ring[] = Array.from({ length: 12 }, (_, i): Ring => { const t = i / 11; return [0, -0.05 + t * 1.68, 0, wide(t), wide(t) * 0.94] })
  return [
    bar(pink, body, { sides: 32, ends: 0.5 }),
    // The other silk goes round it, five times.
    ...count(1, () => [bar(green, Array.from({ length: 90 }, (_, i): Ring => { const t = 0.05 + i / 89 * 0.88, a = t * Math.PI * 2 * 5; return [Math.cos(a) * wide(t) * 0.99, -0.05 + t * 1.68, Math.sin(a) * wide(t) * 0.93, 0.04] }), { sides: 8, smooth: 1 })]),
  ]
}

export async function makeSilks(back: Backstage): Promise<ActView> {
  const { stage, white } = back, who = await dressed(back, 'silks'), root = actRoot(stage), { scene, geometry } = stage
  who.root.parent = root
  const cloth = geometry.paint('silk', '#ffffff')
  cloth.backFaceCulling = false
  /** Two triangles for each field of a strip that is `across` corners wide. */
  const strip = (long: number, across: number) => Array.from({ length: long - 1 }, (_, i) => Array.from({ length: across - 1 }, (_, k) => { const a = i * across + k, b = a + across; return [a, b, a + 1, a + 1, b, b + 1] }).flat()).flat()
  const bands = ([1, -1] as const).map((side): Band => {
    const mesh = new Mesh('silk', scene), data = new VertexData(), at = new Float32Array(knots * corners * 3), hex = side > 0 ? pink : green, rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    // The folds: lighter where the silk comes forward.
    const fold = [0.74, 1.08, 0.88, 1.16]
    Object.assign(data, { positions: at, normals: Array.from({ length: knots * corners }, () => [0, 0, 1]).flat(), indices: strip(knots, corners), colors: Array.from({ length: knots * corners }, (_, i) => [...rgb.map((v) => Math.min(1, v * fold[i % corners])), 1]).flat() })
    data.applyToMesh(mesh, true)
    mesh.hasVertexAlpha = mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.material = cloth
    mesh.parent = root
    const line = new Float32Array(knots * 3)
    for (let i = 0; i < knots; i++) line.set([side * 0.1, 4 - i * 0.1, 0], i * 3)
    return { mesh, at, knots: line, side }
  })
  const cocoon = geometry.item('cocoon', cocoonPieces(), 0, 0, 0, white)
  cocoon.parent = root
  const way = (hex: string): Way => {
    const light = stage.light(hex, Array.from({ length: wayPoints * 4 }, (_, i) => [i % 4, i, i % 4 % 3 ? 1 : 0] as const), strip(wayPoints, 4), root, true)
    light.mesh.position.z = 0.08
    light.mesh.alwaysSelectAsActiveMesh = true
    return { light, at: new Float32Array(wayPoints * 4 * 3), strength: Float32Array.from({ length: wayPoints * 4 * 4 }, (_, i) => i % 4 < 3 ? 1 : 0) }
  }
  // Where it ends: a star of light. What eats it: a round ember.
  const star = [[0, 0, 1], ...Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, r = i % 4 === 0 ? 0.62 : i % 2 ? 0.17 : 0.3; return [Math.cos(a) * r, Math.sin(a) * r, 0] as const })] as const
  const disc = [[0, 0, 1], ...Array.from({ length: 20 }, (_, i) => [Math.cos(i / 20 * Math.PI * 2) * 0.12, Math.sin(i / 20 * Math.PI * 2) * 0.12, 0.9] as const), ...Array.from({ length: 20 }, (_, i) => [Math.cos(i / 20 * Math.PI * 2) * 0.4, Math.sin(i / 20 * Math.PI * 2) * 0.4, 0] as const)] as const
  const fan = (n: number) => Array.from({ length: n }, (_, i) => [0, 1 + i, 1 + (i + 1) % n]).flat(), rim = Array.from({ length: 20 }, (_, i) => { const j = (i + 1) % 20; return [1 + i, 21 + i, 21 + j, 1 + i, 21 + j, 1 + j] }).flat()
  const s: SilksScene = {
    stage, who, bands, cocoon, ahead: way('#ffd45c'), trail: way('#ff7fa8'), goal: stage.light('#fff1d0', star, fan(16), root), fire: stage.light('#ff6b4a', disc, [...fan(20), ...rim], root),
    time: 0, figure: -1, part: '', x: 0, y: middle - 0.7 * half, vx: 0, roll: 0, yaw: Math.PI, wrapped: 0, was: 'play',
  }
  stage.keepLit([...root.getChildMeshes()])
  const spot: [number, number] = [0, 0], shown: [number, number, number] = [0, 0, 0.3]
  return {
    who, root, width: 5.5, half, middle,
    tint: [1.02, 0.82, 1.06],
    hues: ['#ff7fa8', '#5fe0d0', '#ff7fa8', '#d9a0ff', '#5fe0d0', '#ff7fa8'],
    /** The hand runs along the light until the finger does; it moves ten times a second, and the page draws it smooth. */
    points(show) {
      const act = show.act as Silks
      if (act.held) return null
      const round = Math.floor(s.time * 10) / 10 % 2.4, far = act.gone + (Math.min(act.long, act.gone + act.sight) - act.gone) * Math.min(1, Math.max(0, (round - 0.3) / 1.6))
      onWay(act, far, spot)
      shown[0] = spot[0] * half; shown[1] = middle + spot[1] * half
      return shown
    },
    draw(show, seconds) { drawSilks(s, show as Show<Silks>, seconds) },
    dispose() { who.dispose(); root.dispose(); cloth.dispose() },
  }
}
