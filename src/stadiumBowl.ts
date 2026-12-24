import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { CourtArchitecture } from './courtArchitecture'
import { color, vector, type makeGeometry } from './geometry'
import { move } from './itemShapes'
import { fanPieces } from './peopleShapes'
import { floodlightAnchors, stadiumArchBase, stadiumArchScale, stadiumDoorHalf, stadiumFront, stadiumWalls } from './stadiumLayout'

export function tintMesh(mesh: Mesh, hex: string) {
  const { r, g, b } = color(hex)
  const colors = new Float32Array(mesh.getTotalVertices() * 4)
  for (let i = 0; i < colors.length; i += 4) colors.set([r, g, b, 1], i)
  mesh.setVerticesData(VertexBuffer.ColorKind, colors)
  return mesh
}

export function makeStadiumBowl(scene: Scene, { paint, box, figure }: ReturnType<typeof makeGeometry>,
  architecture: CourtArchitecture, withCrowd: boolean) {
  const existing = new Set(scene.meshes)
  const tread = paint('terrace risers', '#dadad4')
  const balcony = paint('arena balcony fascia', '#e5ddcb', 0.04)
  const railCap = paint('arena balcony cap', '#eac786', 0.08)
  const aisle = paint('arena stair concrete', '#d8d7cf', 0.04)
  const aisleEdge = paint('arena stair nosing', '#efe9d8', 0.08)
  const upperSeats = [paint('arena coral seating', '#b98173', 0.08), paint('arena terracotta seating', '#a37165', 0.08)]
  const portalStone = paint('stadium portal recess', '#b7b6ae')
  const outerShell = paint('stadium lower wall', '#dadad4')
  const pixels = new DynamicTexture('stadium limestone pixels', 16, scene, true, Texture.NEAREST_NEAREST_MIPLINEAR)
  const ctx = pixels.getContext()
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 16, 16)
  for (let i = 0; i < 17; i++) {
    ctx.fillStyle = i % 5 ? '#f0efe9' : '#e3e1da'
    ctx.fillRect((i * 7) % 16, (i * 11) % 16, 2 + i % 3, i % 2 + 1)
  }
  pixels.update()
  outerShell.diffuseTexture = pixels
  const crowdPalette = ['#63869c', '#bb995e', '#69957c', '#b77b86', '#c7c0b3', '#8b80a7']
  const crowdMaterial = paint('crowd', '#ffffff', 0.05)
  const crowdHair = ['#3a2a22', '#241d1f', '#6b4630', '#8a6a48', '#59504c']
  const crowdSize = 0.62

  const galleryAudience: { x: number; y: number; z: number; yaw: number; variant: number }[] = []

  function terrace(name: string, x: number, z: number, width: number, top: number, depth: number, rotation = 0) {
    const mesh = box(name, x, top / 2, z, width, top, depth, tread)
    mesh.rotation.y = rotation
    architecture.add('terrace', { position: [x, 0, z], scale: [width, top, depth], rotation }, [mesh])
  }

  function galleryRow(x: number, z: number, top: number, width: number, rotation: number, material: typeof tread) {
    terrace('upper terrace', x, z, width, top, 0.76, rotation)
    const back = box('upper gallery seat backs', x - Math.sin(rotation) * 0.25, top + 0.14,
      z - Math.cos(rotation) * 0.25, width - 0.12, 0.23, 0.075, material)
    const pan = box('upper gallery seat pans', x, top + 0.04, z, width - 0.12, 0.08, 0.47, material)
    back.rotation.y = pan.rotation.y = rotation
    if (!withCrowd) return
    const seats = Math.floor(width / 0.41)
    for (let seat = 0; seat < seats; seat++) {
      const variant = ((Math.round(Math.abs(x * 73 + z * 37)) + seat * 17) * 29) % 19
      if (variant < 7) continue
      const along = (seat - (seats - 1) / 2) * 0.41
      galleryAudience.push({ x: x + Math.cos(rotation) * along, y: top, z: z - Math.sin(rotation) * along, yaw: rotation, variant })
    }
  }

  function stair(x: number, z: number, top: number, rotation = 0) {
    const step = box('gallery stair tread', x, top / 2, z, 0.4, top, 0.73, aisle)
    const edge = box('gallery stair edge', x + Math.sin(rotation) * 0.32, top + 0.015,
      z + Math.cos(rotation) * 0.32, 0.4, 0.03, 0.045, aisleEdge)
    step.rotation.y = edge.rotation.y = rotation
  }

  const fans: { x: number; head: Mesh; arms: TransformNode[] }[] = []
  const groups: { pivot: TransformNode; seed: number }[] = []
  function addCrowd(pivot: TransformNode, people: Mesh[], seed: number) {
    const merged = Mesh.MergeMeshes(people, true)
    if (merged) merged.parent = pivot
    groups.push({ pivot, seed })
  }

  const lookOf = (colorIndex: number, seed: number) =>
    fanPieces({ shirt: crowdPalette[colorIndex % crowdPalette.length], hair: crowdHair[Math.abs(Math.round(seed * 7)) % crowdHair.length] })
  function addSpectator(people: Mesh[], x: number, top: number, z: number, colorIndex: number) {
    const { head, body, arm } = lookOf(colorIndex, x * 5 + z * 3 + colorIndex)
    const reach = 0.1 * Math.sin(x * 9 + z * 5)
    people.push(figure('spectator', move([
      ...body, ...move(head, 0, 0.68, 0.01, reach * 2),
      ...move(arm(-1), -0.2, 0.42, 0), ...move(arm(1), 0.2, 0.42, 0),
    ], x, top + 0.075, z - 0.08, reach, crowdSize), crowdMaterial))
  }

  // Rear lower & upper stepped bowls (7 blocks across, pitch 2.57 m) + top arched facade.
  for (let block = 0; block < 7; block++) {
    const center = (block - 3) * 2.57
    const pivot = withCrowd ? new TransformNode('spectator block', scene) : undefined
    if (pivot) pivot.position.x = center
    const people: Mesh[] = []
    for (let row = 0; row < 4; row++) {
      const z = -9.55 - row * 0.72
      const height = 0.55 + row * 0.58
      terrace('rear terrace', center, z, 2.18, height, 0.74)
      if (block < 6) stair(center + 1.285, z, height)
      for (let seat = 0; seat < 5; seat++) {
        const x = (seat - 2) * 0.41 + 0.04 * Math.sin(row * 2 + seat * 3 + block)
        const offset = 0.03 * ((seat + block + row) % 3)
        architecture.spectatorSeat(center + x, height + offset, z - 0.025)
        if (!pivot) continue
        const shirtIndex = (block * 5 + seat * 3 + row * 2) % crowdPalette.length
        if (row === 0 && seat === 1) {
          const top = height + offset + 0.075
          const look = lookOf(shirtIndex, block)
          people.push(figure('front row body', move(look.body, x, top, z - 0.08, 0, crowdSize), crowdMaterial))
          const head = figure('front row head', move(look.head, 0, 0, 0, 0, crowdSize), crowdMaterial)
          head.position.set(x, top + 0.68 * crowdSize, z - 0.074)
          head.parent = pivot
          const arms = ([-1, 1] as const).map((side) => {
            const arm = new TransformNode('front row hands', scene)
            arm.parent = pivot
            arm.position.set(x + side * 0.2 * crowdSize, top + 0.42 * crowdSize, z - 0.08)
            figure('front row arm', move(look.arm(side), 0, 0, 0, 0, crowdSize), crowdMaterial).parent = arm
            return arm
          })
          fans.push({ x: center + x, head, arms })
        } else {
          addSpectator(people, x, height + offset, z, shirtIndex)
        }
      }
    }
    if (pivot) addCrowd(pivot, people, block * 1.63)
    for (let row = 0; row < 5; row++) {
      const z = -14.35 - row * 0.77
      const top = 3.53 + row * 0.56
      galleryRow(center, z, top, 2.18, 0, upperSeats[row % 2])
      if (block < 6) stair(center + 1.285, z, top)
    }
    box('upper stair portal', center, 2.84, -13.94, 0.74, 0.88, 0.08, portalStone)
  }
  box('rear concourse fascia', 0, 3.43, -13.85, 17.6, 0.38, 0.30, balcony)
  box('rear balcony rail', 0, 3.70, -13.71, 17.6, 0.11, 0.14, railCap)
  architecture.add('perimeter-rail', { position: [0, 0.17, -8.45], scale: [0.16, 0.34, 9.24], rotation: Math.PI / 2 },
    [box('rear perimeter barrier', 0, 0.17, -8.45, 9.24, 0.34, 0.16, balcony)])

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
      terrace('side terrace', x, -1.2, 0.82, top, 15.2)
      if (row === 1 || row === 2) {
        for (let seat = 0; seat < 8; seat++) {
          const y = top + (seat % 3) * 0.025
          const z = -4.3 + seat * 0.63 + row * 0.17
          architecture.spectatorSeat(x + side * 0.025, y, z - 0.08, rotation)
          if (pivot) addSpectator(people, side * row * 0.82, y, z, seat * 3 + row * 2 + (side < 0 ? 1 : 4))
        }
      }
      // 45°-chamfered lower corner steps bridging rear and side stands.
      const cx = side * (9.55 + row * 0.52)
      const cz = -9.35 - row * 0.52
      terrace('lower corner terrace', cx, cz, 2.65, 0.55 + row * 0.56, 0.74, cornerYaw)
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
        if (z < 3.9) stair(x, z + 2.5, top, rotation)
      }
      galleryRow(side * (10.05 + row * 0.55), -11.45 - row * 0.55, top, 3.7, cornerYaw, upperSeats[row % 2])
    }
    box('side concourse fascia', side * 8.72, 3.43, -1.1, 0.30, 0.38, 14.52, balcony)
    box('side balcony rail', side * 8.58, 3.70, -1.1, 0.14, 0.11, 14.52, railCap)
    const cornerFascia = box('corner concourse fascia', side * 9.75, 3.43, -10.95, 3.9, 0.38, 0.30, balcony)
    const cornerRail = box('corner balcony rail', side * 9.65, 3.70, -10.85, 3.9, 0.11, 0.14, railCap)
    cornerFascia.rotation.y = cornerRail.rotation.y = cornerYaw

    const railX = side * 4.54
    architecture.add('perimeter-rail', { position: [railX, 0.17, -0.75], scale: [0.16, 0.34, 14.8] },
      [box('perimeter barrier', railX, 0.17, -0.75, 0.16, 0.34, 14.8, balcony)])

  }
  // Close the same stone rim at the front, leaving the centre portal at plaza level.
  const stoneBatches = new Map<Mesh['material'], Mesh[]>()
  function addStone(mesh: Mesh, yaw = 0) {
    mesh.rotation.y = yaw
    if (mesh.material === outerShell) {
      const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!
      const normals = mesh.getVerticesData(VertexBuffer.NormalKind)!
      const uvs = mesh.getVerticesData(VertexBuffer.UVKind)!
      for (let i = 0, j = 0; i < positions.length; i += 3, j += 2) {
        const horizontal = Math.abs(normals[i + 1]) > 0.5
        uvs[j] = positions[i + (Math.abs(normals[i]) > 0.5 ? 2 : 0)] * 1.25
        uvs[j + 1] = positions[i + (horizontal ? 2 : 1)] * 1.25
      }
      mesh.setVerticesData(VertexBuffer.UVKind, uvs)
    }
    const batch = stoneBatches.get(mesh.material) ?? []
    batch.push(mesh)
    stoneBatches.set(mesh.material, batch)
  }
  for (const { x, z, length, yaw, bays, front } of stadiumWalls) {
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)
    const width = length / bays
    const span = length + 0.12
    const archScale = front ? stadiumArchScale(x) : 1
    if (front) {
      // Open the lower arcade above a solid sill. The continuous sill remains the walking boundary.
      addStone(box('arcade stone sill', x, 0.51, z, span, 1.06, 0.54, outerShell), yaw)
      addStone(box('arcade sill cap', x, 1.07, z, span, 0.15, 0.61, balcony), yaw)
      addStone(box('arcade recessed lintel', x, 3.74, z, span, 0.97, 0.44, portalStone), yaw)
      for (let i = 0; i <= bays; i++) {
        const jamb = Math.abs(x) < 3 && i === (x > 0 ? bays : 0)
        const along = i * width - length / 2 - (jamb ? Math.sign(x) * 0.25 : 0)
        const px = x + cos * along
        const pz = z - sin * along
        addStone(box('arcade limestone pier', px, 2.20, pz, 0.50, 2.16, 0.60, outerShell), yaw)
        addStone(box('arcade stepped capital', px, 3.18, pz, 0.83, 0.31, 0.59, balcony), yaw)
      }
    } else {
      addStone(box('stadium plinth', x, 2.10, z, span, 4.24, 0.54, outerShell), yaw)
    }
    addStone(box('stadium plinth cornice', x, 4.17, z, span, 0.15, 0.60, railCap), yaw)
    for (let i = 0; i < bays; i++) {
      const along = (i + 0.5) * width - length / 2
      const bx = x + cos * along
      const bz = z - sin * along
      architecture.stadiumFacade(bx, stadiumArchBase + 1.90 * archScale, bz, yaw, width + (front ? 0.14 : 0.035), archScale)
      if (front) {
        addStone(box('coral arcade tile', bx - sin * 0.23, 3.53, bz - cos * 0.23, width * 0.60, 0.24, 0.12, upperSeats[0]), yaw)
        continue
      }
      // Shallow block joints and coral tiles break up the tall blank plinth from either side.
      for (const face of [-1, 1]) {
        const px = bx + sin * 0.28 * face
        const pz = bz + cos * 0.28 * face
        addStone(box('sandstone pier', px, 2.08, pz, 0.28, 3.96, 0.07, balcony), yaw)
        addStone(box('coral pier tile', px, 3.15, pz, 0.32, 0.26, 0.092, upperSeats[0]), yaw)
      }
    }
  }
  const doorWidth = stadiumDoorHalf * 2
  addStone(box('stadium entry lintel', 0, 3.45, stadiumFront, doorWidth + 0.14, 1.54, 0.60, balcony))
  architecture.stadiumFacade(0, stadiumArchBase + 1.90 * 1.045, stadiumFront, Math.PI, doorWidth + 0.07, 1.045)
  for (const [x, y, z, yaw] of floodlightAnchors) architecture.stadiumFloodlight(x, y, z, yaw)

  // The near apron carries the foyer and the match camera on the same floor.
  addStone(box('stadium floor', 0, -0.15, 0.45, 26.8, 0.14, 38.1, outerShell))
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
  beamMaterial.backFaceCulling = false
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
      tessellation: 6,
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
    cone.position.copyFrom(start.add(dir.scale(beamLen / 2)))
    cone.rotationQuaternion = Quaternion.FromUnitVectorsToRef(beamUp, dir.scale(-1), new Quaternion())
    beamParts.push(cone)
  }
  const beamsMesh = Mesh.MergeMeshes(beamParts, true, true)
  if (beamsMesh) {
    beamsMesh.name = 'stadium floodlight beams'
    beamsMesh.isPickable = false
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
