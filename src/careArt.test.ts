import { expect, it } from 'vitest'
import { careOf } from './careArt'
import { befriend, emptyFriends, openHearts } from './friends'

it('makes friends first, and looks after them after that, by their sort', () => {
  let save = { ...openHearts(emptyFriends()), chapter: 16 }
  const ids = ['plant:tre', 'animal:voi', 'animal:sutu', 'ghost:do'] as const
  expect(ids.map((id) => careOf(save, id))).toEqual(['hug', 'pet', 'rub', 'charm'])
  for (const id of ids) save = befriend(save, id)
  expect(ids.map((id) => careOf(save, id))).toEqual(['water', 'pet', 'rub', 'incense'])
})
