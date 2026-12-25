// Wheelchair Race — Neon Circuit, Phase 0 concept stage.
// A self-contained review scene reachable with `?neon=concept` that shows the
// four Phase 0 shots (chair, night circuit, boost corner, abyss run) with the
// palette, the three Festival Cup variants and the Low/Medium/High neon tiers
// from src/raceNeon.ts. It shares nothing with the live race, so approving or
// rejecting the concept never changes gameplay.
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Engine } from '@babylonjs/core/Engines/engine'
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer'
import '@babylonjs/core/Layers/effectLayerSceneComponent'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { ABYSS, DRIFT_TIERS, NEON, NEON_ATMOSPHERES, neonFx, type NeonQuality } from './raceNeon'
import type { CupRaceVariant } from '../../modes/raceModes'

export type ConceptShot = 'chair' | 'night' | 'boost' | 'abyss'

export type ConceptOptions = {
  shot?: ConceptShot
  variant?: CupRaceVariant
  quality?: NeonQuality
  accent?: string
}

export type ConceptView = {
  setShot(shot: ConceptShot): void
  setVariant(variant: CupRaceVariant): void
  setQuality(quality: NeonQuality): void
  setAccent(hex: string): void
  orbitBy(deltaX: number): void
  resetOrbit(): void
  reduceMotion(value: boolean): void
  dispose(): void
}

type PathPoint = { x: number; y: number; z: number; tx: number; tz: number }
type PathFn = (s: number) => PathPoint
type Vec3Tuple = [number, number, number]

const ROAD_HALF = 3.6
const TURN_START = 30
const TURN_RADIUS = 34
const ROAD_FROM = -34
const ROAD_TO = 142

const RACE_ORIGIN = { x: 0, y: 0, z: 0 }
const ABYSS_ORIGIN = { x: 0, y: 0, z: 640 }
const STUDIO_ORIGIN = { x: 0, y: 0, z: -340 }

// Player line and shot staging, read together by the camera and the racer
// placement. Values are metres along the 749 m Bose–Einstein circuit.
const STAGE = {
  night: { playerS: 13, playerLane: 0.25, rivalA: { s: 19.5, lane: 1.35 }, rivalB: { s: 24.5, lane: -1.25 } },
  boost: { playerS: 24.6, playerLane: 0.45, rivalA: { s: 28.8, lane: -2.05 }, rivalB: { s: 33.4, lane: 2.15 } },
}

function circuitPoint(s: number): PathPoint {
  if (s <= TURN_START) return { x: 0, y: 0, z: s, tx: 0, tz: 1 }
  const a = (s - TURN_START) / TURN_RADIUS
  return {
    x: TURN_RADIUS * (1 - Math.cos(a)),
    y: 0,
    z: TURN_START + TURN_RADIUS * Math.sin(a),
    tx: Math.sin(a),
    tz: Math.cos(a),
  }
}

const ABYSS_ARC_START = 22
const ABYSS_ARC_RADIUS = 30

function abyssPoint(s: number): PathPoint {
  const y = -0.045 * s
  if (s <= ABYSS_ARC_START) return { x: 0, y, z: s, tx: 0, tz: 1 }
  const a = (s - ABYSS_ARC_START) / ABYSS_ARC_RADIUS
  return {
    x: ABYSS_ARC_RADIUS * (1 - Math.cos(a)),
    y,
    z: ABYSS_ARC_START + ABYSS_ARC_RADIUS * Math.sin(a),
    tx: Math.sin(a),
    tz: Math.cos(a),
  }
}

function laneSpot(point: PathFn, s: number, offset: number) {
  const p = point(s)
  const rx = p.tz
  const rz = -p.tx
  return { x: p.x + rx * offset, y: p.y, z: p.z + rz * offset, yaw: Math.atan2(p.tx, p.tz) }
}

function distToPath(point: PathFn, x: number, z: number) {
  let best = Infinity
  for (let s = ROAD_FROM; s <= ROAD_TO; s += 2) {
    const p = point(s)
    const d = Math.hypot(p.x - x, p.z - z)
    if (d < best) best = d
  }
  return best
}

function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hexColor(hex: string, alpha = 1) {
  const c = Color3.FromHexString(hex)
  return new Color4(c.r, c.g, c.b, alpha)
}

type EmissiveEntry = {
  mat: StandardMaterial
  hex: string
  accent: boolean
  base: number
  breath: boolean
  // Coloured texture materials carry their colour in the texture, so their
  // brightness is driven by `texture.level` instead of `emissiveColor`
  // (StandardMaterial adds the emissive texture to emissiveColor, so a
  // non-black emissiveColor would wash the drawing out to white).
  texture?: DynamicTexture
}

type ChairStyle = {
  accent: string
  player: boolean
  jersey: string
  trim: string
  number: string
  pants: string
  skin: string
  hair: string
  shoe: string
}

type Chair = {
  rig: TransformNode
  body: TransformNode
  wheels: TransformNode[]
  trails: { cruise?: Mesh; boost?: Mesh; abyss?: Mesh; rival?: Mesh }
}

export function mountNeonConcept(canvas: HTMLCanvasElement, options: ConceptOptions = {}): ConceptView {
  if (!Engine.isSupported) throw new Error('WebGL unavailable')
  const engine = new Engine(canvas, true, { stencil: true }, false)
  try {
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    scene.clearColor = hexColor('#04070F')

    const camera = new FreeCamera('neon concept camera', new Vector3(0, 1.7, -3.3), scene)
    camera.minZ = 0.08
    camera.maxZ = 1400
    camera.fov = 0.62
    camera.setTarget(new Vector3(0, 0.6, 0))

    const hemi = new HemisphericLight('neon concept hemi', new Vector3(0.15, 1, 0.1), scene)
    hemi.diffuse = Color3.FromHexString('#7FA4DA')
    hemi.groundColor = Color3.FromHexString('#131C30')
    hemi.intensity = 0.6
    const key = new DirectionalLight('neon concept key', new Vector3(-0.35, -1, 0.55), scene)
    key.diffuse = Color3.FromHexString('#FFE2C4')
    key.intensity = 0.5

    const glow = new GlowLayer('neon circuit glow', scene, { mainTextureRatio: 0.42, blurKernelSize: 36 })
    glow.intensity = 1

    // ------------------------------------------------------------------
    // Material registry: every neon material is re-tinted when the variant
    // (emissive gain) or the player's outfit colour changes.
    // ------------------------------------------------------------------
    const emissives: EmissiveEntry[] = []
    let accentHex = options.accent ?? NEON.cyan
    // Declared before any neon material is built: the builders below scale
    // their emissive colour by this gain.
    let neonGain = 1
    let skyDomeTexture: DynamicTexture | null = null
    let skyDomeMat: StandardMaterial | null = null

    function applyEmissive(e: EmissiveEntry, breath = 1) {
      const gain = e.base * neonGain * (e.breath ? breath : 1)
      if (e.texture) {
        e.mat.emissiveColor = Color3.Black()
        e.texture.level = gain
        return
      }
      const hex = e.accent ? accentHex : e.hex
      e.mat.emissiveColor = Color3.FromHexString(hex).scale(gain)
    }

    function refreshEmissives(breath = 1) {
      for (const e of emissives) applyEmissive(e, breath)
    }

    function lit(name: string, hex: string, specular = 0.08) {
      const mat = new StandardMaterial(name, scene)
      mat.diffuseColor = Color3.FromHexString(hex)
      mat.specularColor = new Color3(specular, specular, specular)
      mat.specularPower = 42
      return mat
    }

    function neon(name: string, hex: string, base: number, accent: boolean, breath = false) {
      const mat = new StandardMaterial(name, scene)
      mat.diffuseColor = Color3.Black()
      mat.specularColor = Color3.Black()
      emissives.push({ mat, hex, accent, base, breath })
      mat.emissiveColor = Color3.FromHexString(accent ? accentHex : hex).scale(base * neonGain)
      return mat
    }

    function neonTexture(name: string, texture: DynamicTexture, base: number, opts: { accent?: boolean; tint?: string; additive?: boolean; breath?: boolean; mask?: boolean } = {}) {
      const mat = new StandardMaterial(name, scene)
      mat.diffuseColor = Color3.Black()
      mat.specularColor = Color3.Black()
      mat.emissiveTexture = texture
      mat.opacityTexture = texture
      mat.disableLighting = true
      mat.backFaceCulling = false
      if (opts.additive) {
        mat.alphaMode = Constants.ALPHA_ADD
        mat.disableDepthWrite = true
      }
      if (opts.mask) {
        // Alpha-only mask (glow, trail, ray): the texture RGB is black and the
        // colour comes from emissiveColor, which follows the player accent.
        const hex = opts.tint ?? (opts.accent ? accentHex : '#FFFFFF')
        emissives.push({ mat, hex, accent: opts.accent ?? false, base, breath: opts.breath ?? false })
        mat.emissiveColor = Color3.FromHexString(hex).scale(base * neonGain)
        return mat
      }
      // Coloured drawing: keep emissiveColor black and scale texture.level.
      emissives.push({ mat, hex: '#000000', accent: false, base, breath: opts.breath ?? false, texture })
      mat.emissiveColor = Color3.Black()
      texture.level = base
      return mat
    }

    function glass(name: string, hex: string, base: number, alpha: number, accent = false) {
      const mat = neon(name, hex, base, accent)
      mat.alpha = alpha
      mat.backFaceCulling = false
      mat.disableDepthWrite = true
      return mat
    }

    let glowMeshes: Mesh[] = []
    function glowing<T extends Mesh>(mesh: T): T {
      glowMeshes.push(mesh)
      return mesh
    }

    // ------------------------------------------------------------------
    // Geometry helpers
    // ------------------------------------------------------------------
    function box(parent: TransformNode, name: string, mat: StandardMaterial, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
      const mesh = CreateBox(name, { width: w, height: h, depth: d }, scene)
      mesh.parent = parent
      mesh.position.set(x, y, z)
      mesh.rotation.set(rx, ry, rz)
      mesh.material = mat
      mesh.isPickable = false
      return mesh
    }

    function beamBox(parent: TransformNode, name: string, mat: StandardMaterial, from: Vector3, to: Vector3, w: number, d = w) {
      const dir = to.subtract(from)
      const length = dir.length()
      const mesh = CreateBox(name, { width: w, height: length, depth: d }, scene)
      mesh.parent = parent
      mesh.position.copyFrom(from.add(to).scale(0.5))
      const quat = new Quaternion()
      Quaternion.FromUnitVectorsToRef(Vector3.Up(), dir.normalize(), quat)
      mesh.rotationQuaternion = quat
      mesh.material = mat
      mesh.isPickable = false
      return mesh
    }

    function torus(parent: TransformNode, name: string, mat: StandardMaterial, diameter: number, thickness: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, tessellation = 26) {
      const mesh = CreateTorus(name, { diameter, thickness, tessellation }, scene)
      mesh.parent = parent
      mesh.position.set(x, y, z)
      mesh.rotation.set(rx, ry, rz)
      mesh.material = mat
      mesh.isPickable = false
      return mesh
    }

    function sphere(parent: TransformNode, name: string, mat: StandardMaterial, diameter: number, x: number, y: number, z: number, segments = 12) {
      const mesh = CreateSphere(name, { diameter, segments }, scene)
      mesh.parent = parent
      mesh.position.set(x, y, z)
      mesh.material = mat
      mesh.isPickable = false
      return mesh
    }

    function cylinder(parent: TransformNode, name: string, mat: StandardMaterial, diameter: number, height: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, tessellation = 14) {
      const mesh = CreateCylinder(name, { diameter, height, tessellation }, scene)
      mesh.parent = parent
      mesh.position.set(x, y, z)
      mesh.rotation.set(rx, ry, rz)
      mesh.material = mat
      mesh.isPickable = false
      return mesh
    }

    function stripMesh(
      parent: TransformNode, name: string, point: PathFn, from: number, to: number, step: number,
      edge: (p: PathPoint, s: number) => [Vec3Tuple, Vec3Tuple],
      vOf: (s: number) => number,
      material: StandardMaterial,
      normalY = 1,
    ) {
      const positions: number[] = []
      const normals: number[] = []
      const uvs: number[] = []
      const indices: number[] = []
      let rows = 0
      for (let s = from; s <= to + 1e-6; s += step) {
        const p = point(s)
        const [a, b] = edge(p, s)
        positions.push(a[0], a[1], a[2], b[0], b[1], b[2])
        normals.push(0, normalY, 0, 0, normalY, 0)
        const v = vOf(s)
        uvs.push(0, v, 1, v)
        if (rows > 0) {
          const base = (rows - 1) * 2
          indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3)
        }
        rows++
      }
      const mesh = new Mesh(name, scene)
      mesh.parent = parent
      const data = new VertexData()
      data.positions = positions
      data.normals = normals
      data.uvs = uvs
      data.indices = indices
      data.applyToMesh(mesh)
      mesh.material = material
      mesh.isPickable = false
      return mesh
    }

    // ------------------------------------------------------------------
    // Canvas textures
    // ------------------------------------------------------------------
    function canvasTexture(name: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void, hasAlpha = false) {
      const texture = new DynamicTexture(name, { width, height }, scene, true)
      const ctx = texture.getContext() as CanvasRenderingContext2D
      draw(ctx)
      if (hasAlpha) texture.hasAlpha = true
      texture.update()
      return texture
    }

    function hexGridTexture(name: string, bg: string, line: string, accentLine: string, radius: number, height: number) {
      return canvasTexture(name, Math.round(Math.sqrt(3) * radius) * 2, height, (ctx) => {
        const width = Math.round(Math.sqrt(3) * radius) * 2
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, width, height)
        const dx = Math.sqrt(3) * radius
        const dy = 1.5 * radius
        ctx.lineWidth = 1.4
        ctx.strokeStyle = line
        for (let row = -1; row <= Math.ceil(height / dy) + 1; row++) {
          const cy = row * dy
          const shift = row % 2 === 0 ? 0 : dx / 2
          for (let col = -1; col <= 3; col++) {
            const cx = col * dx + shift
            ctx.beginPath()
            for (let k = 0; k < 6; k++) {
              const a = Math.PI / 6 + (k * Math.PI) / 3
              const px = cx + Math.cos(a) * radius
              const py = cy + Math.sin(a) * radius
              if (k === 0) ctx.moveTo(px, py)
              else ctx.lineTo(px, py)
            }
            ctx.closePath()
            ctx.stroke()
          }
        }
        // Circuit traces running with the racing line.
        ctx.strokeStyle = accentLine
        ctx.lineWidth = 2
        for (const x of [width * 0.22, width * 0.72]) {
          ctx.beginPath()
          ctx.moveTo(x, 0)
          ctx.lineTo(x, height * 0.35)
          ctx.lineTo(x + 10, height * 0.45)
          ctx.lineTo(x + 10, height)
          ctx.stroke()
          ctx.fillStyle = accentLine
          ctx.beginPath()
          ctx.arc(x, height * 0.35, 2.6, 0, Math.PI * 2)
          ctx.fill()
        }
      })
    }

    function roadTexture(accent: string) {
      return hexGridTexture('neon road texture', '#1C2C48', 'rgba(120, 164, 232, 0.42)', `${accent}88`, 36.9, 111)
    }

    function skyTexture(variant: CupRaceVariant) {
      const atm = NEON_ATMOSPHERES[variant]
      return canvasTexture(`neon sky ${variant}`, 512, 256, (ctx) => {
        const gradient = ctx.createLinearGradient(0, 0, 0, 256)
        gradient.addColorStop(0, atm.skyTop)
        gradient.addColorStop(0.55, atm.skyMid)
        gradient.addColorStop(1, atm.skyBottom)
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, 512, 256)
        const rand = seeded(variant === 'lanternNight' ? 73 : variant === 'dawn' ? 11 : 41)
        if (variant === 'lanternNight') {
          for (let i = 0; i < 150; i++) {
            const x = rand() * 512
            const y = rand() * 150
            const a = 0.25 + rand() * 0.65
            ctx.fillStyle = `rgba(210, 240, 255, ${a.toFixed(2)})`
            ctx.fillRect(x, y, 1.4 + rand() * 1.2, 1.4 + rand() * 1.2)
          }
          // Distant city glow along the horizon.
          const haze = ctx.createLinearGradient(0, 150, 0, 256)
          haze.addColorStop(0, 'rgba(0, 140, 220, 0)')
          haze.addColorStop(0.6, 'rgba(0, 150, 235, 0.16)')
          haze.addColorStop(1, 'rgba(255, 130, 60, 0.18)')
          ctx.fillStyle = haze
          ctx.fillRect(0, 150, 512, 106)
        } else {
          for (let i = 0; i < 16; i++) {
            ctx.fillStyle = variant === 'dawn' ? `rgba(255, 196, 150, ${(0.05 + rand() * 0.07).toFixed(2)})` : `rgba(255, 255, 255, ${(0.08 + rand() * 0.1).toFixed(2)})`
            const y = 90 + rand() * 110
            ctx.beginPath()
            ctx.ellipse(rand() * 512, y, 40 + rand() * 90, 5 + rand() * 12, 0, 0, Math.PI * 2)
            ctx.fill()
          }
          const horizon = ctx.createLinearGradient(0, 170, 0, 256)
          horizon.addColorStop(0, 'rgba(255, 240, 210, 0)')
          horizon.addColorStop(1, variant === 'dawn' ? 'rgba(255, 200, 130, 0.34)' : 'rgba(225, 250, 255, 0.28)')
          ctx.fillStyle = horizon
          ctx.fillRect(0, 170, 512, 86)
        }
      })
    }

    function skyOnlyTexture(hex: string) {
      return canvasTexture(`neon flat sky ${hex}`, 8, 32, (ctx) => {
        ctx.fillStyle = hex
        ctx.fillRect(0, 0, 8, 32)
      })
    }

    function chevronTexture(hex: string, glowRadius: number) {
      return canvasTexture(`chevron ${hex} ${glowRadius}`, 128, 128, (ctx) => {
        ctx.clearRect(0, 0, 128, 128)
        ctx.strokeStyle = hex
        ctx.lineWidth = 17
        ctx.lineJoin = 'miter'
        ctx.lineCap = 'butt'
        ctx.shadowColor = hex
        ctx.shadowBlur = glowRadius
        for (const offset of [0, 34]) {
          ctx.beginPath()
          ctx.moveTo(28, 98 + offset)
          ctx.lineTo(64, 58 + offset)
          ctx.lineTo(100, 98 + offset)
          ctx.stroke()
        }
      }, true)
    }

    function startLineTexture(accent: string) {
      return canvasTexture('start line', 256, 64, (ctx) => {
        ctx.clearRect(0, 0, 256, 64)
        const cell = 32
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 8; col++) {
            ctx.fillStyle = (row + col) % 2 === 0 ? accent : '#0A1220'
            ctx.fillRect(col * cell, row * cell, cell - 2, cell - 2)
          }
        }
      }, true)
    }

    function hologramTexture(accent: string, title: string, sub: string) {
      return canvasTexture('gate hologram', 512, 128, (ctx) => {
        ctx.clearRect(0, 0, 512, 128)
        ctx.fillStyle = 'rgba(4, 12, 24, 0.55)'
        ctx.fillRect(0, 0, 512, 128)
        ctx.strokeStyle = accent
        ctx.lineWidth = 3
        ctx.strokeRect(3, 3, 506, 122)
        ctx.shadowColor = accent
        ctx.shadowBlur = 18
        ctx.fillStyle = accent
        ctx.font = 'bold 54px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(title, 256, 50)
        ctx.font = 'bold 24px sans-serif'
        ctx.fillText(sub, 256, 98)
        ctx.shadowBlur = 0
        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)'
        for (let y = 0; y < 128; y += 5) ctx.fillRect(0, y, 512, 2)
      }, true)
    }

    function signTexture(text: string, hex: string) {
      return canvasTexture(`neon sign ${text}`, 256, 96, (ctx) => {
        ctx.clearRect(0, 0, 256, 96)
        ctx.fillStyle = 'rgba(5, 10, 20, 0.82)'
        ctx.fillRect(0, 0, 256, 96)
        ctx.strokeStyle = hex
        ctx.lineWidth = 4
        ctx.strokeRect(4, 4, 248, 88)
        ctx.shadowColor = hex
        ctx.shadowBlur = 14
        ctx.fillStyle = hex
        ctx.font = 'bold 42px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(text, 128, 50)
      }, true)
    }

    function numberTexture(accent: string, number: string) {
      return canvasTexture(`racer number ${number}`, 128, 128, (ctx) => {
        ctx.clearRect(0, 0, 128, 128)
        ctx.fillStyle = 'rgba(8, 14, 26, 0.9)'
        ctx.fillRect(6, 6, 116, 116)
        ctx.strokeStyle = accent
        ctx.lineWidth = 5
        ctx.strokeRect(9, 9, 110, 110)
        ctx.shadowColor = accent
        ctx.shadowBlur = 10
        ctx.fillStyle = '#F4F8FF'
        ctx.font = 'bold 86px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(number, 64, 68)
      }, true)
    }

    const radialCache = new Map<string, DynamicTexture>()
    function radialTexture(rgb: string) {
      const cached = radialCache.get(rgb)
      if (cached) return cached
      // Alpha-only mask: the tint comes from the material's emissiveColor.
      const texture = canvasTexture(`radial ${rgb}`, 64, 64, (ctx) => {
        const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 31)
        gradient.addColorStop(0, 'rgba(0,0,0,1)')
        gradient.addColorStop(0.55, 'rgba(0,0,0,0.45)')
        gradient.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, 64, 64)
      }, true)
      radialCache.set(rgb, texture)
      return texture
    }

    let trailTextureCache: DynamicTexture | null = null
    function trailTexture() {
      if (trailTextureCache) return trailTextureCache
      trailTextureCache = canvasTexture('trail gradient', 32, 128, (ctx) => {
        const gradient = ctx.createLinearGradient(0, 0, 0, 128)
        gradient.addColorStop(0, 'rgba(0, 0, 0, 1)')
        gradient.addColorStop(0.35, 'rgba(0, 0, 0, 0.55)')
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, 32, 128)
      }, true)
      return trailTextureCache
    }

    // ------------------------------------------------------------------
    // Racing wheelchair
    // ------------------------------------------------------------------
    const WHEEL_X = 0.375
    const WHEEL_Y = 0.335
    const WHEEL_Z = -0.05

    function buildChair(parent: TransformNode, name: string, style: ChairStyle): Chair {
      const rig = new TransformNode(`${name} rig`, scene)
      rig.parent = parent
      const body = new TransformNode(`${name} body`, scene)
      body.parent = rig

      const accentCache = new Map<number, StandardMaterial>()
      const accent = (base: number) => {
        let mat = accentCache.get(base)
        if (!mat) {
          mat = neon(`${name} accent ${base}`, style.accent, base, style.player, style.player && base >= 0.8)
          accentCache.set(base, mat)
        }
        return mat
      }

      const carbon = lit(`${name} carbon`, '#0D1525', 0.4)
      const seatMat = lit(`${name} seat`, '#16202F', 0.12)
      const titanium = lit(`${name} titanium`, '#8E9AAE', 0.55)
      const rubber = lit(`${name} rubber`, '#080D16', 0.06)
      const steel = lit(`${name} steel`, '#33425A', 0.38)
      const jersey = lit(`${name} jersey`, style.jersey, 0.05)
      const trim = lit(`${name} trim`, style.trim, 0.05)
      const pants = lit(`${name} pants`, style.pants, 0.04)
      const skin = lit(`${name} skin`, style.skin, 0.03)
      const hair = lit(`${name} hair`, style.hair, 0.04)
      const shoe = lit(`${name} shoe`, style.shoe, 0.05)

      const wheels: TransformNode[] = []

      // Rear wheels: tire, neon outer rim, push rim, turbine spokes, core.
      for (const side of [-1, 1]) {
        const pivot = new TransformNode(`${name} rear wheel ${side}`, scene)
        pivot.parent = rig
        pivot.position.set(side * WHEEL_X, WHEEL_Y, WHEEL_Z)
        wheels.push(pivot)
        const out = side * 0.045

        torus(pivot, `${name} tire`, rubber, 0.68, 0.09, 0, 0, 0, 0, 0, Math.PI / 2, 28)
        torus(pivot, `${name} tread`, steel, 0.705, 0.026, 0, 0, 0, 0, 0, Math.PI / 2, 28)
        glowing(torus(pivot, `${name} rim neon`, accent(1.65), 0.585, 0.026, out, 0, 0, 0, 0, Math.PI / 2, 28))
        glowing(torus(pivot, `${name} inner ring`, accent(1.05), 0.455, 0.016, side * 0.012, 0, 0, 0, 0, Math.PI / 2, 26))
        torus(pivot, `${name} push rim`, titanium, 0.79, 0.028, side * 0.085, 0, 0, 0, 0, Math.PI / 2, 28)
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2
          const rim = box(pivot, `${name} push rim arm`, titanium, 0.055, 0.03, 0.09, side * 0.062, Math.cos(a) * 0.365, Math.sin(a) * 0.365)
          rim.rotation.x = a
        }
        // Turbine blades: skewed spokes that show the spin direction.
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2
          const bladeMat = k % 3 === 0 ? accent(0.62) : steel
          const blade = box(pivot, `${name} turbine blade`, bladeMat, 0.014, 0.285, 0.056, side * 0.018, Math.cos(a) * 0.145, Math.sin(a) * 0.145)
          blade.rotation.x = a
          blade.rotation.y = 0.55
        }
        glowing(cylinder(pivot, `${name} hub core`, accent(2.1), 0.13, 0.1, side * 0.02, 0, 0, 0, 0, Math.PI / 2, 18))
        torus(pivot, `${name} hub cap`, carbon, 0.165, 0.036, side * 0.055, 0, 0, 0, 0, Math.PI / 2, 18)

        // Inner energy disc: a second soft light ring.
        const disc = CreateDisc(`${name} energy disc`, { radius: 0.255, tessellation: 24, sideOrientation: Mesh.DOUBLESIDE }, scene)
        disc.parent = pivot
        disc.position.x = side * 0.004
        disc.rotation.y = Math.PI / 2
        disc.material = glass(`${name} energy disc`, style.accent, 0.5, 0.16, style.player)
        disc.isPickable = false
      }

      // Front casters.
      for (const side of [-1, 1]) {
        beamBox(body, `${name} caster fork`, carbon, new Vector3(side * 0.23, 0.3, 0.5), new Vector3(side * 0.275, 0.155, 0.585), 0.04)
        const pivot = new TransformNode(`${name} caster ${side}`, scene)
        pivot.parent = rig
        pivot.position.set(side * 0.285, 0.105, 0.595)
        wheels.push(pivot)
        torus(pivot, `${name} caster tire`, rubber, 0.21, 0.05, 0, 0, 0, 0, 0, Math.PI / 2, 18)
        glowing(torus(pivot, `${name} caster neon`, accent(1.5), 0.165, 0.016, side * 0.024, 0, 0, 0, 0, Math.PI / 2, 18))
        glowing(cylinder(pivot, `${name} caster hub`, accent(1.35), 0.05, 0.055, 0, 0, 0, 0, 0, Math.PI / 2, 12))
      }

      // Frame.
      for (const side of [-1, 1]) {
        beamBox(body, `${name} lower rail`, titanium, new Vector3(side * 0.345, WHEEL_Y, WHEEL_Z), new Vector3(side * 0.225, 0.27, 0.5), 0.045)
        beamBox(body, `${name} seat stay`, carbon, new Vector3(side * 0.225, 0.29, 0.47), new Vector3(side * 0.235, 0.63, -0.12), 0.05)
        beamBox(body, `${name} back stay`, carbon, new Vector3(side * 0.235, 0.63, -0.12), new Vector3(side * 0.33, WHEEL_Y + 0.02, WHEEL_Z), 0.04)
        // Energy rim linking each axle to the seat frame.
        glowing(beamBox(body, `${name} axle light`, accent(1.25), new Vector3(side * 0.33, WHEEL_Y + 0.05, WHEEL_Z), new Vector3(side * 0.245, 0.55, 0.01), 0.018))
        // Side guard with a continuous neon pinstripe.
        box(body, `${name} side guard`, carbon, 0.025, 0.35, 0.5, side * 0.31, 0.5, 0.0)
        glowing(box(body, `${name} guard stripe`, accent(1.1), 0.012, 0.028, 0.44, side * 0.325, 0.66, 0.0))
      }
      box(body, `${name} cross bar`, carbon, 0.46, 0.035, 0.04, 0, 0.3, 0.46)
      box(body, `${name} cross bar rear`, carbon, 0.47, 0.035, 0.04, 0, 0.62, -0.12)

      // Seat, backrest, footrest.
      box(body, `${name} seat`, seatMat, 0.46, 0.075, 0.46, 0, 0.47, 0.05, 0.07)
      box(body, `${name} backrest`, seatMat, 0.44, 0.54, 0.065, 0, 0.76, -0.185, -0.17)
      box(body, `${name} footrest`, carbon, 0.4, 0.035, 0.2, 0, 0.2, 0.66, 0.24)
      glowing(box(body, `${name} footrest light`, accent(1.2), 0.34, 0.018, 0.025, 0, 0.166, 0.715, 0.24))

      // Rear energy pod and tail light.
      box(body, `${name} energy pod`, carbon, 0.28, 0.14, 0.11, 0, 0.61, -0.275, -0.17)
      glowing(box(body, `${name} pod vent`, accent(1.4), 0.2, 0.02, 0.014, 0, 0.64, -0.33, -0.17))
      glowing(box(body, `${name} pod vent low`, accent(1.4), 0.15, 0.016, 0.014, 0, 0.6, -0.338, -0.17))
      box(body, `${name} tail housing`, carbon, 0.42, 0.06, 0.045, 0, 0.5, -0.31, -0.1)
      glowing(box(body, `${name} tail light`, accent(1.8), 0.38, 0.036, 0.02, 0, 0.5, -0.34, -0.1))

      // Number plate on the back of the backrest (faces the chase camera).
      const plate = CreatePlane(`${name} number`, { width: 0.27, height: 0.23, sideOrientation: Mesh.DOUBLESIDE }, scene)
      plate.parent = body
      plate.position.set(0, 0.82, -0.258)
      plate.rotation.set(-0.17, Math.PI, 0)
      plate.material = neonTexture(`${name} number mat`, numberTexture(style.accent, style.number), 0.95, {})
      plate.isPickable = false

      // Rider.
      box(body, `${name} pelvis`, pants, 0.3, 0.18, 0.26, 0, 0.58, 0.03)
      box(body, `${name} torso`, jersey, 0.36, 0.4, 0.22, 0, 0.84, -0.03, 0.16)
      glowing(box(body, `${name} chest stripe`, accent(0.85), 0.36, 0.04, 0.225, 0, 0.93, -0.056, 0.16))
      box(body, `${name} shoulders`, jersey, 0.44, 0.12, 0.23, 0, 1.02, -0.05, 0.16)
      box(body, `${name} collar`, trim, 0.2, 0.06, 0.2, 0, 1.09, -0.02, 0.16)
      sphere(body, `${name} head`, skin, 0.27, 0, 1.17, 0.03, 14)
      sphere(body, `${name} hair`, hair, 0.285, 0, 1.225, -0.015, 14).scaling.set(1, 0.72, 1)
      glowing(torus(body, `${name} headband`, accent(0.9), 0.292, 0.032, 0, 1.21, 0.03, 0, 0, 0, 18))
      for (const side of [-1, 1]) {
        beamBox(body, `${name} upper arm`, jersey, new Vector3(side * 0.19, 1.0, -0.05), new Vector3(side * 0.33, 0.8, -0.17), 0.085)
        beamBox(body, `${name} forearm`, skin, new Vector3(side * 0.33, 0.8, -0.17), new Vector3(side * 0.455, 0.635, -0.265), 0.072)
        glowing(box(body, `${name} glove light`, accent(1.1), 0.095, 0.085, 0.1, side * 0.455, 0.63, -0.268, 0, 0, 0))
        beamBox(body, `${name} thigh`, pants, new Vector3(side * 0.1, 0.56, 0.06), new Vector3(side * 0.13, 0.45, 0.34), 0.135)
        beamBox(body, `${name} shin`, pants, new Vector3(side * 0.13, 0.45, 0.34), new Vector3(side * 0.13, 0.255, 0.6), 0.115)
        box(body, `${name} shoe`, shoe, 0.11, 0.09, 0.24, side * 0.13, 0.235, 0.66, 0.24)
      }

      return { rig, body, wheels, trails: {} }
    }

    const PLAYER_NUMBER = '1'
    const playerStyle = (customHex: string): ChairStyle => ({
      accent: customHex,
      player: true,
      jersey: '#6C7C99',
      trim: '#FFFFFF',
      number: PLAYER_NUMBER,
      pants: '#1B2638',
      skin: '#F2C49B',
      hair: '#2C2430',
      shoe: '#F4EFE4',
    })
    const rivalStyle = (accent: string, jersey: string, number: string, cap: boolean): ChairStyle => ({
      accent,
      player: false,
      jersey,
      trim: '#FFF3D6',
      number,
      pants: '#28364A',
      skin: cap ? '#F0BE94' : '#E3A97C',
      hair: cap ? '#DDE2EA' : '#3A2C2C',
      shoe: '#F0E7D8',
    })

    // ------------------------------------------------------------------
    // Trails and contact glow
    // ------------------------------------------------------------------
    function makeTrail(parent: TransformNode, name: string, mat: StandardMaterial, wheelX: number, length: number, width: number) {
      const z0 = WHEEL_Z - 0.4
      const far = z0 - length
      const w0 = width / 2
      const w1 = width * 0.8
      const positions = [wheelX - w0, 0.035, z0, wheelX + w0, 0.035, z0, wheelX - w1, 0.035, far, wheelX + w1, 0.035, far]
      const uvs = [0, 1, 1, 1, 0, 0, 1, 0]
      const normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]
      const indices = [0, 2, 1, 1, 2, 3]
      const mesh = new Mesh(name, scene)
      mesh.parent = parent
      const data = new VertexData()
      data.positions = positions
      data.normals = normals
      data.uvs = uvs
      data.indices = indices
      data.applyToMesh(mesh)
      mesh.material = mat
      mesh.isPickable = false
      return mesh
    }

    function addTrails(chair: Chair, style: ChairStyle, kinds: ('cruise' | 'boost' | 'abyss' | 'rival')[]) {
      const accent = style.accent
      for (const kind of kinds) {
        const length = kind === 'boost' ? 6.4 : kind === 'abyss' ? 2.7 : kind === 'cruise' ? 0.62 : 0.5
        const width = kind === 'boost' ? 0.19 : 0.14
        const mat = neonTexture(`${scoreName(style, kind)} trail`, trailTexture(), kind === 'boost' ? 0.9 : kind === 'abyss' ? 0.45 : 0.42, {
          mask: true,
          accent: style.player,
          tint: style.accent,
          additive: true,
          breath: style.player && kind !== 'rival',
        })
        for (const side of [-1, 1]) {
          const mesh = makeTrail(chair.rig, `${scoreName(style, kind)} trail ${side}`, mat, side * WHEEL_X, length, width)
          chair.trails[kind] = mesh
        }
      }
    }

    function scoreName(style: ChairStyle, kind: string) {
      return `racer ${style.number} ${kind}`
    }

    function addContactGlow(chair: Chair, style: ChairStyle, strength: number) {
      const texture = radialTexture('255,255,255')
      const mat = new StandardMaterial(`contact glow ${style.number}`, scene)
      mat.diffuseColor = Color3.Black()
      mat.specularColor = Color3.Black()
      mat.emissiveTexture = texture
      mat.opacityTexture = texture
      mat.disableLighting = true
      mat.disableDepthWrite = true
      mat.backFaceCulling = false
      mat.alphaMode = Constants.ALPHA_ADD
      emissives.push({ mat, hex: style.accent, accent: style.player, base: strength, breath: style.player })
      mat.emissiveColor = Color3.FromHexString(style.accent).scale(strength)
      for (const side of [-1, 1]) {
        const quad = CreateGround(`contact glow ${style.number} ${side}`, { width: 0.95, height: 1.7 }, scene)
        quad.parent = chair.rig
        quad.position.set(side * WHEEL_X, 0.03, WHEEL_Z - 0.06)
        quad.material = mat
        quad.isPickable = false
        const caster = CreateGround(`contact glow caster ${style.number} ${side}`, { width: 0.45, height: 0.8 }, scene)
        caster.parent = chair.rig
        caster.position.set(side * 0.285, 0.03, 0.595)
        caster.material = mat
        caster.isPickable = false
      }
    }

    // ------------------------------------------------------------------
    // World roots
    // ------------------------------------------------------------------
    const studioRoot = new TransformNode('neon studio', scene)
    studioRoot.position.set(STUDIO_ORIGIN.x, STUDIO_ORIGIN.y, STUDIO_ORIGIN.z)
    const raceRoot = new TransformNode('neon circuit', scene)
    raceRoot.position.set(RACE_ORIGIN.x, RACE_ORIGIN.y, RACE_ORIGIN.z)
    const abyssRoot = new TransformNode('abyss circuit', scene)
    abyssRoot.position.set(ABYSS_ORIGIN.x, ABYSS_ORIGIN.y, ABYSS_ORIGIN.z)

    // ------------------------------------------------------------------
    // Studio shot: 3/4 rear chair
    // ------------------------------------------------------------------
    const studioChair = buildChair(studioRoot, 'studio', playerStyle(NEON.cyan))
    {
      const floorTex = hexGridTexture('studio floor texture', '#0B1424', 'rgba(96, 140, 208, 0.34)', 'rgba(0, 229, 255, 0.22)', 36.9, 111)
      floorTex.uScale = 4
      floorTex.vScale = 4
      const floorMat = lit('studio floor', '#0A1322', 0.16)
      floorMat.diffuseTexture = floorTex
      const floor = CreateDisc('studio floor', { radius: 9, tessellation: 48 }, scene)
      floor.parent = studioRoot
      floor.rotation.x = Math.PI / 2
      floor.position.y = -0.004
      floor.material = floorMat
      floor.isPickable = false

      // Floor reflection of the neon chair (simulated, additive).
      const bounceMat = new StandardMaterial('studio bounce', scene)
      const bounceTex = radialTexture('190,245,255')
      bounceMat.diffuseColor = Color3.Black()
      bounceMat.emissiveTexture = bounceTex
      bounceMat.opacityTexture = bounceTex
      bounceMat.disableLighting = true
      bounceMat.disableDepthWrite = true
      bounceMat.backFaceCulling = false
      bounceMat.alphaMode = Constants.ALPHA_ADD
      emissives.push({ mat: bounceMat, hex: NEON.cyan, accent: true, base: 0.34, breath: true })
      bounceMat.emissiveColor = Color3.FromHexString(accentHex).scale(0.34)
      const bounce = CreateGround('studio bounce quad', { width: 3.6, height: 4.6 }, scene)
      bounce.parent = studioRoot
      bounce.position.set(0, 0.006, -0.1)
      bounce.material = bounceMat
      bounce.isPickable = false

      // Drift charge tiers on the floor: blue, orange, pink violet.
      DRIFT_TIERS.forEach((hex, index) => {
        const ring = CreateTorus(`drift tier ${index}`, { diameter: 2.5 + index * 0.42, thickness: 0.022, tessellation: 64 }, scene)
        ring.parent = studioRoot
        ring.position.set(0, 0.02, -0.05)
        ring.material = neon(`drift tier ${index} mat`, hex, 0.85 - index * 0.12, false)
        ring.isPickable = false
        glowing(ring)
      })

      // Studio backdrop pillars of light, framing the chair from behind the
      // subject (along the default orbit camera axis, either side of the view
      // line, well inside the orbit radius so sway never pulls one near-lens).
      const pillarMat = neon('studio pillar mat', NEON.cyan, 0.55, false)
      for (const side of [-1, 1]) {
        const angle = 0.72 + Math.PI + side * 0.42
        const px = Math.sin(angle) * 3.0
        const pz = -Math.cos(angle) * 3.0
        const strip = box(studioRoot, 'studio pillar', pillarMat, 0.05, 3.4, 0.05, px, 1.7, pz)
        glowing(strip)
      }

      studioChair.rig.position.set(0, 0.0, -0.1)
      studioChair.rig.rotation.y = 0
      addContactGlow(studioChair, playerStyle(NEON.cyan), 0.7)
    }

    // ------------------------------------------------------------------
    // Race world: night straight and boost corner
    // ------------------------------------------------------------------
    const nightPlayer = buildChair(raceRoot, 'player', playerStyle(NEON.cyan))
    const rivalA = buildChair(raceRoot, 'rival orange', rivalStyle(NEON.orange, '#C8592F', '2', true))
    const rivalB = buildChair(raceRoot, 'rival violet', rivalStyle(NEON.violet, '#7450B8', '3', false))
    addTrails(nightPlayer, playerStyle(NEON.cyan), ['cruise', 'boost'])
    addTrails(rivalA, rivalStyle(NEON.orange, '#C8592F', '2', true), ['rival'])
    addTrails(rivalB, rivalStyle(NEON.violet, '#7450B8', '3', false), ['rival'])
    addContactGlow(nightPlayer, playerStyle(NEON.cyan), 0.8)
    addContactGlow(rivalA, rivalStyle(NEON.orange, '#C8592F', '2', true), 0.55)
    addContactGlow(rivalB, rivalStyle(NEON.violet, '#7450B8', '3', false), 0.55)

    const railPulses: { mesh: Mesh; phase: number; side: number }[] = []
    const ambientMotes: { mesh: Mesh; baseX: number; baseY: number; baseZ: number; phase: number }[] = []
    const coins: { mesh: TransformNode; phase: number }[] = []
    let gateHologram: StandardMaterial | null = null
    let gateHologramMesh: Mesh | null = null

    {
      // Road surface.
      const roadMat = lit('neon road', '#182742', 0.2)
      roadMat.diffuseTexture = roadTexture(NEON.cyan)
      roadMat.backFaceCulling = false
      const roadLength = ROAD_TO - ROAD_FROM
      const roadTile = 7.2
      stripMesh(raceRoot, 'neon road', circuitPoint, ROAD_FROM, ROAD_TO, 1.2,
        (p) => {
          const rx = p.tz
          const rz = -p.tx
          return [
            [p.x - rx * ROAD_HALF, p.y + 0.001, p.z - rz * ROAD_HALF],
            [p.x + rx * ROAD_HALF, p.y + 0.001, p.z + rz * ROAD_HALF],
          ]
        },
        (s) => (s - ROAD_FROM) / roadTile,
        roadMat)

      // Road side skirt (gives the deck thickness from the low chase camera).
      const skirtMat = lit('neon skirt', '#0A1322', 0.06)
      skirtMat.backFaceCulling = false
      for (const side of [-1, 1]) {
        stripMesh(raceRoot, 'neon skirt', circuitPoint, ROAD_FROM, ROAD_TO, 2,
          (p) => {
            const rx = p.tz * side
            const rz = -p.tx * side
            const x = p.x + rx * (ROAD_HALF + 0.08)
            const z = p.z + rz * (ROAD_HALF + 0.08)
            return [[x, p.y - 0.6, z], [x, p.y, z]]
          },
          (s) => s / 4, skirtMat)
      }

      // Three-layer rail: metal base, translucent energy film, neon top bar.
      const railBase = lit('neon rail base', '#0D1728', 0.12)
      railBase.backFaceCulling = false
      const railFilm = glass('neon rail film', '#22C8FF', 0.55, 0.13)
      const railTop = neon('neon rail top', '#2FE2FF', 1.55, false)
      for (const side of [-1, 1]) {
        stripMesh(raceRoot, 'rail base', circuitPoint, ROAD_FROM, ROAD_TO, 1.6,
          (p) => {
            const rx = p.tz * side
            const rz = -p.tx * side
            const x = p.x + rx * (ROAD_HALF + 0.05)
            const z = p.z + rz * (ROAD_HALF + 0.05)
            return [[x, p.y - 0.02, z], [x, p.y + 0.24, z]]
          },
          (s) => s / 3, railBase)
        stripMesh(raceRoot, 'rail film', circuitPoint, ROAD_FROM, ROAD_TO, 1.6,
          (p) => {
            const rx = p.tz * side
            const rz = -p.tx * side
            const x = p.x + rx * (ROAD_HALF + 0.05)
            const z = p.z + rz * (ROAD_HALF + 0.05)
            return [[x, p.y + 0.24, z], [x, p.y + 0.74, z]]
          },
          (s) => s / 3, railFilm)
        const top = stripMesh(raceRoot, 'rail top', circuitPoint, ROAD_FROM, ROAD_TO, 1.2,
          (p) => {
            const rx = p.tz * side
            const rz = -p.tx * side
            return [
              [p.x + rx * (ROAD_HALF - 0.02), p.y + 0.76, p.z + rz * (ROAD_HALF - 0.02)],
              [p.x + rx * (ROAD_HALF + 0.1), p.y + 0.76, p.z + rz * (ROAD_HALF + 0.1)],
            ]
          },
          (s) => s / 4, railTop)
        glowing(top)
      }

      // Moving rail pulses (P1 feature; High and Medium only).
      const pulseMat = neon('rail pulse mat', '#CFFAFF', 1.9, false)
      const pulseGeo = (phase: number, side: number) => {
        const mesh = CreateBox('rail pulse', { width: 0.09, height: 0.1, depth: 0.8 }, scene)
        mesh.parent = raceRoot
        mesh.material = pulseMat
        mesh.isPickable = false
        glowing(mesh)
        railPulses.push({ mesh, phase, side })
      }
      for (let k = 0; k < 8; k++) {
        pulseGeo(k / 8, -1)
        pulseGeo(k / 8 + 0.06, 1)
      }

      // Turn arrows: cyan ahead, orange in the sharp section of the corner.
      const cyanArrow = neonTexture('arrow cyan', chevronTexture(NEON.cyan, 6), 1.0)
      const orangeArrow = neonTexture('arrow orange', chevronTexture(NEON.orange, 6), 1.15)
      const arrowAt = (s: number, lane: number, mat: StandardMaterial, scale: number) => {
        const anchor = new TransformNode('arrow', scene)
        anchor.parent = raceRoot
        const spot = laneSpot(circuitPoint, s, lane)
        anchor.position.set(spot.x, spot.y + 0.03, spot.z)
        anchor.rotation.y = spot.yaw
        const plane = CreatePlane('arrow plane', { width: 1.5 * scale, height: 1.3 * scale, sideOrientation: Mesh.DOUBLESIDE }, scene)
        plane.parent = anchor
        plane.rotation.x = Math.PI / 2
        plane.material = mat
        plane.isPickable = false
        return plane
      }
      for (const [s, sharp] of [[17.5, false], [20.5, false], [23.5, false], [26.5, true], [29.5, true], [32.5, true], [36, true]] as [number, boolean][]) {
        const p = circuitPoint(s)
        const rx = p.tz
        const rz = -p.tx
        const lane = sharp ? 1.7 : 1.1
        arrowAt(s, lane, sharp ? orangeArrow : cyanArrow, sharp ? 1 : 0.85)
        void rx; void rz
      }
      // Arrows follow the racing line through the corner.
      for (const [s, lane] of [[40, 0.7], [44, 0.10], [48, -0.5], [52, -0.9]] as [number, number][]) {
        arrowAt(s, lane, cyanArrow, 0.85)
      }

      // Start line and Grid Terminal gate behind the chase camera, so the
      // gate never blocks the night and boost shots.
      const gateS = 1.5
      const lineAnchor = new TransformNode('start line anchor', scene)
      lineAnchor.parent = raceRoot
      const lineSpot = circuitPoint(gateS)
      lineAnchor.position.set(lineSpot.x, lineSpot.y + 0.028, lineSpot.z)
      const line = CreatePlane('start line', { width: ROAD_HALF * 2 - 0.4, height: 1.5, sideOrientation: Mesh.DOUBLESIDE }, scene)
      line.parent = lineAnchor
      line.rotation.x = Math.PI / 2
      line.material = neonTexture('start line mat', startLineTexture(NEON.cyan), 0.85)
      line.isPickable = false

      const pylonMat = lit('gate pylon', '#0B1527', 0.3)
      const gateAccent = neon('gate accent', NEON.cyan, 1.5, false)
      for (const side of [-1, 1]) {
        box(raceRoot, 'gate pylon', pylonMat, 0.55, 5.4, 0.55, side * (ROAD_HALF + 0.75), 2.7, gateS)
        glowing(box(raceRoot, 'gate pylon light', gateAccent, 0.07, 4.4, 0.07, side * (ROAD_HALF + 0.42), 2.3, gateS))
      }
      box(raceRoot, 'gate beam', pylonMat, (ROAD_HALF + 1.05) * 2, 0.42, 0.5, 0, 5.3, gateS)
      glowing(box(raceRoot, 'gate beam light', gateAccent, (ROAD_HALF + 0.9) * 2, 0.06, 0.08, 0, 5.07, gateS - 0.2))
      const holoMat = neonTexture('gate hologram mat', hologramTexture(NEON.cyan, 'NEON CIRCUIT', 'GRID TERMINAL · 3'), 1.05)
      gateHologram = holoMat
      const holo = CreatePlane('gate hologram', { width: 5.8, height: 1.45, sideOrientation: Mesh.DOUBLESIDE }, scene)
      holo.parent = raceRoot
      holo.position.set(0, 5.32, gateS - 0.32)
      holo.rotation.y = Math.PI
      holo.material = holoMat
      holo.isPickable = false
      gateHologramMesh = holo

      // Victory gate far ahead.
      const finishS = 118
      const finishSpot = circuitPoint(finishS)
      const finishAnchor = new TransformNode('finish anchor', scene)
      finishAnchor.parent = raceRoot
      finishAnchor.position.set(finishSpot.x, finishSpot.y, finishSpot.z)
      finishAnchor.rotation.y = Math.atan2(finishSpot.tx, finishSpot.tz)
      box(finishAnchor, 'finish pylon', pylonMat, 0.6, 5.4, 0.6, ROAD_HALF + 0.75, 2.7, 0)
      box(finishAnchor, 'finish pylon', pylonMat, 0.6, 5.4, 0.6, -(ROAD_HALF + 0.75), 2.7, 0)
      box(finishAnchor, 'finish beam', pylonMat, (ROAD_HALF + 1.05) * 2, 0.42, 0.5, 0, 5.3, 0)
      glowing(box(finishAnchor, 'finish light', neon('finish light mat', NEON.gold, 1.6, false), (ROAD_HALF + 0.9) * 2, 0.07, 0.09, 0, 5.07, -0.2))

      // Coins (Solar Gold) along the player's path.
      const goldMat = neon('coin gold', NEON.gold, 0.5, false)
      const goldCore = neon('coin core', '#FFE7A6', 0.62, false)
      const coinPlaces: [number, number][] = []
      for (let k = 0; k < 4; k++) coinPlaces.push([15 + k * 2.4, Math.sin(k * 1.3) * 0.55])
      for (let k = 0; k < 4; k++) coinPlaces.push([27 + k * 2.3, 0.8 + Math.sin(k) * 0.3])
      coinPlaces.push([39.5, 0.4], [42.5, 0.1], [45.5, -0.3])
      for (const [s, lane] of coinPlaces) {
        const node = new TransformNode('coin node', scene)
        node.parent = raceRoot
        const spot = laneSpot(circuitPoint, s, lane)
        node.position.set(spot.x, spot.y + 0.86, spot.z)
        node.rotation.y = spot.yaw
        glowing(torus(node, 'coin ring', goldMat, 0.62, 0.11, 0, 0, 0, 0, Math.PI / 2, 0, 22))
        glowing(cylinder(node, 'coin core', goldCore, 0.36, 0.05, 0, 0, 0, Math.PI / 2, 0, 0, 18))
        coins.push({ mesh: node, phase: s })
      }

      // Rock obstacle with a Danger Red warning band and beacons.
      const rockMat = lit('rock', '#1D2A3F', 0.08)
      const rockMatDark = lit('rock dark', '#131D2E', 0.05)
      const placeRock = (s: number, lane: number, size: number) => {
        const spot = laneSpot(circuitPoint, s, lane)
        const rock = CreatePolyhedron('rock', { type: 2, size, flat: true }, scene)
        rock.parent = raceRoot
        rock.position.set(spot.x, spot.y + size * 0.52, spot.z)
        rock.scaling.set(1.15, 0.85, 1.05)
        rock.rotation.y = 0.7
        rock.material = rockMat
        rock.isPickable = false
        const base = CreatePolyhedron('rock base', { type: 1, size: size * 0.72, flat: true }, scene)
        base.parent = raceRoot
        base.position.set(spot.x + 0.2, spot.y + size * 0.3, spot.z - 0.25)
        base.material = rockMatDark
        base.isPickable = false
        const band = box(raceRoot, 'rock band', neon('rock band mat', NEON.red, 1.6, false), size * 1.06, 0.11, size * 0.9, spot.x, spot.y + size * 0.66, spot.z, 0, 0.7, 0)
        glowing(band)
        // Warning chevrons on the road ahead of the rock.
        const warn = neonTexture('warn chevron mat', chevronTexture(NEON.red, 6), 1.05)
        for (let k = 0; k < 3; k++) {
          const before = laneSpot(circuitPoint, s - 2.2 - k * 1.5, lane)
          const anchor = new TransformNode('warn anchor', scene)
          anchor.parent = raceRoot
          anchor.position.set(before.x, before.y + 0.03, before.z)
          anchor.rotation.y = before.yaw
          const plane = CreatePlane('warn plane', { width: 1.1, height: 0.95, sideOrientation: Mesh.DOUBLESIDE }, scene)
          plane.parent = anchor
          plane.rotation.x = Math.PI / 2
          plane.material = warn
          plane.isPickable = false
        }
        // Beacon.
        cylinder(raceRoot, 'beacon post', rockMatDark, 0.12, 0.9, spot.x + size * 0.55, spot.y + 0.45, spot.z + size * 0.4, 0, 0, 0, 8)
        glowing(cylinder(raceRoot, 'beacon light', neon('beacon mat', NEON.red, 1.8, false), 0.2, 0.22, spot.x + size * 0.55, spot.y + 1.0, spot.z + size * 0.4, 0, 0, 0, 10))
      }
      placeRock(41, -1.15, 1.15)

      // City skyline with sparse lit windows and neon billboards.
      const towerMat = lit('tower', '#0C1829', 0.05)
      const windowMatA = neon('tower window cyan', '#3CC9FF', 0.42, false)
      const windowMatB = neon('tower window amber', '#FFAE52', 0.38, false)
      const rand = seeded(73129)
      const towers: [number, number, number, number][] = []
      for (let i = 0; i < 160 && towers.length < 17; i++) {
        const side = rand() < 0.5 ? -1 : 1
        const x = side * (11 + rand() * 46)
        const z = 0 + rand() * 128
        const w = 5.5 + rand() * 6.5
        const h = 16 + rand() * 36
        if (distToPath(circuitPoint, x, z) < ROAD_HALF + w * 0.75 + 4.5) continue
        if (towers.some(([tx, tz, tw]) => Math.abs(tx - x) < (tw + w) * 0.72 && Math.abs(tz - z) < 10)) continue
        towers.push([x, z, w, h])
      }
      const signs = ['BÌNH MINH', 'NEON', 'TỐC ĐỘ', 'GRID 07']
      const signColours = [NEON.cyan, NEON.orange, NEON.cyan, NEON.violet]
      towers.forEach(([x, z, w, h], index) => {
        box(raceRoot, 'tower', towerMat, w, h + 26, w, x, h / 2 - 13, z)
        const inward = x > 0 ? -1 : 1
        const face = x + inward * (w / 2 + 0.03)
        const strips = index % 3 === 0 ? 3 : 2
        for (let k = 0; k < strips; k++) {
          const strip = box(raceRoot, 'tower window', k % 2 === 0 ? windowMatA : windowMatB,
            0.05, h * (0.36 + 0.1 * (k % 2)), 0.55 + 0.25 * ((index + k) % 2), face, 4 + h * (0.16 + k * 0.24), z - w * 0.22 + k * 0.4 * w)
          void strip
        }
        if (index % 4 === 1 && index < 16) {
          const text = signs[(index >> 2) % signs.length]
          const colour = signColours[(index >> 2) % signColours.length]
          const board = CreatePlane('billboard', { width: 6.4, height: 2.4, sideOrientation: Mesh.DOUBLESIDE }, scene)
          board.parent = raceRoot
          board.position.set(face + inward * 0.6, Math.min(h * 0.78, 13), z)
          board.rotation.y = inward > 0 ? Math.PI / 2 : -Math.PI / 2
          board.material = neonTexture(`billboard ${text}`, signTexture(text, colour), 0.9)
          board.isPickable = false
        }
      })

      // Distant start plaza glow disc under the elevated deck.
      const groundMat = lit('city floor', '#060C16', 0.02)
      const ground = CreateGround('city floor', { width: 420, height: 420 }, scene)
      ground.parent = raceRoot
      ground.position.set(0, -14, 60)
      ground.material = groundMat
      ground.isPickable = false

      // Sky dome (gradient + stars, unlit, outside fog).
      const domeMat = new StandardMaterial('neon sky dome', scene)
      domeMat.diffuseColor = Color3.Black()
      domeMat.specularColor = Color3.Black()
      domeMat.disableLighting = true
      domeMat.backFaceCulling = false
      domeMat.fogEnabled = false
      const dome = CreateSphere('neon sky dome', { diameter: 900, segments: 20 }, scene)
      dome.parent = raceRoot
      dome.position.set(0, 0, 40)
      dome.material = domeMat
      dome.isPickable = false
      skyDomeTexture = skyTexture(options.variant ?? 'lanternNight')
      domeMat.emissiveTexture = skyDomeTexture
      domeMat.emissiveColor = Color3.Black()
      skyDomeMat = domeMat

      // Floating energy motes (High only).
      const moteMat = neon('mote mat', '#9FF6FF', 1.6, false)
      const moteRand = seeded(510)
      for (let k = 0; k < 18; k++) {
        const s = 4 + moteRand() * 44
        const lane = (moteRand() - 0.5) * 7
        const spot = laneSpot(circuitPoint, s, lane)
        const y = 0.6 + moteRand() * 3.2
        const mesh = sphere(raceRoot, 'mote', moteMat, 0.055 + moteRand() * 0.05, spot.x, spot.y + y, spot.z, 6)
        glowing(mesh)
        ambientMotes.push({ mesh, baseX: spot.x, baseY: spot.y + y, baseZ: spot.z, phase: moteRand() * 6.28 })
      }
    }

    // ------------------------------------------------------------------
    // Abyss shot: underwater run
    // ------------------------------------------------------------------
    const abyssPlayer = buildChair(abyssRoot, 'abyss player', playerStyle(NEON.cyan))
    addTrails(abyssPlayer, playerStyle(NEON.cyan), ['abyss'])
    addContactGlow(abyssPlayer, playerStyle(NEON.cyan), 0.55)
    const bubbles: { mesh: Mesh; baseX: number; baseY: number; baseZ: number; speed: number; sway: number }[] = []
    const fish: { mesh: TransformNode; baseX: number; baseY: number; baseZ: number; speed: number }[] = []
    const coralLights: { mat: StandardMaterial; phase: number; baseHex: string }[] = []
    const shafts: { mesh: Mesh; phase: number }[] = []
    let abyssBackdrop: StandardMaterial | null = null

    {
      const abyssPointFn: PathFn = abyssPoint
      const roadMat = lit('abyss road', '#0C2233', 0.2)
      roadMat.diffuseTexture = roadTexture('#2BE8E0')
      roadMat.backFaceCulling = false
      stripMesh(abyssRoot, 'abyss road', abyssPointFn, -24, 110, 1.4,
        (p) => {
          const rx = p.tz
          const rz = -p.tx
          return [
            [p.x - rx * ROAD_HALF, p.y + 0.001, p.z - rz * ROAD_HALF],
            [p.x + rx * ROAD_HALF, p.y + 0.001, p.z + rz * ROAD_HALF],
          ]
        },
        (s) => (s + 24) / 7.2, roadMat)

      const railBase = lit('abyss rail base', '#0A1B2A', 0.12)
      railBase.backFaceCulling = false
      const railFilm = glass('abyss rail film', '#2BE8E0', 0.55, 0.16)
      const railTop = neon('abyss rail top', '#47F0E8', 1.5, false)
      for (const side of [-1, 1]) {
        stripMesh(abyssRoot, 'abyss rail base', abyssPointFn, -24, 110, 1.8,
          (p) => {
            const rx = p.tz * side
            const rz = -p.tx * side
            const x = p.x + rx * (ROAD_HALF + 0.05)
            const z = p.z + rz * (ROAD_HALF + 0.05)
            return [[x, p.y - 0.02, z], [x, p.y + 0.24, z]]
          },
          (s) => s / 3, railBase)
        stripMesh(abyssRoot, 'abyss rail film', abyssPointFn, -24, 110, 1.8,
          (p) => {
            const rx = p.tz * side
            const rz = -p.tx * side
            const x = p.x + rx * (ROAD_HALF + 0.05)
            const z = p.z + rz * (ROAD_HALF + 0.05)
            return [[x, p.y + 0.24, z], [x, p.y + 0.66, z]]
          },
          (s) => s / 3, railFilm)
        glowing(stripMesh(abyssRoot, 'abyss rail top', abyssPointFn, -24, 110, 1.4,
          (p) => {
            const rx = p.tz * side
            const rz = -p.tx * side
            return [
              [p.x + rx * (ROAD_HALF - 0.02), p.y + 0.68, p.z + rz * (ROAD_HALF - 0.02)],
              [p.x + rx * (ROAD_HALF + 0.1), p.y + 0.68, p.z + rz * (ROAD_HALF + 0.1)],
            ]
          },
          (s) => s / 4, railTop))
      }

      // Seabed with a soft teal haze.
      const sandTex = canvasTexture('abyss sand', 128, 128, (ctx) => {
        ctx.fillStyle = '#0A2C3B'
        ctx.fillRect(0, 0, 128, 128)
        const rand = seeded(99)
        for (let i = 0; i < 90; i++) {
          ctx.fillStyle = `rgba(40, 130, 150, ${(0.05 + rand() * 0.1).toFixed(2)})`
          ctx.beginPath()
          ctx.ellipse(rand() * 128, rand() * 128, 4 + rand() * 16, 1 + rand() * 3, rand() * 3, 0, Math.PI * 2)
          ctx.fill()
        }
      })
      sandTex.uScale = 12
      sandTex.vScale = 12
      const sandMat = lit('abyss seabed', '#0B2A3A', 0.05)
      sandMat.diffuseTexture = sandTex
      const seabed = CreateGround('abyss seabed', { width: 260, height: 360 }, scene)
      seabed.parent = abyssRoot
      seabed.position.set(0, -14, 50)
      seabed.material = sandMat
      seabed.isPickable = false

      // Backdrop gradient plane far ahead.
      const backdrop = canvasTexture('abyss backdrop', 32, 256, (ctx) => {
        const gradient = ctx.createLinearGradient(0, 0, 0, 256)
        gradient.addColorStop(0, ABYSS.skyTop)
        gradient.addColorStop(0.55, ABYSS.skyMid)
        gradient.addColorStop(1, ABYSS.skyBottom)
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, 32, 256)
      })
      const backdropMat = new StandardMaterial('abyss backdrop mat', scene)
      backdropMat.diffuseColor = Color3.Black()
      backdropMat.specularColor = Color3.Black()
      backdropMat.disableLighting = true
      backdropMat.emissiveTexture = backdrop
      backdropMat.emissiveColor = Color3.Black()
      backdropMat.fogEnabled = false
      backdropMat.backFaceCulling = false
      const backdropPlane = CreatePlane('abyss backdrop plane', { width: 420, height: 220, sideOrientation: Mesh.DOUBLESIDE }, scene)
      backdropPlane.parent = abyssRoot
      backdropPlane.position.set(0, 6, 150)
      backdropPlane.material = backdropMat
      backdropPlane.isPickable = false
      abyssBackdrop = backdropMat

      // Dive portal ring behind the rider: the hole through the water surface.
      const portalMat = neon('portal ring', '#5CF6FF', 1.5, false)
      const portalInner = neon('portal ring inner', NEON.violet, 1.3, false)
      const portalPos = laneSpot(abyssPointFn, -9.5, 0)
      const portal = new TransformNode('dive portal', scene)
      portal.parent = abyssRoot
      portal.position.set(portalPos.x, portalPos.y + 3.0, portalPos.z)
      glowing(torus(portal, 'portal ring', portalMat, 8.6, 0.36, 0, 0, 0, Math.PI / 2, 0, 0, 44))
      glowing(torus(portal, 'portal ring inner', portalInner, 7.9, 0.12, 0, 0, 0, Math.PI / 2, 0, 0, 44))
      const film = CreateDisc('portal film', { radius: 4.1, tessellation: 36, sideOrientation: Mesh.DOUBLESIDE }, scene)
      film.parent = portal
      film.rotation.x = Math.PI / 2
      film.material = glass('portal film', NEON.cyan, 0.4, 0.1)

      // Bioluminescent corals along both banks.
      const coralHex = [NEON.violet, '#FF5CCF', '#2BE8E0', '#7C5CFF']
      const rand = seeded(2026)
      for (let k = 0; k < 16; k++) {
        const s = -14 + k * 5.2 + rand() * 2
        const side = k % 2 === 0 ? -1 : 1
        const lane = side * (ROAD_HALF + 1.6 + rand() * 4.5)
        const spot = laneSpot(abyssPointFn, s, lane)
        const hex = coralHex[Math.floor(rand() * coralHex.length)]
        const mat = neon(`coral ${k}`, hex, 0.62 + rand() * 0.25, false)
        coralLights.push({ mat, phase: rand() * 6.28, baseHex: hex })
        const cluster = new TransformNode('coral cluster', scene)
        cluster.parent = abyssRoot
        cluster.position.set(spot.x, spot.y - 0.3, spot.z)
        const parts = 3 + Math.floor(rand() * 3)
        for (let j = 0; j < parts; j++) {
          const h = 0.7 + rand() * 1.5
          const bulb = sphere(cluster, 'coral bulb', mat, 0.32 + rand() * 0.4, (rand() - 0.5) * 0.9, h, (rand() - 0.5) * 0.9, 8)
          bulb.scaling.set(1, 0.7 + rand() * 0.5, 1)
        }
      }

      // Broken tech ruins: pillars with glowing circuit bands.
      const ruinMat = lit('ruin', '#102433', 0.08)
      const ruinLight = neon('ruin light', '#3BE0E8', 0.95, false)
      for (const [s, lane, h] of [[8, -6.4, 5.2], [10, 6.8, 3.6], [24, -7.2, 4.4], [30, 7.4, 2.8], [44, -6.6, 4.8]] as [number, number, number][]) {
        const spot = laneSpot(abyssPointFn, s, lane)
        const ruin = new TransformNode('ruin', scene)
        ruin.parent = abyssRoot
        ruin.position.set(spot.x, spot.y - 0.6, spot.z)
        cylinder(ruin, 'ruin column', ruinMat, 1.1, h, 0, h / 2, 0, 0, 0, 0.06, 8)
        glowing(torus(ruin, 'ruin band', ruinLight, 1.16, 0.05, 0, h * 0.55, 0, 0, 0, 0, 18))
        glowing(torus(ruin, 'ruin band', ruinLight, 1.16, 0.05, 0, h * 0.82, 0, 0, 0, 0, 18))
        if (h > 4) {
          box(ruin, 'ruin slab', ruinMat, 1.9, 0.22, 0.6, 0.35, h + 0.1, 0.2, 0.1, 0.4, 0.12)
        }
      }

      // God rays from the surface.
      const rayTex = canvasTexture('abyss ray', 32, 128, (ctx) => {
        const gradient = ctx.createLinearGradient(0, 0, 0, 128)
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0.55)')
        gradient.addColorStop(0.5, 'rgba(0, 0, 0, 0.16)')
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, 32, 128)
        ctx.fillStyle = 'rgba(0, 0, 0, 0)'
        ctx.globalCompositeOperation = 'destination-in'
        const mask = ctx.createLinearGradient(0, 0, 32, 0)
        mask.addColorStop(0, 'rgba(0,0,0,0)')
        mask.addColorStop(0.5, 'rgba(0,0,0,1)')
        mask.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = mask
        ctx.fillRect(0, 0, 32, 128)
      }, true)
      const rayMat = neonTexture('abyss ray mat', rayTex, 0.42, { mask: true, tint: '#9FF6FF', additive: true })
      for (const [s, lane, w, h] of [[6, -2.2, 3.2, 20], [14, 1.6, 4.4, 22], [28, -1.4, 3.6, 20], [42, 2.6, 5, 24], [-4, 3.4, 2.8, 18]] as [number, number, number, number][]) {
        const spot = laneSpot(abyssPointFn, s, lane)
        const ray = CreatePlane('abyss ray', { width: w, height: h, sideOrientation: Mesh.DOUBLESIDE }, scene)
        ray.parent = abyssRoot
        ray.position.set(spot.x, spot.y + h * 0.42 + 2, spot.z)
        ray.rotation.set(-0.32, Math.atan2(spot.x - spot.x, 0) + 0.18, 0.22)
        ray.material = rayMat
        ray.isPickable = false
        shafts.push({ mesh: ray, phase: s * 0.35 })
      }

      // Bubbles rising from the reef and around the trail.
      const bubbleMat = glass('abyss bubble', '#CFFBFF', 0.75, 0.3)
      const bubbleRand = seeded(404)
      for (let k = 0; k < 46; k++) {
        const s = -8 + bubbleRand() * 54
        const lane = (bubbleRand() - 0.5) * 11
        const spot = laneSpot(abyssPointFn, s, lane)
        const size = 0.07 + bubbleRand() * 0.22
        const mesh = sphere(abyssRoot, 'bubble', bubbleMat, size, spot.x, spot.y + 0.4 + bubbleRand() * 7, spot.z, 8)
        bubbles.push({ mesh, baseX: spot.x, baseY: spot.y, baseZ: spot.z, speed: 0.5 + bubbleRand() * 1.1, sway: bubbleRand() * 6.28 })
      }

      // Fish: slim glowing fish drifting against the current.
      const fishMat = lit('fish', '#12303F', 0.08)
      const fishLight = neon('fish light', '#6FF0E8', 1.0, false)
      const fishRand = seeded(808)
      for (let k = 0; k < 9; k++) {
        const s = 2 + fishRand() * 56
        const lane = (fishRand() < 0.5 ? -1 : 1) * (1.4 + fishRand() * 6)
        const y = 1.2 + fishRand() * 3.4
        const spot = laneSpot(abyssPointFn, s, lane)
        const node = new TransformNode('fish', scene)
        node.parent = abyssRoot
        node.position.set(spot.x, spot.y + y, spot.z)
        node.rotation.y = Math.PI + (fishRand() - 0.5) * 0.6
        box(node, 'fish body', fishMat, 0.16, 0.22, 0.62, 0, 0, 0)
        glowing(box(node, 'fish line', fishLight, 0.18, 0.03, 0.46, 0, 0.02, 0))
        const tail = box(node, 'fish tail', fishMat, 0.05, 0.26, 0.2, 0, 0, 0.4)
        tail.rotation.x = 0.4
        fish.push({ mesh: node, baseX: spot.x, baseY: spot.y + y, baseZ: spot.z, speed: 0.5 + fishRand() * 0.7 })
      }

      // Ambient energy motes in the water (High only).
      const moteMat = neon('abyss mote mat', '#B6FBFF', 1.5, false)
      const moteRand = seeded(606)
      for (let k = 0; k < 16; k++) {
        const s = 0 + moteRand() * 44
        const lane = (moteRand() - 0.5) * 7
        const spot = laneSpot(abyssPointFn, s, lane)
        const y = 0.8 + moteRand() * 2.8
        const mesh = sphere(abyssRoot, 'abyss mote', moteMat, 0.05 + moteRand() * 0.04, spot.x, spot.y + y, spot.z, 6)
        glowing(mesh)
        ambientMotes.push({ mesh, baseX: spot.x, baseY: spot.y + y, baseZ: spot.z, phase: moteRand() * 6.28 })
      }
    }

    // `ambientMotes` mixes motes from both worlds; remember which root each one
    // belongs to so they only animate inside their own shot.
    const abyssMotes = ambientMotes.filter((m) => m.mesh.parent === abyssRoot)

    // ------------------------------------------------------------------
    // State
    // ------------------------------------------------------------------
    let shot: ConceptShot = options.shot ?? 'chair'
    let variant: CupRaceVariant = options.variant ?? 'lanternNight'
    let quality: NeonQuality = options.quality ?? 'high'
    let chairYaw = 0.72
    let reduced = false
    let time = 0
    let spin = 0

    describeRoots()
    applyShot()
    applyVariant()
    applyQuality()
    refreshEmissives()

    function describeRoots() {
      // nothing to do: roots are toggled in applyShot
    }

    function applyShot() {
      studioRoot.setEnabled(shot === 'chair')
      raceRoot.setEnabled(shot === 'night' || shot === 'boost')
      abyssRoot.setEnabled(shot === 'abyss')
      const night = shot === 'night'
      const boost = shot === 'boost'

      // Player and rivals on the circuit.
      placeChair(nightPlayer, circuitPoint, boost ? STAGE.boost.playerS : STAGE.night.playerS, boost ? STAGE.boost.playerLane : STAGE.night.playerLane, boost ? -0.24 : 0, boost ? -0.05 : 0)
      placeChair(rivalA, circuitPoint, boost ? STAGE.boost.rivalA.s : STAGE.night.rivalA.s, boost ? STAGE.boost.rivalA.lane : STAGE.night.rivalA.lane, boost ? -0.12 : 0, 0)
      placeChair(rivalB, circuitPoint, boost ? STAGE.boost.rivalB.s : STAGE.night.rivalB.s, boost ? STAGE.boost.rivalB.lane : STAGE.night.rivalB.lane, boost ? -0.08 : 0, 0)
      placeChair(abyssPlayer, abyssPoint, 0, 0.25, 0.03, 0)
      void night

      // Atmosphere: night and boost share the circuit, the variant picks sky,
      // fog and emissive gain.
      if (shot === 'chair') {
        scene.fogMode = Scene.FOGMODE_NONE
        scene.clearColor = hexColor('#03050B')
        hemi.diffuse = Color3.FromHexString('#9FC4FF')
        hemi.groundColor = Color3.FromHexString('#141C30')
        hemi.intensity = 0.78
        key.direction = new Vector3(-0.45, -1, 0.8)
        key.diffuse = Color3.FromHexString('#FFE3C6')
        key.intensity = 0.95
        glow.intensity = 1.0
        neonGain = 1.02
      } else if (shot === 'abyss') {
        scene.fogMode = Scene.FOGMODE_EXP2
        scene.fogColor = Color3.FromHexString(ABYSS.fog)
        scene.fogDensity = 0.021
        scene.clearColor = hexColor(ABYSS.skyBottom)
        hemi.diffuse = Color3.FromHexString(ABYSS.ambient)
        hemi.groundColor = Color3.FromHexString('#05222F')
        hemi.intensity = ABYSS.ambientIntensity
        key.direction = new Vector3(-0.25, -1, 0.35)
        key.diffuse = Color3.FromHexString('#A6F4FF')
        key.intensity = 0.5
        glow.intensity = ABYSS.glow
        neonGain = ABYSS.neonGain
      } else {
        const atm = NEON_ATMOSPHERES[variant]
        scene.fogMode = Scene.FOGMODE_EXP2
        scene.fogColor = Color3.FromHexString(atm.fog)
        scene.fogDensity = variant === 'lanternNight' ? 0.0058 : 0.0072
        scene.clearColor = hexColor(atm.skyMid)
        hemi.diffuse = Color3.FromHexString(atm.ambient)
        hemi.groundColor = Color3.FromHexString(atm.fog)
        hemi.intensity = atm.ambientIntensity + 0.22
        key.direction = new Vector3(-0.3, -1, 0.5)
        key.diffuse = Color3.FromHexString(atm.ambient)
        key.intensity = 0.85
        glow.intensity = atm.glow
        neonGain = atm.neonGain
      }
      refreshEmissives()
    }

    function placeChair(chair: Chair, point: PathFn, s: number, lane: number, lean: number, yawDrift: number) {
      const spot = laneSpot(point, s, lane)
      chair.rig.position.set(spot.x, spot.y, spot.z)
      chair.rig.rotation.y = spot.yaw + yawDrift
      chair.body.rotation.z = lean
      chair.body.rotation.x = 0
    }

    function applyVariant() {
      if (!skyDomeMat) return
      const next = skyTexture(variant)
      const previous = skyDomeTexture
      skyDomeTexture = next
      skyDomeMat.emissiveTexture = next
      previous?.dispose()
      if (abyssBackdrop) void abyssBackdrop
    }

    function applyQuality() {
      const fx = neonFx(quality)
      glow.isEnabled = fx.bloom
      const boostShot = shot === 'boost'
      // Player trails.
      for (const side of [-1, 1]) {
        void side
      }
      setTrailVisibility(nightPlayer, {
        cruise: shot === 'night' && fx.cruiseTrails,
        boost: boostShot,
      })
      setTrailVisibility(rivalA, { rival: fx.cruiseTrails && (shot === 'night' || shot === 'boost') })
      setTrailVisibility(rivalB, { rival: fx.cruiseTrails && (shot === 'night' || shot === 'boost') })
      setTrailVisibility(abyssPlayer, { abyss: shot === 'abyss' })
      for (const pulse of railPulses) pulse.mesh.setEnabled(fx.railMotion && (shot === 'night' || shot === 'boost'))
      if (gateHologramMesh) gateHologramMesh.setEnabled(fx.hologram && shot === 'night')
      for (const mote of ambientMotes) mote.mesh.setEnabled(fx.ambientParticles && (mote.mesh.parent === raceRoot ? shot === 'night' || shot === 'boost' : shot === 'abyss'))
    }

    function setTrailVisibility(chair: Chair, visible: Partial<Record<'cruise' | 'boost' | 'abyss' | 'rival', boolean>>) {
      const kinds: ('cruise' | 'boost' | 'abyss' | 'rival')[] = ['cruise', 'boost', 'abyss', 'rival']
      for (const kind of kinds) {
        const mesh = chair.trails[kind]
        if (mesh) mesh.setEnabled(visible[kind] === true)
      }
    }

    function applyAccent() {
      refreshEmissives()
    }

    function setAccent(hex: string) {
      accentHex = hex
      applyAccent()
    }

    // ------------------------------------------------------------------
    // Camera and animation
    // ------------------------------------------------------------------
    const camTarget = new Vector3(0, 0.6, 0)
    const camPos = new Vector3(0, 1.7, -3.3)

    function updateCamera(t: number) {
      if (shot === 'chair') {
        const sway = reduced ? 0 : Math.sin(t * 0.3) * 0.05
        const yaw = chairYaw + sway
        const radius = 4.45
        camPos.set(STUDIO_ORIGIN.x + Math.sin(yaw) * radius, 2.05, STUDIO_ORIGIN.z - Math.cos(yaw) * radius)
        camTarget.set(STUDIO_ORIGIN.x, 0.74, STUDIO_ORIGIN.z - 0.06)
        camera.position.copyFrom(camPos)
        camera.setTarget(camTarget)
        camera.fov = 0.62
        return
      }
      const origin = shot === 'abyss' ? ABYSS_ORIGIN : RACE_ORIGIN
      const point: PathFn = shot === 'abyss' ? abyssPoint : circuitPoint
      const playerS = shot === 'abyss' ? 0 : shot === 'boost' ? STAGE.boost.playerS : STAGE.night.playerS
      const playerLane = shot === 'abyss' ? 0.25 : shot === 'boost' ? STAGE.boost.playerLane : STAGE.night.playerLane
      const back = shot === 'boost' ? 6.15 : shot === 'abyss' ? 6.5 : 6.8
      const height = shot === 'boost' ? 3.1 : shot === 'abyss' ? 2.95 : 3.38
      const bob = reduced ? 0 : Math.sin(t * 2.2) * (shot === 'boost' ? 0.05 : 0.03)
      const behind = laneSpot(point, playerS - back, playerLane * 0.72)
      camera.position.set(origin.x + behind.x, origin.y + behind.y + height + bob, origin.z + behind.z)
      const look = laneSpot(point, playerS + (shot === 'abyss' ? 7.2 : 6.2), playerLane * 0.9)
      camTarget.set(origin.x + look.x, origin.y + look.y + (shot === 'abyss' ? 0.35 : 1.2), origin.z + look.z)
      camera.setTarget(camTarget)
      camera.fov = shot === 'boost' ? 1.0 : shot === 'abyss' ? 0.955 : 0.975
    }

    function animatePulses(t: number) {
      const range = 128
      for (const pulse of railPulses) {
        if (!pulse.mesh.isEnabled()) continue
        const s = ROAD_FROM + (((pulse.phase + t * 0.135) % 1) * range)
        const spot = laneSpot(circuitPoint, s, pulse.side * (ROAD_HALF + 0.04))
        pulse.mesh.position.set(spot.x, spot.y + 0.82, spot.z)
        pulse.mesh.rotation.y = spot.yaw
        const fade = Math.min(1, Math.max(0.1, Math.min(s - ROAD_FROM, ROAD_TO - s) / 8))
        pulse.mesh.scaling.set(fade, fade, fade)
      }
    }

    function frame(t: number) {
      const t0 = performance.now()
      void t0
      time = t / 1000
      const dt = Math.min(0.05, engine.getDeltaTime() / 1000)
      const breath = reduced ? 1 : 1 + Math.sin(time * 2.1) * 0.07
      if (shot === 'chair') refreshEmissives(breath)
      else if (shot === 'abyss') refreshEmissives(reduced ? 1 : 1 + Math.sin(time * 1.6) * 0.05)

      const speed = shot === 'boost' ? 14 : shot === 'abyss' ? 8.5 : shot === 'night' ? 10 : 0
      spin += dt * speed
      if (shot !== 'chair') {
        nightPlayer.wheels.forEach((w) => (w.rotation.x = spin))
        rivalA.wheels.forEach((w) => (w.rotation.x = spin))
        rivalB.wheels.forEach((w) => (w.rotation.x = spin))
        abyssPlayer.wheels.forEach((w) => (w.rotation.x = spin * 0.85))
      }

      if (shot === 'night' || shot === 'boost') {
        animatePulses(time)
        if (!reduced && gateHologram && gateHologramMesh?.isEnabled()) {
          gateHologram.alpha = 0.92 + Math.sin(time * 4.6) * 0.08
        }
        for (const coin of coins) coin.mesh.rotation.z = reduced ? 0 : Math.sin(time * 1.4) * 0.26
        for (const mote of ambientMotes) {
          if (mote.mesh.parent !== raceRoot || !mote.mesh.isEnabled()) continue
          mote.mesh.position.y = mote.baseY + (reduced ? 0 : Math.sin(time * 1.3 + mote.phase) * 0.35)
        }
      }

      if (shot === 'abyss') {
        for (const mote of abyssMotes) {
          if (!mote.mesh.isEnabled()) continue
          mote.mesh.position.y = mote.baseY + (reduced ? 0 : Math.sin(time * 1.2 + mote.phase) * 0.3)
        }
        for (const bubble of bubbles) {
          const rise = reduced ? 0 : (time * bubble.speed) % 8
          bubble.mesh.position.y = bubble.baseY + 0.4 + rise
          bubble.mesh.position.x = bubble.baseX + Math.sin(time * 1.6 + bubble.sway) * 0.14
        }
        for (const f of fish) {
          const drift = reduced ? 0 : (time * f.speed) % 14
          f.mesh.position.z = f.baseZ - drift + 7
          f.mesh.position.y = f.baseY + (reduced ? 0 : Math.sin(time * 1.8 + f.baseZ) * 0.18)
        }
        for (const shaft of shafts) {
          const mat = shaft.mesh.material as StandardMaterial
          const beat = reduced ? 1 : 0.82 + Math.sin(time * 0.9 + shaft.phase) * 0.18
          mat.emissiveColor = Color3.FromHexString('#9FF6FF').scale(0.42 * beat * neonGain)
        }
      }

      updateCamera(t / 1000)
      scene.render()
    }

    const resize = new ResizeObserver(() => engine.resize())
    resize.observe(canvas)
    engine.runRenderLoop(() => frame(performance.now()))

    // Apply glow inclusion now that every staged mesh exists.
    for (const mesh of glowMeshes) glow.addIncludedOnlyMesh(mesh)

    const marker = { shot, variant, quality }
    void marker

    return {
      setShot(next) {
        if (shot === next) return
        shot = next
        applyShot()
        applyQuality()
      },
      setVariant(next) {
        if (variant === next) return
        variant = next
        applyVariant()
        applyShot()
      },
      setQuality(next) {
        if (quality === next) return
        quality = next
        applyQuality()
      },
      setAccent,
      orbitBy(deltaX) {
        chairYaw -= deltaX * 0.008
      },
      resetOrbit() {
        chairYaw = 0.72
      },
      reduceMotion(value) {
        reduced = value
      },
      dispose() {
        resize.disconnect()
        engine.stopRenderLoop()
        engine.dispose()
      },
    }
  } catch (error) {
    engine.dispose()
    throw error
  }
}
