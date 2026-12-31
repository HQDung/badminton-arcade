import { expect, it } from 'vitest'
import { circusFront, circusTent } from './circusLayout'
import { otherGate } from './otherSide'
import { safariGateX, safariMiddleZ } from './safariLand'
import { cityEnterables, lobbySprintPace, lobbyWalkPace, outdoorWalkPace, resolveLobbyWalkPace, shipDeck, startInside, startOutside, walkSpeed } from './walkmap'

const passagePoint = { x: 0, z: 19.2 }

it('uses 1.4x base pace across shared lobby (foyer, passage, plaza) when open or closed', () => {
  expect(lobbyWalkPace).toBe(1.4)
  expect(outdoorWalkPace(startInside, false)).toBe(1.4)
  expect(outdoorWalkPace(startInside, true)).toBe(1.4)
  expect(outdoorWalkPace(passagePoint, true)).toBe(1.4)
  expect(outdoorWalkPace(passagePoint, false)).toBe(1.4)
  expect(outdoorWalkPace(startOutside, true)).toBe(1.4)
  expect(outdoorWalkPace(startOutside, false)).toBe(1.4)
})

it('uses 2x walkSpeed (not double-multiplied) when sprint is enabled for free lobby walking', () => {
  expect(lobbySprintPace).toBe(2)
  expect(walkSpeed * lobbySprintPace).toBeCloseTo(5.7, 5)
  for (const point of [startInside, passagePoint, startOutside]) {
    for (const open of [false, true]) {
      expect(resolveLobbyWalkPace(point, open, false, true)).toBe(1.4)
      expect(resolveLobbyWalkPace(point, open, true, true)).toBe(2)
      expect(resolveLobbyWalkPace(point, open, true, false)).toBe(1.4)
    }
  }
})

it('keeps dedicated paces for shops, circus, ship deck, safari, and other side even with sprint', () => {
  const specialPoints = [
    { x: circusTent.x, z: circusFront + 0.2 },
    { x: (shipDeck.x0 + shipDeck.x1) / 2, z: (shipDeck.z0 + shipDeck.z1) / 2 },
    { x: safariGateX - 5, z: safariMiddleZ },
    { x: otherGate.x - 5, z: otherGate.z },
    ...cityEnterables.map(({ interior }) => ({ x: (interior.x0 + interior.x1) / 2, z: (interior.z0 + interior.z1) / 2 })),
  ]
  for (const point of specialPoints) {
    expect(outdoorWalkPace(point, true)).toBe(1)
    expect(resolveLobbyWalkPace(point, true, true, true)).toBe(1)
  }
})
