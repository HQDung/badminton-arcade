// The 3D fishing wharf (layout in wharfLayout.ts): deck, bridge, jetty, bait hut,
// table and rowing boat, all as blocks that join the walkway's own batches.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { deckColors } from './sunsetSky'
import type { Rect } from './walkmap'
import { fromWharf, originalBaitHut, originalWharfBoat, originalWharfBridge, originalWharfDeck, originalWharfGate, originalWharfJetty, originalWharfLamps, originalWharfTable, wharfShoreX } from './wharfLayout'
import * as items from './itemShapes'
import * as club from './clubShapes'
import * as build from './buildingShapes'
import { roundedRect } from './roundShapes'
import { crate } from './cityShapes'
import type { Piece } from './peopleShapes'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => Mesh

type Put = (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number) => void

export function buildFishingWharf(block: Block, shine: Put, put: Put, seaY: number, gatePut: Put) {
  const metal = '#403b42'
  const red = '#c8452f'
  const cream = '#fff0d2'
  const timber = '#8d6240'
  const foot = seaY - 0.18

  // Planks lie across the way out, on a frame that stands on posts in the sea.
  const bridgeEnd = originalWharfBridge.z1 - (wharfShoreX - fromWharf({ x: 0, z: originalWharfBridge.z1 }).x)
  const deck = ({ x0, x1, z0, z1 }: Rect, shore = false) => {
    const x = (x0 + x1) / 2
    const end = shore ? bridgeEnd : z1
    const length = end - z0
    const frame = fromWharf({ x, z: (z0 + end) / 2 })
    block(deckColors.frame, frame.x, shore ? -0.08 : -0.02, frame.z, length + (shore ? 0 : 0.25), 0.16, x1 - x0 + (shore ? 0.45 : 0.5))
    const rows = Math.ceil(length / 0.3)
    const step = shore ? length / rows : 0.3
    for (let i = 0; i < rows; i++) {
      const plank = fromWharf({ x, z: z0 + i * step + (shore ? step / 2 : 0.05) })
      block(i % 2 ? deckColors.light : deckColors.dark, plank.x, shore ? -0.006 : 0.057, plank.z,
        shore ? step - 0.012 : 0.28, shore ? 0.016 : 0.01, x1 - x0 + 0.45)
    }
  }
  deck(originalWharfBridge, true)
  deck(originalWharfDeck)
  deck({ ...originalWharfJetty, z1: originalWharfDeck.z0 - 0.15 })
  const posts = [
    ...[originalWharfDeck.x0, -77, originalWharfBridge.x0, originalWharfBridge.x1, -65, originalWharfDeck.x1].flatMap((x) => [originalWharfDeck.z0, -21.8, originalWharfDeck.z1].map((z) => [x, z])),
    ...[originalWharfJetty.x0, originalWharfJetty.x1].flatMap((x) => [-32, originalWharfJetty.z0].map((z) => [x, z])),
    ...[originalWharfBridge.x0, originalWharfBridge.x1].map((x) => [x, originalWharfGate.z]),
  ]
  for (const [x, z] of posts) put(club.pile(deckColors.post, -foot, 0.21), x, -0.03, z)

  const rail = (ax: number, az: number, bx: number, bz: number) => {
    put(club.railing(Math.abs(bx - ax) + Math.abs(bz - az), metal), (ax + bx) / 2, 0.05, (az + bz) / 2, ax === bx ? Math.PI / 2 : 0)
  }
  const [west, east] = [originalWharfDeck.x0 - 0.2, originalWharfDeck.x1 + 0.2]
  const [south, north] = [originalWharfDeck.z0 - 0.2, originalWharfDeck.z1 + 0.2]
  for (const [side, end] of [[originalWharfBridge.x0 - 0.2, west], [originalWharfBridge.x1 + 0.2, east]]) {
    rail(side, bridgeEnd, side, north)
    rail(side, north, end, north)
  }
  for (const [side, end] of [[originalWharfJetty.x0 - 0.2, west], [originalWharfJetty.x1 + 0.2, east]]) {
    rail(side, south, end, south)
    rail(side, south, side, originalWharfJetty.z0 + 1.6)
  }
  rail(east, south, east, north)
  // Open where the boat lies alongside.
  rail(west, south, west, originalWharfBoat.z - 1.2)
  rail(west, originalWharfBoat.z + 1.2, west, north)

  // Keep the gate and its attached sign in a dedicated see-through group.
  gatePut(club.seaGate(originalWharfGate.half + 0.2, red, metal), -71, 0.05, originalWharfGate.z)
  gatePut([build.panel('#2f6fa8', roundedRect(1.98, 0.58, 0.12, 6), 0, 0, 0, 0.1)], -71, 3.12, originalWharfGate.z + 0.10)
  gatePut(items.move(items.fish('#f0b03f', '#e0862f', '#ffd27a'), 0, 0, 0, Math.PI / 2, 0.55), -71.67, 3.12, originalWharfGate.z + 0.19)

  // The bait hut looks north, at whoever comes over the bridge.
  {
    const x = (originalBaitHut.x0 + originalBaitHut.x1) / 2
    const z = (originalBaitHut.z0 + originalBaitHut.z1) / 2
    const w = originalBaitHut.x1 - originalBaitHut.x0
    const d = originalBaitHut.z1 - originalBaitHut.z0
    const front = originalBaitHut.z1
    put(club.baitHutPieces(w, d, '#5f8f8a', red, cream), x, 0.05, z)
    // Tubs of bait on the counter, an ice chest on a crate and a barrel by the wall.
    for (let i = 0; i < 4; i++) {
      put(items.bucket(0.17, 0.24, '#7a8f92', '#dfe6e4', ['#f0a03f', '#d9685a', '#8ec07a', '#f3dc8a'][i]), x - 1.5 + i, 1.2, front + 0.05)
    }
    put(crate(0.58, 0.46, '#a77b4e'), originalBaitHut.x1 + 0.35, 0.06, z + 0.9)
    put(club.iceChest(), originalBaitHut.x1 + 0.35, 0.52, z + 0.9)
    put(items.barrel(0.28, 0.7), originalBaitHut.x1 + 0.4, 0.06, z + 0.1)
    put([items.bar(metal, [[0, 0.1, 0, 0.012], [0, 0.42, 0, 0.012]], { sides: 6 }), items.spun(metal, [[0, 0.06], [0.07, 0.07], [0.17, 0.02], [0.18, 0.04], [0.06, 0.12], [0, 0.13]])], x, 2.16, front + 0.2)
    shine(club.lampGlass('#ffdf9a', 0.11, 0.17), x, 2.13, front + 0.2)
  }

  // A long table with a bench on either side.
  {
    const { x, z } = originalWharfTable
    put(club.longTable(3.2), x, 0.05, z)
    put(items.platter(0.32), x - 0.7, 0.97, z)
    put(items.teapot(0.12, '#58888c', '#3f6a6e'), x + 0.6, 0.97, z + 0.2, 0.7)
    put(items.cup(0.06, '#f0b03f'), x + 1, 0.97, z - 0.2)
    put(items.cup(0.06, '#fff0d2'), x + 0.25, 0.97, z - 0.25)
  }

  // Lamps at the corners, and one at the end of the jetty.
  for (const { x, z } of originalWharfLamps) {
    put(club.harbourLamp(metal), x, 0.03, z)
    shine(club.lampGlass('#ffe3a8', 0.165, 0.34), x, 2.31, z)
  }

  // A rowing boat tied up on the west side.
  {
    const { x, z } = originalWharfBoat
    put(items.rowBoat(1.5, 4.4, 0.62), x, seaY - 0.1, z)
    put(items.oar(2.7), x + 0.22, seaY + 0.42, z, 0.08)
    // Bollard and rope.
    put([items.spun(timber, [[0, 0], [0.13, 0], [0.115, 0.36], [0.16, 0.42], [0.165, 0.5], [0.12, 0.56], [0, 0.58]])], originalWharfDeck.x0 + 0.1, 0.05, z + 1)
    put([items.bar('#e8d8b0', [[0.6, 0.42, 0, 0.025], [0.05, 0.12, 0, 0.025], [-0.5, 0.05, 0, 0.025]], { sides: 6 })], originalWharfDeck.x0 - 0.5, 0, z + 1)
  }
}
