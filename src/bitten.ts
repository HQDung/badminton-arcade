// Who was bitten when a level beyond the door was lost: a few places, never the whole
// map, and other people and animals each time. No DOM or Babylon.
export type FolkArea = 'street' | 'square' | 'park' | 'lane' | 'plaza'
export type Mortal = { id: string; area: FolkArea; beast?: boolean }
/** The lost level, and everybody who is still a zombie. */
export type Bite = { level: number; who: readonly string[] }

export const biteStorageKey = 'badminton-arcade.bitten'
export const areaMost = 3

export function rollBite(level: number, folk: readonly Mortal[], random: () => number): Bite {
  const left = [...new Set(folk.map((one) => one.area))]
  const who: string[] = []
  for (let n = 1 + Math.floor(random() * areaMost); n > 0 && left.length; n--) {
    const [area] = left.splice(Math.floor(random() * left.length), 1)
    const here = folk.filter((one) => one.area === area)
    // Anything from one of them to all of them.
    for (let m = 1 + Math.floor(random() * here.length); m > 0; m--) who.push(here.splice(Math.floor(random() * here.length), 1)[0].id)
  }
  // Ducks alone would be a poor flood: a person of one of the places is bitten too.
  const beasts = new Set(folk.filter((one) => one.beast).map((one) => one.id))
  if (who.every((id) => beasts.has(id))) {
    const areas = new Set(folk.filter((one) => who.includes(one.id)).map((one) => one.area))
    const people = folk.filter((one) => !one.beast), near = people.filter((one) => areas.has(one.area))
    // With nobody living in those places, somewhere else has one, and one place less is hit.
    const from = near.length ? near : people
    if (from.length) {
      if (!near.length && areas.size >= areaMost) {
        const [drop] = areas
        for (const one of folk) if (one.area === drop && who.includes(one.id)) who.splice(who.indexOf(one.id), 1)
      }
      who.push(from[Math.floor(random() * from.length)].id)
    }
  }
  return { level, who }
}

export function cureOne(bite: Bite | null, id: string): Bite | null {
  if (!bite?.who.includes(id)) return bite
  const who = bite.who.filter((one) => one !== id)
  return who.length ? { ...bite, who } : null
}

export const biteAfterWin = (bite: Bite | null, level: number): Bite | null => bite && level >= bite.level ? null : bite

export function readBite(raw: string | null | undefined, folk: readonly Mortal[]): Bite | null {
  try {
    const { level, who } = JSON.parse(raw || 'null') as { level?: unknown; who?: unknown }
    if (!Number.isInteger(level) || (level as number) < 1 || !Array.isArray(who)) return null
    const known = folk.filter((one) => who.includes(one.id)).map((one) => one.id)
    return known.length ? { level: level as number, who: who.filter((id) => known.includes(id)) } : null
  } catch {
    return null
  }
}

export const writeBite = (bite: Bite | null): string => JSON.stringify(bite)
