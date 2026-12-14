import { rewards, rewardStages } from './adventure'
import { pondStages } from './pond.hot'

// Persistent IDs are the one-based regions, never the current inventory order.
export const charms = [
  ['Golden Scale', '+8% fish hook radius'],
  ['Heavy Reel', '+12% fish reel speed'],
  ['Beast Tendon', '50 ms more to release on red'],
  ['Disco Crystal', '+10% Perfect radius'],
  ['Mud Shell', 'Reel the first can or tire twice as fast'],
  ['Royal Crown', '+2s per 3 Perfects, twice per stage'],
  ['Moon Core', '15% slower aim after Perfect or slower boss on return'],
  ['Dragon Thread', 'Save one streak on an empty return'],
  ['Thunder Reel', 'Every 3 fish, reel the next 35% faster'],
  ['Frost Gem', 'Freeze the stage timer for 2s at 5s left'],
  ['Ember Coil', '+18% reel speed at combo 2 or higher'],
  ['Twin Mirror', '+8% Perfect radius next cast after a Perfect'],
  ['Anchor Claw', '40 ms less hold per boss beat with a force gauge'],
  ['Sail Feather', '900 ms longer to rehook a boss'],
  ['Lantern Eye', '+12% hook radius for deep fish'],
  ['Polar Spool', '+1s at 2 and 4 clean boss beats'],
  ['Star Compass', '+10% fish hook radius near either bank'],
  ['Reed Knot', 'Reel an empty hook 30% faster'],
  ['Crescent Pearl', '+12% fish hook radius next cast after a tool'],
  ['Salvage Bell', 'First unshielded bomb costs 2s instead of 4s'],
  ['Prism Spine', '+12% Perfect radius for 0.5s after a fish turns'],
  ['Storm Fin', '+20% fish reel speed under 10s'],
  ['Coral Crest', '+10% boss rehook radius'],
  ['Abyss Ink', '30 ms more to release after clean beats 2 and 4'],
  ['Sun Relic', '+2s on your first Perfect or clean beat'],
] as const

export const pairs = [
  [1, 3, 'Dragon Grip', '+8% boss hook and rehook radius'],
  [4, 6, 'Perfect Harmony', '+3s instead of +2s on first Crown bonus'],
  [5, 8, 'Unbreakable', 'Thread also saves a streak on first can or tire'],
  [2, 9, 'Overdrive', 'Thunder boosts two fish instead of one'],
  [7, 10, 'Frozen Time', '+1s on the first Perfect in the last 10s'],
  [11, 12, 'Twin Flame', 'Perfect at combo 2+ speeds up the next reel by 15%'],
  [13, 16, 'Steady Anchor', '30 ms less hold on the first beat'],
  [17, 18, 'Second Cast', 'Aim 12% slower after missing near a bank'],
  [19, 20, 'Safe Passage', 'Reel the next fish 20% faster after a tool, once'],
  [21, 22, 'Flash Prism', '+1s for a Perfect on a turning fish in the last 10s, once'],
  [14, 23, 'Return Tide', 'Boss moves 12% slower on return'],
  [15, 24, 'Deep Signal', '+1s on the first deep boss hook'],
] as const

export const rods = ['Bamboo Rod', 'Reinforced Rod', 'Ocean Rod', 'Elemental Rod', 'Celestial Rod', 'Abyssal Rod', 'Legendary Rod'] as const
// The original two rod cells sit between Thunder Reel and Frost Gem.
export function charmCell(id: number) {
  return id <= 9 ? id - 1 : id + 1
}

export type Loadout = (number | null)[]
export function charmRanks(pond: readonly number[], earned: readonly number[] = []) {
  return rewardStages.map((stage, i) => Math.max(pond[stage - 1] || 0, earned[i] || 0))
}

export function gear(ranks: readonly number[], saved?: unknown, tuning = true, disabledPair = '') {
  const owned = charms.map((_, i) => i + 1).filter(id => ranks[id - 1] > 0)
  const count = owned.length
  const slots = count >= 6 ? 3 : count >= 3 ? 2 : count ? 1 : 0
  const raw = Array.isArray(saved) ? saved : [1, 2, 4, ...owned.filter(id => ![1,2,4].includes(id))].filter(id => owned.includes(id))
  const ids: Loadout = Array.from({ length: slots }, (_, i) =>
    owned.includes(raw[i]) && raw.indexOf(raw[i]) === i ? raw[i] : null)
  const pair = pairs.find(([a,b,name]) => name !== disabledPair && ids.includes(a) && ids.includes(b))
  const tier = count ? 1 + Math.floor(count / 5) : 0
  const rod = rods[tier]
  const rodCell = tier < 3 ? 8 + tier : 24 + tier
  const gilded = ids.map(id => !!id && ranks[id - 1] === 3)
  return { ranks, tuning, disabledPair, owned, ids, pair, rod, rodCell, count, gilded }
}
export type Gear = ReturnType<typeof gear>

export function awardCharm(previous: number[], saved: unknown, stage: number, stars: number, earned = charmRanks(previous)) {
  const pond = previous.slice()
  pond[stage - 1] = Math.max(previous[stage - 1] || 0, stars)
  const before = gear(earned, saved)
  const ranks = charmRanks(pond, earned)
  const after = gear(ranks, before.ids)
  const prizes = rewards(stage).filter(id => ranks[id - 1] > earned[id - 1] &&
    (!earned[id - 1] || ranks[id - 1] === 3))
  const drop = prizes.some(id => !earned[id - 1])
  const gold = prizes.some(id => ranks[id - 1] === 3)
  if (drop && after.ids.length > before.ids.length) after.ids[before.ids.length] = prizes.find(id => !earned[id - 1])!
  return { pond, ranks, prizes, adventureLoadout: after.ids, drop, gold }
}

// Only evaluate equipment on user input. Some charms work solely through their partner.
export function charmScore(id: number, stage: number, ids: Loadout, disabledPair: string) {
  const level = pondStages[stage - 1]
  const boss = !!level.boss
  const rehook = !!level.coast?.rehook
  const pair = pairs.find(([a,b,label]) => label !== disabledPair && (a === id || b === id) &&
    ids.includes(a === id ? b : a))
  if (boss) {
    if (id === 3) return 12
    if (id === 13 && level.coast) return 11
    if (id === 16 || id === 24 && level.coast) return 8
    if (id === 25) return 6
    if (rehook && [7,14,23].includes(id)) return id === 7 ? 7 : 10
    if (pair && (id === 1 || id === 15 && level.coast)) return 7
  } else {
    if (id === 1) return 10
    if (id === 2) return 8
    if (id === 8) return level.metric === 'combo' ? 15 : 0
    if ([4,6,7,12,21].includes(id)) return level.metric === 'perfect' ? 12 : 4
    if (id === 19) return level.tool ? 12 : 0
    if ([9,10,11,15,17,18,22,25].includes(id)) return 6
  }
  if (id === 20 && (level.hazard === 'bomb' || level.tool && pair)) return 7
  if (id === 5 && (level.hazard === 'can' || level.hazard === 'tire' ||
    stage >= 41 && !boss && stage !== 59)) return 5
  return 0
}

export function autoEquip(equipped: Gear, stage: number): Loadout {
  const { owned, disabledPair, ids } = equipped
  let best = -1
  let result = ids
  function visit(pick: number[], start: number) {
    if (pick.length === ids.length) {
      const scores = pick.map(id => charmScore(id, stage, pick, disabledPair))
      const combo = pairs.some(([a,b,name]) => name !== disabledPair &&
        scores[pick.indexOf(a)] > 0 && scores[pick.indexOf(b)] > 0)
      const score = scores.reduce<number>((sum, n) => sum + n, combo ? 6 : 0)
      if (score > best) {
        best = score
        result = pick
      }
      return
    }
    for (let i = start; i < owned.length; i++) visit([...pick, owned[i]], i + 1)
  }
  visit([], 0)
  return result
}

export function createEffects({ count, ids, pair }: Gear) {
  const synergy = pair?.[2]
  return {
    synergy,
    scale: ids.includes(1), heavy: ids.includes(2), tendon: ids.includes(3),
    crystal: ids.includes(4), shell: ids.includes(5), crown: ids.includes(6),
    moon: ids.includes(7), thread: ids.includes(8), thunder: ids.includes(9),
    frost: ids.includes(10), ember: ids.includes(11), mirror: ids.includes(12),
    claw: ids.includes(13), sail: ids.includes(14), lantern: ids.includes(15), polar: ids.includes(16),
    compass: ids.includes(17), reed: ids.includes(18), pearl: ids.includes(19), bell: ids.includes(20),
    prism: ids.includes(21), storm: ids.includes(22), crest: ids.includes(23), ink: ids.includes(24),
    sun: ids.includes(25), frozenTime: synergy === 'Frozen Time',
    passage: synergy === 'Safe Passage', flash: synergy === 'Flash Prism',
    signal: synergy === 'Deep Signal',
    bonus: 0, freezeLeft: 2000, highBeat: 0, inkReady: false, firstBeat: true,
    nextMirror: false, nextPearl: false, castMirror: false, castPearl: false,
    flame: false, safe: false, boosted: false, late: false, turned: false, chain: false,
    second: false, returnTide: false, bankMiss: false,
    speed: count * 0.004 + (ids.includes(2) ? 0.12 : 0),
    slow: false, fish: 0, charges: 0, message: '', until: 0,
  }
}
export type Effects = ReturnType<typeof createEffects>
