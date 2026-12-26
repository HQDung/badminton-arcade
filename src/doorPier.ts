// The side bridge and the deck under the door, planked and railed like the footbridge.
import { pile, railing } from './clubShapes'
import { doorBridge, doorDeck } from './doorPierLayout'
import type { Piece } from './peopleShapes'
import { deckColors } from './sunsetSky'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => unknown
type Put = (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number) => void

export function makeDoorPier(block: Block, put: Put, metal: string): void {
  // The footbridge's own planks end at its edge; these begin there.
  const start = 28.75
  for (const { x0, x1, z0, z1 } of [{ ...doorBridge, z1: start }, doorDeck]) {
    const x = (x0 + x1) / 2
    block(deckColors.frame, x, -0.02, (z0 + z1) / 2, x1 - x0 + 0.3, 0.16, z1 - z0 + 0.1)
    for (let z = z0 + 0.15, i = 0; z < z1; z += 0.3, i++) block(i % 2 ? deckColors.light : deckColors.dark, x, 0.057, z, x1 - x0 + 0.2, 0.01, 0.28)
  }
  const rail = (ax: number, az: number, bx: number, bz: number) =>
    put(railing(Math.hypot(bx - ax, bz - az), metal), (ax + bx) / 2, 0.05, (az + bz) / 2, ax === bx ? Math.PI / 2 : 0)
  const { x0, x1, z0, z1 } = doorDeck
  for (const x of [doorBridge.x0, doorBridge.x1]) rail(x, z1, x, start + 0.2)
  for (const x of [x0, x1]) rail(x, z0, x, z1)
  rail(x0, z0, x1, z0)
  rail(x0, z1, doorBridge.x0, z1)
  rail(doorBridge.x1, z1, x1, z1)
  for (const x of [x0 + 0.3, x1 - 0.3]) for (const z of [z0 + 0.3, (z0 + z1) / 2, z1 - 0.3]) put(pile(deckColors.post, 1.15, 0.17), x, 0.05, z)
  for (const x of [doorBridge.x0 + 0.3, doorBridge.x1 - 0.3]) put(pile(deckColors.post, 1.15, 0.15), x, 0.05, 25.6)
}
