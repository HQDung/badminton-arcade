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

/** Another lost level. Whoever was bitten for a different one stays so; together they never cover the map. */
export function flood(bites: readonly Bite[], level: number, folk: readonly Mortal[], random: () => number): readonly Bite[] {
  const others = bites.filter((bite) => bite.level !== level), ill = new Set(others.flatMap((bite) => bite.who))
  const hit = new Set(folk.filter((one) => ill.has(one.id)).map((one) => one.area))
  const free = [...new Set(folk.map((one) => one.area))].filter((area) => !hit.has(area))
  while (hit.size < areaMost && free.length) hit.add(free.splice(Math.floor(random() * free.length), 1)[0])
  const here = folk.filter((one) => hit.has(one.area)), well = here.filter((one) => !ill.has(one.id))
  // With everybody there bitten already, some of them wait for this level instead.
  const bite = rollBite(level, well.length ? well : here, random)
  return [...others.map((one) => ({ ...one, who: one.who.filter((id) => !bite.who.includes(id)) })), bite]
}

export function cureOne(bites: readonly Bite[], id: string): readonly Bite[] {
  if (!bites.some((bite) => bite.who.includes(id))) return bites
  return bites.map((bite) => ({ ...bite, who: bite.who.filter((one) => one !== id) })).filter((bite) => bite.who.length)
}

export const biteAfterWin = (bites: readonly Bite[], level: number): readonly Bite[] =>
  bites.some((bite) => bite.level === level) ? bites.filter((bite) => bite.level !== level) : bites

export function readBites(raw: string | null | undefined, folk: readonly Mortal[]): readonly Bite[] {
  let list: unknown
  try {
    list = JSON.parse(raw || '[]')
  } catch {
    return []
  }
  const left = new Set(folk.map((one) => one.id)), bites: Bite[] = []
  for (const one of Array.isArray(list) ? list : []) {
    const { level, who } = (one ?? {}) as { level?: unknown; who?: unknown }
    if (!Number.isInteger(level) || (level as number) < 1 || !Array.isArray(who) || bites.some((bite) => bite.level === level)) continue
    const known = who.filter((id) => left.delete(id))
    if (known.length) bites.push({ level: level as number, who: known })
  }
  return bites
}

export const writeBites = (bites: readonly Bite[]): string => JSON.stringify(bites)
