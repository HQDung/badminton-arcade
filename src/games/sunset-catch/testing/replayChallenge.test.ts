import { expect, it } from 'vitest'
import { decodePin } from '../modes/challenge/catchCard'

it('validates pinned record data before showing it in Journal', () => {
  const pin = { kind: 'minnow', cm: 25, previous: 22, region: 'Sea', rod: 0 }
  expect(decodePin(JSON.stringify(pin))).toEqual(pin)
  expect(decodePin(JSON.stringify({ ...pin, cm: 22 }))).toBeNull()
  expect(decodePin(JSON.stringify({ ...pin, region: {} }))).toBeNull()
})
