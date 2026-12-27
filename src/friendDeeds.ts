// What the animals and ghosts give a heart for. Pure rules: no DOM, no Babylon.
import { giveHeart, heartsOf, type FriendsSave } from './friends'
import { animalKinds, type AnimalId } from './safariKinds'

export type Deed = { heart: 1 | 2 | 3; how: 'fed' | 'pet' | 'rub' | 'trick' | 'walk' }
/** `fed` and `trick` are had by watching, `pet` and `rub` take a press, `walk` takes some seconds of it. */
export function animalDeed(save: FriendsSave, animal: { id: AnimalId; x: number; z: number; tame: number; act: number; stride: number }, me: { x: number; z: number }): Deed | null {
  const id = `animal:${animal.id}` as const, hearts = heartsOf(save, id), far = Math.hypot(animal.x - me.x, animal.z - me.z), fierce = !!animalKinds[animal.id].fierce
  const deed: Deed | null = hearts === 0 ? animal.tame > 20 && far < 14 ? { heart: 1, how: 'fed' } : null
    : hearts === 1 ? animal.tame > 0 && far < 4.5 ? { heart: 2, how: fierce ? 'rub' : 'pet' } : null
      : hearts === 3 ? null
        : fierce ? animal.tame > 0 && animal.stride > 0.3 && far < 6 ? { heart: 3, how: 'walk' } : null
          : animal.act > 0 && far < 14 ? { heart: 3, how: 'trick' } : null
  return deed && giveHeart(save, id, deed.heart) !== save ? deed : null
}

/** A ghost's trick seen to its end: `nth` is which of its tricks it was, for those that play three in a visit. */
export function ghostWatched(save: FriendsSave, ghost: string, nth?: number): FriendsSave {
  const id = `ghost:${ghost}` as const
  return giveHeart(save, id, (nth ?? heartsOf(save, id) + 1) as 1 | 2 | 3)
}
