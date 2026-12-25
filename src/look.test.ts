import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as build from './buildingShapes'
import * as graves from './cemeteryShapes'
import * as club from './clubShapes'
import * as items from './itemShapes'
import { fanPieces, personPieces, type Piece } from './peopleShapes'
import * as wild from './safariShapes'
import * as scenes from './sceneryShapes'

// The rules of docs/LOOK.md that a machine can check.
const root = import.meta.dirname
// A design sample on its own page, not a part of the game: main.tsx opens it only when the address asks for it.
const samples = ['games/wheelchair-race/rendering/neon/neonConceptScene.ts']
const sources = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts') && !file.includes('.test.') && !file.includes('.tmp.'))
  .map((file) => ({ file: file.replaceAll('\\', '/'), text: readFileSync(join(root, file), 'utf8') })).filter(({ file }) => !samples.includes(file))
const using = (pattern: RegExp) => sources.filter(({ text }) => pattern.test(text)).map(({ file }) => file).sort()

// Boxes left in each file. Lower a number when boxes become real shapes; never raise one or add a file.
const boxes: Record<string, number> = {
  'cemeteryDeepScenery.ts': 15,
  'cemeteryGhostParts.ts': 52,
  'cemeteryScenery.ts': 31,
  'cemeterySpiritParts.ts': 151,
  'city.ts': 38,
  'cityGround.ts': 28,
  'cityPlan.ts': 5,
  'cityScenery.ts': 20,
  'concertStage.ts': 12,
  'courtArchitecture.ts': 15,
  'courtyard.ts': 25,
  'games/sunset-catch/rendering/lagoon/lagoon.ts': 7,
  'lobby.ts': 7,
  'mooredShip.ts': 17,
  'officials.ts': 10,
  'stadiumBowl.ts': 24,
  'venue.ts': 7,
  'walkway.ts': 71,
}

const flat = (made: readonly Piece[] | Record<string, unknown>): Piece[] => Array.isArray(made) ? made : Object.values(made).flatMap((part) => typeof part === 'function' ? [...part(1), ...part(-1)] : part as Piece[])
const shapes: [string, readonly Piece[]][] = [
  ['person', personPieces({ shirt: '#5c9a92', pants: '#3c4148' })], ['fan', flat(fanPieces({ shirt: '#5c9a92' }))],
  ['bottle', items.bottle(0.07, 0.3, '#eb8533')], ['teapot', items.teapot(0.1)], ['scooter', items.scooter()], ['duck', items.lakeDuck()], ['fish', items.fish('#eb8533')], ['boulder', items.boulder(1, 1, 1, '#6d675e')],
  ['round tree', scenes.roundTree()], ['conifer', scenes.conifer()], ['slender tree', scenes.slenderTree()], ['tuft', scenes.tuft()], ['flower', scenes.flower('#e88bc4')], ['sailboat', scenes.sailboat()],
  ['window', build.sash(1, 1.2, '#2f3a44', '#a96b3f')], ['shutters', build.shutters('#f2e6cf', '#326d69', '#234d4a', 1, 1.2)], ['door', build.doorLeaf(0.9, 2.2, '#8a6b4f', '#caa06a')], ['counter', build.counter(2.4, 1.1, 0.6, '#8a5a3b', '#a9704a')],
  ['bookcase', build.bookcase(2, 2, 0.4, '#8a5a3b', '#a9704a', ['#d9efb0', '#f2a7c3'])], ['balcony', build.balcony(4, 0.9, '#cdbfa8', '#326d69')], ['column', build.column(0.15, 3, '#e6d5b2', '#326d69')], ['till', build.till('#3c4148', '#cfe2f3')], ['notice board', build.noticeBoard(1.6, 1, '#8a5a3b', '#f2e6cf', ['#d9efb0'])],
  ['grave', graves.grave('#a98246', '#b4bbb0', '#52694a', '#669892', '#cf432d', '#d3a54d', '#a9533a', '#66322a')], ['stupa', graves.stupa(3, '#a9704c', '#52694a', '#949e98', '#e0cda2', '#a9533a', '#d3a54d', '#171c22')], ['altar', graves.altar(1.4, 1, 0.9, '#86663f', '#9d784c', '#d3a54d')], ['shutters', graves.shutters('#e0cda2', '#32726a', '#26534c', 0.8, 1)], ['bronze bell', graves.bronzeBell('#a8894a', '#c9a85e')], ['peeping child', graves.peepingChild('#1a1c24', '#b7c4bf', '#b8433c', '#17222b')],
  ['buoy', scenes.buoy()], ['gull', [...scenes.flyingGull(), ...scenes.gullWings()]], ['butterfly', [...scenes.butterflyBody(), ...scenes.butterflyWings()]], ['lighthouse', scenes.lighthouseTower()],
  ['roof', scenes.hipRoof(5, 4, 1.3, '#b85c48')], ['bicycle', scenes.bicycle('#57a895')], ['orange', scenes.orangeHalf()], ['spool', scenes.spool(0.3, 0.2, '#e5bd61')],
  ['bench', club.slatBench(1.6, 0.5, '#e7b277')], ['railing', club.railing(5, '#403b42')], ['racket', club.racketOnEnd('#28424b')], ['table', club.longTable(3)], ['rod', club.waitingRod()], ['juice cup', club.juiceCup()], ['clog', club.clog('#f98974')],
  ...Object.entries(wild.floraPieces).map(([name, make]): [string, readonly Piece[]] => [`safari ${name}`, make()]), ['lookout', wild.lookout()], ['safari gate', wild.safariGate()], ['ticket booth', wild.ticketBooth()], ['wheel', wild.wheelPieces(0.46)],
]

describe('the look (docs/LOOK.md)', () => {
  it('adds no boxes where a real shape belongs', () => {
    for (const { file, text } of sources) {
      const count = text.match(/\b(?:block|box|vBox|soft|cube|slab)\(/g)?.length ?? 0
      if (count > 4) expect(count, `${file}: use itemShapes, sceneryShapes or peopleShapes instead of more boxes`).toBeLessThanOrEqual(boxes[file] ?? 4)
    }
  })

  it('draws no squares on the flat canvases: a rectangle is only ever a wash from edge to edge', () => {
    const squares = sources.filter(({ file }) => /sunset-catch\/rendering\/.*\.hot\.ts$/.test(file)).flatMap(({ file, text }) => [...text.matchAll(/\.(?:fillRect|strokeRect)\(([^,]+),/g)].filter(([, x]) => !/^(?:0|2|2 \* unit|lockedLeft \? 0 : 320)$/.test(x)).map(([call]) => `${file} ${call}`))
    expect(squares, 'use oval, pill, mark or glint of softPen.hot.ts').toEqual([])
  })

  it('draws icons and pictures with curves, never as pixels', () => {
    const drawn = readdirSync(new URL('.', import.meta.url), { recursive: true, encoding: 'utf8' }).filter((file) => /\.(?:svg|css|tsx)$/.test(file))
    const hard = drawn.filter((file) => /crispEdges|image-rendering:\s*(?:pixelated|crisp-edges)/.test(readFileSync(new URL(file, import.meta.url), 'utf8')))
    expect(hard).toEqual([])
    expect(using(/imageSmoothingEnabled = false/)).toEqual([])
  })

  it('takes the one light: no other lit shaders, no raw Babylon boxes', () => {
    expect(using(/new ShaderMaterial\(/)).toEqual(['court.ts', 'games/sunset-catch/rendering/lagoon/lagoon.ts', 'safariStage.ts', 'seeThrough.ts', 'shuttleFire.ts'])
    expect(using(/\bCreateBox\(/)).toEqual(['games/wheelchair-race/rendering/racers/raceModels.ts'])
    for (const file of ['court.ts', 'lobby.ts', 'characterPreview.ts']) expect(sources.find((source) => source.file === file)!.text).toContain('flatWorld()')
  })

  it('loads smooth models: new ones come from a soft folder', () => {
    const old = sources.flatMap(({ file, text }) => [...text.matchAll(/new URL\('([^']+\.glb(?:\.gz)?)'/g)].filter(([, url]) => !/\/(?:soft|flat)\//.test(url)).map(([, url]) => `${file} ${url.split('/assets/')[1]}`)).sort()
    expect(old).toEqual([])
  })

  it.each(shapes)('%s is a clean solid', (_, pieces) => {
    expect(pieces.length).toBeGreaterThan(0)
    for (const { hex, shape: { positions, normals, indices } } of pieces) {
      expect(hex).toMatch(/^#[0-9a-f]{6}$/i)
      expect(normals.length).toBe(positions.length)
      expect([...positions, ...normals].every(Number.isFinite)).toBe(true)
      expect(Math.max(...indices)).toBeLessThan(positions.length / 3)
      // Faces wind clockwise as seen from outside, so they agree with their normals.
      let agree = 0, faces = 0
      for (let i = 0; i < indices.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => indices[i + k] * 3), u = [0, 1, 2].map((k) => positions[b + k] - positions[a + k]), v = [0, 1, 2].map((k) => positions[c + k] - positions[a + k])
        const face = [u[2] * v[1] - u[1] * v[2], u[0] * v[2] - u[2] * v[0], u[1] * v[0] - u[0] * v[1]]
        if (Math.hypot(...face) < 1e-12) continue
        const along = face.reduce((sum, x, k) => sum + x * (normals[a + k] + normals[b + k] + normals[c + k]), 0) / Math.hypot(...face)
        // The narrow rim of a sheet borrows the normals of its faces.
        if (Math.abs(along) < 1.2) continue
        faces++
        if (along > 0) agree++
      }
      // A piece wound the wrong way scores near 0; pointed sheet ends cost a few faces.
      expect(agree / faces).toBeGreaterThan(0.9)
    }
  })
})
