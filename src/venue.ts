import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { gymSign, type makeGym } from './gym'
import { courts } from './targets'
import { vector } from './geometry'
import type { makeGeometry } from './geometry'

export function makeVenue(scene: Scene, { paint, box, ball, beam }: ReturnType<typeof makeGeometry>,
  { steel, bench: seats }: ReturnType<typeof makeGym>) {
  const existing = new Set(scene.meshes)
  const rails = paint('railings', '#495463')
  const lamp = paint('broadcast lamps', '#e0fbff', 0.85)
  const led = paint('warm arena LEDs', '#d38c51', 0.32)
  const concrete = paint('podium concrete', '#31343e')
  const crowdClothes = ['#526984', '#714e59', '#54726f', '#87806d'].map((hex, i) => paint(`crowd shirts ${i}`, hex))
  const crowdFaces = paint('crowd faces', '#716057')

  const groups: { pivot: TransformNode; seed: number }[] = []
  function addCrowd(pivot: TransformNode, faces: Mesh[], shirts: Mesh[], seed: number) {
    for (const meshes of [faces, shirts]) {
      const merged = Mesh.MergeMeshes(meshes, true)
      if (merged) merged.parent = pivot
    }
    groups.push({ pivot, seed })
  }

  function addSpectator(faces: Mesh[], shirts: Mesh[], x: number, top: number, z: number, block: number) {
    shirts.push(ball('spectator jacket', x, top + 0.245, z - 0.08, 0.29, 0.37, 0.22, crowdClothes[block]))
    faces.push(ball('spectator head', x, top + 0.47, z - 0.07, 0.166, 0.19, 0.16, crowdFaces))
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
      box('rear terrace', center, height / 2, z, 1.94, height, 0.73, row % 2 === 0 ? steel : seats)
      box('rear aisle strip', center, height + 0.02, z + 0.345, 1.91, 0.023, 0.039, rails)
      for (let seat = 0; seat < 4; seat++) {
        const x = (seat - 1.5) * 0.43 + 0.07 * Math.sin(row * 2 + seat * 3 + block)
        const offset = 0.03 * ((seat + block + row) % 3)
        addSpectator(faces, shirts, x, height + offset, z, block % crowdClothes.length)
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
      box('side terrace', x, top / 2, -1.4, 0.81, top, 14.8, row % 2 === 0 ? steel : seats)
      box('side aisle lights', x - side * 0.37, top + 0.025, -1.4, 0.04, 0.035, 14.8, led)
      if (row === 1 || row === 2) {
        for (let seat = 0; seat < 8; seat++) {
          addSpectator(faces, shirts, side * row * 0.8, top + (seat % 3) * 0.025,
            -4.3 + seat * 0.63 + row * 0.17, side < 0 ? 2 : 1)
        }
      }
    }
    addCrowd(pivot, faces, shirts, side < 0 ? 2.4 : 5.6)
    for (const z of [-6, 0, 6]) {
      box('lighting truss', side * 3.85, 6.2, z, 0.47, 0.22, 1.94, steel)
      for (const offset of [-0.66, 0, 0.66]) box('court spotlight', side * 3.85, 6.065, z + offset, 0.36, 0.062, 0.48, lamp)
    }
    box('perimeter LED', side * 4.49, 0.32, -0.75, 0.052, 0.038, 14.6, led)
    box('perimeter barrier', side * 4.54, 0.15, -0.75, 0.12, 0.31, 14.6, steel)
  }

  // Referee ladder and raised seat sit outside the doubles sideline.
  for (const z of [-0.54, 0.02]) {
    beam('umpire frame', vector(3.77, 0.01, z + 0.15), vector(3.57, 1.63, z), 0.048, rails)
    beam('umpire frame', vector(3.19, 0.01, z - 0.12), vector(3.46, 1.63, z), 0.048, rails)
  }
  for (let rung = 1; rung <= 5; rung++) box('umpire rung', 3.77 - 0.038 * rung, rung * 0.26, -0.14, 0.1, 0.035, 0.56, rails)
  box('umpire seat', 3.52, 1.65, -0.26, 0.46, 0.09, 0.56, concrete)
  box('umpire back', 3.72, 1.87, -0.26, 0.09, 0.38, 0.56, concrete)

  const signs = courts.map((court) => gymSign(scene, { paint, box, ball, beam }, court.name, court.accent,
    0, 4.35, -13.82, 4.35, 0.92))
  signs[1].setEnabled(false)

  const board = new DynamicTexture('live scoreboard', { width: 512, height: 128 }, scene, true)
  const boardContext = board.getContext()
  function display(name: string, texture: DynamicTexture, y: number, z: number, width: number, height: number) {
    const material = paint(name, '#ffffff')
    material.disableLighting = true
    material.emissiveTexture = texture
    material.backFaceCulling = false
    const surface = CreatePlane(name, { width, height }, scene)
    surface.position.set(0, y, z)
    surface.material = material
  }
  box('scoreboard enclosure', 0, 3.38, -13.55, 3.88, 0.91, 0.25, steel)
  display('scoreboard display', board, 3.38, -13.4, 3.73, 0.78)

  function updateBoard(score: number, feed: number, count: number, targetMode = false) {
    boardContext.fillStyle = '#101e2b'
    boardContext.fillRect(0, 0, 512, 128)
    boardContext.fillStyle = '#aac3c5'
    boardContext.font = '800 25px system-ui'
    boardContext.fillText(targetMode ? 'BIA VỠ' : 'ĐIỂM', 28, 32)
    boardContext.fillText('QUẢ', 330, 32)
    boardContext.fillStyle = '#d7f76c'
    boardContext.font = '900 56px monospace'
    boardContext.fillText(targetMode ? `${score}/${count}` : String(score).padStart(3, '0'), 28, 100)
    boardContext.fillStyle = '#f2f5e8'
    boardContext.font = '800 40px monospace'
    boardContext.fillText(`${String(feed).padStart(2, '0')}/${count}`, 330, 94)
    board.update()
  }

  const staticMeshes = new Map<Mesh['material'], Mesh[]>()
  for (const mesh of scene.meshes) {
    if (!(mesh instanceof Mesh) || mesh.parent || existing.has(mesh)) continue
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

  const venueColors = [steel, seats, rails, lamp, led, concrete, crowdFaces, ...crowdClothes]
    .map((material) => ({ material, diffuse: material.diffuseColor.clone(), emissive: material.emissiveColor.clone() }))

  function setTargetLighting(active: boolean) {
    signs[0].setEnabled(!active)
    signs[1].setEnabled(active)
    const level = active ? 0.48 : 1
    for (const { material, diffuse, emissive } of venueColors) {
      diffuse.scaleToRef(level, material.diffuseColor)
      emissive.scaleToRef(level, material.emissiveColor)
    }
    board.level = active ? 0.55 : 1
  }

  function showCrowd(visible: boolean) {
    for (const { pivot } of groups) pivot.setEnabled(visible)
  }

  return { updateBoard, crowd, setTargetLighting, showCrowd }
}
