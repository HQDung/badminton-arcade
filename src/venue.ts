import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { CourtArchitecture } from './courtArchitecture'
import { gymSign, type makeGym } from './gym'
import { vector } from './geometry'
import type { Point } from './game'
import { brunoStrokeLimit } from './rally'
import type { RallyState } from './rally'
import { opponentNames } from './rally'
import type { makeGeometry } from './geometry'

export function makeVenue(scene: Scene, { paint, box, ball, beam }: ReturnType<typeof makeGeometry>,
  { steel, bench: seats }: ReturnType<typeof makeGym>, architecture: CourtArchitecture) {
  const existing = new Set(scene.meshes)
  const rails = paint('railings', '#495463')
  const lamp = paint('broadcast lamps', '#e0fbff', 0.85)
  const led = paint('warm arena LEDs', '#d38c51', 0.32)
  const concrete = paint('podium concrete', '#31343e')
  const crowdClothes = ['#526984', '#714e59', '#54726f', '#87806d'].map((hex, i) => paint(`crowd shirts ${i}`, hex))
  const crowdFaces = paint('crowd faces', '#716057')

  const fans: { x: number; head: Mesh; arms: TransformNode[] }[] = []
  const groups: { pivot: TransformNode; seed: number }[] = []
  function addCrowd(pivot: TransformNode, faces: Mesh[], shirts: Mesh[], seed: number) {
    for (const meshes of [faces, shirts]) {
      const merged = Mesh.MergeMeshes(meshes, true)
      if (merged) merged.parent = pivot
    }
    groups.push({ pivot, seed })
  }

  function addSpectator(faces: Mesh[], shirts: Mesh[], x: number, top: number, z: number, block: number) {
    shirts.push(ball('spectator jacket', x, top + 0.245, z - 0.08, 0.29, 0.37, 0.22, crowdClothes[block], 3))
    faces.push(ball('spectator head', x, top + 0.47, z - 0.07, 0.166, 0.19, 0.16, crowdFaces, 3))
  }
  for (let block = 0; block < 6; block++) {
    const center = (block - 2.5) * 2.05
    const pivot = new TransformNode('spectator block', scene)
    pivot.position.x = center
    const faces: Mesh[] = []
    const shirts: Mesh[] = []
    for (let row = 0; row < 4; row++) {
      const z = -9.6 - row * 0.71
      const height = 0.55 + row * 0.62
      architecture.add('terrace', { position: [center, 0, z], scale: [1.94, height, 0.73] },
        [box('rear terrace', center, height / 2, z, 1.94, height, 0.73, row % 2 === 0 ? steel : seats)])
      box('rear aisle strip', center, height + 0.02, z + 0.345, 1.91, 0.023, 0.039, rails)
      for (let seat = 0; seat < 4; seat++) {
        const x = (seat - 1.5) * 0.43 + 0.07 * Math.sin(row * 2 + seat * 3 + block)
        const offset = 0.03 * ((seat + block + row) % 3)
        architecture.spectatorSeat(center + x, height + offset, z - 0.025)
        if (row === 0 && seat === 1) {
          const top = height + offset
          const jacket = crowdClothes[block % crowdClothes.length]
          shirts.push(ball('spectator jacket', x, top + 0.245, z - 0.08, 0.29, 0.37, 0.22, jacket))
          const head = ball('front row head', x, top + 0.47, z - 0.07, 0.166, 0.19, 0.16, crowdFaces)
          head.parent = pivot
          const arms = [-1, 1].map((side) => {
            const arm = new TransformNode('front row hands', scene)
            arm.parent = pivot
            arm.position.set(x + side * 0.132, top + 0.33, z - 0.055)
            beam('front row sleeve', vector(0, 0, 0), vector(0, -0.11, 0.09), 0.06, jacket).parent = arm
            ball('front row hand', 0, -0.105, 0.096, 0.052, 0.055, 0.052, crowdFaces).parent = arm
            return arm
          })
          fans.push({ x: center + x, head, arms })
        } else {
          addSpectator(faces, shirts, x, height + offset, z, block % crowdClothes.length)
        }
      }
    }
    addCrowd(pivot, faces, shirts, block * 1.63)
  }

  for (const side of [-1, 1]) {
    const pivot = new TransformNode('side spectator block', scene)
    pivot.position.x = side * 5.15
    const faces: Mesh[] = []
    const shirts: Mesh[] = []
    for (let row = 0; row < 4; row++) {
      const x = side * (5.15 + row * 0.8)
      const top = 0.58 + row * 0.52
      architecture.add('terrace', { position: [x, 0, -1.4], scale: [0.81, top, 14.8] },
        [box('side terrace', x, top / 2, -1.4, 0.81, top, 14.8, row % 2 === 0 ? steel : seats)])
      box('side aisle lights', x - side * 0.37, top + 0.025, -1.4, 0.04, 0.035, 14.8, led)
      if (row === 1 || row === 2) {
        for (let seat = 0; seat < 8; seat++) {
          const y = top + (seat % 3) * 0.025
          const z = -4.3 + seat * 0.63 + row * 0.17
          architecture.spectatorSeat(x + side * 0.025, y, z - 0.08, -side * Math.PI / 2)
          addSpectator(faces, shirts, side * row * 0.8, y, z, side < 0 ? 2 : 1)
        }
      }
    }
    addCrowd(pivot, faces, shirts, side < 0 ? 2.4 : 5.6)
    for (const z of [-6, 0, 6]) {
      const x = side * 3.85
      architecture.add('truss', { position: [x, 6.2, z], scale: [1.94, 0.22, 0.47], rotation: Math.PI / 2 },
        [box('lighting truss', x, 6.2, z, 0.47, 0.22, 1.94, steel)])
      for (const offset of [-0.66, 0, 0.66]) {
        const lampZ = z + offset
        box('court spotlight', x, 6.065, lampZ, 0.36, 0.062, 0.48, lamp)
        architecture.add('light-housing', { position: [x, 6.135, lampZ], scale: [0.42, 0.08, 0.54] },
          [box('court spotlight housing', x, 6.135, lampZ, 0.42, 0.08, 0.54, steel)])
      }
    }
    box('perimeter LED', side * 4.49, 0.32, -0.75, 0.052, 0.038, 14.6, led)
    const x = side * 4.54
    architecture.add('perimeter-rail', { position: [x, 0.15, -0.75], scale: [0.12, 0.31, 14.6] },
      [box('perimeter barrier', x, 0.15, -0.75, 0.12, 0.31, 14.6, steel)])
  }

  const chairFallback: Mesh[] = []
  // Referee ladder and raised seat sit outside the doubles sideline.
  for (const z of [-0.54, 0.02]) {
    chairFallback.push(
      beam('umpire frame', vector(3.77, 0.01, z + 0.15), vector(3.57, 1.63, z), 0.048, rails),
      beam('umpire frame', vector(3.19, 0.01, z - 0.12), vector(3.46, 1.63, z), 0.048, rails),
    )
  }
  for (let rung = 1; rung <= 5; rung++) {
    chairFallback.push(box('umpire rung', 3.77 - 0.038 * rung, rung * 0.26, -0.14, 0.1, 0.035, 0.56, rails))
  }
  chairFallback.push(
    box('umpire seat', 3.52, 1.65, -0.26, 0.46, 0.09, 0.56, concrete),
    box('umpire back', 3.72, 1.87, -0.26, 0.09, 0.38, 0.56, concrete),
  )

  architecture.signFrame(0, 4.35, -13.862, 4.52, 1.075)
  gymSign(scene, { paint, box, ball, beam }, 'Sân đấu đơn', '#d3f65a', 0, 4.35, -13.82, 4.35, 0.92)

  const board = new DynamicTexture('live scoreboard', { width: 512, height: 128 }, scene, true)
  const boardContext = board.getContext()
  // Preparation waits for the scene before the first match can write its score.
  boardContext.fillStyle = '#101e2b'
  boardContext.fillRect(0, 0, 512, 128)
  board.update()
  const boardMaterial = paint('scoreboard display', '#ffffff')
  boardMaterial.disableLighting = true
  boardMaterial.emissiveTexture = board
  boardMaterial.backFaceCulling = false
  const display = CreatePlane('scoreboard display', { width: 2.35, height: 0.59 }, scene)
  display.position.set(-3.61, 1.38, -2.65)
  display.rotation.y = 0.26
  display.material = boardMaterial
  const boardFallback = box('scoreboard frame', -3.62, 1.38, -2.70, 2.44, 0.69, 0.09, steel)
  boardFallback.rotation.y = 0.26
  box('scoreboard support', -3.61, 0.53, -2.72, 0.11, 1.06, 0.12, steel)

  function updateMatchBoard({ score, opponent, stroke }: RallyState) {
    const tied = score.player === 3 && score.opponent === 3
    boardContext.fillStyle = tied ? '#553718' : '#101e2b'
    boardContext.fillRect(0, 0, 512, 128)
    boardContext.fillStyle = '#aac3c5'
    boardContext.font = '800 25px system-ui'
    boardContext.fillText('ZINNIA', 28, 32)
    boardContext.fillText(opponentNames[opponent].toUpperCase(), 214, 32)
    boardContext.fillText('CÚ', 375, 32)
    boardContext.fillStyle = tied ? '#ffdc79' : '#d7f76c'
    boardContext.font = '900 56px monospace'
    boardContext.fillText(String(score.player), 28, 100)
    boardContext.fillText(String(score.opponent), 214, 100)
    boardContext.font = '800 37px monospace'
    boardContext.fillText(opponent === 'bruno' ? `${stroke}/${brunoStrokeLimit}` : String(stroke), 375, 94)
    board.update()
  }

  const replaceable = new Set([boardFallback, ...chairFallback])
  for (const mesh of replaceable) mesh.freezeWorldMatrix()
  const staticMeshes = new Map<Mesh['material'], Mesh[]>()
  for (const mesh of scene.meshes) {
    if (!(mesh instanceof Mesh) || mesh.parent || existing.has(mesh) || replaceable.has(mesh) || architecture.containsFallback(mesh)) continue
    const batch = staticMeshes.get(mesh.material) ?? []
    batch.push(mesh)
    staticMeshes.set(mesh.material, batch)
  }
  for (const meshes of staticMeshes.values()) {
    const mesh = meshes.length > 1 ? Mesh.MergeMeshes(meshes, true) : meshes[0]
    mesh?.freezeWorldMatrix()
  }

  function crowd(at: number, reaction: number) {
    for (const { pivot, seed } of groups) {
      const wave = Math.sin(at * 0.004 + seed)
      pivot.position.y = reaction * (0.085 + 0.15 * Math.max(0, wave)) + Math.sin(at * 0.0018 + seed) * 0.024
      pivot.rotation.z = wave * (0.004 + reaction * 0.014)
    }
  }

  let crowdMoving = false
  function rallyCrowd(at: number, point: Point, applauseAge: number, simplified: boolean, hush = false) {
    if (simplified && !crowdMoving) return
    crowdMoving = !simplified
    const clap = simplified || hush || applauseAge < 0 ? 0 :
      Math.max(0, 1 - applauseAge / 980) * (0.38 + 0.62 * Math.abs(Math.sin(applauseAge / 74)))
    if (simplified) {
      for (const { pivot } of groups) {
        pivot.position.y = 0
        pivot.rotation.z = 0
      }
    } else {
      crowd(hush ? 0 : at, clap * 0.36)
    }
    for (const { x, head, arms } of fans) {
      head.rotation.y = simplified ? 0 : Math.max(-0.48, Math.min(0.48, (point.x - x) * 0.095))
      head.rotation.x = simplified ? 0 : -Math.min(0.18, point.y * 0.05)
      arms[0].rotation.set(-clap * 1.28, 0, clap * 0.8)
      arms[1].rotation.set(-clap * 1.28, 0, -clap * 0.8)
    }
  }

  function showCrowd(visible: boolean) {
    for (const { pivot } of groups) pivot.setEnabled(visible)
  }

  return { updateMatchBoard, rallyCrowd, showCrowd, boardFallback, chairFallback }
}
