import { expect, it } from 'vitest'
import { circusFront, circusTent } from './circusLayout'
import { otherGate } from './otherSide'
import { safariGateX, safariMiddleZ } from './safariLand'
import { cityEnterables, outdoorWalkPace, shipDeck, startInside, startOutside } from './walkmap'

it('only speeds up ordinary outdoor walking', () => {
  expect(outdoorWalkPace(startOutside, true)).toBe(1.4)
  expect(outdoorWalkPace(startOutside, false)).toBe(1)
  expect(outdoorWalkPace(startInside, true)).toBe(1)
  expect(outdoorWalkPace({ x: circusTent.x, z: circusFront + 0.2 }, true)).toBe(1)
  expect(outdoorWalkPace({ x: (shipDeck.x0 + shipDeck.x1) / 2, z: (shipDeck.z0 + shipDeck.z1) / 2 }, true)).toBe(1)
  expect(outdoorWalkPace({ x: safariGateX - 5, z: safariMiddleZ }, true)).toBe(1)
  expect(outdoorWalkPace({ x: otherGate.x - 5, z: otherGate.z }, true)).toBe(1)
  for (const { interior } of cityEnterables) {
    expect(outdoorWalkPace({ x: (interior.x0 + interior.x1) / 2, z: (interior.z0 + interior.z1) / 2 }, true)).toBe(1)
  }
})
