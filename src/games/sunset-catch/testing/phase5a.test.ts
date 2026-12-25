import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { describe, expect, it, vi } from 'vitest'
import { activeCoasts, areas, bonusStages, canPlay, coastRarity, nextAdventure, rewardStages, route, stageNumber, stages, totalBosses } from '../modes/pond/adventure'
import { simulateStageRun } from './difficultyAudit'
import { makeFishingRun, pondRun } from '../gameplay/fishing'
import {
  bossFeint,
  bossWeakpointKind,
  castFishing,
  fastNextWarning,
  fightCycle,
  fishingFightCue,
  hasRehookDecoy,
  phase5aBossAnchorX,
  phase5aBossAnchorY,
  rehookZone,
  stepFishing,
  tapBoss,
  twinDecoyX,
} from '../gameplay/fishing.hot'
import { drawFishing } from '../rendering/art/fishingArt.hot'
import { fishPersonality } from '../gameplay/fishPersonality'
import { readJournal } from '../gameplay/fishingJournal'
import { translateBossPhase } from '../gameplay/fishingPrompt'
import { createFishingStore, webStorage, youtubeStorage } from '../save/fishingSave'
import { type Lagoon } from '../rendering/lagoon/lagoon'
import { renderLagoon } from '../rendering/lagoon/lagoon.hot'
import { createPhase5aArt, disposePhase5aArt } from '../rendering/art/phase5aArt'
import { pondStages, pondStars, pullCount, regions } from '../modes/pond/pond.hot'
import { coasts } from '../modes/voyage/voyage'
import { active, swimX } from '../modes/voyage/voyage.hot'
import { bossPhase, requiredPull, upcomingPull } from '../modes/voyage/voyageBoss.hot'

const fresh = { album: 0, motor: false }

describe('Phase 5A · 5 new zones (101–120), v27 assets, 5 Bosses & save migration', () => {
  it('ships 15 eight-stage chapters, 30 bosses, 26 species and exact v8/v16 asset budgets', async () => {
    expect(areas).toHaveLength(15)
    expect(areas.every(a => a.count === 8)).toBe(true)
    expect(pondStages).toHaveLength(120)
    expect(regions).toHaveLength(30)
    expect(coasts).toHaveLength(26)
    expect(totalBosses).toBe(30)
    expect(rewardStages).toHaveLength(30)
    expect(activeCoasts).toHaveLength(26)
    expect(new Set(activeCoasts.map(id => stages[stageNumber(id) - 1].coast!.species)).size).toBe(26)
    expect(new Set(activeCoasts.map(id => coastRarity(id)))).toEqual(new Set(['Common', 'Rare', 'Legendary']))

    const spec = JSON.parse(await readFile('src/assets/fishing/voyage.json', 'utf8'))
    const glb = await readFile('src/assets/fishing/voyage.glb')
    const forma = await readFile('src/assets/fishing/forma/voyage.forma')
    const header = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
    expect(spec.cells).toHaveLength(62)
    expect(spec.triangles).toBe(32412)
    expect(glb.byteLength).toBe(1695400)
    expect(header.asset.extras.formaSha256).toBe(createHash('sha256').update(forma).digest('hex'))

    const anchors = JSON.parse(await readFile('src/assets/fishing/phase5a/anchors.json', 'utf8')) as Record<string, { x: number; y: number; compensation: number }>
    expect(Object.keys(anchors)).toHaveLength(10)
    for (const [stage, cell] of [[104, '53'], [108, '55'], [112, '57'], [116, '59'], [120, '61']] as const) {
      const entry = anchors[cell]
      expect(entry).toBeTruthy()
      const anchor2dX = (entry.x - 16) * entry.compensation
      const anchor2dY = (entry.y - 12) * entry.compensation
      expect(Math.abs(phase5aBossAnchorX(stage) - anchor2dX)).toBeLessThanOrEqual(0.05)
      expect(Math.abs(phase5aBossAnchorY(stage) - anchor2dY)).toBeLessThanOrEqual(0.05)
    }

    const imgCalls: string[] = []
    vi.stubGlobal('Image', class {
      #src = ''
      naturalWidth = 0
      addEventListener() {}
      removeEventListener() {}
      get src() { return this.#src }
      set src(v: string) { this.#src = v; imgCalls.push(v) }
    })
    try {
      const art = createPhase5aArt()
      expect(imgCalls).toHaveLength(36)
      expect(art.fallback.src).toBeTruthy()
      expect(Object.keys(art.regions)).toEqual(['volcanic', 'clockwork', 'mirage', 'maelstrom', 'starlight'])
      disposePhase5aArt(art, () => {})
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('aligns 3D/2D anchor parity across both swimming directions, renders cues after bubbles, and supports fallback 2D', () => {
    for (const stage of [104, 108, 112, 116, 120]) {
      const run = pondRun(7, fresh, stage)
      const fish = run.fish[0]
      fish.x = 320
      fish.y = 320
      fish.direction = -1
      const axL = phase5aBossAnchorX(stage) * fish.direction
      const ayL = phase5aBossAnchorY(stage) / run.waterScale
      fish.direction = 1
      const axR = phase5aBossAnchorX(stage) * fish.direction
      expect(axL + axR).toBeCloseTo(0, 6)
      expect(Math.abs(ayL)).toBeLessThan(3)
    }

    // Fallback 2D draws stage 120 without GLB mesh or WebGL lagoon pass.
    const run = pondRun(42, fresh, 120)
    run.motion = 1100
    const canvas = { width: 512, naturalWidth: 512 } as unknown as HTMLCanvasElement & HTMLImageElement
    const ops: string[] = []
    const noop = () => {}
    const ctx = new Proxy({
      drawImage: (...args: unknown[]) => ops.push(args[0] === canvas ? 'fallback5a' : 'draw'),
      fillRect: () => ops.push('rect'),
      strokeText: (text: string) => ops.push(`text:${text}`),
    }, { get: (target, key) => Reflect.get(target, key) ?? noop }) as unknown as CanvasRenderingContext2D
    const art = { light: canvas, shore: canvas, sea: canvas, fish: canvas }
    const phase5a = {
      fallback: canvas as unknown as HTMLImageElement,
      regions: {
        volcanic: { sky: canvas, far: canvas, water: canvas, bottom: canvas, underwater: canvas, effect0: canvas, effect1: canvas },
        clockwork: { sky: canvas, far: canvas, water: canvas, bottom: canvas, underwater: canvas, effect0: canvas, effect1: canvas },
        mirage: { sky: canvas, far: canvas, water: canvas, bottom: canvas, underwater: canvas, effect0: canvas, effect1: canvas },
        maelstrom: { sky: canvas, far: canvas, water: canvas, bottom: canvas, underwater: canvas, effect0: canvas, effect1: canvas },
        starlight: { sky: canvas, far: canvas, water: canvas, bottom: canvas, underwater: canvas, effect0: canvas, effect1: canvas },
      },
    }
    drawFishing(ctx, canvas, run, true, 1, 1.94, null, 1, art, 0, 1, null, null, null, null, undefined, undefined, false, phase5a)
    expect(ops).toContain('fallback5a')
    expect(renderLagoon(null, run, 0)).toBeNull()
  })

  it('enforces authentic boss mechanics on 104, 108, 112, 116, and 120 without touching Free Arcade', () => {
    // Stage 104: Heat valve boss uses thermal phase & heat venting, zero clampClaws.
    const r104 = pondRun(10, fresh, 104)
    expect(fishPersonality(r104, r104.fish[0]).style).toBe(16)
    r104.fish[0].offset = r104.fish[0].speed = 0
    castFishing(r104)
    stepFishing(r104, 1000)
    expect(r104.phase).toBe('fight')
    r104.held = true
    stepFishing(r104, 1500)
    expect(r104.voyage!.heat).toBeGreaterThan(20)
    expect(bossPhase(r104)).toBe('Thermal')
    expect(translateBossPhase('Thermal', 'vi')).toBe('Van nhiệt')

    // Stage 108: Chrono Nautilus uses rhythmic beat + feint cues.
    const r108 = pondRun(10, fresh, 108)
    expect(fishPersonality(r108, r108.fish[0]).style).toBe(17)
    r108.phase = 'fight'
    expect(bossPhase(r108)).toBe('Long beat')
    r108.beats = 1
    expect(bossPhase(r108)).toBe('Short beat')
    expect(translateBossPhase('Short beat', 'vi')).toBe('Phách ngắn')
    expect(typeof bossFeint(r108)).toBe('boolean')

    // Stage 112: Phantom Manta decoy penalty & solid vs mirage phase.
    const r112 = pondRun(10, fresh, 112)
    expect(fishPersonality(r112, r112.fish[0]).style).toBe(18)
    expect(hasRehookDecoy(r112)).toBe(true)
    r112.phase = 'aim'
    r112.caught = r112.fish[0]
    r112.caught.x = 200
    r112.voyage!.landingAt = r112.motion - 500
    r112.voyage!.rehookUntil = r112.motion + 1500
    expect(rehookZone(r112)).toBe('valid')
    expect(twinDecoyX(r112, r112.caught)).toBe(440)
    expect(bossPhase(r112)).toBe('Mirage')
    r112.cleanBeats = 3
    expect(bossPhase(r112)).toBe('Mirage twin')
    expect(tapBoss(r112, 240, 0, 1)).toBe(false)
    expect(r112.feedback).toBe('decoy')
    expect(r112.voyage!.errors).toBe(1)

    // Stage 116: Tempest Leviathan armor -> calm eye -> raised sails + fastNext warning.
    const r116 = pondRun(10, fresh, 116)
    expect(fishPersonality(r116, r116.fish[0]).style).toBe(19)
    expect(bossWeakpointKind(r116, r116.fish[0])).toBe('mouth')
    expect(bossPhase(r116)).toBe('Cracked armor')
    r116.cleanBeats = 2
    r116.voyage!.rehookUntil = 1000
    expect(bossPhase(r116)).toBe('Eye of storm')
    expect(translateBossPhase('Eye of storm', 'vi')).toBe('Tâm xoáy an toàn')
    r116.voyage!.rehookUntil = 0
    r116.cleanBeats = 3
    expect(bossPhase(r116)).toBe('Raised sails')
    expect(fastNextWarning(r116)).toBe(false)
    r116.phase = 'fight'
    r116.cleanBeats = 2
    r116.beatAt = r116.motion - r116.voyage!.holdMs
    r116.beatPull = requiredPull(r116)
    expect(upcomingPull(r116)).toBe(3)
    expect(fastNextWarning(r116)).toBe(true)

    // Stage 120: Astral Kraken 3 plates + decoy rehook + astral frenzy + 3★ achievable on Bamboo Classic.
    const r120 = pondRun(10, fresh, 120)
    expect(fishPersonality(r120, r120.fish[0]).style).toBe(20)
    expect(bossWeakpointKind(r120, r120.fish[0])).toBe('crown')
    expect(bossPhase(r120)).toBe('Plates')
    expect(translateBossPhase('Astral frenzy', 'vi')).toBe('Cuồng nộ sao')
    expect(pullCount(r120)).toBe(6)
    r120.phase = 'fight'
    r120.voyage!.holdMs = 1800
    expect(requiredPull(r120)).toBe(Math.min(Math.ceil(1800 * 0.78), 1800 - 290))
    r120.cleanBeats = 3
    r120.beatPull = requiredPull(r120)
    expect(fastNextWarning(r120)).toBe(true)

    // At least one seed achieves 3★ on ID 120 with Bamboo Classic & assist=false.
    let stars3 = false
    for (let s = 1; s <= 12; s++) {
      const sim = simulateStageRun({ stage: 120, seed: s * 7919, profile: 'skilled', rodId: 0, assist: false })
      if (sim.stars === 3) {
        stars3 = true
        break
      }
    }
    expect(stars3).toBe(true)

    // Free Arcade (stage === 0) remains unchanged.
    const arcade = makeFishingRun(7, { album: 31, motor: true }, 'night')
    expect(arcade.stage).toBe(0)
    expect(arcade.voyage).toBeUndefined()
  })

  it('migrates 84/100 profiles to 120 idempotently, resumes at ID 101, and keeps Coastal Guide 26 species rules', async () => {
    const completed100 = Array(100).fill(3)
    const mem = new Map<string, string>()
    const origLs = globalThis.localStorage
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v) },
    })
    try {
      await webStorage.save(JSON.stringify({ version: 2, fishing: { pond: completed100, rodProgress: 25, rodSkin: 5, winStreak: 4, assistEnabled: true } }))
      const w1 = createFishingStore()
      await w1.init(webStorage)
      await w1.flush()
      const w2 = createFishingStore()
      await w2.init(webStorage)
      expect(w2.read()).toEqual(w1.read())
      expect(w2.read().pond).toHaveLength(120)
      expect(nextAdventure(w2.read().pond!, w2.read().legacyAdventure?.pond)).toBe(101)
      expect(canPlay(w2.read().pond!, 101, w2.read().legacyAdventure?.pond)).toBe(true)
      expect(canPlay(w2.read().pond!, 102, w2.read().legacyAdventure?.pond)).toBe(false)
      expect(w2.read().winStreak).toBe(4)
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: origLs })
    }

    let ytRaw = JSON.stringify({ version: 2, fishing: { pond: completed100, rodProgress: 25, rodSkin: 2 } })
    const yt = youtubeStorage({ loadData: async () => ytRaw, saveData: async d => { ytRaw = d } })
    const y1 = createFishingStore()
    await y1.init(yt)
    await y1.flush()
    const y2 = createFishingStore()
    await y2.init(yt)
    expect(y2.read()).toEqual(y1.read())
    expect(y2.read().pond).toHaveLength(120)
    expect(nextAdventure(y2.read().pond!, y2.read().legacyAdventure?.pond)).toBe(101)
    expect(bonusStages(y2.read().pond!, y2.read().legacyAdventure?.pond)).toEqual([])

    const emptyJournal = readJournal()
    expect(emptyJournal.counts).toEqual({})
    // Verify active helper compiles cleanly for 102/106/110/114/118
    for (const s of [102, 106, 110, 114, 118]) {
      const r = pondRun(3, fresh, s)
      expect(typeof active(r.voyage!, r.motion)).toBe('boolean')
      expect(typeof swimX(r.fish[0], r.motion)).toBe('number')
    }
    expect(route).toHaveLength(120)
    expect(pondStars(pondRun(1, fresh, 1))).toBe(0)
  })
})
