import { expect, it } from 'vitest'
import { diffGokuPresence, initialGokuPresence, resetGokuPresence, type GokuPresenceState } from './gokuClub'
import type { ClubGoku } from './multiplayer/clubProtocol'

it('applies late-join snapshots without replaying old actions and fires each live sequence once', () => {
  const snapshot: ClubGoku = { form: 'gold', transformSeq: 4, kamehamehaSeq: 2 }
  const state = initialGokuPresence(snapshot)
  expect(state).toEqual({ transformSeq: 4, kamehamehaSeq: 2, form: 'gold' })
  expect(diffGokuPresence(state, snapshot)).toEqual({ transform: false, kamehameha: false })
  expect(diffGokuPresence(state, { form: 'gold', transformSeq: 4, kamehamehaSeq: 2 }))
    .toEqual({ transform: false, kamehameha: false })

  expect(diffGokuPresence(state, { form: 'base', transformSeq: 5, kamehamehaSeq: 2 }))
    .toEqual({ transform: true, kamehameha: false })
  expect(state).toEqual({ transformSeq: 5, kamehamehaSeq: 2, form: 'base' })
  expect(diffGokuPresence(state, { form: 'base', transformSeq: 5, kamehamehaSeq: 2 }))
    .toEqual({ transform: false, kamehameha: false })

  expect(diffGokuPresence(state, { form: 'gold', transformSeq: 5, kamehamehaSeq: 2 }))
    .toEqual({ transform: false, kamehameha: false, applyForm: 'gold' })

  expect(diffGokuPresence(state, { form: 'gold', transformSeq: 5, kamehamehaSeq: 3 }))
    .toEqual({ transform: false, kamehameha: true })
  expect(diffGokuPresence(state, { form: 'gold', transformSeq: 5, kamehamehaSeq: 3 }))
    .toEqual({ transform: false, kamehameha: false })

  // An older or duplicate snapshot is ignored, and a missing field means the peer is not Goku.
  expect(diffGokuPresence(state, { form: 'base', transformSeq: 4, kamehamehaSeq: 1 }))
    .toEqual({ transform: false, kamehameha: false })
  expect(state).toEqual({ transformSeq: 5, kamehamehaSeq: 3, form: 'gold' })
  expect(diffGokuPresence(state, undefined)).toEqual({ transform: false, kamehameha: false })
})

it('resets per-avatar sequence state for a reused or departed avatar', () => {
  const state: GokuPresenceState = { transformSeq: 7, kamehamehaSeq: 4, form: 'gold' }
  const snapshot: ClubGoku = { form: 'base', transformSeq: 11, kamehamehaSeq: 6 }
  resetGokuPresence(state, snapshot)
  expect(state).toEqual({ transformSeq: 11, kamehamehaSeq: 6, form: 'base' })
  expect(diffGokuPresence(state, snapshot)).toEqual({ transform: false, kamehameha: false })
  resetGokuPresence(state, undefined)
  expect(state).toEqual({ transformSeq: 0, kamehamehaSeq: 0, form: 'base' })
})
