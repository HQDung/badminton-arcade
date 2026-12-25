import { bubbleInterval, racerRigPose, rockGuide, sampleRacerRig } from '../rendering/racers/raceView.hot'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { clearRaceFx, emitFinishConfetti, emitPickup, raceFxColors, raceFxMatrices, raceFxOrigin, stepRaceFx } from '../rendering/fx/raceFx.hot'
import {
  ARENA, SEABED_TOP, approachYaw, countdownSeconds, createRaceClock,
  driftLat, grandPrixPath, shiftRaceClock, pitchAt, pointAt, rockBlocks, rockObstacles, rollAt, SEA_Y,
  seaSurfaceAlpha, sectorAt, slopeFactor, streetHalfWidth, trackLength, turnDelta,
} from '../track/grandPrix'
import type { TrackSample } from '../track/grandPrix'
import type { makeGeometry } from '../../../geometry'
import type { RaceSound } from '../../../audio'
import { loftData } from '../../../roundShapes'
import type { Appearance } from '../../../characterAppearance'
import {
  createProceduralRaceModels,
  createProceduralRacerModels,
  loadRaceModels,
  loadRacerModels,
  type KartModelKey,
  type KartModelTemplates,
  type RacerModelKey,
  type RacerModelTemplates,
} from '../rendering/racers/raceModels'
import { buildGhostIdentifierMesh, buildRacerCharacterMeshes, buildRacerNumberMesh, ELDER_LOOKS, lookFromAppearance, type RacerLook } from '../rendering/racers/raceRacerArt'
import {
  applySteadyHands, BELL_RANGE_M, botDesiredLat, CARVE_BOOST_MS, computeTopSpeed, createCarveState,
  decideBotItemUse, DRAFT_BOOST_MS, evaluatePushOff, extendBoostUntil, hitsTailwindStrip, inSeabedShortcut,
  inTrickZone, isDraftingBehind, isPushOffWindowOpen, KITE_TOW_MS, lanternRows, LANTERN_RESPAWN_MS,
  PEEL_WOBBLE_MS, PUSH_OFF_BOOST_MS, PUSH_OFF_EARLY_WOBBLE_MS, RACER_PROFILES, resetCarveState,
  resolveChairContact, ROCK_WOBBLE_MS, ROCK_XU_DROP, rollRaceItem, rubberBandFactor, seabedShortcutRange,
  SHUTTLE_WOBBLE_MS, stepCarve, stepDraft, stepEdgeRule, TAILWIND_BOOST_MS, tailwindStrips,
  THERMOS_BOOST_MS, TRICK_BOOST_MS, trickZones, wrappedDist,
  type CarveLevel, type PaceClass, type RaceItemId,
} from '../gameplay/raceRules'
import { GHOST_INTERVAL_SEC, sampleGhostAt, type ChairPartId, type CupRaceVariant, type RaceMode } from '../modes/raceModes'
import { inNeonTrial, NEON_TRIAL_BOOST_MS, trialSteer } from '../gameplay/raceNeonTrial'
import { NEON, neonAccent, neonFx as neonFxForQuality, neonQualityForGovernor, rivalNeon, type NeonQuality } from '../rendering/neon/raceNeon'
import { createNeonTrackLayer, type NeonTrackLayer } from '../rendering/neon/raceNeonTrackLayer'
import { pushTrailSample } from '../rendering/fx/raceTrails.hot'

const driveSampleA: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const driveSampleB: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const poseSample: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const poseYawQuat = new Quaternion()
const posePitchQuat = new Quaternion()
const poseRollQuat = new Quaternion()
const alongDeck = new Vector3(0, 0, 1)

export type RaceStartOptions = {
  mode?: RaceMode
  paceClass?: PaceClass
  laps?: number
  nightLighting?: boolean
  extraLanterns?: boolean
  classicEdge?: boolean
  steadyHands?: boolean
  flyover?: boolean
  podium?: boolean
  ghostSamples?: readonly [number, number][] | null
  equippedParts?: readonly ChairPartId[]
  playerColors?: { jersey?: string; skin?: string }
  playerAppearance?: Partial<Appearance>
  seed?: number
  // Phase 3 Neon Circuit: the whole-track neon skin runs for every race unless
  // `?neon=off` turns it off. `neonVariant` picks the shared material set's
  // emissive gain (and the lobby applies its atmosphere while racing).
  neon?: boolean
  neonVariant?: CupRaceVariant
  // `?neon=trial`: the same neon skin plus a repeatable keep-centre autopilot
  // so the lap can be captured hands-free.
  trialNeon?: boolean
  trialBloom?: boolean
  trialBounce?: boolean
}

export type RaceResult = {
  seconds: number
  place: number
  total: number
  bestLap?: number
  coins?: number
  aborted?: boolean
  order?: number[]
  pinkCarves?: number
  tricksLanded?: number
  xuCount?: number
  ghostSamples?: [number, number][]
}

export type CityRaceHudState = {
  lap: number
  laps: number
  place: number
  total: number
  sector: number
  progress: number[]
  edge: boolean
  guide: string
  rock: boolean
  underwater: boolean
  countdown: number
  pushOffOpen: boolean
  flyover: boolean
  finalStretch: boolean
  podium: boolean
  boost: boolean
  carveLevel: CarveLevel
  carveSign: number
  drafting: boolean
  trickOpen: boolean
  wobble: boolean
  xuCount: number
  item: RaceItemId | null
  itemCharges: number
  itemSpinning: boolean
  incomingThreat: boolean
  callout: string
  speed: number
  elapsedSec: number
}

export type UnderwaterHandles = {
  uwPlants: { node: TransformNode; phase: number; amp: number }[]
  uwAnemones: { node: TransformNode; phase: number }[]
  uwFish: { node: TransformNode; tail: Mesh; cx: number; cy: number; cz: number; r: number; speed: number; phase: number; bobPhase: number }[]
  uwCrabs: { node: TransformNode; hx: number; hz: number; x: number; z: number }[]
  uwJellies: { node: TransformNode; cx: number; cy: number; cz: number; r: number; phase: number }[]
  uwRay?: { node: TransformNode; wingL: Mesh; wingR: Mesh }
  uwTurtle?: TransformNode
  uwCausticTex?: DynamicTexture
  uwCausticMesh?: Mesh
  uwSnellTex?: DynamicTexture
  uwSnellMesh?: Mesh
  uwGodrayMat?: StandardMaterial
  uwGodrays: Mesh[]
}

export type CityRaceHost = {
  scene: Scene
  geometry: ReturnType<typeof makeGeometry>
  extra: Mesh[]
  coinMeshes: Mesh[]
  gpStats: { slabs: number; railParts: number; coins: number[] }
  neonTrack: boolean
  startLightsMesh: Mesh[]
  startWait: StandardMaterial
  startGo: StandardMaterial
  onSeaSurfaceAlpha?: (alpha: number) => void
  underwater: UnderwaterHandles
}

export function createCityRace(host: CityRaceHost) {
  const { scene, geometry, extra, coinMeshes, gpStats, neonTrack, startLightsMesh, startWait, startGo, onSeaSurfaceAlpha, underwater } = host
  const { paint } = geometry
  const {
    uwPlants, uwAnemones, uwFish, uwCrabs, uwJellies,
    uwRay, uwTurtle, uwCausticTex, uwCausticMesh, uwSnellTex, uwSnellMesh, uwGodrayMat, uwGodrays,
  } = underwater

  // --- Dynamic racers: the player and two residents race the Grand Prix loop ---
  const materials = new Map<string, StandardMaterial>()
  const racerMat = (hex: string, glow = 0) => {
    const key = glow ? `${hex}|${glow}` : hex
    let material = materials.get(key)
    if (!material) {
      material = paint(`racer ${key}`, hex, glow)
      materials.set(key, material)
    }
    return material
  }
  // Soft radial contact shadow keeps the chair planted on the deck instead of
  // floating over it; it pitches with the deck because it rides the root.
  const racerShadowMat = paint('racer shadow', '#000000')
  {
    const texture = new DynamicTexture('racer shadow texture', { width: 64, height: 64 }, scene, true)
    const ctx = texture.getContext()
    const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 31)
    gradient.addColorStop(0, 'rgba(4,10,20,0.62)')
    gradient.addColorStop(0.55, 'rgba(4,10,20,0.4)')
    gradient.addColorStop(1, 'rgba(4,10,20,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
    texture.hasAlpha = true
    texture.update()
    racerShadowMat.diffuseTexture = texture
    racerShadowMat.useAlphaFromDiffuseTexture = true
  }
  // Player-only lime ring on the deck under the chair (alpha, emissive) so
  // "which one is me" reads at a glance even in a pack.
  const racerRingMat = paint('racer player ring', '#d3f65a', 0.5)
  racerRingMat.alpha = 0.5
  racerRingMat.backFaceCulling = false
  // Shared vertex-color material for baked racer character parts (torso, head, legs).
  const racerCharMat = new StandardMaterial('racer char mat', scene)
  racerCharMat.diffuseColor = Color3.White()
  racerCharMat.emissiveColor = new Color3(0.22, 0.22, 0.22)
  racerCharMat.specularColor = Color3.Black()

  // Forma 3D racer models (sport wheelchair frame, spoked wheel, elder headgear/scarf) + fallbacks.
  let racerTemplates: RacerModelTemplates = createProceduralRacerModels(scene)

  // Neon Circuit racer accents: the player defaults to Electric Cyan until they
  // pick a custom outfit colour; each rival keeps its own jersey hue lifted into
  // a luminous neon so its wheels, tail light, number and trail identify it.
  const racerAccents: string[] = []
  const racerNeonMats: StandardMaterial[] = []
  const racerEnergyMats: StandardMaterial[] = []
  const racerNumberMats: StandardMaterial[] = []
  // Selective bloom plumbing; declared before the racer builders because
  // makeCity mounts racer meshes before the trial layer installs the hook.
  let glowHook: ((mesh: Mesh, factor: number) => void) | undefined
  let unglowHook: ((mesh: Mesh) => void) | undefined
  // Meshes mounted with the per-racer neon/energy materials that should join
  // the selective glow layer once it exists (and leave it when rebuilt).
  const racerGlowMeshes = new Map<Mesh, number>()

  function racerAccentFor(index: number): string {
    return index === 0 ? NEON.cyan : rivalNeon(index)
  }
  function makeRacerAccentMats(index: number, accent: string) {
    const neonMat = new StandardMaterial(`racer ${index} neon`, scene)
    neonMat.diffuseColor = Color3.Black()
    neonMat.specularColor = Color3.Black()
    neonMat.disableLighting = true
    neonMat.emissiveColor = Color3.FromHexString(accent)
    const energyMat = new StandardMaterial(`racer ${index} energy`, scene)
    energyMat.diffuseColor = Color3.Black()
    energyMat.specularColor = Color3.Black()
    energyMat.disableLighting = true
    energyMat.disableDepthWrite = true
    energyMat.backFaceCulling = false
    energyMat.alphaMode = Constants.ALPHA_ADD
    energyMat.alpha = 0.55
    energyMat.emissiveColor = Color3.FromHexString(accent)
    const numberMat = new StandardMaterial(`racer ${index} number`, scene)
    numberMat.diffuseColor = Color3.Black()
    numberMat.specularColor = Color3.Black()
    numberMat.disableLighting = true
    numberMat.emissiveColor = Color3.FromHexString(accent)
    racerNeonMats[index] = neonMat
    racerEnergyMats[index] = energyMat
    racerNumberMats[index] = numberMat
  }
  function applyRacerAccent(index: number, hex: string) {
    const c = Color3.FromHexString(hex)
    racerAccents[index] = hex
    const neonMat = racerNeonMats[index]
    if (neonMat) neonMat.emissiveColor.copyFrom(c.scale(1.12))
    const energyMat = racerEnergyMats[index]
    if (energyMat) energyMat.emissiveColor.copyFrom(c.scale(0.9))
    const numberMat = racerNumberMats[index]
    if (numberMat) numberMat.emissiveColor.copyFrom(c.scale(1.2))
  }

  // Rolling wheels per racer, spun in stepDrive from the distance driven so the
  // chair reads as a wheelchair in motion from the chase camera.
  const racerWheels: TransformNode[][] = []
  const rigs: { torso: TransformNode; shoulders: TransformNode[]; elbows: TransformNode[] }[] = []
  type RacerVisualSlots = {
    root: TransformNode
    index: number
    torso: TransformNode
    chairSlot: TransformNode
    wheelSlots: TransformNode[]
    charSlot: TransformNode
    legsSlot: TransformNode
    hatSlot: TransformNode
    scarfSlot: TransformNode
    sleeveMeshes: Mesh[]
    skinMeshes: Mesh[]
    look: RacerLook
    isPlayer: boolean
  }
  const racerSlots: RacerVisualSlots[] = []

  function registerRacerGlow(mesh: Mesh, factor: number) {
    racerGlowMeshes.set(mesh, factor)
    glowHook?.(mesh, factor)
  }
  function unregisterRacerGlow(mesh: Mesh) {
    if (!racerGlowMeshes.delete(mesh)) return
    unglowHook?.(mesh)
  }
  function disposeSlotChildren(slot: TransformNode) {
    for (const child of slot.getChildMeshes()) {
      unregisterRacerGlow(child as Mesh)
      child.dispose()
    }
    for (const child of slot.getChildTransformNodes()) child.dispose()
  }

  function mountRacerFormaPart(
    key: RacerModelKey,
    parent: TransformNode,
    teamMat: StandardMaterial,
    teamMeshName?: string,
    accentIndex = -1,
  ) {
    const tpl = racerTemplates[key]
    const base = tpl.base.clone(`${key}_base`)
    base.parent = parent
    base.setEnabled(true)
    base.isPickable = false
    if (tpl.team) {
      const team = tpl.team.clone(teamMeshName ?? `${key}_team`)
      team.name = teamMeshName ?? `${key}_team`
      team.parent = parent
      team.material = teamMat
      team.setEnabled(true)
      team.isPickable = false
    }
    if (accentIndex >= 0) {
      if (tpl.neon) {
        const neon = tpl.neon.clone(`${key}_neon`)
        neon.parent = parent
        neon.material = racerNeonMats[accentIndex]
        neon.setEnabled(true)
        neon.isPickable = false
        registerRacerGlow(neon, 0.78)
      }
      if (tpl.energy) {
        const energy = tpl.energy.clone(`${key}_energy`)
        energy.parent = parent
        energy.material = racerEnergyMats[accentIndex]
        energy.setEnabled(true)
        energy.isPickable = false
        registerRacerGlow(energy, 0.55)
      }
    }
  }

  function populateRacerVisuals(slot: RacerVisualSlots) {
    const { look } = slot
    const teamMat = racerMat(look.jersey, 0.2)
    const skinMat = racerMat(look.skin)

    // 1) Sport wheelchair frame with the racer's neon trim, guards, pod and tail light
    disposeSlotChildren(slot.chairSlot)
    mountRacerFormaPart('chairFrame', slot.chairSlot, teamMat, undefined, slot.index)

    // 2) Twin spoked racing wheels (keep team mesh named 'push rim' for tests)
    for (let w = 0; w < slot.wheelSlots.length; w++) {
      disposeSlotChildren(slot.wheelSlots[w])
      mountRacerFormaPart('chairWheel', slot.wheelSlots[w], teamMat, 'push rim', slot.index)
    }

    // 3) Baked character torso, head, and seated legs
    disposeSlotChildren(slot.charSlot)
    disposeSlotChildren(slot.legsSlot)
    const charMeshes = buildRacerCharacterMeshes(scene, `${look.number}_${slot.isPlayer ? 'p' : 'e'}_${slot.index}`, look, racerCharMat)
    charMeshes.torsoMesh.parent = slot.charSlot
    charMeshes.headMesh.parent = slot.charSlot
    charMeshes.legsMesh.parent = slot.legsSlot
    // Luminous racer number covering the painted back digits in the accent colour.
    const numberMesh = buildRacerNumberMesh(scene, `${look.number}_${slot.isPlayer ? 'p' : 'e'}_${slot.index}`, look.number, racerNumberMats[slot.index])
    numberMesh.parent = slot.charSlot
    registerRacerGlow(numberMesh, 0.9)

    // 4) Forma headgear & scarf
    disposeSlotChildren(slot.hatSlot)
    if (look.headgear !== 'none') {
      mountRacerFormaPart(look.headgear, slot.hatSlot, teamMat)
    }
    disposeSlotChildren(slot.scarfSlot)
    if (look.scarf) {
      mountRacerFormaPart('elderScarf', slot.scarfSlot, teamMat)
    }

    // 5) Articulated arm sleeves & forearms
    for (const m of slot.sleeveMeshes) m.material = teamMat
    for (const m of slot.skinMeshes) m.material = skinMat
  }

  function makeRacer(profile: (typeof RACER_PROFILES)[number]) {
    const isPlayer = profile.index === 0
    const look: RacerLook = isPlayer
      ? lookFromAppearance(undefined, profile.jersey, profile.ink)
      : (ELDER_LOOKS[profile.id] ?? lookFromAppearance(undefined, profile.jersey, profile.ink))
    const root = new TransformNode(`wheelchair racer ${profile.number}`, scene)
    const shadow = CreateGround('racer shadow', { width: 1.32, height: 1.62 }, scene)
    shadow.position.y = 0.026
    shadow.material = racerShadowMat
    shadow.isPickable = false
    shadow.parent = root

    const chairSlot = new TransformNode(`racer ${profile.number} chair`, scene)
    chairSlot.parent = root

    // Twin cambered spoked racing wheels (~8 deg athletic inward tilt at top).
    const wheels: TransformNode[] = []
    const wheelSlots: TransformNode[] = []
    for (const side of [-1, 1]) {
      const camber = new TransformNode(`racer ${profile.number} camber`, scene)
      camber.parent = root
      camber.position.set(side * 0.34, 0.33, -0.02)
      camber.rotation.z = -side * 0.14
      const spin = new TransformNode(`racer ${profile.number} wheel`, scene)
      spin.parent = camber
      const holder = new TransformNode(`racer ${profile.number} wheel holder`, scene)
      holder.parent = spin
      if (side < 0) holder.rotation.y = Math.PI
      wheels.push(spin)
      wheelSlots.push(holder)
    }
    racerWheels.push(wheels)

    const legsSlot = new TransformNode(`racer ${profile.number} legs`, scene)
    legsSlot.parent = root

    const torso = new TransformNode('racer torso', scene)
    torso.parent = root
    torso.position.set(0, 0.58, 0.03)
    const shoulders: TransformNode[] = []
    const elbows: TransformNode[] = []
    rigs.push({ torso, shoulders, elbows })

    const charSlot = new TransformNode(`racer ${profile.number} char`, scene)
    charSlot.parent = torso

    const hatSlot = new TransformNode(`racer ${profile.number} hat`, scene)
    hatSlot.parent = torso
    hatSlot.position.set(0, 0.72, 0.05)

    const scarfSlot = new TransformNode(`racer ${profile.number} scarf`, scene)
    scarfSlot.parent = torso
    scarfSlot.position.set(0, 0.41, 0.04)

    const sleeveMeshes: Mesh[] = []
    const skinMeshes: Mesh[] = []
    const gloveMat = racerMat('#253447')
    for (const side of [-1, 1]) {
      const shoulder = new TransformNode('shoulder', scene)
      shoulder.parent = torso
      shoulder.position.set(side * 0.285, 0.32, 0)
      shoulders.push(shoulder)
      const cap = geometry.ball('racer shoulder cap', -side * 0.02, 0, 0, 0.145, 0.135, 0.145, racerMat(look.jersey, 0.2), 12)
      cap.parent = shoulder
      const upper = geometry.shaped('racer upper arm', 0, 0, 0, loftData([[0, 0.01, 0, 0.066], [0, -0.1, 0, 0.056], [0, -0.21, 0, 0.056], [0, -0.225, 0, 0.05]], { sides: 12 }), racerMat(look.jersey, 0.2))
      upper.parent = shoulder
      sleeveMeshes.push(cap, upper)
      const elbow = new TransformNode('elbow', scene)
      elbow.parent = shoulder
      elbow.position.y = -0.23
      elbows.push(elbow)
      const fore = geometry.shaped('racer forearm', 0, 0, 0, loftData([[0, 0.02, 0, 0.044], [0, -0.06, 0, 0.045], [0, -0.19, 0, 0.034]], { sides: 11 }), racerMat(look.skin))
      fore.parent = elbow
      skinMeshes.push(fore)
      const glove = geometry.shaped('racer glove', 0, 0, 0, loftData([[0, -0.165, 0, 0.047], [0, -0.195, 0, 0.041], [0, -0.23, 0.004, 0.05, 0.046], [0, -0.275, 0.012, 0.036, 0.03]], { sides: 12, smooth: 3 }), gloveMat)
      glove.parent = elbow
    }

    if (isPlayer) {
      // Sleek circular ground ring under the player's chair (replaces old ski bars).
      const ring = CreateTorus('racer player ring', { diameter: 1.22, thickness: 0.032, tessellation: 20 }, scene)
      ring.parent = root
      ring.position.y = 0.035
      ring.scaling.y = 0.2
      ring.material = racerRingMat
      ring.isPickable = false
    }

    const accent = racerAccentFor(profile.index)
    makeRacerAccentMats(profile.index, accent)
    applyRacerAccent(profile.index, accent)
    const slot: RacerVisualSlots = {
      root,
      index: profile.index,
      torso,
      chairSlot,
      wheelSlots,
      charSlot,
      legsSlot,
      hatSlot,
      scarfSlot,
      sleeveMeshes,
      skinMeshes,
      look,
      isPlayer,
    }
    racerSlots.push(slot)
    populateRacerVisuals(slot)

    root.scaling.setAll(1.12)
    extra.push(...root.getChildMeshes() as Mesh[])
    return root
  }
  const racers = RACER_PROFILES.map((p) => makeRacer(p))
  const raceRoot = new TransformNode('race props root', scene)

  // Forma 3D race models (thermos, shuttlecock, mango peel, kite, bell, pouch,
  // lantern, tailwind strip, podium, chair shop parts, and obstacle) + fallbacks.
  let raceTemplates: KartModelTemplates = createProceduralRaceModels(scene)
  const raceModelsAbort = new AbortController()
  scene.onDisposeObservable.addOnce(() => raceModelsAbort.abort())

  // Carve spark ring around the player's shadow (blue -> orange -> pink).
  const carveRingMat = paint('carve spark ring', '#42b8ff', 0.7)
  carveRingMat.alpha = 0.72
  carveRingMat.backFaceCulling = false
  const carveRingMesh = CreateTorus('carve spark ring', { diameter: 1.56, thickness: 0.06, tessellation: 18 }, scene)
  carveRingMesh.parent = racers[0]
  carveRingMesh.position.y = 0.045
  carveRingMesh.scaling.y = 0.25
  carveRingMesh.material = carveRingMat
  carveRingMesh.isPickable = false
  carveRingMesh.setEnabled(false)

  // Translucent ghost chair for Time Trial (uses cloned racing wheelchair silhouette).
  const ghostRoot = new TransformNode('wheelchair ghost', scene)
  ghostRoot.parent = raceRoot
  const ghostMat = paint('wheelchair ghost mat', '#9fe8ff', 0.5)
  ghostMat.alpha = 0.42
  ghostMat.backFaceCulling = false
  // Ghost identifier: a pale cyan-white rim light distinct from every racer
  // accent, so the Time Trial replay reads as a translucent hologram.
  const ghostNeonMat = new StandardMaterial('wheelchair ghost neon', scene)
  ghostNeonMat.diffuseColor = Color3.Black()
  ghostNeonMat.specularColor = Color3.Black()
  ghostNeonMat.disableLighting = true
  ghostNeonMat.emissiveColor = Color3.FromHexString('#C8F6FF').scale(1.15)
  const ghostEnergyMat = new StandardMaterial('wheelchair ghost energy', scene)
  ghostEnergyMat.diffuseColor = Color3.Black()
  ghostEnergyMat.specularColor = Color3.Black()
  ghostEnergyMat.disableLighting = true
  ghostEnergyMat.disableDepthWrite = true
  ghostEnergyMat.backFaceCulling = false
  ghostEnergyMat.alphaMode = Constants.ALPHA_ADD
  ghostEnergyMat.alpha = 0.34
  ghostEnergyMat.emissiveColor = Color3.FromHexString('#9FDFFF')
  function mountGhostLayer(tpl: { neon: Mesh | null; energy: Mesh | null }, parent: TransformNode) {
    if (tpl.neon) {
      const neon = tpl.neon.clone('ghost_neon')
      neon.parent = parent
      neon.material = ghostNeonMat
      neon.setEnabled(true)
      neon.isPickable = false
      registerRacerGlow(neon, 0.7)
    }
    if (tpl.energy) {
      const energy = tpl.energy.clone('ghost_energy')
      energy.parent = parent
      energy.material = ghostEnergyMat
      energy.setEnabled(true)
      energy.isPickable = false
      registerRacerGlow(energy, 0.5)
    }
  }
  function rebuildGhostVisuals() {
    disposeSlotChildren(ghostRoot)
    const fBase = racerTemplates.chairFrame.base.clone('ghost_frame')
    fBase.parent = ghostRoot
    fBase.material = ghostMat
    fBase.setEnabled(true)
    mountGhostLayer(racerTemplates.chairFrame, ghostRoot)
    for (const side of [-1, 1]) {
      const wBase = racerTemplates.chairWheel.base.clone('ghost_wheel')
      wBase.parent = ghostRoot
      wBase.position.set(side * 0.34, 0.33, -0.02)
      wBase.rotation.z = -side * 0.14
      if (side < 0) wBase.rotation.y = Math.PI
      wBase.material = ghostMat
      wBase.setEnabled(true)
      mountGhostLayer(racerTemplates.chairWheel, wBase)
    }
    const gBody = geometry.shaped('ghost body', 0, 0.78, 0.04, loftData([[0, -0.21, 0, 0.15, 0.11], [0, 0, 0, 0.16, 0.115], [0, 0.14, 0, 0.19, 0.115], [0, 0.21, 0, 0.09, 0.08]], { sides: 16, smooth: 3 }), ghostMat)
    gBody.parent = ghostRoot
    gBody.isPickable = false
    const gHead = geometry.ball('ghost head', 0, 1.15, 0.06, 0.29, 0.31, 0.29, ghostMat, 14)
    gHead.parent = ghostRoot
    gHead.isPickable = false
    const gId = buildGhostIdentifierMesh(scene, 'ghost', ghostNeonMat)
    gId.parent = ghostRoot
    gId.position.set(0, 0.56, -0.14)
    gId.isPickable = false
    registerRacerGlow(gId, 0.9)
  }
  rebuildGhostVisuals()
  ghostRoot.setEnabled(false)

  // Equipped chair shop part nodes (arrays so dual-wheel parts like rimGold mount on both wheels).
  const playerPartNodes = new Map<ChairPartId, Mesh[]>()
  let activeEquippedParts: ChairPartId[] = []
  let playerKiteMesh: Mesh | null = null
  let podiumMesh: Mesh | null = null
  const stripMeshes: Mesh[] = []
  const obstacleMeshes: Mesh[] = []

  // Track features & item pools.
  const gpLength = trackLength()
  const gpRocks = rockObstacles()
  const gpStrips = tailwindStrips()
  const gpTricks = trickZones()
  const baseLanternRows = lanternRows()
  const gpShortcut = seabedShortcutRange()
  const allLanternSlots: { s: number; lat: number; extraNight: boolean; respawnAt: number; mesh: Mesh | null }[] = []
  for (const row of baseLanternRows) {
    for (const lat of row.lats) allLanternSlots.push({ s: row.s, lat, extraNight: false, respawnAt: 0, mesh: null })
  }
  // Extra night lantern rows for Cup Race 2 ("Lantern night").
  for (const extraS of [gpLength * (145 / 749.27), gpLength * (455 / 749.27)]) {
    for (const lat of [-1.55, 0, 1.55]) allLanternSlots.push({ s: extraS, lat, extraNight: true, respawnAt: 0, mesh: null })
  }

  const shuttlePool: { active: boolean; owner: number; s: number; lat: number; life: number; mesh: Mesh | null }[] =
    Array.from({ length: 6 }, () => ({ active: false, owner: 0, s: 0, lat: 0, life: 0, mesh: null }))
  const peelPool: { active: boolean; owner: number; s: number; lat: number; safeUntil: number; life: number; mesh: Mesh | null }[] =
    Array.from({ length: 8 }, () => ({ active: false, owner: 0, s: 0, lat: 0, safeUntil: 0, life: 0, mesh: null }))

  function applyEquippedParts(ids: readonly ChairPartId[]) {
    activeEquippedParts = [...ids]
    const equipped = new Set(ids)
    for (const [partId, meshes] of playerPartNodes) {
      const on = equipped.has(partId)
      for (const mesh of meshes) mesh.setEnabled(on)
    }
  }

  const lanternNeonMat = new StandardMaterial('gp gift lantern neon', scene)
  lanternNeonMat.diffuseColor = Color3.White()
  lanternNeonMat.emissiveColor = Color3.FromHexString('#FF4566').scale(0.58)
  lanternNeonMat.specularColor = Color3.Black()
  lanternNeonMat.alpha = 0.72

  function rebuildRaceModelProps() {
    const clonePart = (key: KartModelKey, name: string): Mesh => {
      const m = raceTemplates[key].clone(name)
      m.isPickable = false
      return m
    }
    // Rebuild Forma 3D road obstacles flush on the deck.
    for (const m of obstacleMeshes) m.dispose()
    obstacleMeshes.length = 0
    for (let i = 0; i < gpRocks.length; i++) {
      const rock = gpRocks[i]
      const p = pointAt(rock.s)
      const quat = Quaternion.RotationAxis(Vector3.Up(), p.yaw)
        .multiply(Quaternion.RotationAxis(Vector3.Right(), -pitchAt(rock.s)))
        .multiply(Quaternion.RotationAxis(alongDeck, rollAt(rock.s)))
      const off = new Vector3(rock.lat, 0.09, 0).applyRotationQuaternion(quat)
      const mesh = clonePart('obstacle', `race obstacle ${i}`)
      mesh.parent = raceRoot
      mesh.position.set(p.x + off.x, p.y + off.y, p.z + off.z)
      mesh.rotationQuaternion = quat
      mesh.setEnabled(true)
      obstacleMeshes.push(mesh)
    }

    // Rebuild static tailwind strip visuals (hidden in Neon Circuit where
    // raceNeonTrackLayer draws sleek glowing cyan chevrons instead).
    for (const m of stripMeshes) m.dispose()
    stripMeshes.length = 0
    for (let i = 0; i < gpStrips.length; i++) {
      const st = gpStrips[i]
      const sample = pointAt(st.s)
      const mesh = clonePart('tailwindStrip', `tailwind strip ${i}`)
      mesh.parent = raceRoot
      mesh.position.set(sample.x + Math.cos(sample.yaw) * st.lat, sample.y + 0.1, sample.z - Math.sin(sample.yaw) * st.lat)
      mesh.rotation.set(-pitchAt(st.s), sample.yaw, 0)
      mesh.scaling.set(1.45, 1.0, 4.2)
      mesh.setEnabled(!neonTrack)
      stripMeshes.push(mesh)
    }

    for (const slot of allLanternSlots) {
      if (slot.mesh) {
        unregisterRacerGlow(slot.mesh)
        slot.mesh.dispose()
      }
      const sample = pointAt(slot.s)
      const roll = rollAt(slot.s)
      const across = slot.lat * Math.cos(roll)
      const m = clonePart('giftLantern', 'gift lantern')
      m.parent = raceRoot
      const height = neonTrack ? 0.68 : 0.85
      m.position.set(sample.x + Math.cos(sample.yaw) * across, sample.y + height + slot.lat * Math.sin(roll), sample.z - Math.sin(sample.yaw) * across)
      m.scaling.setAll(neonTrack ? 0.58 : 0.82)
      if (neonTrack) {
        m.material = lanternNeonMat
        registerRacerGlow(m, 0.62)
      }
      m.setEnabled(false)
      slot.mesh = m
    }

    podiumMesh?.dispose()
    podiumMesh = clonePart('podium', 'arena podium')
    podiumMesh.parent = raceRoot
    podiumMesh.position.set(ARENA.x, ARENA.floorTop, ARENA.z)
    podiumMesh.scaling.setAll(1.65)
    podiumMesh.setEnabled(false)

    playerKiteMesh?.dispose()
    playerKiteMesh = clonePart('kiteTow', 'player kite tow')
    playerKiteMesh.parent = racers[0]
    playerKiteMesh.position.set(0, 2.35, 1.2)
    playerKiteMesh.scaling.setAll(0.95)
    playerKiteMesh.setEnabled(false)

    for (const meshes of playerPartNodes.values()) {
      for (const m of meshes) m.dispose()
    }
    playerPartNodes.clear()
    const rimLeft = clonePart('rimGold', 'part rimGold L')
    rimLeft.parent = racerWheels[0][0]
    rimLeft.position.set(-0.07, 0, 0)
    rimLeft.setEnabled(false)
    const rimRight = clonePart('rimGold', 'part rimGold R')
    rimRight.parent = racerWheels[0][1]
    rimRight.position.set(0.07, 0, 0)
    rimRight.setEnabled(false)
    playerPartNodes.set('rimGold', [rimLeft, rimRight])

    const cushionAttach = clonePart('cushionLotus', 'part cushionLotus')
    cushionAttach.parent = racers[0]
    cushionAttach.position.set(0, 0.56, -0.02)
    cushionAttach.setEnabled(false)
    playerPartNodes.set('cushionLotus', [cushionAttach])

    const flagAttach = clonePart('flagBinhMinh', 'part flagBinhMinh')
    flagAttach.parent = racers[0]
    flagAttach.position.set(-0.22, 0.86, -0.26)
    flagAttach.rotation.y = Math.PI / 2
    flagAttach.setEnabled(false)
    playerPartNodes.set('flagBinhMinh', [flagAttach])

    const bellAttach = clonePart('bellBrass', 'part bellBrass')
    bellAttach.parent = racers[0]
    bellAttach.position.set(0.24, 0.56, 0.30)
    bellAttach.setEnabled(false)
    playerPartNodes.set('bellBrass', [bellAttach])

    applyEquippedParts(activeEquippedParts)

    for (const s of shuttlePool) {
      s.mesh?.dispose()
      s.mesh = clonePart('shuttlecock', 'active shuttlecock')
      s.mesh.parent = raceRoot
      s.mesh.scaling.setAll(0.8)
      s.mesh.setEnabled(false)
    }
    for (const p of peelPool) {
      p.mesh?.dispose()
      p.mesh = clonePart('mangoPeel', 'active mango peel')
      p.mesh.parent = raceRoot
      p.mesh.scaling.setAll(0.85)
      p.mesh.setEnabled(false)
    }
  }
  rebuildRaceModelProps()
  // Draw the procedural racers first so GLB parsing cannot hold up scene readiness.
  scene.onAfterRenderObservable.addOnce(() => {
    void loadRaceModels(scene, raceModelsAbort.signal).then(({ templates, source }) => {
      if (scene.isDisposed || source !== 'forma') return
      raceTemplates = templates
      rebuildRaceModelProps()
    }).catch(() => {})
    void loadRacerModels(scene, raceModelsAbort.signal).then(({ templates, source }) => {
      if (scene.isDisposed || source !== 'forma') return
      racerTemplates = templates
      for (const slot of racerSlots) populateRacerVisuals(slot)
      rebuildGhostVisuals()
    }).catch(() => {})
  })

  // Race state.
  let raceMode: RaceMode = 'quick'
  let paceClass: PaceClass = 'brisk'
  let laps = 1
  let raceDistance = laps * gpLength
  let extraLanternRace = false
  let trialAuto = false
  let trialBoostArmed = true
  // Phase 3 whole-track neon layer: built lazily on the first neon race and
  // reused across runs while the racer accents stay the same.
  let neonLayer: NeonTrackLayer | undefined
  let neonLayerAccent = ''
  let neonLayerVisible = false
  // Walking-mode neon: once the city is walkable the same whole-track skin
  // stays lit from the outside, not just between the race grid and finish.
  let cityNeonOn = false
  let raceNeonOn = true
  let raceNeonVariant: CupRaceVariant = 'lanternNight'
  let raceBloomOn = true
  let trialBounceOn = true
  const prevDriftActive = new Uint8Array(6)
  const prevDriftLevel = new Int32Array(6)
  const prevRumble = new Uint8Array(6)
  let classicEdge = false
  let steadyHands = false
  let podiumEnabled = false
  let ghostSamples: readonly [number, number][] | null = null
  let recordedGhost: [number, number][] = []
  let nextGhostAt = 0
  let raceSeed = 73129

  const drive = RACER_PROFILES.map((p) => ({
    total: 0,
    lat: 0,
    speed: 0,
    stuck: false,
    visYaw: 0,
    yawTrack: 0,
    xuCount: 0,
    boostUntil: 0,
    wobbleUntil: 0,
    wobbleCooldownUntil: 0,
    kiteUntil: 0,
    draftTimer: 0,
    draftBoostUntil: 0,
    drafting: false,
    rumble: false,
    rumbleClock: 0,
    trickLeftSec: 0,
    pushOffLeftSec: 0,
    lastTrickZone: -1,
    lastStripIdx: -1,
    item: null as RaceItemId | null,
    itemCharges: 0,
    itemSpinUntil: 0,
    botItemWaitUntil: 0,
    carve: createCarveState(),
    finishPlace: 0,
    weight: p.weight,
  }))
  const playerPose = { x: 0, y: 0, z: 0, yaw: 0, dist: 0, roll: 0, carveLean: 0 }
  let steerInput = 0
  let racing = false
  let finishingStage: 'none' | 'slowmo' | 'podium' = 'none'
  let stageUntil = 0
  const clock = createRaceClock()
  let raceStartAt = 0
  let lastFrameAt = 0
  let flyoverUntil = 0
  let countdownUntil = 0
  let pausedAt = 0
  let lastCountdownSent = 0
  let pushOffAttempted = false
  let queuedPushOff: 'boost' | 'wobble' | 'none' = 'none'
  let finalStretchTriggered = false
  let pinkCarvesCount = 0
  let tricksLandedCount = 0
  let coinCombo = 0
  let lastPlace = 1
  let calloutText = ''
  let calloutUntil = 0
  let startLights = 0
  const setStartLights = (state: number) => {
    if (startLights === state) return
    startLights = state
    const material = state === 2 ? startGo : startWait
    for (const mesh of startLightsMesh) mesh.material = material
  }
  let crossedOrder: number[] = []
  let coinListener: ((n: number) => void) | undefined
  let raceAudioListener: ((event: RaceSound, param?: number) => void) | undefined
  let raceRollListener: ((speed: number, active: boolean, finalStretch: boolean) => void) | undefined
  const collectedCoins = gpStats.coins.map(() => false)
  let coinsCollected = 0
  let playerLap = 0
  let lapStartAt = 0
  const lapTimes: number[] = []
  const hudState: CityRaceHudState = {
    lap: 1,
    laps: 1,
    place: 1,
    total: 6,
    sector: 0,
    progress: RACER_PROFILES.map(() => 0),
    edge: false,
    guide: '',
    rock: false,
    underwater: false,
    countdown: 0,
    pushOffOpen: false,
    flyover: false,
    finalStretch: false,
    podium: false,
    boost: false,
    carveLevel: 0,
    carveSign: 0,
    drafting: false,
    trickOpen: false,
    wobble: false,
    xuCount: 0,
    item: null,
    itemCharges: 0,
    itemSpinning: false,
    incomingThreat: false,
    callout: '',
    speed: 0,
    elapsedSec: 0,
  }
  function setCoinListener(fn: ((n: number) => void) | undefined) {
    coinListener = fn
  }
  function setRaceAudioListener(
    fn: ((event: RaceSound, param?: number) => void) | undefined,
    rollFn?: (speed: number, active: boolean, finalStretch: boolean) => void,
  ) {
    raceAudioListener = fn
    raceRollListener = rollFn
  }
  function raceHud() {
    return hudState
  }
  function resetLapCoinMeshes() {
    collectedCoins.fill(false)
    coinMeshes.forEach((m) => m.setEnabled(true))
  }
  function resetCoins() {
    resetLapCoinMeshes()
    coinsCollected = 0
  }
  let settle: ((result: RaceResult) => void) | undefined
  let racePromise: Promise<RaceResult> | undefined

  // Splash droplets and the underwater bubble trail: fixed-size pools of
  // voxel bits reused every burst (no allocation in the frame loop).
  let uwQuality = 0
  const splashes: { mesh: Mesh; vel: Vector3; life: number; maxLife: number }[] = []
  const bubbles: { mesh: Mesh; vel: Vector3; life: number; maxLife: number; seed: number }[] = []
  let bubbleCursor = 0
  let bubbleTimer = 0
  {
    const splashMat = paint('uw splash', '#dff4ff', 0.35)
    for (let i = 0; i < 26; i++) {
      const mesh = geometry.ball('uw splash drop', 0, -50, 0, 0.14, 0.14, 0.14, splashMat, 6)
      mesh.isPickable = false
      mesh.setEnabled(false)
      splashes.push({ mesh, vel: new Vector3(), life: 0, maxLife: 1 })
    }
    const bubbleMat = paint('uw bubble', '#bfe8ff', 0.25)
    bubbleMat.alpha = 0.5
    bubbleMat.backFaceCulling = false
    for (let i = 0; i < 40; i++) {
      const mesh = geometry.ball('uw bubble', 0, -50, 0, 0.16, 0.16, 0.16, bubbleMat, 8)
      mesh.isPickable = false
      mesh.setEnabled(false)
      bubbles.push({ mesh, vel: new Vector3(), life: 0, maxLife: 1, seed: i * 1.7 })
    }
  }
  // Foam curtain right in front of the lens on the dive.
  const foam: { mesh: Mesh; rise: number; size: number; life: number; maxLife: number }[] = []
  {
    const froth = paint('uw foam', '#f2fbff', 0.6)
    const clear = paint('uw foam bubble', '#cdeeff', 0.45)
    froth.alpha = 0.48
    clear.alpha = 0.32
    for (let i = 0; i < 28; i++) {
      const mesh = geometry.ball('uw foam', 0, -50, 0, 0.17, 0.17, 0.17, i % 3 ? froth : clear, 6)
      mesh.setEnabled(false)
      foam.push({ mesh, rise: 0, size: 1, life: 0, maxLife: 1 })
    }
  }
  function triggerFoam() {
    const camera = scene.activeCamera
    if (!camera) return
    const count = uwQuality < 2 ? foam.length : foam.length / 2
    for (let i = 0; i < count; i++) {
      const puff = foam[i]
      puff.maxLife = 0.25 + Math.random() * 0.15
      puff.life = puff.maxLife
      puff.rise = 1.2 + Math.random() * 2.2
      puff.size = 0.32 + Math.random() * 0.55
      puff.mesh.parent = camera
      const z = 1.4 + Math.random()
      const halfWidth = Math.tan(camera.fov / 2) * scene.getEngine().getAspectRatio(camera) * z
      puff.mesh.position.set((i % 2 ? 1 : -1) * halfWidth * (0.68 + Math.random() * 0.32), z * (Math.random() - 0.65), -z)
      puff.mesh.scaling.setAll(puff.size)
      puff.mesh.setEnabled(true)
    }
  }
  function stepFoam(dt: number) {
    for (const puff of foam) {
      if (puff.life <= 0) continue
      puff.life -= dt
      puff.mesh.position.y += puff.rise * dt
      puff.mesh.scaling.setAll(puff.size * Math.min(1, (puff.life / puff.maxLife) * 2))
      if (puff.life <= 0) puff.mesh.setEnabled(false)
    }
  }

  // Race particles: one thin-instance pool (raceFx.hot.ts).
  const raceFxMat = paint('race fx', '#ffffff', 0)
  raceFxMat.disableLighting = true
  raceFxMat.emissiveColor.copyFromFloats(1, 1, 1)
  const raceFxPool = geometry.ball('race fx pool', 0, 0, 0, 1.15, 1.15, 1.15, raceFxMat, 6)
  raceFxPool.isPickable = false
  raceFxPool.alwaysSelectAsActiveMesh = true
  raceFxPool.thinInstanceSetBuffer('matrix', raceFxMatrices, 16, false)
  raceFxPool.thinInstanceSetBuffer('color', raceFxColors, 4, false)
  raceFxPool.freezeWorldMatrix()
  raceFxPool.setEnabled(false)
  let raceFxAlive = 0
  let raceFxLast = 0
  function stepRaceParticles(dt: number, now: number) {
    if (raceFxSuppressed) return
    raceFxLast = now
    const d0 = drive[0]
    raceFxAlive = stepRaceFx(
      dt,
      now,
      hudState.boost,
      hudState.edge,
      hudState.rock,
      hudState.speed,
      hudState.underwater,
      d0.carve.level,
      d0.carve.active ? d0.carve.sign : 0,
      hudState.drafting,
      hudState.wobble,
    )
    if (raceFxAlive === 0) {
      if (raceFxPool.isEnabled()) raceFxPool.setEnabled(false)
      return
    }
    raceFxPool.thinInstanceBufferUpdated('matrix')
    raceFxPool.thinInstanceBufferUpdated('color')
    if (!raceFxPool.isEnabled()) raceFxPool.setEnabled(true)
  }
  function stepRaceFxIdle(): boolean {
    if (raceFxAlive === 0) return false
    const now = performance.now()
    const dt = raceFxLast ? Math.min(0.05, Math.max(0, (now - raceFxLast) / 1000)) : 0.016
    stepRaceParticles(dt, now)
    return raceFxAlive > 0
  }
  let reducedMotion = false
  let raceFxSuppressed = false
  function setRaceFxEnabled(on: boolean, reduced = false) {
    reducedMotion = reduced
    raceFxSuppressed = !on
    raceBloomOn = on
    syncNeonFx()
    if (!on) {
      raceFxAlive = 0
      clearRaceFx()
      raceFxPool.setEnabled(false)
    }
  }
  function clearRaceParticles() {
    clearRaceFx()
    raceFxPool.setEnabled(false)
  }

  function triggerSplash(x: number, z: number) {
    for (const drop of splashes) {
      drop.maxLife = 0.45 + Math.random() * 0.25
      drop.life = drop.maxLife
      drop.vel.set((Math.random() - 0.5) * 3.4, 1.8 + Math.random() * 2.6, (Math.random() - 0.5) * 3.4)
      drop.mesh.position.set(x + (Math.random() - 0.5) * 0.7, SEA_Y + 0.1, z + (Math.random() - 0.5) * 0.7)
      drop.mesh.scaling.setAll(0.7 + Math.random() * 0.7)
      drop.mesh.setEnabled(true)
    }
  }

  function poseDrive(index: number, now = performance.now()) {
    const d = drive[index]
    const sample = pointAt(d.total, grandPrixPath, poseSample)
    const lat = d.lat
    const roll = rollAt(d.total)
    const across = lat * Math.cos(roll) - 0.09 * Math.sin(roll)
    const x = sample.x + Math.cos(sample.yaw) * across
    const z = sample.z - Math.sin(sample.yaw) * across
    racers[index].position.set(x, sample.y + lat * Math.sin(roll) + 0.09 * Math.cos(roll), z)

    const rig = rigs[index]
    const boosting = now < d.boostUntil || now < d.kiteUntil
    const wobbleLeft = d.wobbleUntil > now ? (d.wobbleUntil - now) / 1000 : 0
    sampleRacerRig(
      d.total,
      d.speed,
      boosting,
      reducedMotion,
      d.carve.active ? d.carve.sign : 0,
      d.carve.active,
      wobbleLeft,
      d.rumble ? d.rumbleClock : 0,
      d.trickLeftSec,
      d.pushOffLeftSec,
      d.finishPlace,
    )

    const yaw = d.yawTrack + (index === 0 ? d.visYaw : 0) + racerRigPose.yawOffset
    Quaternion.RotationAxisToRef(Vector3.Up(), yaw, poseYawQuat)
    const pitch = pitchAt(d.total) + racerRigPose.pitchOffset
    Quaternion.RotationAxisToRef(Vector3.Right(), -pitch, posePitchQuat)
    const rotation = racers[index].rotationQuaternion ?? (racers[index].rotationQuaternion = Quaternion.Identity())
    poseYawQuat.multiplyToRef(posePitchQuat, rotation)
    if (roll) {
      Quaternion.RotationAxisToRef(alongDeck, roll, poseRollQuat)
      rotation.multiplyInPlace(poseRollQuat)
    }

    racers[index].scaling.set(1.12, 1.12 * racerRigPose.squashY, 1.12)
    rig.torso.rotation.set(racerRigPose.leanX, 0, racerRigPose.leanZ)
    rig.shoulders[0].rotation.x = racerRigPose.leftShoulder
    rig.elbows[0].rotation.x = racerRigPose.leftElbow
    rig.shoulders[1].rotation.x = racerRigPose.rightShoulder
    rig.elbows[1].rotation.x = racerRigPose.rightElbow

    // Wheel-trail contacts for the neon layer: one sample per rear wheel,
    // taken from the posed chair so the two ribbons follow the racing line.
    if (neonLayer && neonLayerVisible && racing) {
      const rx = Math.cos(yaw)
      const rz = -Math.sin(yaw)
      const off = 0.38
      const contactY = racers[index].position.y + 0.045
      const tilt = off * Math.sin(roll)
      pushTrailSample(index * 2, x + rx * off, contactY + tilt, z + rz * off, rx, rz, now)
      pushTrailSample(index * 2 + 1, x - rx * off, contactY - tilt, z - rz * off, rx, rz, now)
    }

    if (index === 0) {
      const wasUnder = playerPose.y < SEA_Y
      playerPose.x = x
      playerPose.y = racers[0].position.y
      playerPose.roll = roll
      playerPose.z = z
      playerPose.yaw = yaw
      playerPose.dist = d.total
      playerPose.carveLean = reducedMotion ? 0 : (d.carve.active ? d.carve.sign * 0.07 : 0)
      raceFxOrigin.x = x
      raceFxOrigin.y = racers[0].position.y
      raceFxOrigin.z = z
      raceFxOrigin.yaw = yaw
      raceFxOrigin.roll = roll
      raceFxOrigin.pitch = pitch
      if (racing && d.total > 0 && wasUnder !== (playerPose.y < SEA_Y)) {
        triggerSplash(x, z)
        raceAudioListener?.('splash')
      }
      if (playerKiteMesh) playerKiteMesh.setEnabled(now < d.kiteUntil)
    }
  }

  function showCallout(label: string, now: number, durationMs = 1500) {
    calloutText = label
    calloutUntil = now + durationMs
  }

  function spawnShuttle(owner: number, now: number) {
    const slot = shuttlePool.find((s) => !s.active)
    if (!slot) return
    slot.active = true
    slot.owner = owner
    slot.s = drive[owner].total + 1.1
    slot.lat = drive[owner].lat
    slot.life = 2.6
    void now
    raceAudioListener?.('shuttle')
  }

  function spawnPeel(owner: number, now: number) {
    const slot = peelPool.find((p) => !p.active)
    if (!slot) return
    slot.active = true
    slot.owner = owner
    slot.s = (((drive[owner].total - 1.0) % gpLength) + gpLength) % gpLength
    slot.lat = drive[owner].lat
    slot.safeUntil = now + 500
    slot.life = 14
    raceAudioListener?.('peel')
  }

  function activateItem(racerIdx: number, now: number) {
    const d = drive[racerIdx]
    if (!d.item || now < d.itemSpinUntil) return
    const item = d.item
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length

    if (item === 'thermos' || item === 'thermos3') {
      d.boostUntil = extendBoostUntil(d.boostUntil, now, THERMOS_BOOST_MS)
      if (racerIdx === 0) raceAudioListener?.('thermos')
      d.itemCharges = Math.max(0, d.itemCharges - 1)
      if (d.itemCharges <= 0) d.item = null
      return
    }
    d.item = null
    d.itemCharges = 0

    if (item === 'xuPouch') {
      d.xuCount += 3
      if (racerIdx === 0) {
        raceAudioListener?.('coin', 5)
        emitPickup(racers[0].position.x, racers[0].position.y + 0.9, racers[0].position.z)
      }
      return
    }
    if (item === 'kiteTow') {
      d.kiteUntil = now + KITE_TOW_MS
      if (racerIdx === 0) raceAudioListener?.('kite')
      return
    }
    if (item === 'bicycleBell') {
      if (racerIdx === 0) raceAudioListener?.('bell')
      for (let i = 0; i < activeCount; i++) {
        if (i === racerIdx) continue
        const gap = drive[i].total - d.total
        if (gap > 0 && gap <= BELL_RANGE_M) {
          const away = drive[i].lat >= d.lat ? 0.9 : -0.9
          drive[i].lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, drive[i].lat + away))
        }
      }
      // Clear one incoming shuttlecock near this racer.
      for (const sh of shuttlePool) {
        if (!sh.active || sh.owner === racerIdx) continue
        const gap = d.total - sh.s
        if (gap >= -2 && gap <= 12) {
          sh.active = false
          sh.mesh?.setEnabled(false)
          break
        }
      }
      return
    }
    if (item === 'shuttlecock') {
      spawnShuttle(racerIdx, now)
      return
    }
    if (item === 'mangoPeel') {
      spawnPeel(racerIdx, now)
    }
  }

  function useRaceItem() {
    if (!racing || pausedAt || countdownUntil > 0 || flyoverUntil > 0 || finishingStage !== 'none') return
    activateItem(0, performance.now())
  }

  function skipFlyover() {
    if (!racing || flyoverUntil <= 0) return
    const now = performance.now()
    flyoverUntil = 0
    countdownUntil = now + 3000
    lastFrameAt = now
    hudState.flyover = false
    hudState.countdown = countdownSeconds(3000)
    lastCountdownSent = hudState.countdown
    raceAudioListener?.('countdown')
  }

  function triggerRaceAction() {
    if (!racing || pausedAt) return
    const now = performance.now()
    if (flyoverUntil > 0) {
      skipFlyover()
      return
    }
    if (finishingStage === 'podium') {
      stageUntil = now
      return
    }
    if (countdownUntil > 0) {
      if (pushOffAttempted) return
      pushOffAttempted = true
      queuedPushOff = evaluatePushOff(countdownUntil - now)
      return
    }
    // In-race push-up / Space triggers a wheelie trick inside trick zones.
    const d0 = drive[0]
    const wrapped = ((d0.total % gpLength) + gpLength) % gpLength
    const zoneIdx = inTrickZone(wrapped, gpTricks, gpLength)
    if (zoneIdx >= 0 && zoneIdx !== d0.lastTrickZone) {
      d0.lastTrickZone = zoneIdx
      d0.trickLeftSec = 0.55
      d0.boostUntil = extendBoostUntil(d0.boostUntil, now, TRICK_BOOST_MS)
      tricksLandedCount++
      raceAudioListener?.('trick')
      showCallout('trick', now, 1100)
    }
  }

  // Compatibility tap.
  function boostRace() {
    triggerRaceAction()
  }
  function setSteer(value: number) {
    steerInput = -Math.max(-1, Math.min(1, value))
  }
  let lastBoostPad = false
  function setBoost(down: boolean) {
    if (down && !lastBoostPad) triggerRaceAction()
    lastBoostPad = down
  }
  function racerPose() {
    return playerPose
  }

  function stepDrive(dt: number) {
    const now = performance.now()
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    let playerRockHit = false

    // Update gift lantern respawns & spin.
    for (const slot of allLanternSlots) {
      const enabled = !slot.extraNight || extraLanternRace
      if (!enabled) {
        slot.mesh?.setEnabled(false)
        continue
      }
      if (slot.respawnAt > 0 && now >= slot.respawnAt) slot.respawnAt = 0
      if (slot.mesh) {
        const alive = slot.respawnAt === 0
        slot.mesh.setEnabled(alive)
        if (alive) slot.mesh.rotation.y += dt * 1.8
      }
    }

    // Update flying shuttlecocks.
    for (const sh of shuttlePool) {
      if (!sh.active) {
        sh.mesh?.setEnabled(false)
        continue
      }
      sh.life -= dt
      sh.s += 24 * dt
      if (sh.life <= 0) {
        sh.active = false
        sh.mesh?.setEnabled(false)
        continue
      }
      let hit = false
      for (let i = 0; i < activeCount; i++) {
        if (i === sh.owner) continue
        if (Math.abs(drive[i].total - sh.s) < 1.15 && Math.abs(drive[i].lat - sh.lat) < 0.85) {
          drive[i].wobbleUntil = Math.max(drive[i].wobbleUntil, now + SHUTTLE_WOBBLE_MS)
          drive[i].speed *= 0.7
          if (i === 0) raceAudioListener?.('rock')
          if (sh.owner === 0) showCallout(RACER_PROFILES[i].id, now, 1200)
          sh.active = false
          sh.mesh?.setEnabled(false)
          hit = true
          break
        }
      }
      if (!hit && sh.mesh) {
        const sp = pointAt(sh.s, grandPrixPath, driveSampleA)
        sh.mesh.position.set(sp.x + Math.cos(sp.yaw) * sh.lat, sp.y + 0.55, sp.z - Math.sin(sp.yaw) * sh.lat)
        sh.mesh.rotation.set(Math.PI / 2, sp.yaw, 0)
        sh.mesh.setEnabled(true)
      }
    }

    // Update dropped mango peels.
    for (const peel of peelPool) {
      if (!peel.active) {
        peel.mesh?.setEnabled(false)
        continue
      }
      peel.life -= dt
      if (peel.life <= 0) {
        peel.active = false
        peel.mesh?.setEnabled(false)
        continue
      }
      let tripped = false
      for (let i = 0; i < activeCount; i++) {
        if (i === peel.owner && now < peel.safeUntil) continue
        const ws = ((drive[i].total % gpLength) + gpLength) % gpLength
        if (Math.abs(wrappedDist(ws, peel.s, gpLength)) < 0.9 && Math.abs(drive[i].lat - peel.lat) < 0.8) {
          drive[i].wobbleUntil = Math.max(drive[i].wobbleUntil, now + PEEL_WOBBLE_MS)
          if (i === 0) raceAudioListener?.('peel')
          peel.active = false
          peel.mesh?.setEnabled(false)
          tripped = true
          break
        }
      }
      if (!tripped && peel.mesh) {
        const sp = pointAt(peel.s, grandPrixPath, driveSampleA)
        peel.mesh.position.set(sp.x + Math.cos(sp.yaw) * peel.lat, sp.y + 0.14, sp.z - Math.sin(sp.yaw) * peel.lat)
        peel.mesh.rotation.y = sp.yaw
        peel.mesh.setEnabled(true)
      }
    }

    for (let index = 0; index < activeCount; index++) {
      const d = drive[index]
      const profile = RACER_PROFILES[index]
      if (d.trickLeftSec > 0) d.trickLeftSec = Math.max(0, d.trickLeftSec - dt)
      if (d.pushOffLeftSec > 0) d.pushOffLeftSec = Math.max(0, d.pushOffLeftSec - dt)

      const slope = slopeFactor(
        pointAt(d.total + 3, grandPrixPath, driveSampleA).y - pointAt(d.total, grandPrixPath, driveSampleB).y,
      )
      const wrappedNow = ((d.total % gpLength) + gpLength) % gpLength
      const kiteActive = now < d.kiteUntil
      const boosting = now < d.boostUntil
      const draftingBoost = now < d.draftBoostUntil
      const wobbling = now < d.wobbleUntil

      // Drafting check.
      const behindRival = activeCount > 1 && isDraftingBehind(d.total, d.lat, drive.slice(0, activeCount), index)
      const draftStep = stepDraft(d.draftTimer, behindRival, dt)
      d.draftTimer = draftStep.nextTimer
      d.drafting = behindRival && d.draftTimer > 0.25
      if (draftStep.triggered) {
        d.draftBoostUntil = Math.max(d.draftBoostUntil, now + DRAFT_BOOST_MS)
        if (index === 0) raceAudioListener?.('boost', 1)
      }

      // Rock hit (ignored while kite tow is active).
      const rockHit = !kiteActive && rockBlocks(wrappedNow, d.lat, gpRocks, gpLength)
      if (rockHit && now >= d.wobbleCooldownUntil) {
        d.wobbleUntil = Math.max(d.wobbleUntil, now + ROCK_WOBBLE_MS)
        d.wobbleCooldownUntil = now + 1100
        d.xuCount = Math.max(0, d.xuCount - ROCK_XU_DROP)
        d.speed *= 0.35
        // Push gently toward the open side so the chair never wedges.
        const openDir = d.lat >= 0 ? 1 : -1
        d.lat = Math.max(-streetHalfWidth + 0.15, Math.min(streetHalfWidth - 0.15, d.lat + openDir * 0.55))
        if (index === 0) {
          playerRockHit = true
          raceAudioListener?.('rock')
          if (neonLayer && neonLayerVisible) {
            neonLayer.collision(0, wrappedNow, d.lat, now)
          }
        }
      } else if (rockHit && index === 0) {
        playerRockHit = true
      }

      // Tailwind strips.
      const stripIdx = hitsTailwindStrip(wrappedNow, d.lat, gpStrips, gpLength)
      if (stripIdx >= 0 && stripIdx !== d.lastStripIdx) {
        d.lastStripIdx = stripIdx
        d.boostUntil = extendBoostUntil(d.boostUntil, now, TAILWIND_BOOST_MS)
        if (index === 0) raceAudioListener?.('boost', 2)
      } else if (stripIdx < 0) {
        d.lastStripIdx = -1
      }

      // Gift lanterns.
      if (!d.item) {
        for (const slot of allLanternSlots) {
          if (slot.extraNight && !extraLanternRace) continue
          if (slot.respawnAt > 0) continue
          if (Math.abs(wrappedDist(wrappedNow, slot.s, gpLength)) < 1.3 && Math.abs(d.lat - slot.lat) < 0.95) {
            slot.respawnAt = now + LANTERN_RESPAWN_MS
            slot.mesh?.setEnabled(false)
            let placeNow = 1
            for (let k = 0; k < activeCount; k++) if (k !== index && drive[k].total > d.total) placeNow++
            const rolled = rollRaceItem(raceSeed, placeNow, activeCount, Math.min(1, d.total / raceDistance))
            raceSeed = rolled.nextSeed
            d.item = rolled.item
            d.itemCharges = rolled.item === 'thermos3' ? 3 : 1
            d.itemSpinUntil = now + 800
            d.botItemWaitUntil = now + 1100
            if (index === 0) {
              raceAudioListener?.('roulette', 1)
              emitPickup(racers[0].position.x, racers[0].position.y + 0.8, racers[0].position.z)
            }
            break
          }
        }
      }

      // Trial run: keep-centre autopilot and a boost at the stretch entry so
      // the capture passes the bends, a rock and coins while boosting.
      const steerNow = index === 0 && trialAuto ? trialSteer(d.lat) : steerInput
      let target: number
      if (index === 0) {
        if (trialAuto && trialBoostArmed && inNeonTrial(wrappedNow, gpLength)) {
          trialBoostArmed = false
          d.boostUntil = extendBoostUntil(d.boostUntil, now, NEON_TRIAL_BOOST_MS)
          raceAudioListener?.('boost', 2)
        }
        const edgeRes = stepEdgeRule(d.lat, steerNow, classicEdge, d.stuck)
        d.stuck = edgeRes.stuck
        d.rumble = edgeRes.rumble
        if (d.rumble) {
          const prevTick = Math.floor(d.rumbleClock * 10)
          d.rumbleClock += dt
          if (Math.floor(d.rumbleClock * 10) > prevTick && d.speed > 2) raceAudioListener?.('kerb')
          // Hitting the rail sends a light wave from the contact and a short
          // electric arc around the chair (once per contact).
          if (!prevRumble[0] && d.speed > 2 && neonLayer && neonLayerVisible) {
            neonLayer.collision(0, wrappedNow, d.lat, now)
          }
        } else {
          d.rumbleClock = 0
        }
        prevRumble[0] = d.rumble ? 1 : 0

        // Carve step (auto-steered kite tow temporarily suspends manual carve).
        if (!kiteActive) {
          const prevLevel = d.carve.level
          const carveRes = stepCarve(d.carve, {
            steer: steerNow,
            speed: d.speed,
            dt,
            onEdge: d.rumble || d.stuck,
            hitRock: rockHit,
            steadyHands,
          })
          if (d.carve.level > prevLevel && d.carve.level > 0) {
            raceAudioListener?.('carve', d.carve.level)
          }
          if (carveRes.boostMs > 0) {
            d.boostUntil = extendBoostUntil(d.boostUntil, now, carveRes.boostMs)
            if (carveRes.releasedLevel === 3) pinkCarvesCount++
            raceAudioListener?.('boost', carveRes.releasedLevel)
          }
        } else {
          resetCarveState(d.carve)
        }

        d.visYaw += (steerNow * 0.38 - d.visYaw) * Math.min(1, dt * 10)
        target = computeTopSpeed({
          slope,
          xuCount: d.xuCount,
          paceClass,
          boosting,
          kiteTow: kiteActive,
          drafting: draftingBoost,
          rumbleEdge: d.rumble,
          wobble: wobbling,
          classicStuck: d.stuck,
        })
      } else {
        const elapsed = now - raceStartAt
        const wanted = botDesiredLat(profile, wrappedNow, d.lat, gpLength, gpRocks, drive.slice(0, activeCount), index, elapsed, baseLanternRows)
        const latSteer = Math.max(-1, Math.min(1, (wanted - d.lat) * 2.2))
        d.lat += (wanted - d.lat) * Math.min(1, dt * 3.2)

        const carveRes = stepCarve(d.carve, {
          steer: latSteer,
          speed: d.speed,
          dt,
          onEdge: Math.abs(d.lat) > streetHalfWidth - 0.3,
          hitRock: rockHit,
        })
        if (carveRes.boostMs > 0) d.boostUntil = extendBoostUntil(d.boostUntil, now, carveRes.boostMs)

        if (d.item && now >= d.botItemWaitUntil) {
          const onStraight = Math.abs(turnDelta(pointAt(d.total).yaw, pointAt(d.total + 6).yaw)) < 0.14
          if (decideBotItemUse(d.item, index, drive.slice(0, activeCount), gpLength, false, onStraight)) {
            activateItem(index, now)
          }
        }

        const paceScale = profile.baseSpeed / 9
        const band = rubberBandFactor(d.total, drive[0].total)
        target =
          computeTopSpeed({
            slope,
            xuCount: d.xuCount,
            paceClass,
            boosting,
            kiteTow: kiteActive,
            drafting: draftingBoost,
            wobble: wobbling,
          }) *
          paceScale *
          band
      }

      d.speed += (target - d.speed) * Math.min(1, dt * 3.4)
      if (index === 0 && d.stuck) d.speed = 0

      const beforeYaw = pointAt(d.total, grandPrixPath, driveSampleA).yaw
      const shortcutBonus = inSeabedShortcut(wrappedNow, d.lat, boosting || kiteActive, gpShortcut) ? 1.24 : 1
      d.total += d.speed * shortcutBonus * dt
      const afterYaw = pointAt(d.total, grandPrixPath, driveSampleA).yaw
      d.yawTrack = approachYaw(d.yawTrack, afterYaw, dt, 5)

      if (index === 0) {
        if (kiteActive) {
          // Kite tow auto-steers cleanly down the center line.
          d.lat += (0 - d.lat) * Math.min(1, dt * 4)
        } else {
          const kickScale = d.carve.active ? 0.55 : 1.0
          let nextLat = driftLat(d.lat, turnDelta(beforeYaw, afterYaw), steerNow, dt, d.speed, 0.18 * kickScale)
          if (steadyHands) nextLat = applySteadyHands(nextLat, wrappedNow, gpRocks, gpLength, dt)
          d.lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, nextLat))
        }
      }

      if (index === 0) {
        const lapNow = Math.floor(Math.max(0, d.total) / gpLength)
        if (lapNow > playerLap) {
          lapTimes.push((now - lapStartAt) / 1000)
          lapStartAt = now
          playerLap = lapNow
          if (lapNow < laps) resetLapCoinMeshes()
        }
        const wrapped = ((d.total % gpLength) + gpLength) % gpLength
        for (let c = 0; c < gpStats.coins.length; c++) {
          if (collectedCoins[c]) continue
          const dist = Math.abs(wrapped - gpStats.coins[c])
          if (Math.min(dist, gpLength - dist) < 1.5 && Math.abs(d.lat - 0) < 0.85) {
            collectedCoins[c] = true
            coinsCollected++
            d.xuCount++
            coinCombo = Math.min(10, coinCombo + 1)
            const coin = coinMeshes[c]
            coin.setEnabled(false)
            if (!raceFxSuppressed) emitPickup(coin.position.x, coin.position.y, coin.position.z)
            raceAudioListener?.('coin', coinCombo)
            coinListener?.(1)
          }
        }
      }
    }

    // Lateral chair-to-chair bumps (never stops either racer).
    if (activeCount > 1 && resolveChairContact(drive.slice(0, activeCount)) && neonLayer && neonLayerVisible) {
      neonLayer.collision(0, wrappedNow(drive[0].total), drive[0].lat, now)
    }

    for (let index = 0; index < activeCount; index++) {
      poseDrive(index, now)
      if (drive[index].total >= raceDistance && !crossedOrder.includes(index)) crossedOrder.push(index)
    }

    // Neon layer per-racer state: boost pulse, drift rays, trails, last lap.
    if (neonLayer && neonLayerVisible) {
      for (let i = 0; i < racers.length; i++) {
        const d = drive[i]
        const active = i < activeCount
        const boosting = active && (now < d.boostUntil || now < d.kiteUntil || now < d.draftBoostUntil)
        const drifting = active && d.carve.active && d.carve.level > 0
        const level = d.carve.level
        const underwater = active && pointAt(d.total, grandPrixPath, driveSampleB).y < SEA_Y
        neonLayer.setRacerState(i, active ? d.speed : 0, boosting, drifting, level, underwater, active)
        if (prevDriftActive[i] === 1 && (!d.carve.active || level === 0)) {
          neonLayer.releaseDrift(i, prevDriftLevel[i] || 1)
        }
        prevDriftActive[i] = drifting ? 1 : 0
        prevDriftLevel[i] = level
      }
      neonLayer.setLastLap(laps > 1 && Math.floor(Math.max(0, drive[0].total) / gpLength) + 1 >= laps)
    }

    // Time Trial ghost chair update + recording.
    if (raceMode === 'timeTrial') {
      const elapsedSec = Math.max(0, (now - raceStartAt) / 1000)
      if (elapsedSec >= nextGhostAt) {
        recordedGhost.push([drive[0].total, drive[0].lat])
        nextGhostAt += GHOST_INTERVAL_SEC
      }
      if (ghostSamples && ghostSamples.length > 0) {
        const gSample = sampleGhostAt({ seconds: 999, samples: ghostSamples as [number, number][] }, elapsedSec)
        if (gSample) {
          const pt = pointAt(gSample.s, grandPrixPath, poseSample)
          const roll = rollAt(gSample.s)
          const across = gSample.lat * Math.cos(roll)
          ghostRoot.position.set(pt.x + Math.cos(pt.yaw) * across, pt.y + gSample.lat * Math.sin(roll) + 0.09, pt.z - Math.sin(pt.yaw) * across)
          ghostRoot.rotation.set(0, pt.yaw, 0)
          ghostRoot.setEnabled(true)
        }
      }
    } else {
      ghostRoot.setEnabled(false)
    }

    // Carve ring around player shadow.
    if (drive[0].carve.level > 0) {
      const lvl = drive[0].carve.level
      if (lvl === 1) carveRingMat.emissiveColor.set(0.25, 0.72, 1.0)
      else if (lvl === 2) carveRingMat.emissiveColor.set(1.0, 0.56, 0.12)
      else carveRingMat.emissiveColor.set(1.0, 0.24, 0.72)
      carveRingMesh.setEnabled(true)
    } else {
      carveRingMesh.setEnabled(false)
    }

    // HUD & audio updates.
    hudState.lap = Math.min(laps, Math.floor(Math.max(0, drive[0].total) / gpLength) + 1)
    hudState.laps = laps
    let placeNow = 1
    for (let i = 1; i < activeCount; i++) if (drive[i].total > drive[0].total) placeNow++
    if (placeNow < lastPlace && drive[0].total > 15) {
      raceAudioListener?.('overtake')
      showCallout('overtake', now, 1100)
    }
    lastPlace = placeNow
    hudState.place = placeNow
    hudState.total = activeCount
    hudState.sector = sectorAt(drive[0].total)
    for (let i = 0; i < racers.length; i++) {
      hudState.progress[i] = i < activeCount ? Math.max(0, Math.min(1, drive[i].total / raceDistance)) : 0
    }

    let leaderProg = 0
    for (let i = 0; i < activeCount; i++) leaderProg = Math.max(leaderProg, drive[i].total / raceDistance)
    if (!finalStretchTriggered && leaderProg >= 0.85) {
      finalStretchTriggered = true
      raceAudioListener?.('finalStretch')
    }
    hudState.finalStretch = finalStretchTriggered

    hudState.edge = drive[0].rumble || drive[0].stuck
    hudState.guide = rockGuide(wrappedNow(drive[0].total), gpRocks)
    hudState.rock = playerRockHit
    hudState.underwater = pointAt(drive[0].total, grandPrixPath, driveSampleB).y < SEA_Y
    hudState.boost = (now < drive[0].boostUntil || now < drive[0].kiteUntil) && drive[0].speed > 4.5
    hudState.carveLevel = drive[0].carve.level
    hudState.carveSign = drive[0].carve.active ? drive[0].carve.sign : 0
    hudState.drafting = drive[0].drafting
    hudState.wobble = now < drive[0].wobbleUntil
    hudState.xuCount = Math.min(10, drive[0].xuCount)
    hudState.trickOpen = inTrickZone(((drive[0].total % gpLength) + gpLength) % gpLength, gpTricks, gpLength) >= 0 && drive[0].trickLeftSec <= 0
    hudState.item = drive[0].item
    hudState.itemCharges = drive[0].itemCharges
    hudState.itemSpinning = drive[0].item !== null && now < drive[0].itemSpinUntil
    hudState.incomingThreat = shuttlePool.some(
      (sh) => sh.active && sh.owner !== 0 && drive[0].total - sh.s > 0 && drive[0].total - sh.s < 16,
    )
    hudState.callout = now < calloutUntil ? calloutText : ''
    hudState.speed = drive[0].speed
    hudState.elapsedSec = Math.max(0, (now - raceStartAt) / 1000)

    raceRollListener?.(drive[0].speed, true, finalStretchTriggered)

    for (let i = 0; i < activeCount; i++) {
      const wheels = racerWheels[i]
      const angle = drive[i].total / 0.34
      for (let w = 0; w < wheels.length; w++) wheels[w].rotation.x = angle
    }
  }

  function wrappedNow(total: number) {
    return ((total % gpLength) + gpLength) % gpLength
  }

  // Phase 3 Neon Circuit layer: built lazily on the first neon race and reused
  // across runs. The glow hook is attached for every one of its emissive
  // sources; the walkway's selective bloom layer decides when they bloom.
  function ensureNeonTrackLayer() {
    const accents = racerSlots.map((slot) => racerAccents[slot.index] ?? NEON.cyan)
    const signature = accents.join(',')
    if (neonLayer && neonLayerAccent === signature) return neonLayer
    neonLayer?.dispose()
    neonLayer = createNeonTrackLayer(scene, racers, accents, (mesh, factor) => {
      glowHook?.(mesh, factor)
    }, (mesh) => {
      unglowHook?.(mesh)
    }, neonQualityForGovernor(uwQuality))
    neonLayerAccent = signature
    neonLayer.setReduced(reducedMotion)
    syncNeonFx()
    return neonLayer
  }
  // Re-derive the neon feature table from the quality tier, the bloom switch
  // and reduced motion. Trails and wheel neon stay on at every tier.
  function syncNeonFx() {
    if (!neonLayer) return
    const base = neonFxForQuality(neonQualityForGovernor(uwQuality))
    neonLayer.setReduced(reducedMotion)
    neonLayer.setFx({
      wheelNeon: base.wheelNeon,
      boostTrails: base.boostTrails,
      roadBounce: base.roadBounce,
      cruiseTrails: base.cruiseTrails,
      bloom: base.bloom && raceBloomOn && !reducedMotion,
      railMotion: base.railMotion,
      hologram: base.hologram,
      ambientParticles: base.ambientParticles,
    })
  }
  function setGlowHook(fn: (mesh: Mesh, factor: number) => void, unglow: (mesh: Mesh) => void) {
    glowHook = fn
    unglowHook = unglow
    // Racer neon parts and numbers were mounted before the glow layer existed;
    // register them now so the selective bloom sees the chairs too.
    for (const [mesh, factor] of racerGlowMeshes) fn(mesh, factor)
  }
  function hideNeonLayer() {
    neonLayerVisible = false
    neonLayer?.setVisible(false)
    neonLayer?.resetTrails()
  }
  // Exterior neon: keep the whole-track skin lit while walking the city. The
  // racer-only cues (bounce decals, trails, drift rays) stay parked until the
  // grid is live, so the circuit glows but does not paint under the parked chairs.
  function showCityNeon() {
    if (!cityNeonOn) {
      hideNeonLayer()
      return
    }
    const layer = ensureNeonTrackLayer()
    layer.setVariant(raceNeonVariant)
    layer.setBounce(false)
    layer.setLastLap(false)
    layer.setCountdown(0, false)
    layer.setVisible(true)
    layer.resetTrails()
    neonLayerVisible = true
  }
  function restoreCityNeon() {
    if (cityNeonOn) showCityNeon()
    else hideNeonLayer()
  }
  function setCityNeon(on: boolean) {
    cityNeonOn = on
    if (racing) return
    restoreCityNeon()
  }
  // Rail flow and light cues keep animating while the neon skin is up off the
  // track; true while the layer is drawing so on-demand walking frames redraw.
  function stepCityNeon(now: number): boolean {
    if (racing || !neonLayerVisible || !neonLayer) return false
    neonLayer.update(now)
    neonLayer.writeTrails(now)
    return true
  }
  scene.onDisposeObservable.addOnce(() => {
    neonLayer?.dispose()
    neonLayer = undefined
  })

  function resetGrid(opts: RaceStartOptions = {}, buildNeon = true) {
    raceMode = opts.mode ?? 'quick'
    paceClass = opts.paceClass ?? 'brisk'
    laps = Math.max(1, opts.laps ?? 1)
    raceDistance = laps * gpLength
    extraLanternRace = opts.extraLanterns === true
    raceNeonOn = opts.neon !== false
    raceNeonVariant = opts.neonVariant ?? 'lanternNight'
    trialAuto = opts.trialNeon === true
    trialBoostArmed = true
    trialBounceOn = opts.trialBounce !== false
    raceBloomOn = opts.trialBloom !== false && raceBloomOn
    // Recolour every chair for this race: player defaults to Electric Cyan or
    // the luminous version of their picked outfit, rivals keep their own hue.
    const playerAccent = opts.playerColors?.jersey ? neonAccent(opts.playerColors.jersey) : NEON.cyan
    for (const slot of racerSlots) {
      const accent = slot.index === 0 ? playerAccent : racerAccentFor(slot.index)
      applyRacerAccent(slot.index, accent)
    }
    prevDriftActive.fill(0)
    prevDriftLevel.fill(0)
    prevRumble.fill(0)
    for (const m of stripMeshes) m.setEnabled(!neonTrack || !raceNeonOn)
    if (raceNeonOn && buildNeon) {
      const layer = ensureNeonTrackLayer()
      layer.setVariant(raceNeonVariant)
      layer.setBounce(trialBounceOn)
      layer.setLastLap(false)
      layer.setCountdown(0, false)
      layer.setVisible(true)
      layer.resetTrails()
      neonLayerVisible = true
    } else {
      restoreCityNeon()
    }
    classicEdge = opts.classicEdge === true
    steadyHands = opts.steadyHands === true
    podiumEnabled = opts.podium === true && !reducedMotion && raceMode !== 'timeTrial'
    ghostSamples = opts.ghostSamples ?? null
    recordedGhost = []
    nextGhostAt = 0
    raceSeed = opts.seed ?? 73129

    // Apply player's equipped chair parts and Character Studio appearance.
    applyEquippedParts(opts.equippedParts ?? activeEquippedParts)
    if (opts.playerAppearance || opts.playerColors) {
      const nextLook = lookFromAppearance(
        opts.playerAppearance,
        opts.playerColors?.jersey ?? RACER_PROFILES[0].jersey,
        RACER_PROFILES[0].ink,
      )
      if (opts.playerColors?.skin && !opts.playerAppearance) nextLook.skin = opts.playerColors.skin
      racerSlots[0].look = nextLook
      populateRacerVisuals(racerSlots[0])
    }

    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    const stagger = [-9.5, -8.5, -6.5, -5.5, -3.5, -2.5]
    const gridLats = [-1.05, 1.05, -1.05, 1.05, -1.05, 1.05]
    drive.forEach((d, i) => {
      racers[i].setEnabled(i < activeCount)
      d.total = stagger[i] ?? -6
      d.lat = raceMode === 'timeTrial' ? 0 : (gridLats[i] ?? 0)
      d.speed = 0
      d.stuck = false
      d.visYaw = 0
      d.yawTrack = pointAt(d.total).yaw
      d.xuCount = 0
      d.boostUntil = 0
      d.wobbleUntil = 0
      d.wobbleCooldownUntil = 0
      d.kiteUntil = 0
      d.draftTimer = 0
      d.draftBoostUntil = 0
      d.drafting = false
      d.rumble = false
      d.rumbleClock = 0
      d.trickLeftSec = 0
      d.pushOffLeftSec = 0
      d.lastTrickZone = -1
      d.lastStripIdx = -1
      d.item = raceMode === 'timeTrial' && i === 0 ? 'thermos3' : null
      d.itemCharges = raceMode === 'timeTrial' && i === 0 ? 3 : 0
      d.itemSpinUntil = 0
      d.botItemWaitUntil = 0
      resetCarveState(d.carve)
      d.finishPlace = 0
    })

    for (const slot of allLanternSlots) slot.respawnAt = 0
    for (const sh of shuttlePool) { sh.active = false; sh.mesh?.setEnabled(false) }
    for (const p of peelPool) { p.active = false; p.mesh?.setEnabled(false) }
    podiumMesh?.setEnabled(false)
    carveRingMesh.setEnabled(false)
    ghostRoot.setEnabled(false)
    playerKiteMesh?.setEnabled(false)

    hudState.lap = 1
    hudState.laps = laps
    hudState.place = 1
    hudState.total = activeCount
    hudState.sector = 0
    hudState.progress.fill(0)
    hudState.guide = ''
    hudState.edge = false
    hudState.rock = false
    hudState.underwater = false
    hudState.pushOffOpen = false
    hudState.flyover = false
    hudState.finalStretch = false
    hudState.podium = false
    hudState.boost = false
    hudState.carveLevel = 0
    hudState.carveSign = 0
    hudState.drafting = false
    hudState.trickOpen = false
    hudState.wobble = false
    hudState.xuCount = 0
    hudState.item = drive[0].item
    hudState.itemCharges = drive[0].itemCharges
    hudState.itemSpinning = false
    hudState.incomingThreat = false
    hudState.callout = ''
    hudState.speed = 0
    hudState.elapsedSec = 0

    finishingStage = 'none'
    stageUntil = 0
    lastCountdownSent = 0
    pushOffAttempted = false
    queuedPushOff = 'none'
    finalStretchTriggered = false
    pinkCarvesCount = 0
    tricksLandedCount = 0
    coinCombo = 0
    lastPlace = 1
    calloutText = ''
    calloutUntil = 0

    setStartLights(0)
    clearRaceFx()
    raceFxPool.setEnabled(false)
    crossedOrder = []
    lapTimes.length = 0
    playerLap = 0
    lapStartAt = performance.now()
    resetCoins()
    steerInput = 0
    lastBoostPad = false
    for (let i = 0; i < activeCount; i++) poseDrive(i)
  }
  // Initial grid: pose the chairs without building the neon track layer yet;
  // the first race creates it lazily (keeps plaza entry light).
  resetGrid(undefined, false)

  let pendingResult: RaceResult | null = null

  function finalizeRaceResult() {
    racing = false
    restoreCityNeon()
    finishingStage = 'none'
    pausedAt = 0
    flyoverUntil = 0
    countdownUntil = 0
    hudState.countdown = 0
    hudState.podium = false
    hudState.boost = false
    hudState.edge = false
    hudState.rock = false
    hudState.speed = 0
    podiumMesh?.setEnabled(false)
    ghostRoot.setEnabled(false)
    playerKiteMesh?.setEnabled(false)
    raceRollListener?.(0, false, false)
    const result = pendingResult
    pendingResult = null
    const done = settle
    settle = undefined
    racePromise = undefined
    if (result) done?.(result)
  }

  function arrangePodium(order: readonly number[]) {
    podiumMesh?.setEnabled(true)
    const spots = [
      { x: ARENA.x, y: ARENA.floorTop + 1.48, z: ARENA.z },
      { x: ARENA.x - 1.48, y: ARENA.floorTop + 1.02, z: ARENA.z },
      { x: ARENA.x + 1.48, y: ARENA.floorTop + 0.72, z: ARENA.z },
    ]
    for (let pos = 0; pos < 3 && pos < order.length; pos++) {
      const idx = order[pos]
      const spot = spots[pos]
      drive[idx].finishPlace = pos + 1
      racers[idx].position.set(spot.x, spot.y, spot.z)
      Quaternion.RotationAxisToRef(Vector3.Up(), Math.PI, poseYawQuat)
      const rotation = racers[idx].rotationQuaternion ?? (racers[idx].rotationQuaternion = Quaternion.Identity())
      rotation.copyFrom(poseYawQuat)
      sampleRacerRig(0, 0, false, reducedMotion, 0, false, 0, (performance.now() / 1000) + pos, 0, 0, pos + 1)
      rigs[idx].torso.rotation.set(racerRigPose.leanX, 0, 0)
      rigs[idx].shoulders[0].rotation.x = racerRigPose.leftShoulder
      rigs[idx].elbows[0].rotation.x = racerRigPose.leftElbow
      rigs[idx].shoulders[1].rotation.x = racerRigPose.rightShoulder
      rigs[idx].elbows[1].rotation.x = racerRigPose.rightElbow
    }
  }

  function finishRace(now: number) {
    if (neonLayer && neonLayerVisible) neonLayer.triggerFinish(now)
    hudState.countdown = 0
    hudState.boost = false
    hudState.edge = false
    hudState.rock = false
    hudState.speed = 0
    raceRollListener?.(0, false, false)

    const seam = pointAt(gpLength + 2.2)
    if (!raceFxSuppressed) emitFinishConfetti(seam.x, seam.y + 1.5, seam.z, seam.yaw)
    setStartLights(0)
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    const activeIndices = Array.from({ length: activeCount }, (_, i) => i)
    const rest = activeIndices.filter((i) => !crossedOrder.includes(i)).sort((a, b) => drive[b].total - drive[a].total)
    const order = [...crossedOrder, ...rest]
    if (lapTimes.length > playerLap) lapTimes.length = playerLap
    const finishLap = (now - lapStartAt) / 1000
    const bestLap = Math.round((lapTimes.length ? Math.min(...lapTimes) : finishLap) * 10) / 10
    const place = order.indexOf(0) + 1

    const result: RaceResult = {
      seconds: Math.round(((now - raceStartAt) / 1000) * 10) / 10,
      place,
      total: activeCount,
      bestLap,
      coins: coinsCollected,
      order,
      pinkCarves: pinkCarvesCount,
      tricksLanded: tricksLandedCount,
      xuCount: drive[0].xuCount,
      ghostSamples: raceMode === 'timeTrial' ? recordedGhost : undefined,
    }
    raceAudioListener?.('finish', place)
    pendingResult = result

    if (podiumEnabled) {
      finishingStage = 'slowmo'
      stageUntil = now + 600
      return
    }
    racing = false
    pausedAt = 0
    countdownUntil = 0
    const complete = () => {
      restoreCityNeon()
      pendingResult = null
      racePromise = undefined
      const done = settle
      settle = undefined
      done?.(result)
    }
    if (reducedMotion) complete()
    else setTimeout(complete, 600)
  }

  function quitRace() {
    if (!racing) return
    racing = false
    restoreCityNeon()
    finishingStage = 'none'
    pausedAt = 0
    flyoverUntil = 0
    countdownUntil = 0
    hudState.countdown = 0
    hudState.boost = false
    hudState.flyover = false
    hudState.podium = false
    setStartLights(0)
    clearRaceFx()
    if (raceFxPool.isEnabled()) raceFxPool.setEnabled(false)
    podiumMesh?.setEnabled(false)
    ghostRoot.setEnabled(false)
    playerKiteMesh?.setEnabled(false)
    for (const sh of shuttlePool) { sh.active = false; sh.mesh?.setEnabled(false) }
    for (const p of peelPool) { p.active = false; p.mesh?.setEnabled(false) }
    for (let i = 0; i < racers.length; i++) racers[i].setEnabled(true)
    raceRollListener?.(0, false, false)
    steerInput = 0
    lastBoostPad = false
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    const activeIndices = Array.from({ length: activeCount }, (_, i) => i)
    const rest = activeIndices.filter((i) => !crossedOrder.includes(i)).sort((a, b) => drive[b].total - drive[a].total)
    const order = [...crossedOrder, ...rest]
    const result: RaceResult = {
      seconds: Math.round(((performance.now() - raceStartAt) / 1000) * 10) / 10,
      place: order.indexOf(0) + 1,
      total: activeCount,
      coins: coinsCollected,
      aborted: true,
    }
    pendingResult = null
    const done = settle
    settle = undefined
    racePromise = undefined
    done?.(result)
  }

  function setUnderwaterQuality(level: number) {
    uwQuality = Math.max(0, Math.min(3, Math.floor(level)))
    syncNeonFx()
  }

  // Underwater atmosphere + sea-life animation.
  let uwBlend = 0
  let uwFogApplied = false
  let seaHidden = false
  let wasChairUnder = false
  let lastUwAt = 0
  const baseFogColor = scene.fogColor.clone()
  let baseFogDensity = scene.fogDensity
  const baseClearColor = scene.clearColor.clone()
  const shallowFog = Color3.FromHexString('#2e8fa3')
  const deepFog = Color3.FromHexString('#0a3a5c')
  const shallowClear = new Color4(0.25, 0.66, 0.72, 1)
  const deepClear = new Color4(0.04, 0.21, 0.32, 1)
  const tmpFog = new Color3()
  const tmpClearDeep = new Color4()
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
  function updateUnderwaterFx(now: number) {
    const dt = lastUwAt ? Math.min(0.1, Math.max(0.001, (now - lastUwAt) / 1000)) : 0.016
    lastUwAt = now
    const camY = scene.activeCamera ? scene.activeCamera.position.y : playerPose.y + 3.2
    if (uwBlend <= 0.001 && camY >= SEA_Y) {
      baseFogColor.copyFrom(scene.fogColor)
      baseFogDensity = scene.fogDensity
      baseClearColor.copyFrom(scene.clearColor)
    }
    const chairUnder = racing && playerPose.y < SEA_Y
    const touched = chairUnder && !wasChairUnder
    wasChairUnder = chairUnder
    const alpha = racing ? seaSurfaceAlpha(playerPose.y, camY) : 1
    if (seaHidden !== (alpha === 0)) {
      seaHidden = alpha === 0
      onSeaSurfaceAlpha?.(alpha)
    }
    if (touched && !raceFxSuppressed) triggerFoam()
    stepFoam(dt)
    const target = camY < SEA_Y || chairUnder ? 1 : 0
    uwBlend += (target - uwBlend) * Math.min(1, dt * 3.2)
    if (touched) uwBlend = 0.65
    if (Math.abs(target - uwBlend) < 0.002) uwBlend = target
    if (uwBlend > 0) {
      const depthT = clamp01((SEA_Y - camY) / 4.5)
      Color3.LerpToRef(shallowFog, deepFog, depthT, tmpFog)
      Color3.LerpToRef(baseFogColor, tmpFog, uwBlend, scene.fogColor)
      scene.fogDensity = baseFogDensity + (0.041 + 0.026 * depthT - baseFogDensity) * uwBlend
      Color4.LerpToRef(shallowClear, deepClear, depthT, tmpClearDeep)
      Color4.LerpToRef(baseClearColor, tmpClearDeep, uwBlend, scene.clearColor)
      uwFogApplied = true
    } else if (uwFogApplied) {
      scene.fogColor.copyFrom(baseFogColor)
      scene.fogDensity = baseFogDensity
      scene.clearColor.copyFrom(baseClearColor)
      uwFogApplied = false
    }
    for (const ray of uwGodrays) ray.setEnabled(uwBlend > 0.05 && uwQuality < 2)
    if (uwGodrayMat) uwGodrayMat.alpha = 0.055 + 0.03 * (0.5 + 0.5 * Math.sin(now / 900))
    const nearWater = camY < SEA_Y + 3.5
    uwCausticMesh?.setEnabled(nearWater && uwQuality < 3)
    uwSnellMesh?.setEnabled(nearWater && uwBlend > 0.05)
    let anySplash = false
    for (const drop of splashes) {
      if (drop.life <= 0) continue
      anySplash = true
      drop.life -= dt
      drop.vel.y -= 9 * dt
      drop.mesh.position.addInPlace(drop.vel.scale(dt))
      if (drop.life <= 0 || drop.mesh.position.y < SEA_Y - 0.25) {
        drop.life = 0
        drop.mesh.setEnabled(false)
      }
    }
    if (!nearWater) return
    const t = now / 1000
    if (uwQuality < 2) {
      for (const plant of uwPlants) {
        plant.node.rotation.set(
          Math.sin(t * 1.3 + plant.phase) * plant.amp,
          0,
          Math.cos(t * 1.1 + plant.phase * 1.7) * plant.amp,
        )
      }
      for (const anemone of uwAnemones) {
        const pulse = 1 + 0.16 * Math.sin(t * 2.2 + anemone.phase)
        anemone.node.scaling.set(2 - pulse, pulse, 2 - pulse)
      }
    }
    const fishBudget = uwQuality === 0 ? uwFish.length : uwQuality === 1 ? 16 : uwQuality === 2 ? 8 : 0
    uwFish.forEach((fish, i) => {
      const enabled = i < fishBudget && Math.hypot(fish.cx - playerPose.x, fish.cz - playerPose.z) < 45
      fish.node.setEnabled(enabled)
      if (!enabled) return
      const angle = t * fish.speed + fish.phase
      let fx = fish.cx + Math.cos(angle) * fish.r
      const fy = fish.cy + Math.sin(t * 1.7 + fish.bobPhase) * 0.35
      let fz = fish.cz + Math.sin(angle) * fish.r
      const dx = fx - playerPose.x
      const dz = fz - playerPose.z
      const dist = Math.hypot(dx, dz)
      if (dist < 6 && dist > 0.001) {
        const push = (6 - dist) * 0.9
        fx += (dx / dist) * push
        fz += (dz / dist) * push
      }
      fish.node.position.set(fx, fy, fz)
      const dirSign = fish.speed >= 0 ? 1 : -1
      const vx = -Math.sin(angle) * dirSign
      const vz = Math.cos(angle) * dirSign
      fish.node.rotation.set(0, Math.atan2(vx, vz), 0)
      fish.tail.rotation.y = Math.sin(t * 9 + fish.bobPhase * 3) * 0.45
    })
    if (uwRay) {
      const angle = t * 0.22 + 1.2
      const rx = 18 + Math.cos(angle) * 5
      const rz = 55 + Math.sin(angle) * 5
      uwRay.node.position.set(rx, -3.3 + Math.sin(t * 0.5) * 0.3, rz)
      uwRay.node.rotation.set(0, Math.atan2(-Math.sin(angle), Math.cos(angle)) + Math.PI / 2, 0)
      const flap = Math.sin(t * 1.6) * 0.35
      uwRay.wingL.rotation.z = flap
      uwRay.wingR.rotation.z = -flap
    }
    if (uwTurtle) {
      const angle = -t * 0.12 + 0.6
      const tx = -28 + Math.cos(angle) * 3
      const tz = 47 + Math.sin(angle) * 3
      uwTurtle.position.set(tx, SEABED_TOP + 1.9 + Math.sin(t * 0.4) * 0.15, tz)
      uwTurtle.rotation.set(0, Math.atan2(Math.sin(angle), -Math.cos(angle)), 0)
    }
    for (const jelly of uwJellies) {
      const angle = t * 0.3 + jelly.phase
      jelly.node.position.set(
        jelly.cx + Math.cos(angle) * jelly.r,
        jelly.cy + Math.sin(t * 0.7 + jelly.phase) * 0.5,
        jelly.cz + Math.sin(angle) * jelly.r,
      )
      const pulse = 1 + 0.18 * Math.sin(t * 2.6 + jelly.phase * 2)
      jelly.node.scaling.set(2 - pulse, pulse, 2 - pulse)
    }
    for (const crab of uwCrabs) {
      const dx = crab.x - playerPose.x
      const dz = crab.z - playerPose.z
      const dist = Math.hypot(dx, dz)
      let tx = crab.hx
      let tz = crab.hz
      if (dist < 4 && dist > 0.001) {
        tx = crab.x + (dx / dist) * Math.min(2.5, (4 - dist) * 1.4)
        tz = crab.z + (dz / dist) * Math.min(2.5, (4 - dist) * 1.4)
      }
      crab.x += (tx - crab.x) * Math.min(1, dt * 6)
      crab.z += (tz - crab.z) * Math.min(1, dt * 6)
      crab.node.position.set(crab.x, SEABED_TOP + 0.02, crab.z)
      if (dist < 4 && dist > 0.001) crab.node.rotation.y = Math.atan2(dx, dz)
    }
    if (uwQuality < 2 && uwCausticTex) {
      uwCausticTex.uOffset = (t * 0.008) % 1
      uwCausticTex.vOffset = Math.sin(t * 0.11) * 0.05
    }
    if (uwSnellTex) {
      uwSnellTex.uOffset = (t * 0.015) % 1
      uwSnellTex.vOffset = (t * 0.006) % 1
    }
    const interval = bubbleInterval(hudState.speed, uwQuality)
    if (racing && playerPose.y < SEA_Y && !raceFxSuppressed && interval < Infinity) {
      bubbleTimer += dt
      while (bubbleTimer > interval) {
        bubbleTimer -= interval
        const bubble = bubbles[bubbleCursor++ % bubbles.length]
        const fx = Math.sin(playerPose.yaw)
        const fz = Math.cos(playerPose.yaw)
        const side = bubbleCursor % 2 ? 0.58 : -0.58
        bubble.maxLife = 0.65 + Math.random() * 0.35
        bubble.life = bubble.maxLife
        bubble.vel.set(-fx * 0.8 + (Math.random() - 0.5) * 0.4, 0.7, -fz * 0.8 + (Math.random() - 0.5) * 0.4)
        bubble.mesh.position.set(
          playerPose.x - fx * 0.6 + fz * side,
          playerPose.y + 0.45,
          playerPose.z - fz * 0.6 - fx * side,
        )
        bubble.mesh.scaling.setAll(0.4 + Math.random() * 0.45)
        bubble.mesh.setEnabled(true)
      }
    }
    for (const bubble of bubbles) {
      if (bubble.life <= 0) continue
      bubble.life -= dt
      bubble.vel.y += 1.1 * dt
      bubble.vel.scaleAndAddToRef(dt, bubble.mesh.position)
      bubble.mesh.position.x += Math.sin(t * 6 + bubble.seed) * 0.003
      if (bubble.life <= 0 || bubble.mesh.position.y > SEA_Y - 0.15) {
        bubble.life = 0
        bubble.mesh.setEnabled(false)
      }
    }
    void anySplash
  }
  const uwObserver = scene.onBeforeRenderObservable.add(() => updateUnderwaterFx(performance.now()))
  scene.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(uwObserver))

  function stepRaceFrame() {
    if (!racing) {
      if (neonLayerVisible && neonLayer) {
        const nowIdle = performance.now()
        neonLayer.update(nowIdle)
        neonLayer.writeTrails(nowIdle)
      }
      stepRaceFxIdle()
      return
    }
    if (pausedAt) return
    const now = performance.now()

    if (finishingStage === 'slowmo') {
      const dt = Math.min(0.02, Math.max(0.001, (now - lastFrameAt) / 1000)) * 0.35
      lastFrameAt = now
      stepDrive(dt)
      neonLayer?.update(now)
      neonLayer?.writeTrails(now)
      stepRaceParticles(dt, now)
      if (now >= stageUntil) {
        finishingStage = 'podium'
        stageUntil = now + 3000
        hudState.podium = true
        arrangePodium(pendingResult?.order ?? [0, 1, 2])
      }
      return
    }

    if (finishingStage === 'podium') {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000))
      lastFrameAt = now
      arrangePodium(pendingResult?.order ?? [0, 1, 2])
      neonLayer?.update(now)
      neonLayer?.writeTrails(now)
      stepRaceParticles(dt, now)
      if (now >= stageUntil) finalizeRaceResult()
      return
    }

    if (flyoverUntil > 0) {
      if (now < flyoverUntil) {
        hudState.flyover = true
        lastFrameAt = now
        return
      }
      skipFlyover()
      return
    }

    if (countdownUntil > 0) {
      if (now < countdownUntil) {
        const rem = countdownUntil - now
        const sec = countdownSeconds(rem)
        hudState.countdown = sec
        hudState.pushOffOpen = isPushOffWindowOpen(rem)
        neonLayer?.setCountdown(sec, false)
        neonLayer?.update(now)
        neonLayer?.writeTrails(now)
        if (sec !== lastCountdownSent) {
          lastCountdownSent = sec
          raceAudioListener?.('countdown')
        }
        lastFrameAt = now
        return
      }
      // Green light: release the pack and apply queued push-off result.
      countdownUntil = 0
      hudState.countdown = 0
      hudState.pushOffOpen = false
      raceAudioListener?.('go')
      neonLayer?.setCountdown(0, true)
      if (queuedPushOff === 'boost') {
        drive[0].boostUntil = extendBoostUntil(0, now, PUSH_OFF_BOOST_MS)
        drive[0].pushOffLeftSec = 0.65
        raceAudioListener?.('boost', 2)
        showCallout('pushOff', now, 1100)
      } else if (queuedPushOff === 'wobble') {
        drive[0].wobbleUntil = now + PUSH_OFF_EARLY_WOBBLE_MS
        raceAudioListener?.('rock')
      }
      raceStartAt = now
      lapStartAt = now
      lastFrameAt = now
    }

    setStartLights(2)
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000))
    lastFrameAt = now
    stepDrive(dt)
    neonLayer?.update(now)
    neonLayer?.writeTrails(now)
    stepRaceParticles(dt, now)
    if (drive[0].total < raceDistance) return
    finishRace(now)
    stepRaceParticles(0, now)
  }

  function setRacePaused(paused: boolean) {
    if (!racing) return
    if (paused) {
      if (!pausedAt) {
        pausedAt = performance.now()
        raceRollListener?.(0, false, false)
      }
      return
    }
    if (!pausedAt) return
    const now = performance.now()
    const span = now - pausedAt
    clock.pausedAt = pausedAt
    clock.lastFrameAt = lastFrameAt
    clock.raceStartAt = raceStartAt
    clock.lapStartAt = lapStartAt
    clock.countdownUntil = countdownUntil
    clock.boostUntil = drive[0].boostUntil
    clock.wobbleUntil = drive[0].wobbleUntil
    clock.kiteUntil = drive[0].kiteUntil
    clock.draftBoostUntil = drive[0].draftBoostUntil
    shiftRaceClock(clock, pausedAt, now)
    pausedAt = 0
    lastFrameAt = clock.lastFrameAt
    raceStartAt = clock.raceStartAt
    lapStartAt = clock.lapStartAt
    countdownUntil = clock.countdownUntil
    drive[0].boostUntil = clock.boostUntil
    drive[0].wobbleUntil = clock.wobbleUntil ?? 0
    drive[0].kiteUntil = clock.kiteUntil ?? 0
    drive[0].draftBoostUntil = clock.draftBoostUntil ?? 0
    if (flyoverUntil > 0) flyoverUntil += span
    if (stageUntil > 0) stageUntil += span
    for (let i = 1; i < drive.length; i++) {
      if (drive[i].boostUntil > 0) drive[i].boostUntil += span
      if (drive[i].wobbleUntil > 0) drive[i].wobbleUntil += span
      if (drive[i].kiteUntil > 0) drive[i].kiteUntil += span
      if (drive[i].draftBoostUntil > 0) drive[i].draftBoostUntil += span
    }
    for (const slot of allLanternSlots) if (slot.respawnAt > 0) slot.respawnAt += span
  }

  function startRace(opts?: RaceStartOptions): Promise<RaceResult> {
    if (racePromise) return racePromise
    resetGrid(opts)
    pausedAt = 0
    const now = performance.now()
    raceStartAt = now
    lastFrameAt = now
    if (opts?.flyover && !reducedMotion) {
      flyoverUntil = now + 3000
      countdownUntil = 0
      hudState.flyover = true
      hudState.countdown = 0
    } else {
      flyoverUntil = 0
      countdownUntil = now + 3000
      hudState.countdown = countdownSeconds(3000)
      lastCountdownSent = hudState.countdown
      raceAudioListener?.('countdown')
    }
    setStartLights(1)
    clearRaceFx()
    raceFxPool.setEnabled(false)
    racing = true
    racePromise = new Promise<RaceResult>((resolve) => { settle = resolve })
    return racePromise
  }
  return {
    racers,
    raceRoot,
    startRace,
    quitRace,
    setGlowHook,
    setRacePaused,
    boostRace,
    triggerRaceAction,
    useRaceItem,
    skipFlyover,
    setSteer,
    setBoost,
    setRaceEquippedParts: applyEquippedParts,
    racerPose,
    stepRaceFrame,
    setCoinListener,
    setRaceAudioListener,
    raceHud,
    setUnderwaterQuality,
    setRaceFxEnabled,
    clearRaceFx: clearRaceParticles,
    stepRaceFxIdle,
    setCityNeon,
    stepCityNeon,
  }
}
