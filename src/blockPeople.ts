import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { vector, type makeGeometry } from './geometry'
import { mountOpponentRacket, type RacketPose } from './games/badminton/rendering/racket/racketOpponent'
import { anchors } from './assets/court/umpire-chair.json'
import { lumpData } from './squareShapes'
import type { Opponent, RallyResult } from './games/badminton/gameplay/rally'

type Geometry = ReturnType<typeof makeGeometry>
type Species = 'zinnia' | Opponent | 'orson'
export type BlockAsset = Species
export type BlockMount = {
  name: BlockAsset
  socket: TransformNode
  fallback: TransformNode
  setMood?: (mood: 'normal' | 'miss' | 'fire') => void
}

const heads = {
  zinnia: { color: '#bb602c', light: '#f0e0b8', dark: '#392a2c', size: [0.405, 0.34, 0.34], front: -1 },
  kiki: { color: '#dec0aa', light: '#f1e5d0', dark: '#875c6e', size: [0.36, 0.345, 0.31], front: 1 },
  bruno: { color: '#895838', light: '#d3a975', dark: '#41302e', size: [0.46, 0.37, 0.36], front: 1 },
  orson: { color: '#273b4d', light: '#e3e4d3', dark: '#d49a50', size: [0.38, 0.34, 0.35], front: 1 },
} as const

export function blockMount(scene: Scene, name: BlockAsset, parent: TransformNode, x: number, y: number, z: number): BlockMount {
  const socket = new TransformNode(`block ${name} socket`, scene)
  socket.parent = parent
  socket.position.set(x, y, z)
  const fallback = new TransformNode(`block ${name} Babylon`, scene)
  fallback.parent = socket
  return { name, socket, fallback }
}

/** A worn block that fills the measures it is given: a head, a limb, an ear or an eye. */
const lumps = (shaped: Geometry['shaped']) => (name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: Parameters<Geometry['shaped']>[5]) =>
  shaped(name, x, y, z, lumpData(w, h, d), material)

export function makeBlockHead(scene: Scene, { shaped, paint }: Geometry, kind: Species, parent: TransformNode,
  x: number, y: number, z: number) {
  const mount = blockMount(scene, kind, parent, x, y, z)
  const lump = lumps(shaped)
  if (kind === 'zinnia' || kind === 'kiki') mount.socket.scaling.setAll(1.08)
  const { color, light, dark, size: [width, height, depth], front } = heads[kind]
  const base = paint(`${kind} head base`, color)
  const patch = paint(`${kind} facial patch`, light)
  const trim = paint(`${kind} head trim`, dark)
  const ink = paint('block eye', '#252a34')
  const face = depth * 0.49 * front
  lump('head block', 0, 0, 0, width, height, depth, base).parent = mount.fallback
  lump('muzzle panel', 0, -height * 0.20, face, width * 0.58, height * 0.43, 0.12, patch).parent = mount.fallback
  lump(kind === 'orson' ? 'bill' : 'nose', 0, -height * 0.14, face + 0.065 * front,
    width * (kind === 'orson' ? 0.46 : 0.22), 0.058, 0.088, trim).parent = mount.fallback
  const ears: { mesh: ReturnType<typeof shaped>; baseZ: number; baseY: number; side: number }[] = []
  const normalEyes: ReturnType<typeof shaped>[] = []
  const fireEyes: ReturnType<typeof shaped>[] = []
  const missEyes: ReturnType<typeof shaped>[] = []
  const fireGlow = paint(`${kind} fire eyes`, '#ffae2b')
  fireGlow.disableLighting = true
  fireGlow.emissiveColor = fireGlow.diffuseColor
  for (const side of [-1, 1]) {
    const eyeX = side * width * 0.29
    const eyeY = height * 0.1
    const eyeZ = face + 0.008 * front
    const eye = lump('square eye', eyeX, eyeY, eyeZ, 0.032, 0.051, 0.026, ink)
    eye.parent = mount.fallback
    normalEyes.push(eye)
    // Overlay expression indicators mounted on socket so they work with both GLB and fallback heads.
    const fEye = lump('fire eye glow', eyeX, eyeY, face + 0.016 * front, 0.052, 0.056, 0.04, fireGlow)
    fEye.parent = mount.socket
    fEye.setEnabled(false)
    fireEyes.push(fEye)
    const mEye = lump('miss eye squint', eyeX, eyeY, face + 0.016 * front, 0.062, 0.024, 0.036, ink)
    mEye.rotation.z = side * 0.42
    mEye.parent = mount.socket
    mEye.setEnabled(false)
    missEyes.push(mEye)
    if (kind === 'orson') continue
    const earHeight = kind === 'kiki' ? 0.29 : kind === 'zinnia' ? 0.17 : 0.115
    const earWidth = kind === 'bruno' ? 0.135 : 0.11
    const earX = side * width * (kind === 'kiki' ? 0.24 : 0.36)
    const earY = height / 2 + earHeight * 0.34
    const ear = lump('square ear', earX, earY, -0.02 * front, earWidth, earHeight, earWidth * 0.71, trim)
    ear.parent = mount.fallback
    const baseZ = -side * (kind === 'kiki' ? 0.11 : 0.25)
    ear.rotation.z = baseZ
    ears.push({ mesh: ear, baseZ, baseY: earY, side })
    if (kind === 'kiki') {
      const inner = lump('ear inset', 0, 0.022, 0.041, 0.054, 0.202, 0.016, patch)
      inner.parent = ear
    }
  }
  mount.setMood = (mood) => {
    for (const eye of normalEyes) eye.setEnabled(mood === 'normal')
    for (const eye of fireEyes) eye.setEnabled(mood === 'fire')
    for (const eye of missEyes) eye.setEnabled(mood === 'miss')
    for (const { mesh, baseZ, baseY, side } of ears) {
      mesh.rotation.z = mood === 'miss' ? baseZ - side * 0.72 : mood === 'fire' ? baseZ + side * 0.14 : baseZ
      mesh.position.y = mood === 'miss' ? baseY - 0.045 : baseY
    }
  }
  return mount
}

export function makeFoxTail(scene: Scene, { shaped, paint }: Geometry, pelvis: TransformNode) {
  const coat = paint('fox tail russet', '#bb602c')
  const lump = lumps(shaped)
  const tip = paint('fox tail cream', '#ead6b1')
  const tail = new TransformNode('Zinnia tail pivot', scene)
  tail.parent = pelvis
  tail.position.set(-0.12, 0.06, 0.12)
  tail.rotation.set(-0.48, 0, -0.44)
  lump('angular tail', 0, 0.018, 0.173, 0.19, 0.165, 0.36, coat).parent = tail
  const end = lump('angular tail tip', -0.029, 0.037, 0.367, 0.155, 0.135, 0.153, tip)
  end.parent = tail
  end.rotation.y = -0.25
  return tail
}

export type RivalPartMount = {
  name: `${Opponent}-${'head' | 'torso' | 'arm' | 'arm-r' | 'leg' | 'racket'}`
  socket: TransformNode
  fallback: readonly TransformNode[]
}

export function makeBlockRival(scene: Scene, geometry: Geometry, parent: TransformNode, kind: Opponent, useRivalKit = false) {
  const { shaped, paint } = geometry
  const lump = lumps(shaped)
  const bear = kind === 'bruno'
  const kit = paint(`${kind} square jersey`, bear ? '#84638c' : '#427c8c', 0.08)
  const trim = paint(`${kind} kit accent`, bear ? '#e4b061' : '#dae6ae', 0.12)
  const pants = paint(`${kind} block shorts`, '#293846', 0.07)
  const fur = paint(`${kind} limb fur`, heads[kind].color, 0.07)
  for (const mat of [kit, trim, pants, fur]) {
    mat.specularColor = mat.diffuseColor.scale(0.32)
    mat.specularPower = 36
  }
  const root = new TransformNode(`block ${kind} pose`, scene)
  root.parent = parent
  const width = bear ? 0.52 : 0.36
  const chestY = bear ? 1.04 : 0.92
  const chest = lump('square rival chest', 0, chestY, 0, width, 0.55, 0.29, kit)
  chest.parent = root
  const collar = lump('rival collar block', 0, chestY + 0.266, 0.012, width * 0.48, 0.046, 0.245, trim)
  collar.parent = root
  shaped('square rival shorts', 0, chestY - 0.335, 0, lumpData(width * 1.02, 0.2, 0.285), pants).parent = root
  const head = makeBlockHead(scene, geometry, kind, root, 0, chestY + 0.43, 0.02)
  const parts: RivalPartMount[] = []
  if (useRivalKit) {
    const torso = new TransformNode(`${kind} torso socket`, scene)
    torso.parent = root
    torso.position.y = chestY
    parts.push({ name: `${kind}-head`, socket: head.socket, fallback: [head.fallback] },
      { name: `${kind}-torso`, socket: torso, fallback: [chest, collar] })
  }
  const arms = [-1, 1].map(side => {
    const arm = new TransformNode(`block ${kind} arm`, scene)
    arm.parent = root
    arm.position.set(side * (width / 2 + 0.033), chestY + 0.17, 0)
    const sleeve = lump('square rival sleeve', 0, -0.103, 0, 0.148, 0.235, 0.167, kit)
    const forearm = lump('square rival forearm', 0, -0.273, 0.013, 0.099, 0.18, 0.122, fur)
    sleeve.parent = forearm.parent = arm
    if (useRivalKit) parts.push({ name: bear && side < 0 ? 'bruno-arm-r' : `${kind}-arm`, socket: arm, fallback: [sleeve, forearm] })
    return arm
  })
  const hand = new TransformNode('socket_hand_r', scene)
  hand.parent = arms[0]
  if (useRivalKit) {
    // The imported forearm ends at Y=-0.363. Seat the grip beyond the cuff
    // with a small overlap at the wrist, independent of the arm or racket load.
    hand.position.set(0, -0.418, 0.009)
    const palm = paint(`${kind} racket paw`, bear ? '#a06848' : '#e2b497', 0.1)
    lump('square rival racket hand', 0, 0, 0, 0.142, 0.143, 0.133, palm).parent = hand
    lump('rival racket thumb', 0.04, 0.015, 0.057, 0.061, 0.084, 0.054, palm).parent = hand
  } else {
    hand.position.set(0, -0.358, 0.02)
    lump('square rival racket hand', 0, 0, 0, 0.115, 0.114, 0.118, fur).parent = hand
  }
  const grip = new TransformNode(`block ${kind} racket grip`, scene)
  grip.parent = hand
  grip.scaling.setAll(bear ? 2.575 : 2.55)
  grip.rotation.set(useRivalKit ? 1.85 : -0.69, 0, useRivalKit ? 0.82 : 0)
  const face = mountOpponentRacket(scene, geometry, grip)
  if (useRivalKit) {
    // Forma exports the racket's long axis as +Y, shared with the fallback.
    const racket = new TransformNode(`${kind} racket socket`, scene)
    racket.parent = hand
    racket.rotation.copyFrom(grip.rotation)
    parts.push({ name: `${kind}-racket`, socket: racket, fallback: [grip] })
  }
  const legs = [-1, 1].map(side => {
    const foot = new TransformNode('rival planted foot', scene)
    foot.parent = root
    foot.position.x = side * width * 0.31
    const leg = lump('square rival leg', 0, 0.32, 0, 0.112, 0.55, 0.13, fur)
    const shoe = lump('square rival shoe', 0, 0.065, 0.052, 0.17, 0.13, 0.27, trim)
    leg.parent = shoe.parent = foot
    // Each leg of the shorts swings with its own leg.
    shaped('rival shorts leg', 0, chestY - 0.47, 0, lumpData(width * 0.51, 0.25, 0.262), pants).parent = foot
    if (useRivalKit) parts.push({ name: `${kind}-leg`, socket: foot, fallback: [leg, shoe] })
    return foot
  })
  const apply: RacketPose['apply'] = (stride, swing, aim, lean, lift = 0) => {
    root.rotation.set(0, aim, lean)
    root.position.y = lift
    const walk = stride === undefined ? 0 : Math.sin(stride * Math.PI * 4)
    const swingArc = (swing - 0.55) / 0.37
    if (useRivalKit) {
      // Swing forward with the paw and hoop outside the jersey throughout the stroke.
      arms[0].rotation.set(-0.55 - 0.58 * swingArc - walk * 0.12, 0, -0.53 + swingArc * 0.08)
    } else {
      arms[0].rotation.set(-1.48 + 0.93 * swingArc - walk * 0.24, 0, -0.28 + swingArc * 0.31)
    }
    arms[1].rotation.set(-0.29 + walk * 0.34, 0, 0.29 - swingArc * 0.16)
    legs[0].position.set(legs[0].position.x, Math.max(0, walk) * 0.10, walk * 0.15)
    legs[1].position.set(legs[1].position.x, Math.max(0, -walk) * 0.10, -walk * 0.15)
  }
  apply(undefined, 0.55, 0, 0)
  const contactOffset = face.computeWorldMatrix(true).getTranslation().subtract(parent.getAbsolutePosition())
  const readyOffset = contactOffset.clone()
  if (useRivalKit) {
    apply(undefined, 0.18, 0, 0)
    const readyFace = face.computeWorldMatrix(true).getTranslation()
    readyOffset.x = readyFace.x - parent.getAbsolutePosition().x
    readyOffset.z = readyFace.z - parent.getAbsolutePosition().z
  }
  apply(undefined, 0.18, 0, 0)
  return { apply, contactOffset, readyOffset, head, parts }
}

export function makeBlockOrson(scene: Scene, geometry: Geometry, parent: TransformNode) {
  const { shaped, box, paint } = geometry
  const lump = lumps(shaped)
  const jacket = paint('Orson graphite coat', '#2c4253')
  const panel = paint('Orson bib', '#e4e5d4')
  const bill = paint('Orson feet', '#b87939')
  const signal = paint('Orson call board', '#f6d789', 0.54)
  const root = new TransformNode('block Orson seated', scene)
  root.parent = parent
  root.position.y = anchors.seatTop[1]
  // Face the court from the umpire chair on the right.
  root.rotation.y = -Math.PI * 0.40
  lump('Orson seated coat', 0, 0.275, 0, 0.43, 0.53, 0.34, jacket).parent = root
  lump('Orson angular bib', 0, 0.306, 0.172, 0.24, 0.38, 0.047, panel).parent = root
  for (const side of [-1, 1]) {
    lump('Orson seated thigh', side * 0.12, 0.081, 0.185, 0.183, 0.155, 0.31, jacket).parent = root
    lump('Orson feet', side * 0.12, -0.048, 0.30, 0.17, 0.086, 0.21, bill).parent = root
  }
  const head = makeBlockHead(scene, geometry, 'orson', root, 0, 0.643, 0)
  const wing = new TransformNode('Orson signal wing', scene)
  wing.parent = root
  wing.position.set(-0.22, 0.39, 0.03)
  lump('Orson angular wing', -0.027, -0.145, 0.02, 0.14, 0.33, 0.122, jacket).parent = wing
  const card = box('Orson raised call card', -0.025, -0.31, 0.09, 0.21, 0.135, 0.024, signal)
  card.parent = wing
  card.setEnabled(false)
  const pose = (scorer: RallyResult['scorer'] | undefined, amount: number) => {
    card.setEnabled(Boolean(scorer) && amount > 0.2)
    wing.rotation.set(-0.12 - amount * 1.37, (scorer === 'player' ? -0.31 : 0.31) * amount, -0.18 - amount * 1.48)
  }
  return { head, pose }
}
