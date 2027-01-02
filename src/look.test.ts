import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as build from './buildingShapes'
import * as graves from './games/cemetery/rendering/cemeteryShapes'
import * as club from './clubShapes'
import * as door from './doorShapes'
import * as gate from './gateShapes'
import { copyFor } from './i18n'
import * as items from './itemShapes'
import * as over from './otherShapes'
import { walls } from './otherSide'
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

// Counts the calls that make a box, also through a helper of the file that only wraps one.
const boxCalls = (text: string) => {
  const names = new Set(['block', 'box', 'vBox', 'soft', 'cube', 'slab', 'meshBlock'])
  const calls = () => new RegExp(`(?<!function )\\b(?:${[...names].join('|')})\\(`, 'g')
  for (let round = 0; round < 2; round++) for (const { 1: arrow, 2: named, index, 0: head } of text.matchAll(/const (\w+) = \([^\n]*?\)(?:: [\w<>[\]]+)? => ?|function (\w+)\([^)]*\)[^{\n]*/g)) {
    const from = index + head.length, open = text[from] === '{'
    let end = open ? from : text.indexOf('\n', text.indexOf('\n', from) + 1)
    if (open) for (let depth = 0; end < text.length; end++) if (text[end] === '{') depth++; else if (text[end] === '}' && !--depth) break
    if (end - from < 900 && calls().test(text.slice(from, end))) names.add(arrow ?? named)
  }
  return text.match(calls())?.length ?? 0
}

// People are joined blocks by the owner's choice (docs/LOOK.md, "People"): their worn blocks are the real shape, not boxes left over.
const people = ['blockShapes.ts', 'squareShapes.ts', 'peopleShapes.ts', 'playerShapes.ts', 'harryModel.ts', 'games/wheelchair-race/rendering/racers/raceRacerArt.ts']
// Boxes left in each file. Lower a number when boxes become real shapes; never raise one or add a file.
const boxes: Record<string, number> = {
  'games/cemetery/rendering/cemeteryDeepScenery.ts': 15,
  'games/cemetery/rendering/cemeteryGhostParts.ts': 53,
  'games/cemetery/rendering/cemeteryScenery.ts': 40,
  'games/cemetery/rendering/cemeterySpiritParts.ts': 151,
  'city.ts': 50,
  'cityGround.ts': 36,
  'cityPlan.ts': 5,
  'cityScenery.ts': 20,
  'games/tuan-tour/rendering/stage.ts': 7,
  'fishingWharf.ts': 5,
  'games/badminton/rendering/court/courtArchitecture.ts': 8,
  'games/badminton/rendering/court/venue.ts': 27,
  'walkway.ts': 49,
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
  ...door.doorModelNames.map((name): [string, readonly Piece[]] => [`door ${name}`, Object.values(door.doorShapes[name]).flat()]), ['flower pot', door.pot()], ['heart', door.heart('#ff6b4a')], ['gate deck', [...gate.plankDeck(3, 6), ...gate.ropeRail(6), ...gate.oldLamp(), ...gate.gateFeet()]], ['book shelf', gate.bookShelf()],
  ['dead tree', over.deadTree(1)], ['garden wall', over.gardenWall(6)], ['house wall', over.wall(walls[0])], ['house wall across', over.wall(walls.find(({ along }) => along === 'z')!)], ['open ground', over.ground('#4d5a4c', -20, 20, -30, 10)], ['bed', over.bed()], ['level table', over.mapTable()], ['porch frame', over.porchFrame(14, 4)], ['chimney', over.chimney(4)], ['chandelier', over.chandelier(1.2, 2)], ['place lamp', [...over.placeLamp(), ...over.placeFlame()]], ['long table', over.longTable(4.8, 1.5)], ['wardrobe', over.wardrobe(2, 2.6, 0.8)], ['wild hedge', over.wildHedge(4)], ['flower bed', over.flowerBed(4)], ['bulb', over.bulb()], ['weed', over.tuft(1)],
  ...Object.entries(wild.floraPieces).map(([name, make]): [string, readonly Piece[]] => [`safari ${name}`, make()]), ['lookout', wild.lookout()], ['safari gate', wild.safariGate()], ['ticket booth', wild.ticketBooth()], ['wheel', wild.wheelPieces(0.46)],
]

describe('the look (docs/LOOK.md)', () => {
  it('adds no boxes where a real shape belongs', () => {
    for (const { file, text } of sources) {
      if (people.includes(file)) continue
      const count = boxCalls(text)
      if (process.env.BOXES) { if (count > 4) process.stderr.write(`${file} ${count}\n`) } else if (count > 4) expect(count, `${file}: use itemShapes, sceneryShapes or peopleShapes instead of more boxes`).toBeLessThanOrEqual(boxes[file] ?? 4)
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

  it('draws the icons of the city, court and menu HUD, never as font characters', () => {
    const hud = ['App.tsx', 'cityUi.tsx', 'SafariOverlay.tsx', 'MenuSheet.tsx', 'MusicControls.tsx', 'ParkSession.tsx', 'games/badminton/ui/BadmintonHud.tsx', 'games/badminton/ui/BadmintonResult.tsx', 'games/badminton/ui/CourtPane.tsx']
    const typed = hud.flatMap((file) => readFileSync(join(root, file), 'utf8').split('\n').filter((line) => !/^\s*(?:\/\/|\*|\{?\/\*)/.test(line))
      .flatMap((line) => [...line.matchAll(/[\u2039\u203a\u2190-\u21ff\u25a0-\u27bf\u2b00-\u2bff\u{1f300}-\u{1faff}]/gu)].map(([glyph]) => `${file} ${glyph}`)))
    expect(typed, 'draw it in icons.tsx').toEqual([])
    const words = Object.values(copyFor).flatMap(({ cue, pvp }) => [...Object.values(cue), ...Object.values(pvp)]).map((text) => typeof text === 'function' ? String((text as (word: string) => string)('left')) : text)
    expect(words.filter((text) => typeof text === 'string' && /[\u2190-\u21ff\u25a0-\u27bf\u2b00-\u2bff]/.test(text)), 'the HUD draws the arrow or tick beside the words').toEqual([])
  })

  it('takes the one light: no other lit shaders, no raw Babylon boxes', () => {
    expect(using(/new ShaderMaterial\(/)).toEqual(['games/badminton/app/badmintonRuntime.ts', 'games/badminton/rendering/shuttle/shuttleFire.ts', 'games/sunset-catch/rendering/lagoon/lagoon.ts', 'safariStage.ts', 'seeThrough.ts'])
    expect(using(/\bCreateBox\(/)).toEqual(['games/wheelchair-race/rendering/racers/raceModels.ts'])
    for (const file of ['court.ts', 'lobby.ts', 'characterPreview.ts', 'rowStage.ts']) expect(sources.find((source) => source.file === file)!.text).toContain('flatWorld()')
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
