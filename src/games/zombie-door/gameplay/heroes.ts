// What a skin brings into the fight (owner, 2027-01-01): every one of them is tougher and stronger than the plain player, and fights with a skill
// of its own. The phone and the room both read it from the look. A new `character` does not build until it has its line here.
import { readAppearance, type Appearance } from '../../../characterAppearance.ts'
import type { Me } from './guard'

export type Hero = {
  /** Bites they take before they fall. */
  readonly power: number
  /** What one blow of their racket does. */
  readonly blow: number
  /** A beam instead of the racket, and what one blow of it does before and after they have transformed. */
  readonly beam?: readonly [base: number, changed: number]
}
/** Bites the plain player takes (owner, 2027-01-01: 3 was far too few). */
export const fullPower = 6
export const plain: Hero = { power: fullPower, blow: 1 }
export const heroes: Readonly<Record<NonNullable<Appearance['character']>, Hero>> = {
  goku: { power: 10, blow: 2, beam: [2, 3] },
  harry: { power: 8, blow: 2 },
}
export function heroOf(look: string | null | undefined): Hero {
  const { character } = readAppearance(look ?? null)
  return character ? heroes[character] : plain
}

/** Somebody comes as this hero: whole in the calm, never healed by it in a fight. */
export function wear(me: Me, hero: Hero, whole = true) {
  me.power = whole ? hero.power : Math.min(me.power, hero.power)
  me.hero = hero
  me.changed = false
}
/** They have transformed: their beam is stronger until the level is over. */
export function change(me: Me): boolean {
  if (me.changed || !me.hero.beam) return false
  me.changed = true
  return true
}
