import { shadeCloud } from '../../../../cloudShape'
import { makeMountainBackdrop } from '../../../../mountainRange'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { CourtArchitecture } from './courtArchitecture'
import { isPressureRimActive, streakSignTier } from '../../gameplay/feel'
import { sailboatX } from '../../../../outdoor'
import { makeStadiumSky, sunDisc } from '../../../../sunsetSky'
import { gymSign } from './gym'
import { crowdPalette, makeFloodlightBeams, makeStadiumBowl, tintMesh } from '../../../../stadiumBowl'
import { color, vector } from '../../../../geometry'
import type { Point } from '../../gameplay/game'
import type { makeGeometry } from '../../../../geometry'
import { move } from '../../../../itemShapes'
import { fanPieces } from '../../../../peopleShapes'
import { sailboat } from '../../../../sceneryShapes'
import { loftData } from '../../../../roundShapes'

export function makeVenue(scene: Scene, geometry: ReturnType<typeof makeGeometry>, architecture: CourtArchitecture) {
  const { paint, box, soft, ball, blockBeam, beam } = geometry
  const originalRoots = new Set(scene.rootNodes)
  const stadium = new TransformNode('stadium scenery', scene)
  const { fans, groups, galleryAudience } = makeStadiumBowl(scene, geometry, architecture, true)
  const setFloodlightBeams = makeFloodlightBeams(scene, geometry)
  const existing = new Set(scene.meshes)
  const phoneMaterial = paint('audience phone light', '#fff8d9', 1)
  phoneMaterial.disableLighting = true
  const phones = [-7.71, -5.14, 5.14, 7.71].map((x, i) => {
    const flash = ball('audience phone flash ' + i, x, 4.14 + i % 2 * 0.56, -14.30 - i % 2 * 0.77,
      0.065, 0.065, 0.065, phoneMaterial, 4)
    flash.isPickable = false
    flash.setEnabled(false)
    return flash
  })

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
  // Frame the court with the same headlands, leaving a gap behind the net and the sunset.
  const mountains = makeMountainBackdrop(scene, worldMaterial, 'court mountain backdrop', [
    { x: -53, z: -108, width: 85, depth: 53, height: 46, turn: -0.12, haze: 0.58 },
    { x: 53, z: -115, width: 94, depth: 55, height: 45, turn: 0.24, haze: 0.64 },
    { x: -46, z: -78, width: 68, depth: 42, height: 34, turn: 0.24 },
    { x: 54, z: -83, width: 74, depth: 45, height: 36, turn: -0.42 },
  ])
  const worldMesh = Mesh.MergeMeshes(worldParts, true, true)
  if (worldMesh) {
    worldMesh.name = 'stadium landscape'
    worldMesh.isPickable = false
    worldMesh.freezeWorldMatrix()
  }

  // Seamless spherical sunset sky dome synchronized with plaza + smooth transition to starry night.
  const skyDome = makeStadiumSky(scene, geometry)

  // Glowing sunset above the court horizon (one draw call, fades into night).
  const courtSunMat = paint('stadium sunset sun', '#ffffff', 1)
  courtSunMat.disableLighting = true
  courtSunMat.fogEnabled = false
  const courtSunParts: Mesh[] = [
    tintMesh(sunDisc(scene, 'court sun core', 11, 2, 0, courtSunMat), '#fff9cc'),
    tintMesh(sunDisc(scene, 'court sun inner', 16, 1.4, 1.5, courtSunMat), '#ffd066'),
    tintMesh(sunDisc(scene, 'court sun outer', 22, 1.0, 3, courtSunMat), '#ff8f45'),
  ]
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
  for (const [cx, cy, cz, scaleX] of [
    [-36, 27, -76, 0.92], [24, 28.5, -84, 0.98],
    [-46, 25, -102, 0.72], [42, 26.5, -108, 0.76],
  ]) {
    for (const [dx, dy, dz, w, h, d] of [
      [-0.64, 0.22, 0, 7.5, 1.48, 3.6],
      [2.45, 0.12, -0.22, 3.9, 1.02, 2.85],
      [-1.22, 0.81, -0.25, 5.4, 1.24, 2.75],
    ]) {
      const puff = ball('stadium cloud lobe', cx + dx * scaleX, cy + dy, cz + dz, w * scaleX, h, d, cloudMaterial, 8)
      cloudParts.push(shadeCloud(puff, cy - 0.64, cy + 0.28, cy + 1.2))
    }
  }
  const cloudsMesh = Mesh.MergeMeshes(cloudParts, true, true)
  if (cloudsMesh) {
    cloudsMesh.name = 'stadium clouds'
    cloudsMesh.isPickable = false
  }

  architecture.signFrame(0, 4.35, -13.862, 4.52, 1.075)
  gymSign(scene, geometry, 'Shuttle emblem', '#e9f6ef', 0, 4.35, -13.82, 4.35, 0.92, true)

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
    ...[-2.56, 2.56].map((x) => geometry.shaped('streak column', x, 4.35, -13.80, loftData([[0, -0.47, 0, 0.1, 0.08], [0, 0.47, 0, 0.1, 0.08]], { sides: 16, ends: 1 }), streakColumnMaterial)),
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

  // Two sailboats drifting slowly on the horizon ocean — 1 draw call via thinInstances.
  const sailboatsMesh = geometry.figure('stadium sailboats', sailboat(), worldMaterial)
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
    void import('../../../../clubProps').then(({ loadSunsetSailboats }) => {
      if (scene.isDisposed) return
      return loadSunsetSailboats(scene, boatConfigs.length).then((boats) => {
        if (scene.isDisposed || boats.length !== boatConfigs.length) return
        glbHorizonBoats = boats
        for (const boat of boats) boat.parent = stadium
        sailboatsMesh.setEnabled(false)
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
    for (let i = 0; i < boatConfigs.length; i++) {
      const cfg = boatConfigs[i]
      const x = sailboatX(cfg.baseX, cfg.speed, at, 44)
      Quaternion.FromEulerAnglesToRef(0, cfg.speed < 0 ? Math.PI : 0, Math.sin(at * 0.0014 + i) * 0.04, boatRot)
      Matrix.ComposeToRef(boatScale.setAll(cfg.scale), boatRot, boatPos.set(x, -0.52, cfg.z), boatMat)
      boatMat.copyToArray(boatMatrices, i * 16)
    }
    sailboatsMesh.thinInstanceBufferUpdated('matrix')
  }
  sailboatsMesh.isPickable = false
  sailboatsMesh.alwaysSelectAsActiveMesh = true
  sailboatsMesh.thinInstanceSetBuffer('matrix', boatMatrices, 16, false)
  updateSailboats(0)

  const replaceable = new Set([
    ...phones,
    skyDome.mesh,
    mountains,
    streakSign,
    ...(courtSunMesh ? [courtSunMesh] : []),
    ...(streakColumns ? [streakColumns] : []),
    ...(courtPressureRim ? [courtPressureRim] : []),
    sailboatsMesh,
    ...(worldMesh ? [worldMesh] : []),
    ...(cloudsMesh ? [cloudsMesh] : []),
    skyDome.stars,
  ])
  for (const mesh of replaceable) if (mesh !== cloudsMesh) mesh.freezeWorldMatrix()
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
  // Clothes take each visitor's colour; faces and hair keep their own.
  const visitor = fanPieces({ shirt: '#ffffff', pants: '#b9bec6' })
  const galleryCrowd = geometry.figure('upper gallery audience', move([
    visitor.body[0], ...move(visitor.arm(-1).slice(0, 1), -0.2, 0.42, 0), ...move(visitor.arm(1).slice(0, 1), 0.2, 0.42, 0),
  ], 0, 0.075, -0.05, 0, 0.6), visitorMaterial)
  const galleryHeads = geometry.figure('upper gallery faces', move(visitor.head.slice(0, 2), 0, 0.075 + 0.68 * 0.6, -0.045, 0, 0.6), visitorMaterial)
  galleryCrowd.isPickable = galleryHeads.isPickable = false
  const poses = new Float32Array(galleryAudience.length * 16)
  const tints = new Float32Array(galleryAudience.length * 4)
  const palette = crowdPalette.map(color)
  const pose = Matrix.Identity()
  const rotation = Quaternion.Identity()
  const scale = Vector3.One()
  const place = Vector3.Zero()
  for (const [index, { x, y, z, yaw, variant }] of galleryAudience.entries()) {
    const lean = ((variant >>> 11) % 7 - 3) * 0.014
    const tall = 0.89 + ((variant >>> 4) % 7) * 0.018
    const wide = 0.91 + ((variant >>> 7) % 5) * 0.018
    place.set(x, y, z)
    scale.set(wide, tall, wide)
    Quaternion.FromEulerAnglesToRef(0, yaw + lean, 0, rotation)
    Matrix.ComposeToRef(scale, rotation, place, pose)
    pose.copyToArray(poses, index * 16)
    const tint = palette[variant % palette.length]
    const tone = 0.9 + (variant % 7) * 0.026
    tints.set([Math.min(1, tint.r * tone), Math.min(1, tint.g * tone), Math.min(1, tint.b * tone), 1], index * 4)
  }
  galleryCrowd.thinInstanceSetBuffer('matrix', poses, 16)
  galleryCrowd.thinInstanceSetBuffer('color', tints, 4)
  galleryHeads.thinInstanceSetBuffer('matrix', poses, 16)
  galleryCrowd.freezeWorldMatrix()
  galleryHeads.freezeWorldMatrix()

  let floodlightEffects = true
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
      const boost = reaction + fireWave * 0.25
      pivot.position.y = boost * (0.04 + 0.08 * Math.max(0, wave)) + Math.sin(at * 0.0018 + seed) * 0.024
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
      crowd(hush ? 0 : at, clap * 0.22, fireWave)
    }
    for (const [index, { x, head, arms }] of fans.entries()) {
      const phaseClap = Math.max(clap, fireWave * (0.28 + 0.22 * Math.abs(Math.sin(at * 0.014 + index * 0.85))))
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
    setFloodlightBeams(t, floodlightEffects)
    const flashScale = 1 + t * 0.45
    for (const flash of phones) flash.scaling.setAll(flashScale)
  }

  function showCrowd(visible: boolean) {
    for (const { pivot } of groups) pivot.setEnabled(visible)
  }

  const shared = new Set([skyDome.mesh, skyDome.stars, mountains, courtSunMesh, cloudsMesh, courtPressureRim])
  for (const node of [...scene.rootNodes]) {
    if (node !== stadium && !originalRoots.has(node) && !shared.has(node as Mesh)) node.parent = stadium
  }
  function setMooredCourt(active: boolean) {
    stadium.setEnabled(!active)
    if (courtSunMesh) {
      courtSunMesh.unfreezeWorldMatrix()
      courtSunMesh.position.set(active ? -22 : 0, active ? 12 : 0, 0)
      courtSunMesh.freezeWorldMatrix()
    }
  }
  return { stadium, cloudsMesh, setMooredCourt, rallyCrowd, showCrowd, setFloodlightEffects(enabled: boolean) { floodlightEffects = enabled }, phoneFlashes, setAtmosphere, setStreakLights, loadSailboats }
}
