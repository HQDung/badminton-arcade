import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { CourtArchitecture } from './courtArchitecture'
import { isPressureRimActive, streakSignTier } from './feel'
import { sailboatX } from './outdoor'
import { makeSunsetSkyDome } from './sunsetSky'
import { gymSign, type makeGym } from './gym'
import { color, vector } from './geometry'
import type { Point } from './game'
import type { makeGeometry } from './geometry'

export function makeVenue(scene: Scene, { paint, box, ball, blockBeam, beam }: ReturnType<typeof makeGeometry>,
  _gym: ReturnType<typeof makeGym>, architecture: CourtArchitecture) {
  const existing = new Set(scene.meshes)
  const tread = paint('terrace risers', '#dadad4')
  const balcony = paint('arena balcony fascia', '#e5ddcb', 0.04)
  const railCap = paint('arena balcony cap', '#eac786', 0.08)
  const aisle = paint('arena stair concrete', '#d8d7cf', 0.04)
  const aisleEdge = paint('arena stair nosing', '#efe9d8', 0.08)
  const upperSeats = [paint('arena coral seating', '#dd7c65', 0.08), paint('arena terracotta seating', '#c96852', 0.08)]
  const portalStone = paint('stadium portal recess', '#b7b6ae')
  const outerShell = paint('stadium lower wall', '#dadad4')
  const crowdPalette = ['#3f8fd2', '#f0b840', '#50b06e', '#e3647b', '#f2efe4', '#8d7ae0']
  const crowdShirtMaterial = paint('crowd shirts', '#ffffff', 0.05)
  const crowdClothes = crowdPalette.map((hex, i) => paint(`crowd sleeve ${i}`, hex, 0.05))
  const crowdFaces = paint('crowd faces', '#dfb28c')

  function tintMesh(mesh: Mesh, hex: string) {
    const { r, g, b } = Color3.FromHexString(hex)
    const colors = new Float32Array(mesh.getTotalVertices() * 4)
    for (let i = 0; i < colors.length; i += 4) colors.set([r, g, b, 1], i)
    mesh.setVerticesData(VertexBuffer.ColorKind, colors)
    return mesh
  }
  const galleryAudience: { x: number; y: number; z: number; yaw: number; variant: number }[] = []
  const phoneMaterial = paint('audience phone light', '#fff8d9', 1)
  phoneMaterial.disableLighting = true
  const phones = [-7.71, -5.14, 5.14, 7.71].map((x, i) => {
    const flash = ball('audience phone flash ' + i, x, 4.14 + i % 2 * 0.56, -14.30 - i % 2 * 0.77,
      0.065, 0.065, 0.065, phoneMaterial, 4)
    flash.isPickable = false
    flash.setEnabled(false)
    return flash
  })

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
  function addCrowd(pivot: TransformNode, faces: Mesh[], shirts: Mesh[], seed: number) {
    for (const meshes of [faces, shirts]) {
      const merged = Mesh.MergeMeshes(meshes, true)
      if (merged) merged.parent = pivot
    }
    groups.push({ pivot, seed })
  }

  function addSpectator(faces: Mesh[], shirts: Mesh[], x: number, top: number, z: number, colorIndex: number) {
    shirts.push(tintMesh(
      box('spectator jacket', x, top + 0.245, z - 0.08, 0.29, 0.37, 0.22, crowdShirtMaterial),
      crowdPalette[colorIndex % crowdPalette.length],
    ))
    faces.push(box('spectator head', x, top + 0.47, z - 0.07, 0.166, 0.19, 0.16, crowdFaces))
  }

  // Rear lower & upper stepped bowls (7 blocks across, pitch 2.57 m) + top arched facade.
  for (let block = 0; block < 7; block++) {
    const center = (block - 3) * 2.57
    const pivot = new TransformNode('spectator block', scene)
    pivot.position.x = center
    const faces: Mesh[] = []
    const shirts: Mesh[] = []
    for (let row = 0; row < 4; row++) {
      const z = -9.55 - row * 0.72
      const height = 0.55 + row * 0.58
      terrace('rear terrace', center, z, 2.18, height, 0.74)
      if (block < 6) stair(center + 1.285, z, height)
      for (let seat = 0; seat < 5; seat++) {
        const x = (seat - 2) * 0.41 + 0.04 * Math.sin(row * 2 + seat * 3 + block)
        const offset = 0.03 * ((seat + block + row) % 3)
        architecture.spectatorSeat(center + x, height + offset, z - 0.025)
        const shirtIndex = (block * 5 + seat * 3 + row * 2) % crowdPalette.length
        if (row === 0 && seat === 1) {
          const top = height + offset
          const jacket = crowdClothes[shirtIndex]
          shirts.push(tintMesh(
            box('spectator jacket', x, top + 0.245, z - 0.08, 0.29, 0.37, 0.22, crowdShirtMaterial),
            crowdPalette[shirtIndex],
          ))
          const head = box('front row head', x, top + 0.47, z - 0.07, 0.166, 0.19, 0.16, crowdFaces)
          head.parent = pivot
          const arms = [-1, 1].map((side) => {
            const arm = new TransformNode('front row hands', scene)
            arm.parent = pivot
            arm.position.set(x + side * 0.132, top + 0.33, z - 0.055)
            blockBeam('front row sleeve', vector(0, 0, 0), vector(0, -0.11, 0.09), 0.06, jacket).parent = arm
            box('front row hand', 0, -0.105, 0.096, 0.052, 0.055, 0.052, crowdFaces).parent = arm
            return arm
          })
          fans.push({ x: center + x, head, arms })
        } else {
          addSpectator(faces, shirts, x, height + offset, z, shirtIndex)
        }
      }
    }
    addCrowd(pivot, faces, shirts, block * 1.63)
    for (let row = 0; row < 5; row++) {
      const z = -14.35 - row * 0.77
      const top = 3.53 + row * 0.56
      galleryRow(center, z, top, 2.18, 0, upperSeats[row % 2])
      if (block < 6) stair(center + 1.285, z, top)
    }
    box('upper stair portal', center, 2.84, -13.94, 0.74, 0.88, 0.08, portalStone)
    architecture.stadiumFacade(center, 6.15, -18.35, 0)
  }
  box('rear concourse fascia', 0, 3.43, -13.85, 17.6, 0.38, 0.30, balcony)
  box('rear balcony rail', 0, 3.70, -13.71, 17.6, 0.11, 0.14, railCap)
  box('rear outer plinth', 0, 2.12, -18.35, 18.0, 4.25, 0.54, outerShell)
  architecture.add('perimeter-rail', { position: [0, 0.17, -8.45], scale: [0.16, 0.34, 9.24], rotation: Math.PI / 2 },
    [box('rear perimeter barrier', 0, 0.17, -8.45, 9.24, 0.34, 0.16, balcony)])

  // Side lower & upper bowls + 45°-chamfered stadium corners + arched exterior facade.
  const diagStep = 2.57 * Math.SQRT1_2
  for (const side of [-1, 1]) {
    const pivot = new TransformNode('side spectator block', scene)
    pivot.position.x = side * 5.25
    const faces: Mesh[] = []
    const shirts: Mesh[] = []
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
          addSpectator(faces, shirts, side * row * 0.82, y, z, seat * 3 + row * 2 + (side < 0 ? 1 : 4))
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
    addCrowd(pivot, faces, shirts, side < 0 ? 2.4 : 5.6)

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

    // 45° chamfered exterior facade (2 bays) + side exterior facade (8 bays) + lower stone plinth.
    for (let bay = 0; bay < 2; bay++) {
      const step = (bay + 0.5) * diagStep
      const fx = side * (8.995 + step)
      const fz = -18.35 + step
      architecture.stadiumFacade(fx, 6.15, fz, cornerYaw)
    }
    const cornerPlinth = box('corner outer plinth', side * 10.81, 2.12, -16.53, 5.2, 4.25, 0.54, outerShell)
    cornerPlinth.rotation.y = cornerYaw

    for (let bay = 0; bay < 8; bay++) {
      const fz = -14.715 + (bay + 0.5) * 2.57
      architecture.stadiumFacade(side * 12.66, 6.15, fz, rotation)
    }
    box('side outer plinth', side * 12.66, 2.12, -4.43, 0.54, 4.25, 20.6, outerShell)
  }

  // Rim-mounted open-air stadium floodlight boards facing inward (9 fixtures).
  const floodlightAnchors: [number, number, number, number][] = [
    [-5.14, 8.05, -18.35, 0],
    [0, 8.05, -18.35, 0],
    [5.14, 8.05, -18.35, 0],
  ]
  for (const side of [-1, 1]) {
    floodlightAnchors.push(
      [side * 10.81, 8.05, -16.53, -side * Math.PI / 4],
      [side * 12.66, 8.05, -8.29, -side * Math.PI / 2],
      [side * 12.66, 8.05, -0.58, -side * Math.PI / 2],
    )
  }
  for (const [fx, fy, fz, rot] of floodlightAnchors) {
    architecture.stadiumFloodlight(fx, fy, fz, rot)
  }

  // Exterior Minecraft landscape (concourse floor, meadow grass, blocky roads, seawall, ocean) — 1 draw call.
  const worldMaterial = paint('stadium world blocks', '#ffffff', 0.04)
  const worldParts: Mesh[] = []
  function worldBlock(hex: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
    const mesh = box('world block', x, y, z, w, h, d, worldMaterial)
    if (yaw) mesh.rotation.y = yaw
    const { r, g, b } = Color3.FromHexString(hex)
    const colors = new Float32Array(mesh.getTotalVertices() * 4)
    for (let i = 0; i < colors.length; i += 4) colors.set([r, g, b, 1], i)
    mesh.setVerticesData(VertexBuffer.ColorKind, colors)
    worldParts.push(mesh)
  }
  // Light stone stadium base floor extending cleanly beyond near camera frustum (z = +16).
  worldBlock('#dbd9d0', 0, -0.14, -2.2, 26.8, 0.12, 36.4)
  // Blocky Minecraft paver accents along the foreground concourse apron behind the court deck.
  for (let i = -4; i <= 4; i++) {
    worldBlock(i % 2 === 0 ? '#e3ded0' : '#d5d2c7', i * 1.45, -0.075, 10.15, 1.4, 0.02, 1.8)
    worldBlock(i % 2 === 0 ? '#d5d2c7' : '#e3ded0', i * 1.45, -0.075, 12.05, 1.4, 0.02, 1.8)
  }
  worldBlock('#eac786', 0, -0.072, 9.20, 12.6, 0.025, 0.16)
  // Outer sunlit stone promenade surrounding the stadium arches.
  worldBlock('#e5ddcb', 0, -0.18, -3.2, 34.4, 0.12, 43.2)
  worldBlock('#f0e8d6', 0, -0.11, -24.7, 34.8, 0.06, 0.35)
  for (const side of [-1, 1]) {
    worldBlock('#f0e8d6', side * 17.25, -0.11, -3.2, 0.35, 0.06, 43.6)
  }
  // Lush Minecraft meadow lawn around the stadium island (with gentle stepped grassy berm visible through outer arches).
  worldBlock('#67b46a', 0, -0.27, -10, 104, 0.18, 72)
  for (let i = -5; i <= 5; i++) {
    worldBlock(i % 2 === 0 ? '#5fa963' : '#72be73', i * 9.2, -0.175, -34.5, 8.8, 0.02, 19)
  }
  // Blocky exterior avenue + raised curbs + dashed lane stripes flanking the stadium.
  for (const side of [-1, 1]) {
    worldBlock('#637380', side * 24.5, -0.17, -10, 5.4, 0.04, 62)
    worldBlock('#e5ddcb', side * 21.65, -0.13, -10, 0.38, 0.12, 62)
    worldBlock('#e5ddcb', side * 27.35, -0.13, -10, 0.38, 0.12, 62)
    for (let z = -36; z <= 12; z += 4.2) {
      worldBlock('#f3d26e', side * 24.5, -0.145, z, 0.28, 0.02, 1.9)
    }
  }
  worldBlock('#637380', 0, -0.17, -30.5, 54.4, 0.04, 5.2)
  worldBlock('#e5ddcb', 0, -0.13, -27.75, 54.4, 0.12, 0.38)
  worldBlock('#e5ddcb', 0, -0.13, -33.25, 54.4, 0.12, 0.38)
  for (let x = -22; x <= 22; x += 4.4) {
    worldBlock('#f3d26e', x, -0.145, -30.5, 2.0, 0.02, 0.28)
  }
  // Coastal blocky seawall, white sea foam, deep sunset ocean & layered coastal mountains on the horizon.
  worldBlock('#dad8ce', 0, -0.35, -46.2, 106, 0.42, 0.8)
  for (const side of [-1, 1]) {
    worldBlock('#dad8ce', side * 52.2, -0.35, -10, 0.8, 0.42, 73.2)
  }
  worldBlock('#dff4f8', 0, -0.49, -46.9, 108, 0.05, 0.85)
  worldBlock('#b6e1eb', 0, -0.52, -47.7, 106, 0.04, 0.7)
  worldBlock('#24688a', 0, -0.54, -52, 128, 0.06, 12)
  worldBlock('#1b5274', 0, -0.60, -68, 340, 0.10, 240)
  // Asymmetric coastal mountain silhouettes across the distant court ocean horizon (0 extra draw calls).
  for (const [mx, mz, bw, ph, lean] of [
    [-46, -92, 34, 17, 1], [-18, -98, 40, 21, -1], [24, -102, 36, 18, 1], [54, -88, 32, 15, -1],
  ] as const) {
    worldBlock('#2e543a', mx, 1.2, mz, bw * 1.05, 3.0, bw * 0.8)
    worldBlock('#3f4b73', mx - lean * bw * 0.08, ph * 0.38 - 0.5, mz, bw * 0.72, ph * 0.42, bw * 0.62)
    worldBlock('#cf7f7a', mx + lean * bw * 0.16, ph * 0.56 - 0.5, mz + 0.8, bw * 0.44, ph * 0.34, bw * 0.45)
    worldBlock('#e39a7b', mx + lean * bw * 0.05, ph * 0.85 - 0.5, mz, bw * 0.22, ph * 0.18, bw * 0.22)
  }
  const worldMesh = Mesh.MergeMeshes(worldParts, true, true)
  if (worldMesh) {
    worldMesh.name = 'stadium landscape'
    worldMesh.isPickable = false
    worldMesh.freezeWorldMatrix()
  }

  // Seamless spherical sunset sky dome synchronized with plaza + smooth transition to starry night.
  const skyDome = makeSunsetSkyDome(scene, 145, 0, -10)

  // Glowing sunset voxel sun + golden shimmer path on the court horizon ocean (1 draw call, fades into night).
  const courtSunMat = paint('stadium sunset sun', '#ffffff', 1)
  courtSunMat.disableLighting = true
  courtSunMat.fogEnabled = false
  const courtSunParts: Mesh[] = [
    tintMesh(box('court sun core', 12, 11.5, -112, 11, 11, 2, courtSunMat), '#fff9cc'),
    tintMesh(box('court sun inner', 12, 11.5, -113.5, 16, 16, 1.4, courtSunMat), '#ffd066'),
    tintMesh(box('court sun outer', 12, 11.5, -115, 22, 22, 1.0, courtSunMat), '#ff8f45'),
  ]
  for (let i = 0; i < 12; i++) {
    const t = i / 11
    courtSunParts.push(tintMesh(
      box('court ocean shimmer', 12 - t * 3 + Math.sin(i * 2.1) * 1.4, -0.50, -102 + t * 52, 4.5 + t * 7.2, 0.04, 1.8, courtSunMat),
      i % 2 === 0 ? '#ffe484' : '#ffa74a',
    ))
  }
  const courtSunMesh = Mesh.MergeMeshes(courtSunParts, true, true)
  if (courtSunMesh) {
    courtSunMesh.name = 'stadium sunset sun'
    courtSunMesh.isPickable = false
    courtSunMesh.freezeWorldMatrix()
  }

  // Asymmetric 3-tone sunset voxel clouds well above the stadium rim and shuttle trajectory — 1 draw call.
  const cloudMaterial = paint('stadium voxel clouds', '#ffffff')
  cloudMaterial.disableLighting = true
  cloudMaterial.emissiveColor.copyFromFloats(1, 1, 1)
  cloudMaterial.fogEnabled = false
  const cloudParts: Mesh[] = []
  function cloudBlock(hex: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = box('voxel cloud', x, y, z, w, h, d, cloudMaterial)
    const { r, g, b } = Color3.FromHexString(hex)
    const colors = new Float32Array(mesh.getTotalVertices() * 4)
    for (let i = 0; i < colors.length; i += 4) colors.set([r, g, b, 1], i)
    mesh.setVerticesData(VertexBuffer.ColorKind, colors)
    cloudParts.push(mesh)
  }
  for (const [cx, cy, cz, scaleX] of [
    [-21, 18.8, -54, 1.05],
    [-4.5, 21.4, -64, 0.95],
    [16, 19.2, -56, 1.1],
    [-12, 26.8, -62, 0.88],
    [11, 28.4, -66, 0.82],
    [32, 17.5, -50, 0.85],
    [-34, 17.2, -48, 0.9],
  ]) {
    cloudBlock('#a95978', cx, cy - 0.14, cz, 8.8 * scaleX, 0.42, 3.6)
    cloudBlock('#ff9f5a', cx - 0.5 * scaleX, cy + 0.42, cz, 7.6 * scaleX, 0.78, 3.2)
    cloudBlock('#ffd89b', cx - 1.2 * scaleX, cy + 1.12, cz - 0.25, 4.8 * scaleX, 0.62, 2.5)
  }
  const cloudsMesh = Mesh.MergeMeshes(cloudParts, true, true)
  if (cloudsMesh) {
    cloudsMesh.name = 'stadium clouds'
    cloudsMesh.isPickable = false
    cloudsMesh.freezeWorldMatrix()
  }

  // Blocky Minecraft voxel stars across the upper sky dome in front of camera — 1 draw call (night only).
  const starMaterial = paint('stadium voxel stars', '#ffffff')
  starMaterial.disableLighting = true
  starMaterial.emissiveColor.copyFromFloats(1, 1, 1)
  starMaterial.fogEnabled = false
  starMaterial.alpha = 0
  const starParts: Mesh[] = []
  const starPalette = ['#ffffff', '#dceeff', '#c4e0ff', '#fff3c4']
  for (let i = 0; i < 72; i++) {
    const h1 = Math.sin(i * 127.1 + 311.7) * 43758.5453
    const h2 = Math.sin(i * 269.5 + 183.3) * 43758.5453
    const h3 = Math.sin(i * 419.2 + 73.1) * 43758.5453
    const u = h1 - Math.floor(h1)
    const v = h2 - Math.floor(h2)
    const w = h3 - Math.floor(h3)
    const sx = (u - 0.5) * 86
    const sy = 15.2 + v * 20.5
    const sz = -68 + w * 32
    const size = i % 7 === 0 ? 0.48 : i % 3 === 0 ? 0.34 : 0.24
    const star = box('voxel star', sx, sy, sz, size, size, size, starMaterial)
    tintMesh(star, starPalette[i % starPalette.length])
    starParts.push(star)
  }
  const starsMesh = Mesh.MergeMeshes(starParts, true, true)
  if (starsMesh) {
    starsMesh.name = 'stadium night stars'
    starsMesh.isPickable = false
    starsMesh.setEnabled(false)
    starsMesh.freezeWorldMatrix()
  }

  // Soft translucent floodlight beams angled down from all 9 stadium lamps — 1 draw call (night only).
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

  architecture.signFrame(0, 4.35, -13.862, 4.52, 1.075)
  gymSign(scene, { paint, box, ball, beam, blockBeam }, 'Sân đấu đơn', '#e9f6ef', 0, 4.35, -13.82, 4.35, 0.92)

  // Camera-facing Minecraft Streak LED sign + 2 flanking blocky light columns (STREAK 5+ / 10+).
  const streakTexture = new DynamicTexture('streak led texture', { width: 512, height: 96 }, scene, true)
  streakTexture.update()
  const streakSignMaterial = paint('streak led sign', '#ffffff')
  streakSignMaterial.disableLighting = true
  streakSignMaterial.emissiveTexture = streakTexture
  streakSignMaterial.backFaceCulling = false
  const streakSign = CreatePlane('streak led board', { width: 3.4, height: 0.62 }, scene)
  streakSign.position.set(0, 5.28, -13.80)
  streakSign.material = streakSignMaterial
  streakSign.isPickable = false
  streakSign.setEnabled(false)
  streakSign.freezeWorldMatrix()

  const streakColumnMaterial = paint('streak light columns', '#d3f65a', 1)
  streakColumnMaterial.disableLighting = true
  const streakColumns = Mesh.MergeMeshes([
    box('streak column left', -2.56, 4.35, -13.80, 0.24, 1.08, 0.16, streakColumnMaterial),
    box('streak column right', 2.56, 4.35, -13.80, 0.24, 1.08, 0.16, streakColumnMaterial),
  ], true, true)
  if (streakColumns) {
    streakColumns.name = 'streak light columns'
    streakColumns.isPickable = false
    streakColumns.setEnabled(false)
    streakColumns.freezeWorldMatrix()
  }
  let lastStreakTier: 0 | 1 | 2 = 0
  const tier1Color = color('#d3f65a')
  const tier2Color = color('#ff9a2e')
  function drawStreakTexture(tier: 1 | 2) {
    const ctx = streakTexture.getContext()
    ctx.fillStyle = tier === 2 ? '#451508' : '#122b20'
    ctx.fillRect(0, 0, 512, 96)
    ctx.strokeStyle = tier === 2 ? '#ff9a2e' : '#d3f65a'
    ctx.lineWidth = 8
    ctx.strokeRect(4, 4, 504, 88)
    ctx.fillStyle = tier === 2 ? '#fff099' : '#d3f65a'
    ctx.font = '900 54px system-ui'
    const label = tier === 2 ? '🔥 STREAK 10+ 🔥' : '★ STREAK 5+ ★'
    ctx.fillText(label, (512 - Math.min(470, ctx.measureText(label).width)) / 2, 66, 470)
    streakTexture.update()
  }
  // Glowing blocky court perimeter rim activated at streak >= 10 (1 static merged mesh).
  const rimMaterial = paint('court pressure rim', '#ff9a2e', 1)
  rimMaterial.disableLighting = true
  rimMaterial.emissiveColor = color('#ff9a2e')
  const courtPressureRim = Mesh.MergeMeshes([
    box('rim left', -3.14, 0.018, 0, 0.09, 0.022, 13.62, rimMaterial),
    box('rim right', 3.14, 0.018, 0, 0.09, 0.022, 13.62, rimMaterial),
    box('rim far', 0, 0.018, -6.78, 6.37, 0.022, 0.09, rimMaterial),
    box('rim near', 0, 0.018, 6.78, 6.37, 0.022, 0.09, rimMaterial),
  ], true, true)
  if (courtPressureRim) {
    courtPressureRim.name = 'court pressure rim'
    courtPressureRim.isPickable = false
    courtPressureRim.setEnabled(false)
    courtPressureRim.freezeWorldMatrix()
  }

  function setStreakLights(streak: number, at: number, reducedMotion: boolean) {
    const tier = streakSignTier(streak)
    const active = tier > 0
    const rimActive = isPressureRimActive(streak)
    streakSign.setEnabled(active)
    streakColumns?.setEnabled(active)
    courtPressureRim?.setEnabled(rimActive)
    if (rimActive) {
      const rimPulse = reducedMotion ? 0.92 : 0.65 + 0.35 * Math.sin(at * 0.014)
      tier2Color.scaleToRef(rimPulse, rimMaterial.emissiveColor)
      rimMaterial.alpha = reducedMotion ? 0.85 : 0.68 + 0.27 * rimPulse
    }
    if (tier === 0) {
      lastStreakTier = 0
      return
    }
    if (tier !== lastStreakTier) {
      lastStreakTier = tier
      drawStreakTexture(tier)
    }
    const pulse = reducedMotion ? 1 : 0.72 + 0.28 * Math.sin(at * (tier === 2 ? 0.016 : 0.0085))
    const base = tier === 2 ? tier2Color : tier1Color
    base.scaleToRef(pulse, streakColumnMaterial.emissiveColor)
    streakSignMaterial.alpha = reducedMotion ? 1 : 0.85 + 0.15 * pulse
  }

  // 2 blocky Minecraft sailboats drifting slowly on the horizon ocean — 1 draw call via thinInstances.
  const boatParts = [
    tintMesh(box('boat hull', 0, 0.35, 0, 3.6, 0.72, 1.35, worldMaterial), '#b56e45'),
    tintMesh(box('boat deck', 0, 0.76, 0, 3.2, 0.14, 1.15, worldMaterial), '#e5c89e'),
    tintMesh(box('boat mast', -0.1, 2.35, 0, 0.22, 3.2, 0.22, worldMaterial), '#5c4130'),
    tintMesh(box('boat sail', 0.45, 2.55, 0, 1.85, 2.25, 0.14, worldMaterial), '#fff9eb'),
    tintMesh(box('boat pennant', -0.45, 3.82, 0, 0.75, 0.32, 0.12, worldMaterial), '#e3645b'),
  ]
  const sailboatsMesh = Mesh.MergeMeshes(boatParts, true, true)
  const boatConfigs = [
    { baseX: -18, z: -59, speed: 0.42, scale: 1.05 },
    { baseX: 24, z: -74, speed: -0.32, scale: 1.25 },
  ]
  const boatMatrices = new Float32Array(boatConfigs.length * 16)
  const boatMat = Matrix.Identity()
  const boatScale = Vector3.One()
  const boatRot = Quaternion.Identity()
  const boatPos = Vector3.Zero()
  let glbHorizonBoats: TransformNode[] = []
  let sailboatsRequested = false
  function loadSailboats() {
    if (sailboatsRequested) return
    sailboatsRequested = true
    void import('./clubProps').then(({ loadSunsetSailboats }) => {
      if (scene.isDisposed) return
      return loadSunsetSailboats(scene, boatConfigs.length).then((boats) => {
        if (scene.isDisposed || boats.length !== boatConfigs.length) return
        glbHorizonBoats = boats
        sailboatsMesh?.setEnabled(false)
        updateSailboats(performance.now())
      })
    }).catch(() => {})
  }

  function updateSailboats(at: number) {
    if (glbHorizonBoats.length === boatConfigs.length) {
      for (let i = 0; i < boatConfigs.length; i++) {
        const cfg = boatConfigs[i]
        const x = sailboatX(cfg.baseX, cfg.speed, at, 44)
        const boat = glbHorizonBoats[i]
        boat.position.set(x, -0.52 + Math.sin(at * 0.0018 + i) * 0.08, cfg.z)
        boat.rotation.set(Math.sin(at * 0.0014 + i) * 0.04, cfg.speed > 0 ? Math.PI / 2 : -Math.PI / 2, 0)
        boat.scaling.setAll(cfg.scale)
      }
      return
    }
    if (!sailboatsMesh) return
    for (let i = 0; i < boatConfigs.length; i++) {
      const cfg = boatConfigs[i]
      const x = sailboatX(cfg.baseX, cfg.speed, at, 44)
      Quaternion.FromEulerAnglesToRef(0, cfg.speed < 0 ? Math.PI : 0, Math.sin(at * 0.0014 + i) * 0.04, boatRot)
      Matrix.ComposeToRef(boatScale.setAll(cfg.scale), boatRot, boatPos.set(x, -0.52, cfg.z), boatMat)
      boatMat.copyToArray(boatMatrices, i * 16)
    }
    sailboatsMesh.thinInstanceSetBuffer('matrix', boatMatrices, 16, false)
  }
  if (sailboatsMesh) {
    sailboatsMesh.name = 'stadium voxel sailboats'
    sailboatsMesh.isPickable = false
    sailboatsMesh.alwaysSelectAsActiveMesh = true
    updateSailboats(0)
  }

  const replaceable = new Set([
    ...phones,
    skyDome.mesh,
    streakSign,
    ...(courtSunMesh ? [courtSunMesh] : []),
    ...(streakColumns ? [streakColumns] : []),
    ...(courtPressureRim ? [courtPressureRim] : []),
    ...(sailboatsMesh ? [sailboatsMesh] : []),
    ...(worldMesh ? [worldMesh] : []),
    ...(cloudsMesh ? [cloudsMesh] : []),
    ...(starsMesh ? [starsMesh] : []),
    ...(beamsMesh ? [beamsMesh] : []),
  ])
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

  // The upper galleries stay populated when the governor turns off animated spectators.
  const visitorMaterial = paint('upper gallery crowd', '#ffffff', 0.05)
  const jacket = box('gallery jacket source', 0, 0.217, -0.045, 0.245, 0.33, 0.20, visitorMaterial)
  const head = box('gallery head source', 0, 0.445, -0.04, 0.145, 0.155, 0.14, visitorMaterial)
  const galleryCrowd = Mesh.MergeMeshes([jacket, head], true)!
  galleryCrowd.name = 'upper gallery audience'
  galleryCrowd.isPickable = false
  const poses = new Float32Array(galleryAudience.length * 16)
  const tints = new Float32Array(galleryAudience.length * 4)
  const palette = ['#4fa3e3', '#f2c14e', '#65c47c', '#f5f1e6', '#ea7a91', '#9c8be2'].map(color)
  const pose = Matrix.Identity()
  const rotation = Quaternion.Identity()
  const scale = Vector3.One()
  const place = Vector3.Zero()
  for (const [index, { x, y, z, yaw, variant }] of galleryAudience.entries()) {
    place.set(x, y, z)
    scale.setAll(0.89 + variant % 5 * 0.035)
    Quaternion.FromEulerAnglesToRef(0, yaw, 0, rotation)
    Matrix.ComposeToRef(scale, rotation, place, pose)
    pose.copyToArray(poses, index * 16)
    const tint = palette[variant % palette.length]
    tints.set([tint.r, tint.g, tint.b, 1], index * 4)
  }
  galleryCrowd.thinInstanceSetBuffer('matrix', poses, 16)
  galleryCrowd.thinInstanceSetBuffer('color', tints, 4)
  galleryCrowd.freezeWorldMatrix()

  let litPhone = -1
  function phoneFlashes(at: number, visible: boolean) {
    const cycle = Math.floor(at / 4760)
    const age = at - cycle * 4760
    const next = visible && age >= 3730 && age < 3805 ? cycle % phones.length : -1
    if (next === litPhone) return
    if (litPhone >= 0) phones[litPhone].setEnabled(false)
    if (next >= 0) phones[next].setEnabled(true)
    litPhone = next
  }

  function crowd(at: number, reaction: number, fireWave = 0) {
    for (const { pivot, seed } of groups) {
      const wave = Math.sin(at * (fireWave > 0 ? 0.011 : 0.004) + seed * (fireWave > 0 ? 1.45 : 1))
      const boost = reaction + fireWave * 0.65
      pivot.position.y = boost * (0.085 + 0.18 * Math.max(0, wave)) + Math.sin(at * 0.0018 + seed) * 0.024
      pivot.rotation.z = wave * (0.004 + boost * 0.018)
    }
  }

  let crowdMoving = false
  function rallyCrowd(at: number, point: Point, applauseAge: number, simplified: boolean, hush = false, fireCheerAge = -1) {
    if (!simplified) updateSailboats(at)
    if (simplified && !crowdMoving) return
    crowdMoving = !simplified
    const clap = simplified || hush || applauseAge < 0 ? 0 :
      Math.max(0, 1 - applauseAge / 980) * (0.38 + 0.62 * Math.abs(Math.sin(applauseAge / 74)))
    const fireWave = simplified || hush || fireCheerAge < 0 || fireCheerAge >= 1200 ? 0
      : Math.max(0, 1 - fireCheerAge / 1200)
    if (simplified) {
      for (const { pivot } of groups) {
        pivot.position.y = 0
        pivot.rotation.z = 0
      }
    } else {
      crowd(hush ? 0 : at, clap * 0.36, fireWave)
    }
    for (const [index, { x, head, arms }] of fans.entries()) {
      const phaseClap = Math.max(clap, fireWave * (0.55 + 0.45 * Math.abs(Math.sin(at * 0.014 + index * 0.85))))
      head.rotation.y = simplified ? 0 : Math.max(-0.48, Math.min(0.48, (point.x - x) * 0.095))
      head.rotation.x = simplified ? 0 : -Math.min(0.18, point.y * 0.05)
      arms[0].rotation.set(-phaseClap * 1.32, 0, phaseClap * 0.82)
      arms[1].rotation.set(-phaseClap * 1.32, 0, -phaseClap * 0.82)
    }
  }

  const dayWorldTint = color('#ffffff')
  const nightWorldTint = color('#5f738f')
  function setAtmosphere(night: number) {
    const t = Math.max(0, Math.min(1, night))
    skyDome.setNight(t)
    Color3.LerpToRef(dayWorldTint, nightWorldTint, t, worldMaterial.diffuseColor)
    if (courtSunMesh) {
      courtSunMat.alpha = Math.max(0, 1 - t * 1.45)
      courtSunMesh.setEnabled(t < 0.72)
    }
    if (cloudsMesh) {
      cloudMaterial.alpha = Math.max(0, 1 - t * 1.35)
      cloudsMesh.setEnabled(t < 0.75)
    }
    if (starsMesh) {
      const starAlpha = Math.max(0, Math.min(1, (t - 0.12) / 0.65))
      starMaterial.alpha = starAlpha
      starsMesh.setEnabled(starAlpha > 0.01)
    }
    if (beamsMesh) {
      const beamAlpha = Math.max(0, (t - 0.08) / 0.92) * 0.12
      beamMaterial.alpha = beamAlpha
      beamsMesh.setEnabled(beamAlpha > 0.004)
    }
    const flashScale = 1 + t * 0.45
    for (const flash of phones) flash.scaling.setAll(flashScale)
  }

  function showCrowd(visible: boolean) {
    for (const { pivot } of groups) pivot.setEnabled(visible)
  }

  return { rallyCrowd, showCrowd, phoneFlashes, setAtmosphere, setStreakLights, loadSailboats }
}
