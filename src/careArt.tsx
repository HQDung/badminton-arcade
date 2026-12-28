import type { Befriending } from './befriendFx.hot'
import { heartsOf, type FriendId, type FriendsSave } from './friends'
import { animalKinds, type AnimalId } from './safariKinds'

/** What the one button does for this friend: the first heart is making friends, after that looking after them. */
export function careOf(save: FriendsSave, id: FriendId): Befriending {
  const [kind, name] = id.split(':'), first = !heartsOf(save, id)
  if (kind === 'ghost') return first ? 'charm' : 'incense'
  if (kind === 'plant') return first ? 'hug' : 'water'
  return animalKinds[name as AnimalId].fierce ? 'rub' : 'pet'
}

const heart = 'M12 20C6 15.5 3 12.5 3 9a4.5 4.5 0 0 1 9-1.5A4.5 4.5 0 0 1 21 9c0 3.5-3 6.5-9 11Z'
const hand = 'M8 12V6a1.5 1.5 0 0 1 3 0v5-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v6-2a1.5 1.5 0 0 1 3 0v4c0 4-2.5 6-6 6s-5-1.5-6.5-4L4.5 14a1.6 1.6 0 0 1 2.6-1.8Z'
const paths: Record<Befriending, string> = {
  hug: heart, charm: 'M7 3h10v18l-5-2.5L7 21ZM10 7h4M9.5 10.5h5M12 8v8',
  water: 'M4 10h10v9H4ZM14 12l6-4 1 2-7 6M6 10a3 3 0 0 1 6 0', pet: hand, rub: `${hand}M2 6c1-2 3-3 5-3`, incense: 'M9 21V9M12 21V6M15 21V9M9 6c-1-2 1-2 0-4M15 6c-1-2 1-2 0-4',
}
/** A friend made for the first time shows a heart, whatever is done; after that, what is done. */
export function CareIcon({ care, first }: { care: Befriending; first: boolean }) {
  return <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={first ? heart : paths[care]} /></svg>
}
