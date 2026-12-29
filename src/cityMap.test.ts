import { describe, expect, it } from 'vitest'
import { cityMapDistance, cityMapGroups, cityMapRows, questMarks, questTargetStop } from './cityMap'
import { newQuest, questSteps } from './cityGame'
import { cemeteryBridge, cityArrival, cityStops, nearbyCityStop, route, type CityStop } from './walkmap'

describe('Bình Minh City map', () => {
  it('lists every city stop once, in the fixed six-group order', () => {
    expect(cityMapGroups.map((g) => g.id)).toEqual(['food', 'shop', 'play', 'nature', 'home', 'sport'])
    const listed = cityMapGroups.flatMap((g) => g.stops)
    expect(listed).toHaveLength(25)
    expect(new Set(listed).size).toBe(25)
    expect([...listed].sort()).toEqual((Object.keys(cityStops) as CityStop[]).sort())
  })

  it('keeps the planned stop order inside each group', () => {
    expect(cityMapGroups[0].stops).toEqual(['pho', 'chi-che', 'cu-an'])
    expect(cityMapGroups[1].stops).toEqual(['grocery'])
    expect(cityMapGroups[2].stops).toEqual(['square', 'bin', 'ong-tu', 'tuan-tour', 'rap-xiec', 'flappy-bird', 'casilo'])
    expect(cityMapGroups[3].stops).toEqual(['garden', 'park', 'nghia-trang', 'safari'])
    expect(cityMapGroups[4].stops).toEqual(['nursing', 'ba-sau', 'bus', 'khu-dan-cu', 'co-lan', 'chu-bay', 'cu-che'])
    expect(cityMapGroups[5].stops).toEqual(['race', 'boxing', 'cu-tap'])
  })

  it('measures straight-line metres from the player and rounds them', () => {
    expect(cityMapDistance({ x: 0, z: 0 }, 'pho')).toBe(Math.round(Math.hypot(cityStops.pho.x, cityStops.pho.z)))
    const home = { x: cityStops.pho.x, z: cityStops.pho.z }
    expect(cityMapDistance(home, 'pho')).toBe(0)
    expect(Number.isInteger(cityMapDistance({ x: 1, z: 2 }, 'pho'))).toBe(true)
  })

  it('walks a visitor to the city end of the cemetery bridge, never onto it', () => {
    const end = cityArrival('nghia-trang')
    expect(end.z).toBeGreaterThan(cemeteryBridge.z1)
    expect(nearbyCityStop(end)).not.toBe('nghia-trang')
    for (const from of [{ x: 0, z: 20 }, cityStops.garden, cityStops.race, cityStops.park]) {
      const path = route(from, end, true)
      expect(path.length).toBeGreaterThan(0)
      for (const { z } of path) expect(z).toBeGreaterThan(cemeteryBridge.z1)
    }
    expect(cityMapDistance(cityStops['nghia-trang'], 'nghia-trang')).toBe(0)
    for (const stop of Object.keys(cityStops) as CityStop[]) if (stop !== 'nghia-trang') expect(cityArrival(stop)).toBe(cityStops[stop])
  })

  it('marks done and current quest stops, and only those', () => {
    const fresh = newQuest('2026-12-16')
    const rows = cityMapRows({ x: 0, z: 0 }, fresh)
    const marks = rows.flatMap((g) => g.rows).filter((r) => r.mark)
    expect(marks.map((r) => [r.stop, r.mark])).toEqual([[questSteps[0].place, 'active']])
    const midway = { ...fresh, step: 3 }
    expect(questMarks(midway)).toEqual({
      [questSteps[0].place]: 'done',
      [questSteps[1].place]: 'done',
      [questSteps[2].place]: 'done',
      [questSteps[3].place]: 'active',
    })
    const finished = { step: questSteps.length, done: true, day: '2026-12-16' }
    const done = Object.values(questMarks(finished))
    expect(done).toHaveLength(questSteps.length)
    expect(done.every((m) => m === 'done')).toBe(true)
    expect(questTargetStop(finished)).toBeUndefined()
    expect(questTargetStop(fresh)).toBe(questSteps[0].place)
  })

  it('shows the neighbourhood and the concert stage as stroll-by rows without an action', () => {
    const rows = cityMapRows({ x: cityStops['khu-dan-cu'].x, z: cityStops['khu-dan-cu'].z }, newQuest('2026-12-16')).flatMap((g) => g.rows)
    const walkPast = rows.filter((r) => r.walkPast).map((r) => r.stop)
    expect(walkPast).toEqual(['tuan-tour', 'khu-dan-cu'])
    expect(rows.find((r) => r.stop === 'khu-dan-cu')!.distance).toBe(0)
    expect(rows.find((r) => r.stop === 'tuan-tour')!.x).toBe(cityStops['tuan-tour'].x)
    expect(rows.find((r) => r.stop === 'tuan-tour')!.z).toBeCloseTo(cityStops['tuan-tour'].z, 6)
  })
})
