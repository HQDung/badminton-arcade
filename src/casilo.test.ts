import { existsSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { buildCasiloFallback } from './casiloFallback'
import { CasiloLeds } from './casiloLeds'
import { casiloLedLevel, stepCasiloLeds } from './casiloLeds.hot'
import {
  casiloBuildingTopY, casiloCameraCeiling, casiloCentre, casiloDirectory, casiloFloor, casiloFloorFocusY,
  casiloFloors, casiloGame, casiloGameIds, casiloGames, casiloGamesOnFloor, casiloLedHex, casiloLedMode, casiloLedNames,
  casiloModelIds, casiloRectContains,
  casiloPlayableGames, casiloRoofY, casiloRoom, casiloRoomAt, casiloRooms, casiloShell, casiloSite, casiloSize, casiloStationWorld,
  casiloStop, casiloWorldPoint, type CasiloGameId, type CasiloModelId, type CasiloRect,
} from './casiloLayout'
import { casiloModelGlb, casiloModelUrls } from './casiloModels'
import {
  casiloFloorsCovered, casiloViewAllModelsCovered, casiloViewCamera, casiloViewCameraY, casiloViewClipping,
  casiloViewFloor, casiloViewIds, casiloViewModels,
} from './casiloView'

const assets = fileURLToPath(new URL('./assets/casilo/', import.meta.url))
const readSpec = (id: CasiloModelId) => JSON.parse(readFileSync(`${assets}${id}.json`, 'utf8'))

const overlaps = (a: CasiloRect, b: CasiloRect) =>
  a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0

describe('Casilô floor plan', () => {
  it('has a lobby and three upper floors in the 28 × 14 m shell', () => {
    expect(casiloFloors.map((floor) => floor.id)).toEqual([0, 1, 2, 3])
    expect(casiloFloors.map((floor) => floor.model)).toEqual(['lobby', 'floor-1', 'floor-2', 'floor-3'])
    expect(casiloSize).toEqual({ width: 28, depth: 14 })
    expect(casiloShell).toMatchObject({ width: 28, depth: 14, levels: 4 })
    for (const floor of casiloFloors) {
      expect(floor.clearHeight).toBeCloseTo(floor.ceilingY - floor.floorY, 5)
      expect(floor.ceilingY).toBeGreaterThan(floor.floorY)
      expect(floor.roof).toBe(true)
      expect(casiloCameraCeiling(floor.id)).toBeLessThan(floor.ceilingY)
      expect(casiloFloorFocusY(floor.id)).toBeGreaterThan(floor.floorY)
      expect(casiloFloorFocusY(floor.id)).toBeLessThan(floor.ceilingY)
    }
    for (let i = 1; i < casiloFloors.length; i++) {
      expect(casiloFloors[i].floorY).toBeGreaterThan(casiloFloors[i - 1].ceilingY)
    }
    expect(casiloRoofY).toBeGreaterThanOrEqual(casiloFloor(3).ceilingY)
    expect(casiloBuildingTopY).toBeGreaterThan(casiloRoofY)
  })

  it('keeps every room inside its storey and every enclosed room out of its neighbours', () => {
    const halfW = casiloShell.width / 2
    const halfD = casiloShell.depth / 2
    for (const room of casiloRooms) {
      expect(room.rect.x0, `${room.floor}/${room.id}`).toBeGreaterThanOrEqual(-halfW)
      expect(room.rect.x1, `${room.floor}/${room.id}`).toBeLessThanOrEqual(halfW)
      expect(room.rect.z0, `${room.floor}/${room.id}`).toBeGreaterThanOrEqual(-halfD)
      expect(room.rect.z1, `${room.floor}/${room.id}`).toBeLessThanOrEqual(halfD)
      expect(room.rect.x1).toBeGreaterThan(room.rect.x0)
      expect(room.rect.z1).toBeGreaterThan(room.rect.z0)
      const floor = casiloFloor(room.floor)
      expect(casiloCameraCeiling(room.floor)).toBeLessThan(floor.ceilingY)
    }
    for (const floor of casiloFloors) {
      const rooms = casiloRooms.filter((room) => room.floor === floor.id)
      for (let a = 0; a < rooms.length; a++) {
        for (let b = a + 1; b < rooms.length; b++) {
          // A gallery may run alongside a room; solid rooms never intersect.
          if (!rooms[a].enclosed || !rooms[b].enclosed) continue
          expect(overlaps(rooms[a].rect, rooms[b].rect), `${rooms[a].id} vs ${rooms[b].id}`).toBe(false)
        }
      }
    }
  })

  it('furnishes all eleven game areas across the three upper floors and none in the lobby', () => {
    expect(casiloGameIds).toHaveLength(11)
    expect(new Set(casiloGameIds).size).toBe(11)
    expect(casiloGames.map((game) => game.id).sort()).toEqual([...casiloGameIds].sort())
    expect(casiloGamesOnFloor(0)).toEqual([])
    expect(casiloGamesOnFloor(1).map((game) => game.id)).toEqual(['tien-len', 'holdem', 'xi-dach'])
    expect(casiloGamesOnFloor(2).map((game) => game.id)).toEqual(['chess', 'xiangqi', 'bowling'])
    expect(casiloGamesOnFloor(3).map((game) => game.id)).toEqual(['pool', 'darts', 'dominoes', 'carrom', 'air-hockey'])
    expect(casiloPlayableGames).toEqual(['xi-dach', 'holdem', 'tien-len', 'bowling', 'xiangqi', 'chess'])
    expect(casiloGames.filter((game) => game.playable).map((game) => game.id).sort()).toEqual(['bowling', 'chess', 'holdem', 'tien-len', 'xi-dach', 'xiangqi'])
    for (const game of casiloGames) {
      expect(game.playable).toBe(casiloPlayableGames.includes(game.id))
      expect(game.model).toBe(game.id)
      expect(game.floor).toBeGreaterThan(0)
      expect([0, Math.PI]).toContain(game.yaw)
      const room = casiloRoom(game.room, game.floor)
      expect(room.enclosed).toBe(true)
      // The whole prop including chairs sits inside its room.
      expect(game.station.x - game.half.x, game.id).toBeGreaterThan(room.rect.x0)
      expect(game.station.x + game.half.x, game.id).toBeLessThan(room.rect.x1)
      expect(game.station.z - game.half.z, game.id).toBeGreaterThan(room.rect.z0)
      expect(game.station.z + game.half.z, game.id).toBeLessThan(room.rect.z1)
      // The visitor looks at the prop from inside the room, on the gallery side.
      expect(casiloRectContains(game.viewSpot, room.rect), game.id).toBe(true)
      expect(casiloRoomAt(game.station, game.floor)?.id).toBe(game.room)
      expect(casiloGame(game.id)).toBe(game)
    }
    for (let a = 0; a < casiloGames.length; a++) {
      for (let b = a + 1; b < casiloGames.length; b++) {
        const one = casiloGames[a]
        const two = casiloGames[b]
        if (one.floor !== two.floor) continue
        const first = {
          x0: one.station.x - one.half.x, x1: one.station.x + one.half.x,
          z0: one.station.z - one.half.z, z1: one.station.z + one.half.z,
        }
        const second = {
          x0: two.station.x - two.half.x, x1: two.station.x + two.half.x,
          z0: two.station.z - two.half.z, z1: two.station.z + two.half.z,
        }
        expect(overlaps(first, second), `${one.id} vs ${two.id}`).toBe(false)
      }
    }
  })

  it('derives the directory, world positions, camera ceiling and street stop from the plan', () => {
    expect(casiloDirectory).toHaveLength(4)
    expect(casiloDirectory.map((row) => row.games.length)).toEqual([0, 3, 3, 5])
    expect(casiloDirectory.flatMap((row) => row.games.map((game) => game.id)).sort()).toEqual([...casiloGameIds].sort())
    expect(casiloCentre.x).toBe((casiloSite.x0 + casiloSite.x1) / 2)
    expect(casiloCentre.z).toBe((casiloSite.z0 + casiloSite.z1) / 2)
    expect(casiloSize.width * casiloSize.depth).toBe(392)
    expect(casiloWorldPoint({ x: 1, z: -2 })).toEqual({ x: casiloCentre.x + 1, z: casiloCentre.z - 2 })
    for (const game of casiloGames) {
      expect(casiloStationWorld(game.id)).toEqual({
        x: casiloCentre.x + game.station.x,
        z: casiloCentre.z + game.station.z,
      })
    }
    expect(casiloStop.x).toBe(casiloCentre.x)
    expect(casiloStop.z).toBeLessThan(casiloSite.z0)
    expect(casiloRectContains({ x: casiloStop.x, z: casiloStop.z }, casiloStop.bounds)).toBe(true)
  })
})

describe('Casilô Forma models', () => {
  it('ships an editable source, model spec and exported GLB for all sixteen models', () => {
    expect(casiloModelIds).toHaveLength(16)
    expect(casiloModelIds).toEqual(['exterior', 'lobby', 'floor-1', 'floor-2', 'floor-3', ...casiloGameIds])
    for (const id of casiloModelIds) {
      expect(existsSync(`${assets}${id}.json`), `${id}.json`).toBe(true)
      expect(existsSync(`${assets}forma/${id}.forma`), `${id}.forma`).toBe(true)
      expect(existsSync(`${assets}${id}.glb`), `${id}.glb`).toBe(true)
      expect(statSync(`${assets}${id}.glb`).size, `${id}.glb bytes`).toBeGreaterThan(20_000)
      const glb = readFileSync(`${assets}${id}.glb`)
      expect(glb.toString('ascii', 0, 4), `${id}.glb magic`).toBe('glTF')
      expect(casiloModelUrls[id], `${id} URL`).toContain(`${id}.glb`)
      expect(casiloModelGlb(id)).toBe(`src/assets/casilo/${id}.glb`)
      const spec = readSpec(id)
      expect(spec.kind).toBe('casiloForma')
      expect(spec.glb).toBe(`${id}.glb`)
      expect(spec.forma).toBe(`forma/${id}.forma`)
      expect(spec.textures).toBe(0)
      expect(spec.formaExport).toContain('forma-3d@0.4.2 eval --strict')
      expect(readFileSync(`${assets}${spec.forma}`, 'utf8')).toContain('model =')
      expect(spec.triangles).toBeGreaterThan(0)
      expect(spec.cells.length).toBeGreaterThan(0)
      expect(spec.materials.length).toBeGreaterThan(0)
      expect(spec.bounds.min).toHaveLength(3)
      expect(spec.bounds.max).toHaveLength(3)
      for (let axis = 0; axis < 3; axis++) {
        expect(spec.bounds.max[axis], `${id} bounds axis ${axis}`).toBeGreaterThan(spec.bounds.min[axis])
      }
      for (const material of spec.materials) {
        expect(material.name, `${id} material`).toBeTruthy()
        expect(material.color, `${id} ${material.name} colour`).toHaveLength(3)
        expect(material.metallic).toBe(0)
      }
    }
  })

  it('matches the exterior, floor and station metadata to the shared layout', () => {
    const exterior = readSpec('exterior')
    expect(exterior.floor).toBe('exterior')
    expect(exterior.rooms).toEqual([])
    expect(exterior.games).toEqual([])
    expect(exterior.bounds.min[0]).toBeGreaterThanOrEqual(-casiloShell.width / 2)
    expect(exterior.bounds.max[0]).toBeLessThanOrEqual(casiloShell.width / 2)
    // The entrance canopy and sign project past the south wall, inside the parcel.
    expect(exterior.bounds.min[2]).toBeGreaterThanOrEqual(-casiloSize.depth / 2 - 1)
    expect(exterior.bounds.max[2]).toBeLessThanOrEqual(casiloSize.depth / 2 + 1)
    expect(exterior.bounds.max[1]).toBeGreaterThanOrEqual(casiloBuildingTopY - 0.1)

    for (const floor of casiloFloors) {
      const spec = readSpec(floor.model)
      expect(spec.floor).toBe(floor.id)
      expect(spec.floorY).toBeCloseTo(floor.floorY, 5)
      expect(spec.ceilingY).toBeCloseTo(floor.ceilingY, 5)
      const rooms = casiloRooms.filter((room) => room.floor === floor.id)
      expect(spec.rooms).toEqual(rooms.map((room) => room.id))
      expect(spec.games).toEqual(casiloGamesOnFloor(floor.id).map((game) => game.id))
      expect(spec.playable).toBeUndefined()
      expect(spec.bounds.min[0]).toBeGreaterThanOrEqual(-casiloShell.width / 2 - 0.01)
      expect(spec.bounds.max[0]).toBeLessThanOrEqual(casiloShell.width / 2 + 0.01)
      expect(spec.bounds.min[2]).toBeGreaterThanOrEqual(-casiloShell.depth / 2 - 0.01)
      expect(spec.bounds.max[2]).toBeLessThanOrEqual(casiloShell.depth / 2 + 0.01)
      expect(spec.bounds.min[1]).toBeCloseTo(floor.floorY - 0.18, 3)
      expect(spec.bounds.max[1]).toBeCloseTo(floor.ceilingY + 0.16, 3)
    }

    for (const game of casiloGames) {
      const spec = readSpec(game.id)
      expect(spec.floor).toBe(game.floor)
      expect(spec.room).toBe(game.room)
      expect(spec.station).toEqual(game.station)
      expect(spec.yaw).toBe(game.yaw)
      expect(spec.viewSpot).toEqual(game.viewSpot)
      expect(spec.half).toEqual(game.half)
      expect(spec.playable).toBe(game.playable)
      expect(spec.role).toBe('casilo-game-prop')
      expect(spec.bounds.min[0], `${game.id} x min`).toBeGreaterThanOrEqual(-game.half.x - 0.05)
      expect(spec.bounds.max[0], `${game.id} x max`).toBeLessThanOrEqual(game.half.x + 0.05)
      expect(spec.bounds.min[2], `${game.id} z min`).toBeGreaterThanOrEqual(-game.half.z - 0.05)
      expect(spec.bounds.max[2], `${game.id} z max`).toBeLessThanOrEqual(game.half.z + 0.05)
      expect(spec.bounds.min[1], `${game.id} sits on the floor`).toBeGreaterThanOrEqual(-0.01)
    }
  })
})

describe('Casilô viewer views', () => {
  it('covers the exterior and all four floors with every model in the catalogue', () => {
    expect(casiloViewIds).toEqual(['exterior', 'lobby', 'floor-1', 'floor-2', 'floor-3'])
    expect(casiloViewAllModelsCovered()).toBe(true)
    expect(casiloFloorsCovered()).toBe(true)
    expect(casiloViewFloor('exterior')).toBeUndefined()
    expect(casiloViewFloor('lobby')).toBe(0)
    expect(casiloViewFloor('floor-1')).toBe(1)
    expect(casiloViewFloor('floor-2')).toBe(2)
    expect(casiloViewFloor('floor-3')).toBe(3)
    expect(casiloViewModels('exterior')).toEqual(['exterior'])
    expect(casiloViewModels('lobby')).toEqual(['lobby'])
    for (const floor of casiloFloors.slice(1)) {
      const models = casiloViewModels(floor.model)
      expect(models).toContain(floor.model)
      for (const game of casiloGamesOnFloor(floor.id)) expect(models).toContain(game.model)
    }
  })

  it('clips only the ceiling slab in the viewer and keeps camera limits valid', () => {
    const exterior = casiloViewCamera('exterior')
    expect(exterior.clipY).toBeNull()
    expect(exterior.minRadius).toBeGreaterThan(0)
    expect(exterior.maxRadius).toBeGreaterThan(exterior.minRadius)
    expect(exterior.minBeta).toBeGreaterThan(0)
    expect(exterior.maxBeta).toBeLessThanOrEqual(Math.PI)
    expect(casiloViewCameraY('exterior')).toBeGreaterThan(exterior.target[1])
    for (const floor of casiloFloors) {
      const view = floor.model
      const camera = casiloViewCamera(view)
      const clipY = casiloViewClipping(floor.id)
      expect(camera.clipY).toBe(clipY)
      // Above the ceiling line (so the slab above disappears) yet below its top edge.
      expect(clipY).toBeGreaterThan(floor.ceilingY)
      expect(clipY).toBeLessThan(floor.ceilingY + 0.16)
      expect(camera.target[1]).toBeGreaterThan(floor.floorY)
      expect(camera.target[1]).toBeLessThan(floor.ceilingY)
      expect(camera.minBeta).toBeGreaterThan(0)
      expect(camera.maxBeta).toBeLessThanOrEqual(Math.PI)
      expect(camera.minRadius).toBeGreaterThan(0)
      expect(camera.maxRadius).toBeGreaterThan(camera.minRadius)
      expect(casiloViewCameraY(view)).toBeGreaterThan(camera.target[1])
    }
  })
})

describe('Casilô procedural fallbacks', () => {
  it('builds a non-empty fallback for every model, sized to the building or its station', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    try {
      for (const id of casiloModelIds) {
        const root = buildCasiloFallback(scene, id)
        expect(root.name).toBe(`casilo-fallback-${id}`)
        expect(root.metadata?.casiloFallback).toBe(id)
        const children = root.getChildMeshes()
        expect(children.length, id).toBeGreaterThan(0)
        for (const mesh of children) expect(mesh.material, `${id}/${mesh.name}`).toBeTruthy()
        for (const mesh of children) expect(mesh.material!.name).toMatch(/^casilo-fallback-/)
        const { min, max } = root.getHierarchyBoundingVectors(true)
        if (id === 'exterior') {
          expect(min.x, id).toBeGreaterThanOrEqual(-casiloShell.width / 2)
          expect(max.x, id).toBeLessThanOrEqual(casiloShell.width / 2)
          // Canopy and sign project slightly over the entrance pavement.
          expect(min.z, id).toBeGreaterThanOrEqual(-casiloShell.depth / 2 - 0.5)
          expect(max.z, id).toBeLessThanOrEqual(casiloShell.depth / 2 + 0.5)
          expect(min.y).toBeGreaterThanOrEqual(-0.05)
          expect(max.y).toBeGreaterThanOrEqual(casiloRoofY)
        } else if (casiloGameIds.includes(id as CasiloGameId)) {
          const game = casiloGame(id as CasiloGameId)
          expect(min.x, `${id} x min`).toBeGreaterThanOrEqual(-game.half.x - 0.1)
          expect(max.x, `${id} x max`).toBeLessThanOrEqual(game.half.x + 0.1)
          expect(min.z, `${id} z min`).toBeGreaterThanOrEqual(-game.half.z - 0.1)
          expect(max.z, `${id} z max`).toBeLessThanOrEqual(game.half.z + 0.1)
          expect(min.y, `${id} floor`).toBeGreaterThanOrEqual(-0.05)
        } else {
          const floor = casiloFloors.find((entry) => entry.model === id)!
          expect(min.x, id).toBeGreaterThanOrEqual(-casiloShell.width / 2 - 0.01)
          expect(max.x, id).toBeLessThanOrEqual(casiloShell.width / 2 + 0.01)
          // The ground-floor entrance canopy projects a little past the south wall.
          expect(min.z, id).toBeGreaterThanOrEqual(-casiloShell.depth / 2 - 0.5)
          expect(max.z, id).toBeLessThanOrEqual(casiloShell.depth / 2 + 0.01)
          expect(min.y, id).toBeCloseTo(floor.floorY - 0.18, 2)
          expect(max.y, id).toBeCloseTo(floor.ceilingY + 0.16, 2)
        }
        root.dispose(false, false)
      }
    } finally {
      scene.dispose()
      engine.dispose()
    }
  })
})

type ExteriorCell = { min: number[]; max: number[]; material: string }

describe('Casilô glazed exterior and LED signage', () => {
  const exterior = () => readSpec('exterior') as {
    cells: ExteriorCell[]
    materials: { name: string }[]
  }

  it('wraps every storey in glass on all four sides instead of a closed box', () => {
    const cells = exterior().cells
    const glass = cells.filter((c) => c.material === 'glass' || c.material === 'glassLit' || c.material === 'glassDeep')
    expect(glass.length).toBeGreaterThan(60)
    const bands: [number, number][] = [[0.45, 4.19], [4.51, 8.09], [8.41, 11.99], [12.31, 15.89]]
    for (const [y0, y1] of bands) {
      const inBand = (c: ExteriorCell) => c.min[1] >= y0 - 1e-6 && c.max[1] <= y1 + 1e-6
      const sides = {
        south: glass.filter((c) => inBand(c) && c.max[2] < -6.3),
        north: glass.filter((c) => inBand(c) && c.min[2] > 6.3),
        west: glass.filter((c) => inBand(c) && c.max[0] < -13.0),
        east: glass.filter((c) => inBand(c) && c.min[0] > 13.0),
      }
      const widths = { south: 17.3, north: 25.7, west: 12.1, east: 12.1 }
      for (const side of ['south', 'north', 'west', 'east'] as const) {
        const panes = sides[side]
        expect(panes.length, `${side} storey ${y0}`).toBeGreaterThanOrEqual(4)
        const area = panes.reduce((sum, c) => sum + ((side === 'south' || side === 'north'
          ? c.max[0] - c.min[0] : c.max[2] - c.min[2]) * (c.max[1] - c.min[1])), 0)
        // Most of each facade is glass curtain wall, not masonry.
        expect(area / (widths[side] * (y1 - y0)), `${side} ${y0}`).toBeGreaterThan(0.65)
      }
    }
    // The old closed masonry block (a single navy/teal box filling the shell) is gone.
    const closed = cells.filter((c) => (c.material === 'navy' || c.material === 'teal')
      && c.max[0] - c.min[0] > 12 && c.max[2] - c.min[2] > 9 && c.max[1] - c.min[1] > 8)
    expect(closed).toEqual([])
  })

  it('adds blinking LED trim, marquee bulbs and poker signage in LED finishes', () => {
    const spec = exterior()
    const names = spec.materials.map((m) => m.name)
    for (const led of casiloLedNames) {
      expect(names, led).toContain(led)
      expect(spec.cells.some((c) => c.material === led), led).toBe(true)
    }
    const leds = spec.cells.filter((c) => (casiloLedNames as readonly string[]).includes(c.material))
    for (const side of ['south', 'north', 'east', 'west'] as const) {
      expect(leds.some((c) => side === 'south' ? c.max[2] < -6.5
        : side === 'north' ? c.min[2] > 6.5
          : side === 'west' ? c.max[0] < -13.0 : c.min[0] > 13.0), side).toBe(true)
    }
    // Poker signage sits proud of the south pylon and roof boards: card suits,
    // jackpot 7s, LUCKY, CASINO and dice in several LED colours.
    const front = leds.filter((c) => c.max[2] < -6.85 && c.max[1] > 4 && c.max[1] < 18.7)
    expect(front.length).toBeGreaterThan(80)
    for (const led of ['ledPink', 'ledRed', 'ledCyan', 'ledGreen', 'ledAmber'] as const) {
      expect(front.some((c) => c.material === led), `front ${led}`).toBe(true)
    }
  })
})

describe('Casilô LED animation', () => {
  it('gives every LED finish its own rhythm and keeps levels within 0..1', () => {
    expect(casiloLedNames).toHaveLength(7)
    for (const name of casiloLedNames) {
      expect(casiloLedHex[name]).toMatch(/^#[0-9a-f]{6}$/)
      const mode = casiloLedMode(name)
      expect(mode).toBeGreaterThanOrEqual(0)
      const samples = [0, 0.11, 0.37, 0.83, 1.51, 3.2].map((s) => casiloLedLevel(mode, s))
      for (const level of samples) {
        expect(level).toBeGreaterThanOrEqual(0)
        expect(level).toBeLessThanOrEqual(1)
      }
      expect(Math.max(...samples) - Math.min(...samples), name).toBeGreaterThan(0.2)
    }
    expect(casiloLedMode('gold')).toBe(-1)
  })

  it('collects LED finishes from the fallback and pulses their emissive colour', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    try {
      const root = buildCasiloFallback(scene, 'exterior')
      const leds = new CasiloLeds()
      leds.collect(root.getChildMeshes())
      expect(leds.materials.map((m) => m.name).sort()).toEqual(casiloLedNames.map((n) => `casilo-fallback-${n}`).sort())
      expect(leds.add({ name: 'gold', emissiveColor: new Color3() })).toBe(false)
      const materials = new Set(root.getChildMeshes().map((m) => m.material?.name))
      expect(materials.has('casilo-fallback-glassLit')).toBe(true)
      expect(materials.has('casilo-fallback-glass')).toBe(true)
      const red = leds.materials.find((m) => m.name === 'casilo-fallback-ledRed')!
      stepCasiloLeds(leds, 0)
      expect(red.emissiveColor.r).toBeGreaterThan(0.9)
      stepCasiloLeds(leds, 0.4)
      expect(red.emissiveColor.r).toBeLessThan(0.3)
      leds.motion = false
      stepCasiloLeds(leds, 0.4)
      expect(red.emissiveColor.r).toBeCloseTo(1, 3)
    } finally {
      scene.dispose()
      engine.dispose()
    }
  })
})
