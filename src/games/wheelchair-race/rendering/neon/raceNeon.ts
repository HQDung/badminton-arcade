export const neonRaceViewLayer = 0x20000000

// Wheelchair Race — Neon Circuit: palette, glow strengths and the
// low/medium/high neon feature table. Pure data and math, no Babylon or DOM
// imports, so the concept viewer, the race and the tests all read one source.
import type { CupRaceVariant } from '../../modes/raceModes'

export type NeonColor = { id: string; name: string; hex: string; role: string }

// The six colours of the concept palette (phase 0 brief, section 1).
export const NEON_PALETTE: readonly NeonColor[] = [
  { id: 'cyan', name: 'Electric Cyan', hex: '#00E5FF', role: 'Player chair, softer road edge' },
  { id: 'orange', name: 'Plasma Orange', hex: '#FF7200', role: 'Rivals, sharp turn arrows' },
  { id: 'violet', name: 'Cyber Violet', hex: '#A855F7', role: 'Special energy' },
  { id: 'gold', name: 'Solar Gold', hex: '#FFD54A', role: 'Coins and rewards' },
  { id: 'red', name: 'Danger Red', hex: '#FF304F', role: 'Hazards and warnings' },
  { id: 'carbon', name: 'Carbon Black', hex: '#080D17', role: 'Frame and road surface' },
]

// Rival neons (brief, section 3): rivals use orange, violet, green or pink so
// they never share the player's Electric Cyan; each rival gets its own tone.
export const RIVAL_NEON: readonly string[] = ['#FFB21A', '#B04DFF', '#3BE38A', '#FF5CCF', '#FF7200']

export function rivalNeon(racerIndex: number): string {
  if (!(racerIndex >= 1)) return RIVAL_NEON[0]
  return RIVAL_NEON[Math.min(RIVAL_NEON.length - 1, Math.floor(racerIndex) - 1)]
}

export const NEON = {
  cyan: '#00E5FF',
  orange: '#FF7200',
  violet: '#A855F7',
  gold: '#FFD54A',
  red: '#FF304F',
  carbon: '#080D17',
  titanium: '#9BA3B0',
  graphite: '#1A2334',
} as const

// Drift charge tiers, blue → orange → pink violet, matching the three current
// charge levels (phase 0 brief, section 4).
export const DRIFT_TIERS: readonly string[] = ['#42B8FF', '#FF7200', '#FF5CCF']

export function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '')
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value
  const num = Number.parseInt(full, 16)
  if (!Number.isFinite(num) || full.length !== 6) return [0, 0, 0]
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

export function rgbToHex(r: number, g: number, b: number): string {
  const part = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase()
}

// A racer's neon accent follows the outfit colour the player picked: lift the
// jersey into a luminous range so muted or dark cloth still reads as a light.
export function neonAccent(hex: string): string {
  const [r0, g0, b0] = hexToRgb(hex)
  const r = r0 / 255
  const g = g0 / 255
  const b = b0 / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h = (h * 60 + 360) % 360
  }
  // Bright, saturated, same hue: the glow keeps the picked colour's identity.
  // Near-neutral cloth (Stone, black, ivory) stays neutral and simply brightens
  // to a silver light instead of picking up a colour it never had.
  if (s < 0.2) return hslToHex(h, s, 0.74)
  const sat = Math.max(s, 0.78)
  const lum = Math.max(0.58, Math.min(0.68, l))
  return hslToHex(h, sat, lum)
}

function hslToHex(hDeg: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const hp = (((hDeg % 360) + 360) % 360) / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  const m = l - c / 2
  const seg = Math.floor(hp)
  const [r, g, b] =
    seg === 0 ? [c, x, 0]
      : seg === 1 ? [x, c, 0]
        : seg === 2 ? [0, c, x]
          : seg === 3 ? [0, x, c]
            : seg === 4 ? [x, 0, c]
              : [c, 0, x]
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255)
}

// The player's chair is cyan until they pick a custom outfit colour; after
// that the wheels, frame pinstripe, tail light and trail follow that colour.
export function playerNeonColor(jersey: string, customOutfit: boolean): string {
  return customOutfit ? neonAccent(jersey) : NEON.cyan
}

export type NeonQuality = 'low' | 'medium' | 'high'
export type NeonFx = {
  /** Energy rim, hub and inner disc on the wheels (all tiers). */
  wheelNeon: boolean
  /** Two boost trails behind the rear wheels (all tiers, independent of bloom). */
  boostTrails: boolean
  /** Glow decals under the wheels (all tiers). */
  roadBounce: boolean
  /** Normal-speed wheel trails. */
  cruiseTrails: boolean
  /** Selective bloom around neon sources. */
  bloom: boolean
  /** Moving rail arrows and pulse. */
  railMotion: boolean
  /** Start gate and sign holograms. */
  hologram: boolean
  /** Ambient floating energy motes. */
  ambientParticles: boolean
}

// The phase 0 table (brief, section 7) mapped onto the frame-time governor:
// level 0 = High, level 1 = Medium, level 2 and 3 = Low. Trails, wheel neon
// and road bounce never drop with bloom, so a slow phone still shows the race.
export function neonQualityForGovernor(level: number): NeonQuality {
  if (!(level >= 1)) return 'high'
  return level < 2 ? 'medium' : 'low'
}

export function neonFx(quality: NeonQuality): NeonFx {
  const bloom = quality !== 'low'
  return {
    wheelNeon: true,
    boostTrails: true,
    roadBounce: true,
    cruiseTrails: bloom,
    bloom,
    railMotion: bloom,
    hologram: quality === 'high',
    ambientParticles: quality === 'high',
  }
}

export type NeonAtmosphere = {
  skyTop: string
  skyMid: string
  skyBottom: string
  fog: string
  ambient: string
  ambientIntensity: number
  citySunGain: number
  seaTint: string
  roadTint: string
  /** Selective bloom layer intensity. */
  glow: number
  /** Emissive multiplier for neon meshes, so bright variants keep their edge. */
  neonGain: number
  /** Faint background silhouettes (city towers). */
  skyline: boolean
}

// One shared neon material set across the three Festival Cup variants; only
// the atmosphere and the emissive gain change. Lantern Night is the master.
export const NEON_ATMOSPHERES: Record<CupRaceVariant, NeonAtmosphere> = {
  lanternNight: {
    skyTop: '#020409', skyMid: '#040810', skyBottom: '#050A13',
    fog: '#070D18', ambient: '#435C85', ambientIntensity: 0.28,
    citySunGain: 0.14, seaTint: '#16364F', roadTint: '#1B2330',
    glow: 0.44, neonGain: 1.0, skyline: true,
  },
  dawn: {
    skyTop: '#2A1B3D', skyMid: '#8E4A55', skyBottom: '#F2B06A',
    fog: '#6E3A4E', ambient: '#FFD3A8', ambientIntensity: 0.78,
    citySunGain: 0.76, seaTint: '#5B4D60', roadTint: '#323A4A',
    glow: 0.30, neonGain: 1.16, skyline: true,
  },
  seaBreeze: {
    skyTop: '#0C4A73', skyMid: '#2C93C4', skyBottom: '#C8F0FF',
    fog: '#1E6F95', ambient: '#CFF3FF', ambientIntensity: 0.92,
    citySunGain: 1, seaTint: '#326A8A', roadTint: '#3C4858',
    glow: 0.20, neonGain: 1.26, skyline: true,
  },
}

export const NEON_VARIANTS: readonly CupRaceVariant[] = ['lanternNight', 'dawn', 'seaBreeze']

// Underwater (Abyss Circuit) tint shared by the three variants: the deep
// keeps its own light so the seabed run reads as a different place.
export const ABYSS = {
  skyTop: '#04202E', skyMid: '#0A4257', skyBottom: '#115E70',
  fog: '#0A3D50', ambient: '#6FE3F2', ambientIntensity: 0.8,
  glow: 0.78, neonGain: 1.08,
} as const

// --- Sky dome ---------------------------------------------------------------
// The circuit's sky dome is a sphere around the camera: the canvas' top half is
// the ground hemisphere, its centre line the horizon and its bottom the zenith
// (Babylon maps sphere +Y to v = 0). One painter keeps the three variants'
// skies consistent between the concept viewer and the race circuit.
export const NEON_SKY_HORIZON = 0.5
export const NEON_SKY_WIDTH = 1024

export type SkyGradient = { addColorStop(offset: number, color: string): void }
export type SkyCanvas = {
  fillStyle: string | SkyGradient
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): SkyGradient
  fillRect(x: number, y: number, width: number, height: number): void
  beginPath(): void
  ellipse(x: number, y: number, rx: number, ry: number, rotation: number, start: number, end: number): void
  fill(): void
}

function skySeeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function paintNeonSkyDome(ctx: SkyCanvas, width: number, height: number, variant: CupRaceVariant): void {
  const atm = NEON_ATMOSPHERES[variant] ?? NEON_ATMOSPHERES.lanternNight
  const horizon = Math.round(height * NEON_SKY_HORIZON)
  // Ground hemisphere: the variant's fog keeps the horizon seamless.
  const ground = ctx.createLinearGradient(0, 0, 0, horizon)
  ground.addColorStop(0, atm.fog)
  ground.addColorStop(0.84, atm.fog)
  ground.addColorStop(1, atm.skyBottom)
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, width, horizon)
  const sky = ctx.createLinearGradient(0, horizon, 0, height)
  sky.addColorStop(0, atm.skyBottom)
  sky.addColorStop(0.45, atm.skyMid)
  sky.addColorStop(1, atm.skyTop)
  ctx.fillStyle = sky
  ctx.fillRect(0, horizon, width, height - horizon)
  const span = height - horizon
  const rand = skySeeded(variant === 'lanternNight' ? 73 : variant === 'dawn' ? 11 : 41)
  if (variant === 'lanternNight') {
    for (let i = 0; i < 150; i++) {
      const size = 1.2 + rand() * 1.2
      const x = rand() * width
      const y = horizon + rand() * span * 0.8
      const a = 0.25 + rand() * 0.65
      ctx.fillStyle = `rgba(210, 240, 255, ${a.toFixed(2)})`
      ctx.fillRect(x, y, size, size)
      // Wrap stars crossing the u=0/u=1 meridian so no vertical seam appears on the sphere.
      if (x + size > width) ctx.fillRect(x - width, y, size, size)
    }
    // Far silhouettes sit in the sky texture, so detail costs no scene draw calls.
    for (let i = 0; i < 28; i++) {
      const x = ((i + rand() * 0.36) / 28) * width
      const w = width * (0.012 + rand() * 0.02)
      const h = span * (0.22 + rand() * 0.68)
      const base = horizon + span * 0.03
      const facade = ctx.createLinearGradient(0, base, 0, base + h)
      facade.addColorStop(0, atm.skyBottom)
      facade.addColorStop(0.28, '#070C16')
      facade.addColorStop(1, i % 3 ? '#070C16' : '#0A1423')
      ctx.fillStyle = facade
      ctx.fillRect(x, base, w, h)

      const lineY = base + h * 0.16
      const lineH = h * (0.5 + rand() * 0.24)
      const light = i % 4 === 1 ? '255,142,46' : '45,201,240'
      const seam = ctx.createLinearGradient(0, lineY, 0, lineY + lineH)
      seam.addColorStop(0, `rgba(${light},0)`)
      seam.addColorStop(0.26, `rgba(${light},0.45)`)
      seam.addColorStop(0.88, `rgba(${light},0.48)`)
      seam.addColorStop(1, `rgba(${light},0)`)
      ctx.fillStyle = seam
      ctx.fillRect(x + w * 0.13, lineY, 1.4, lineH)
      for (let j = 0; j < 7; j++) {
        const wx = x + w * (0.32 + rand() * 0.55)
        const wy = base + h * (0.12 + rand() * 0.8)
        const glow = ctx.createLinearGradient(wx - 3, wy, wx + 3, wy)
        glow.addColorStop(0, 'rgba(125,157,191,0)')
        glow.addColorStop(0.5, 'rgba(125,157,191,0.28)')
        glow.addColorStop(1, 'rgba(125,157,191,0)')
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.ellipse(wx, wy, 3, 2.5, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else {
    const low = horizon + Math.round(span * 0.08)
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = variant === 'dawn'
        ? `rgba(255, 196, 150, ${(0.05 + rand() * 0.07).toFixed(2)})`
        : `rgba(255, 255, 255, ${(0.08 + rand() * 0.1).toFixed(2)})`
      const y = low + rand() * span * 0.62
      ctx.beginPath()
      ctx.ellipse(rand() * width, y, width * (0.024 + rand() * 0.046), 1 + rand() * 2.2, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    const band = Math.round(span * 0.34)
    const glow = ctx.createLinearGradient(0, horizon, 0, horizon + band)
    glow.addColorStop(0, 'rgba(255, 240, 210, 0)')
    glow.addColorStop(0.15, variant === 'dawn' ? 'rgba(255, 200, 130, 0.34)' : 'rgba(225, 250, 255, 0.28)')
    glow.addColorStop(1, 'rgba(255, 240, 210, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, horizon, width, band)
  }
}
