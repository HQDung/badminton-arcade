import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { CourtArchitecture } from './games/badminton/rendering/court/courtArchitecture'
import { color, vector, type makeGeometry } from './geometry'
import { move } from './itemShapes'
import { fanPieces, shade, type Piece } from './peopleShapes'
import { cutData, placed, roundedRect, turnedData, type Shape } from './roundShapes'
import { aisleStep, balconyFront, bothSides, courtWall, doorway, pilaster, plaque, runData, standSeat, standStep, stonePier } from './stadiumShapes'
import { floodlightAnchors, stadiumArchBase, stadiumArchScale, stadiumDoorHalf, stadiumFront, stadiumWalls } from './stadiumLayout'

export function tintMesh(mesh: Mesh, hex: string) {
  const { r, g, b } = color(hex)
  const colors = new Float32Array(mesh.getTotalVertices() * 4)
  for (let i = 0; i < colors.length; i += 4) colors.set([r, g, b, 1], i)
  mesh.setVerticesData(VertexBuffer.ColorKind, colors)
  return mesh
}

export const crowdPalette = ['#415770', '#997250', '#506e69', '#885c68', '#98918a', '#615977']

// Stable across frames and independent of which sections are visible.
function seatVariant(row: number, seat: number) {
  const h = (row * 73856093) ^ (seat * 19349663)
  return Math.imul(h ^ (h >>> 15), 2246822519) >>> 0
}

export function makeStadiumBowl(scene: Scene, { paint, box, figure, surface }: ReturnType<typeof makeGeometry>,
  architecture: CourtArchitecture, withCrowd: boolean) {
  const existing = new Set(scene.meshes)
  const tread = paint('terrace risers', '#dadad4')
  const balconyStone = paint('arena balcony fascia', '#e5ddcb', 0.04)
  const railCap = paint('arena balcony cap', '#eac786', 0.08)
  const aisle = paint('arena stair concrete', '#d8d7cf', 0.04)
  const aisleEdge = paint('arena stair nosing', '#efe9d8', 0.08)
  const upperSeats = [paint('arena coral seating', '#b98173', 0.08), paint('arena terracotta seating', '#a37165', 0.08)]
  const portalStone = paint('stadium portal recess', '#b7b6ae')
  const outerShell = paint('stadium lower wall', '#d3d2ca')
  const crowdMaterial = paint('crowd', '#ffffff', 0.05)
  const crowdHair = ['#3a2a22', '#241d1f', '#6b4630', '#8a6a48', '#59504c']
  // The central lower rows use softer tones so the opponent stays the strongest silhouette.
  const crowdQuiet = ['#5b7084', '#927b6a', '#627b78', '#8b7078', '#9c9791', '#6d6680']
  const hairQuiet = ['#58433a', '#4a3c38', '#755644', '#8a6f56', '#6e625b']
  const crowdSize = 0.62

  const galleryAudience: { x: number; y: number; z: number; yaw: number; variant: number }[] = []

  // Everything of one stone is laid with its foot at (x, y, z), turned by `yaw`.
  function lay(name: string, shapes: readonly Shape[], x: number, y: number, z: number, yaw: number, material: typeof tread) {
    const mesh = surface(name, shapes, material)
    mesh.position.set(x, y, z)
    mesh.rotation.y = yaw
    return mesh
  }

  function terrace(x: number, z: number, width: number, top: number, depth: number, rotation = 0) {
    const { step, nose } = standStep(width, top, depth)
    lay('stand step', [step], x, 0, z, rotation, tread)
    lay('stand nosing', [nose], x, 0, z, rotation, aisleEdge)
  }

  function galleryRow(x: number, z: number, top: number, width: number, rotation: number, material: typeof tread) {
    terrace(x, z, width, top, 0.76, rotation)
    // One moulded chair for every place in the row: a dished pan and a round-shouldered back.
    const seats = Math.floor(width / 0.41)
    const row = surface('upper gallery seats', Array.from({ length: seats }, (_, i) => {
      const along = (i - (seats - 1) / 2) * 0.41
      return standSeat(along)
    }), material)
    row.position.set(x, top, z)
    row.rotation.y = rotation
    if (!withCrowd) return
    for (let seat = 0; seat < seats; seat++) {
      const variant = seatVariant(Math.round(x * 73 + z * 37 + top * 101), seat)
      if (variant % 19 < 7) continue
      const along = (seat - (seats - 1) / 2) * 0.41
      galleryAudience.push({ x: x + Math.cos(rotation) * along, y: top, z: z - Math.sin(rotation) * along, yaw: rotation, variant })
    }
  }

  function stair(x: number, z: number, top: number, rise: number, rotation = 0) {
    const steps = aisleStep(0.4, top, 0.73, rise)
    lay('gallery stair', steps.map(({ step }) => step), x, 0, z, rotation, aisle)
    lay('gallery stair nosing', steps.map(({ nose }) => nose), x, 0, z, rotation, aisleEdge)
  }
  function balcony(x: number, z: number, length: number, yaw: number) {
    const { band, rail } = balconyFront(length)
    lay('balcony band', [band], x, 3.45, z, yaw, balconyStone)
    lay('balcony rail', rail, x, 3.45, z, yaw, railCap)
  }
  function perimeter(x: number, z: number, length: number, yaw: number) {
    const { board, pad } = courtWall(length)
    lay('court wall', [board], x, 0, z, yaw, balconyStone)
    lay('court wall pad', [pad], x, 0, z, yaw, railCap)
  }

  const fans: { x: number; head: Mesh; arms: TransformNode[] }[] = []
  const groups: { pivot: TransformNode; seed: number }[] = []
  function addCrowd(pivot: TransformNode, people: Mesh[], seed: number) {
    const merged = Mesh.MergeMeshes(people, true)
    if (merged) merged.parent = pivot
    groups.push({ pivot, seed })
  }

  const lookOf = (colorIndex: number, seed: number, quiet = false) =>
    fanPieces({
      shirt: shade((quiet ? crowdQuiet : crowdPalette)[colorIndex % crowdPalette.length], 0.95 + ((seed >>> 8) & 3) * 0.035),
      hair: (quiet ? hairQuiet : crowdHair)[Math.abs(Math.round(seed * 7)) % crowdHair.length],
    })

  function seatedArm(pieces: Piece[], side: 1 | -1, seed: number) {
    const mode = (seed >>> 11) % 4
    const lift = mode === 1 ? 0.035 : mode === 3 && side > 0 ? 0.075 : mode === 2 ? -0.02 : 0
    const out = mode === 1 ? 0.09 : mode === 2 ? -0.07 : mode === 3 && side > 0 ? 0.06 : 0.02
    return move(pieces.map(({ hex, shape }) => ({
      hex,
      shape: placed(shape, 0, 0, 0, [mode === 3 && side > 0 ? 0.16 : 0.02, 0, side * out]),
    })), side * 0.2, 0.42 + lift, 0)
  }

  function addSpectator(people: Mesh[], x: number, top: number, z: number, colorIndex: number, quiet = false) {
    const { head, body, arm } = lookOf(colorIndex, x * 5 + z * 3 + colorIndex % 97, quiet)
    const yaw = 0.13 * Math.sin(x * 9 + z * 5) + ((colorIndex >>> 6) % 7 - 3) * 0.022
    const size = crowdSize * (0.89 + (colorIndex % 11) * 0.017)
    people.push(figure('spectator', move([
      ...body, ...move(head, 0, 0.68, 0.01, ((colorIndex >>> 3) % 5 - 2) * 0.045),
      ...seatedArm(arm(-1), -1, colorIndex), ...seatedArm(arm(1), 1, colorIndex),
    ], x, top + 0.075, z - 0.08, yaw, size), crowdMaterial))
  }

  // Rear lower & upper stepped bowls (7 blocks across, pitch 2.57 m) + top arched facade.
  for (let block = 0; block < 7; block++) {
    const center = (block - 3) * 2.57
    const quiet = block >= 2 && block <= 4
    const pivot = withCrowd ? new TransformNode('spectator block', scene) : undefined
    if (pivot) pivot.position.x = center
    const people: Mesh[] = []
    for (let row = 0; row < 4; row++) {
      const z = -9.55 - row * 0.72
      const height = 0.55 + row * 0.58
      terrace(center, z, 2.18, height, 0.74)
      if (block < 6) stair(center + 1.285, z, height, 0.58)
      for (let seat = 0; seat < 5; seat++) {
        const x = (seat - 2) * 0.41 + 0.04 * Math.sin(row * 2 + seat * 3 + block)
        const shirtIndex = seatVariant(block * 4 + row, seat)
        const offset = 0.02 * ((shirtIndex >>> 3) % 4)
        architecture.spectatorSeat(center + x, height + offset, z - 0.025)
        if (!pivot) continue
        const anchor = row === 0 && seat === 1
        if (!anchor && (shirtIndex >>> 5) % (row === 0 ? 23 : 7) === 0) continue
        if (anchor) {
          const top = height + offset + 0.075
          const look = lookOf(shirtIndex, block + seat, quiet)
          const size = crowdSize * (0.9 + (shirtIndex % 7) * 0.022)
          people.push(figure('front row body', move(look.body, x, top, z - 0.08, 0, size), crowdMaterial))
          const head = figure('front row head', move(look.head, 0, 0, 0, 0, size), crowdMaterial)
          head.position.set(x, top + 0.68 * size, z - 0.074)
          head.parent = pivot
          const arms = ([-1, 1] as const).map((side) => {
            const arm = new TransformNode('front row hands', scene)
            arm.parent = pivot
            arm.position.set(x + side * 0.2 * size, top + 0.42 * size, z - 0.08)
            figure('front row arm', move(look.arm(side), 0, 0, 0, 0, size), crowdMaterial).parent = arm
            return arm
          })
          fans.push({ x: center + x, head, arms })
        } else {
          addSpectator(people, x, height + offset, z, shirtIndex, quiet)
        }
      }
    }
    if (pivot) addCrowd(pivot, people, block * 1.63)
    for (let row = 0; row < 5; row++) {
      const z = -14.35 - row * 0.77
      const top = 3.53 + row * 0.56
      galleryRow(center, z, top, 2.18, 0, upperSeats[row % 2])
      if (block < 6) stair(center + 1.285, z, top, 0.56)
    }
    const door = doorway(0.72, 0.98)
    lay('stair doorway', [door.opening], center, 2.32, -13.94, 0, portalStone)
    lay('stair doorway frame', door.frame, center, 2.32, -13.94, 0, balconyStone)
  }
  // One moulded front runs round the whole upper tier, with a stone post wherever it turns.
  const front = [[-8.72, 6.16], [-8.72, -8.72], [-11.0, -9.66], [-8.36, -12.3], [-8.36, -13.85]] as const
  const tier = [...front, ...front.slice().reverse().map(([x, z]) => [-x, z] as const)]
  tier.forEach(([x, z], i) => {
    lay('balcony post', [turnedData([[0, -0.24], [0.17, -0.24], [0.2, -0.18], [0.2, 0.12], [0.24, 0.17], [0.24, 0.24], [0.17, 0.29], [0.13, 0.4], [0.17, 0.46], [0.13, 0.55], [0, 0.6]], 20)], x, 3.45, z, 0, balconyStone)
    if (!i) return
    const [px, pz] = tier[i - 1]
    balcony((x + px) / 2, (z + pz) / 2, Math.hypot(x - px, z - pz), Math.atan2(pz - z, x - px))
  })
  perimeter(0, -8.45, 9.24, 0)

  // Side lower & upper bowls + 45°-chamfered stadium corners + arched exterior facade.
  for (const side of [-1, 1]) {
    const pivot = withCrowd ? new TransformNode('side spectator block', scene) : undefined
    if (pivot) pivot.position.x = side * 5.25
    const people: Mesh[] = []
    const rotation = -side * Math.PI / 2
    const cornerYaw = -side * Math.PI / 4

    for (let row = 0; row < 4; row++) {
      const x = side * (5.25 + row * 0.82)
      const top = 0.56 + row * 0.54
      terrace(x, -1.2, 15.2, top, 0.82, rotation)
      if (row === 1 || row === 2) {
        for (let seat = 0; seat < 8; seat++) {
          const y = top + (seat % 3) * 0.025
          const z = -4.3 + seat * 0.63 + row * 0.17
          const variant = seatVariant(side * row, seat)
          architecture.spectatorSeat(x + side * 0.025, y, z - 0.08, rotation)
          if (pivot && (variant >>> 5) % 9 !== 0) addSpectator(people, side * row * 0.82, y, z, variant)
        }
      }
      // 45°-chamfered lower corner steps bridging rear and side stands.
      const cx = side * (9.55 + row * 0.52)
      const cz = -9.35 - row * 0.52
      terrace(cx, cz, 2.65, 0.55 + row * 0.56, 0.74, cornerYaw)
      if (row === 1 || row === 2) {
        for (let seat = -2; seat <= 2; seat++) {
          const along = seat * 0.44
          architecture.spectatorSeat(
            cx + Math.cos(cornerYaw) * along,
            0.55 + row * 0.56,
            cz - Math.sin(cornerYaw) * along,
            cornerYaw,
          )
        }
      }
    }
    if (pivot) addCrowd(pivot, people, side < 0 ? 2.4 : 5.6)

    for (let row = 0; row < 5; row++) {
      const x = side * (9.2 + row * 0.77)
      const top = 3.53 + row * 0.56
      for (const z of [-6.1, -1.1, 3.9]) {
        galleryRow(x, z, top, 4.52, rotation, upperSeats[row % 2])
        if (z < 3.9) stair(x, z + 2.5, top, 0.56, rotation)
      }
      galleryRow(side * (10.05 + row * 0.55), -11.45 - row * 0.55, top, 3.7, cornerYaw, upperSeats[row % 2])
    }
    perimeter(side * 4.54, -0.75, 14.8, Math.PI / 2)
  }
  // Close the same stone rim at the front, leaving the centre portal at plaza level.
  const stoneBatches = new Map<Mesh['material'], Mesh[]>()
  function addStone(name: string, shapes: readonly Shape[], x: number, y: number, z: number, yaw: number, material: typeof tread) {
    const mesh = lay(name, shapes, x, y, z, yaw, material)
    const batch = stoneBatches.get(material) ?? []
    batch.push(mesh)
    stoneBatches.set(material, batch)
  }
  const piers = new Set<string>()
  for (const { x, z, length, yaw, bays, front } of stadiumWalls) {
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)
    const width = length / bays
    const span = length + 0.12
    const archScale = front ? stadiumArchScale(x) : 1
    if (front) {
      // Open the lower arcade above a solid sill. The continuous sill remains the walking boundary.
      addStone('arcade sill', [runData(bothSides([[0.31, -0.02], [0.31, 0.2], [0.29, 0.25], [0.26, 0.27], [0.26, 1.02]]), span)], x, 0, z, yaw, outerShell)
      addStone('arcade sill cap', [runData(bothSides([[0.26, 0.98], [0.29, 1.0], [0.31, 1.05], [0.34, 1.08], [0.345, 1.12], [0.32, 1.15], [0.27, 1.165]]), span)], x, 0, z, yaw, balconyStone)
      addStone('arcade lintel', [runData(bothSides([[0.23, 3.3], [0.26, 3.33], [0.26, 3.38], [0.22, 3.4], [0.22, 4.14]]), span)], x, 0, z, yaw, portalStone)
      for (let i = 0; i <= bays; i++) {
        const jamb = Math.abs(x) < 3 && i === (x > 0 ? bays : 0)
        const along = i * width - length / 2 - (jamb ? Math.sign(x) * 0.25 : 0)
        const px = x + cos * along
        const pz = z - sin * along
        // Two walls that meet share the pier at their corner.
        const key = `${px.toFixed(1)} ${pz.toFixed(1)}`
        if (piers.has(key)) continue
        piers.add(key)
        const pier = stonePier(1.15, 3.32)
        addStone('arcade pier', [pier.shaft], px, 0, pz, 0, outerShell)
        addStone('arcade pier ends', pier.ends, px, 0, pz, 0, balconyStone)
      }
    } else {
      addStone('stadium wall', [runData(bothSides([[0.32, -0.02], [0.32, 0.24], [0.3, 0.3], [0.27, 0.32], [0.27, 4.14]]), span)], x, 0, z, yaw, outerShell)
    }
    addStone('stadium wall cornice', [runData(bothSides([[0.24, 4.05], [0.28, 4.07], [0.29, 4.12], [0.33, 4.16], [0.34, 4.21], [0.31, 4.25], [0.25, 4.26]]), span)], x, 0, z, yaw, railCap)
    for (let i = 0; i < bays; i++) {
      const along = (i + 0.5) * width - length / 2
      const bx = x + cos * along
      const bz = z - sin * along
      architecture.stadiumFacade(bx, stadiumArchBase + 1.90 * archScale, bz, yaw, width + (front ? 0.14 : 0.035), archScale)
      if (front) {
        // The wall's outer side is its own -z.
        addStone('arcade plaque', plaque(width * 0.6, 0.26), bx - sin * 0.24, 3.74, bz - cos * 0.24, yaw + Math.PI, upperSeats[0])
        continue
      }
      // Flat piers and coral plaques break up the tall blank wall from either side.
      for (const face of [-1, 1]) {
        const turn = yaw + (face > 0 ? 0 : Math.PI), pier = pilaster(0.3, 4.06)
        const px = bx + sin * 0.27 * face
        const pz = bz + cos * 0.27 * face
        addStone('wall pier', [pier.shaft], px, 0, pz, turn, balconyStone)
        addStone('wall pier ends', pier.ends, px, 0, pz, turn, balconyStone)
        addStone('wall pier plaque', [cutData(roundedRect(0.24, 0.3, 0.07, 5), 0.06, 0.02)], bx + sin * 0.36 * face, 3.15, bz + cos * 0.36 * face, turn, upperSeats[0])
      }
    }
  }
  const doorWidth = stadiumDoorHalf * 2
  addStone('stadium entry lintel', [placed(cutData(roundedRect(doorWidth + 0.14, 1.5, 0.07, 3), 0.56, 0.05, true), 0, 3.45, 0), placed(cutData(roundedRect(doorWidth - 0.3, 1.1, 0.14, 5), 0.66, 0.05, true), 0, 3.45, 0)], 0, 0, stadiumFront, 0, balconyStone)
  architecture.stadiumFacade(0, stadiumArchBase + 1.90 * 1.045, stadiumFront, Math.PI, doorWidth + 0.07, 1.045)
  for (const [x, y, z, yaw] of floodlightAnchors) architecture.stadiumFloodlight(x, y, z, yaw)

  // The near apron carries the foyer and the match camera on the same floor.
  stoneBatches.get(outerShell)!.push(box('stadium floor', 0, -0.15, 0.45, 26.8, 0.14, 38.1, outerShell))
  const staticMeshes = stoneBatches
  for (const mesh of scene.meshes) {
    if (!(mesh instanceof Mesh) || mesh.parent || existing.has(mesh) || architecture.containsFallback(mesh)
      || staticMeshes.get(mesh.material)?.includes(mesh)) continue
    const batch = staticMeshes.get(mesh.material) ?? []
    batch.push(mesh)
    staticMeshes.set(mesh.material, batch)
  }
  for (const meshes of staticMeshes.values()) {
    const mesh = (meshes.length > 1 && Mesh.MergeMeshes(meshes, true, true)) || meshes[0]
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
  }
  return { fans, groups, galleryAudience }
}

export function makeFloodlightBeams(scene: Scene, { paint }: ReturnType<typeof makeGeometry>) {
  // Soft translucent floodlight beams angled down from the stadium lamps — 1 draw call (night only).
  const beamMaterial = paint('stadium floodlight beams', '#fff4cf')
  beamMaterial.disableLighting = true
  beamMaterial.emissiveColor = color('#fff4cf')
  beamMaterial.disableDepthWrite = true
  beamMaterial.alpha = 0
  const beamParts: Mesh[] = []
  const beamUp = Vector3.Up()
  for (const [fx, fy, fz, rot] of floodlightAnchors) {
    const start = vector(fx + Math.sin(rot) * 0.22, fy + 2.22, fz + Math.cos(rot) * 0.22)
    const target = vector(fx * 0.22, 0.35, fz * 0.22)
    const delta = target.subtract(start)
    const fullLen = delta.length()
    const beamLen = Math.min(11.8, fullLen * 0.62)
    const dir = delta.scale(1 / fullLen)
    const cone = CreateCylinder('floodlight beam', {
      height: beamLen,
      diameterTop: 1.5,
      diameterBottom: 4.8,
      tessellation: 24,
      enclose: false,
    }, scene)
    cone.material = beamMaterial
    // Fade alpha from top (lamp) to 0 at bottom so cones never leave a hard edge over the court.
    const pos = cone.getVerticesData(VertexBuffer.PositionKind)!
    const vCols = new Float32Array((pos.length / 3) * 4)
    for (let i = 0; i < pos.length / 3; i++) {
      const yLocal = pos[i * 3 + 1]
      const t = Math.max(0, Math.min(1, (yLocal + beamLen / 2) / beamLen))
      vCols.set([1, 0.96, 0.82, t * t], i * 4)
    }
    cone.setVerticesData(VertexBuffer.ColorKind, vCols)
    cone.hasVertexAlpha = true
    cone.position.copyFrom(start.add(dir.scale(beamLen / 2)))
    cone.rotationQuaternion = Quaternion.FromUnitVectorsToRef(beamUp, dir.scale(-1), new Quaternion())
    beamParts.push(cone)
  }
  const beamsMesh = Mesh.MergeMeshes(beamParts, true, true)
  if (beamsMesh) {
    beamsMesh.name = 'stadium floodlight beams'
    beamsMesh.isPickable = false
    // Without this the fade in its corners is ignored and the light looks like plastic.
    beamsMesh.hasVertexAlpha = true
    beamsMesh.setEnabled(false)
    beamsMesh.freezeWorldMatrix()
  }

  return (night: number, enabled: boolean) => {
    if (!beamsMesh) return
    const alpha = Math.max(0, (night - 0.08) / 0.92) * 0.12
    beamMaterial.alpha = alpha
    beamsMesh.setEnabled(enabled && alpha > 0.004)
  }
}
