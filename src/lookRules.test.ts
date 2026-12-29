import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'

// The rules of docs/LOOK.md for models (section 5) and for screens (section 8) that a machine can check.
// Every message says what to do. The counts below are what is left of the old style: lower them, never raise them, never add a file.
const root = import.meta.dirname
const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).map((file) => file.replaceAll('\\', '/')).sort()
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const notTests = (end: string) => files.filter((file) => file.endsWith(end) && !file.includes('.test.') && !file.includes('/neon/'))
const spoken = (text: string) => text.split('\n').filter((line) => !/^\s*(?:\/\/|\*|\{?\/\*)/.test(line)).join('\n')
/** Compares what each file has with what it may still have. */
const within = (found: Record<string, number>, left: Record<string, number>, advice: string) => {
  expect(Object.entries(found).filter(([file, count]) => count > (left[file] ?? 0)).map(([file, count]) => `${file}: ${count}, at most ${left[file] ?? 0}`), advice).toEqual([])
}
const counts = (names: string[], pattern: RegExp) => Object.fromEntries(names.map((file) => [file, spoken(read(file)).match(pattern)?.length ?? 0]))

// Which rules a model follows. A new file fails until it stands in one of the three lists.
const characters = [
  ...['block-bruno', 'block-kiki', 'block-orson', 'block-zinnia', 'bruno-arm', 'bruno-arm-r', 'bruno-head', 'bruno-leg', 'bruno-torso', 'kiki-arm', 'kiki-head', 'kiki-leg', 'kiki-torso'].map((name) => `court/people/soft/${name}.glb`),
  ...['bong', 'chui', 'chuong', 'den', 'dinh', 'do', 'domdom', 'em', 'giay', 'gieng', 'luoi', 'nhai', 'nhang', 'non', 'phong', 'ruoc', 'thay', 'trang'].map((name) => `cemetery/soft/${name}.glb`),
  'door/soft/zombie.glb', 'door/soft/zombie-toc.glb',
  'club/soft/ninja-lead.glb', 'concert/soft/singer.glb', 'court/people/tun.glb', 'festival/soft/anglers.glb', 'festival/soft/grill.glb', 'race/soft/kart-racers.glb',
]
const animals = [
  ...['baotuyet', 'canhcut', 'casau', 'cay', 'chuottui', 'cong', 'cuu', 'dadieu', 'denui', 'gaudo', 'gaunau', 'gautrang', 'gautruc', 'haicau', 'hama', 'heovoi', 'ho', 'honghac', 'hotrang', 'huou', 'khi', 'lacda', 'nai', 'okapi', 'rongdat', 'ruabien', 'ruadat', 'saola', 'sutu', 'tegiac', 'tete', 'trau', 'vang', 'voi', 'vooc'].map((name) => `safari/soft/${name}.glb`),
  'club/soft/duck.glb', 'club/soft/vietnamese-dog.glb', 'ring-flight/soft/bird.glb', 'fishing/soft/lagoon.glb.gz', 'fishing/soft/voyage.glb.gz',
]
const things = [
  ...['armchair', 'ball', 'balloon', 'barbell', 'cabinet', 'cannon', 'chair', 'chicken', 'crown', 'dartwheel', 'finery', 'hoop', 'jumpcloth', 'lock', 'card', 'deflector', 'crystal', 'wand', 'quoit', 'rabbit', 'dove', 'mirror', 'motorbike', 'pie', 'pillow', 'plate', 'plunger', 'seaband', 'pole', 'raven', 'rollball', 'rose', 'scarf', 'seesaw', 'shoe', 'spinner', 'stick', 'tophat', 'torch', 'trapeze', 'unicycle'].map((name) => `circus/soft/${name}.glb`),
  ...['bike-rack', 'club-planter', 'juice-stand', 'singles-gate', 'string-counter', 'string-machine', 'sunset-sailboat', 'wooden-court-ship', 'zinnia-sling'].map((name) => `club/soft/${name}.glb`),
  ...['amber-shuttle', 'gear-post', 'shuttle', 'spectator-seat', 'stadium-floodlight', 'zinnia-racket'].map((name) => `court/soft/${name}.glb`),
  ...['buggy', 'goods', 'jeep', 'volt'].map((name) => `safari/soft/${name}.glb`),
  ...['chomChom', 'chuoi', 'duaHau', 'gate', 'ot', 'sauRieng', 'sen'].map((name) => `door/soft/${name}.glb`),
  ...['banner-pink', 'banner-yellow', 'phone'].map((name) => `concert/soft/${name}.glb`),
  'concert/soft/stage.glb', 'court/people/soft/bruno-racket.glb', 'court/people/soft/kiki-racket.glb', 'festival/soft/crane.glb', 'fishing/soft/gear.glb.gz', 'race/soft/kart-items.glb', 'ring-flight/soft/ring.glb',
]
// The share of sharp creases, in percent. Stacked blocks have 25 to 40, a smooth model under 3.
const smooth = 3
const creased: Record<string, number> = {
  'club/soft/juice-stand.glb': 7, 'concert/soft/stage.glb': 13, 'court/people/soft/bruno-racket.glb': 7, 'court/people/soft/kiki-racket.glb': 6, 'court/people/tun.glb': 5,
  'court/soft/gear-post.glb': 7, 'court/soft/spectator-seat.glb': 16, 'court/soft/zinnia-racket.glb': 7,
}

type Accessor = { bufferView: number, byteOffset?: number, componentType: number, count: number, type: 'SCALAR' | 'VEC3' }
type Model = { accessors: Accessor[], bufferViews: { byteOffset?: number, byteStride?: number }[], meshes?: { primitives: { attributes: Record<string, number>, indices?: number }[] }[] }
const kinds: Record<number, ['getInt8' | 'getUint8' | 'getInt16' | 'getUint16' | 'getUint32' | 'getFloat32', number]> = { 5120: ['getInt8', 1], 5121: ['getUint8', 1], 5122: ['getInt16', 2], 5123: ['getUint16', 2], 5125: ['getUint32', 4], 5126: ['getFloat32', 4] }

/** How many percent of a model's inner edges are hard: its two faces meet there with normals more than 25 degrees apart. */
function creases(file: string) {
  const packed = readFileSync(join(root, 'assets', file)), bytes = packed[0] === 0x1f ? gunzipSync(packed) : packed, length = bytes.readUInt32LE(12)
  const model = JSON.parse(bytes.toString('utf8', 20, 20 + length)) as Model, data = new DataView(bytes.buffer, bytes.byteOffset + 28 + length)
  const numbers = (index: number) => {
    const { bufferView, byteOffset = 0, componentType, count, type } = model.accessors[index], view = model.bufferViews[bufferView], [get, size] = kinds[componentType], wide = type === 'VEC3' ? 3 : 1
    const from = (view.byteOffset ?? 0) + byteOffset, stride = view.byteStride ?? size * wide, out = new Float64Array(count * wide)
    for (let i = 0; i < count; i++) for (let k = 0; k < wide; k++) out[i * wide + k] = data[get](from + i * stride + k * size, true)
    return out
  }
  let hard = 0, edges = 0
  for (const { attributes, indices } of model.meshes?.flatMap(({ primitives }) => primitives) ?? []) {
    if (attributes.NORMAL === undefined || indices === undefined) continue
    const at = numbers(attributes.POSITION), normal = numbers(attributes.NORMAL), corners = numbers(indices), spots = new Map<string, number>(), seen = new Map<number, [number, number]>(), many = at.length / 3
    const spot = Array.from({ length: many }, (_, i) => { const key = `${at[i * 3].toFixed(4)},${at[i * 3 + 1].toFixed(4)},${at[i * 3 + 2].toFixed(4)}`, known = spots.get(key) ?? i; spots.set(key, known); return known })
    const together = (a: number, b: number) => {
      let dot = 0, one = 0, two = 0
      for (let k = 0; k < 3; k++) { const u = normal[a * 3 + k], v = normal[b * 3 + k]; dot += u * v; one += u * u; two += v * v }
      return dot / Math.sqrt(one * two)
    }
    for (let i = 0; i < corners.length; i += 3) for (let k = 0; k < 3; k++) {
      let a = corners[i + k], b = corners[i + (k + 1) % 3]
      if (spot[a] === spot[b]) continue
      if (spot[a] > spot[b]) [a, b] = [b, a]
      const edge = spot[a] * many + spot[b], other = seen.get(edge)
      if (!other) { seen.set(edge, [a, b]); continue }
      edges++
      if (Math.min(together(other[0], a), together(other[1], b)) < Math.cos(25 * Math.PI / 180)) hard++
    }
  }
  return hard / Math.max(1, edges) * 100
}

describe('models follow the look (docs/LOOK.md, sections 3 and 5)', () => {
  it('knows for every model whether it is a character, an animal or a thing', () => {
    const loaded = files.filter((file) => /^assets\/.*\/soft\/.*\.glb(?:\.gz)?$/.test(file) || file === 'assets/court/people/tun.glb').map((file) => file.slice('assets/'.length))
    const listed = [...characters, ...animals, ...things]
    expect(loaded.filter((file) => !listed.includes(file)), 'new model: put it in characters (joined square blocks with smooth edges), animals or things (their real smooth shape)').toEqual([])
    expect(listed.filter((file) => !loaded.includes(file)), 'this model is gone: take it off the list').toEqual([])
    expect(new Set(listed).size).toBe(listed.length)
  })

  it.each([...characters, ...animals, ...things])('%s has smooth edges', (file) => {
    expect(creases(file), 'sharp creases: round the edges in scripts/soft (even.mjs for characters), do not stack boxes').toBeLessThanOrEqual(creased[file] ?? smooth)
  })

  it('tells stacked blocks from a smooth model', () => {
    expect(creases('court/people/block-kiki.glb')).toBeGreaterThan(20)
  })
})

describe('screens follow the look (docs/LOOK.md, section 8)', () => {
  it('puts no new frames round things', () => {
    const found = counts(notTests('.css'), /\bborder(?:-(?:top|left|right|bottom))?:\s*[0-9.]*[1-9][0-9.]*(?:px)? (?:solid|dashed|double|dotted)/g)
    within(found, { 'arcadeHub.css': 3, 'characterStudio.css': 7, 'games/sunset-catch/ui/fishing.css': 64, 'hud.css': 7, 'style.css': 156 }, 'no boxes or borders; lay it straight on the scene and use the styles of hud.css')
  })

  it('opens every popup through the one frameless Sheet', () => {
    within(counts(notTests('.tsx'), /<dialog\b/g), { 'CharacterStudio.tsx': 1, 'games/sunset-catch/ui/EndlessSheets.tsx': 1, 'games/sunset-catch/ui/RodSheet.tsx': 1, 'Sheet.tsx': 1 }, 'use Sheet from Sheet.tsx')
  })

  it('draws its icons, never types them', () => {
    const found = counts(notTests('.tsx'), /[\u2039\u203a\u2190-\u21ff\u25a0-\u27bf\u2b00-\u2bff\u{1f300}-\u{1faff}]/gu)
    within(found, { 'ArcadeHub.tsx': 1, 'games/sunset-catch/ui/EndlessSheets.tsx': 2, 'games/sunset-catch/ui/FishingCommandDock.tsx': 4, 'games/sunset-catch/ui/FishingHud.tsx': 12, 'games/sunset-catch/ui/FishingJournal.tsx': 7, 'games/sunset-catch/ui/FishingMenu.tsx': 21, 'games/sunset-catch/ui/FishingResultCards.tsx': 9, 'games/sunset-catch/ui/FishingViews.tsx': 1, 'games/sunset-catch/ui/RodSheet.tsx': 8, 'games/sunset-catch/ui/SunsetCatch.tsx': 38, 'games/wheelchair-race/ui/RaceHud.tsx': 1 }, 'draw it as curves in icons.tsx or actionIcons.tsx')
  })

  it('takes its words from i18n, in both languages', () => {
    const found = counts(notTests('.tsx'), /(?<!=)>\s*[A-ZÀ-Ỹ][A-Za-zÀ-ỹ]{2,}[^<>{}=;]*<\/|\b(?:aria-label|title|placeholder|alt)="[A-ZÀ-Ỹ][^"]*"/g)
    within(found, { 'games/sunset-catch/app/fishingMain.tsx': 1, 'games/sunset-catch/ui/FishingCommandDock.tsx': 1, 'games/sunset-catch/ui/FishingHud.tsx': 3, 'games/sunset-catch/ui/FishingJournal.tsx': 3, 'games/sunset-catch/ui/FishingMenu.tsx': 2, 'games/sunset-catch/ui/FishingResultCards.tsx': 1, 'games/sunset-catch/ui/SunsetCatch.tsx': 2 }, 'put the words in i18n.ts and i18n.vi.ts')
  })

  it('gives nothing new the old city name', () => {
    within(counts([...notTests('.ts'), ...notTests('.tsx')], /bình minh/gi), { 'city.ts': 1, 'i18n.ts': 26, 'i18n.vi.ts': 32 }, 'the owner is taking this name out of the game; use a plain name')
  })
})
