// The 3D fishing wharf (layout in wharfLayout.ts): deck, bridge, jetty, bait hut,
// table and rowing boat, all as blocks that join the walkway's own batches.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { deckColors } from './sunsetSky'
import type { Rect } from './walkmap'
import { baitHut, wharfBoat, wharfBridge, wharfDeck, wharfGate, wharfJetty, wharfLamps, wharfTable } from './wharfLayout'
import * as items from './itemShapes'
import * as club from './clubShapes'
import { crate } from './cityShapes'
import type { Piece } from './peopleShapes'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => Mesh

type Put = (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number) => void

export function buildFishingWharf(block: Block, shine: Put, put: Put, seaY: number) {
  const metal = '#403b42'
  const red = '#c8452f'
  const cream = '#fff0d2'
  const timber = '#8d6240'
  const foot = seaY - 0.18

  // Planks lie across the way out, on a frame that stands on posts in the sea.
  const deck = ({ x0, x1, z0, z1 }: Rect, from = z1) => {
    const x = (x0 + x1) / 2
    block(deckColors.frame, x, -0.02, (z0 + from) / 2, x1 - x0 + 0.5, 0.16, from - z0 + 0.25)
    for (let z = z0, i = 0; z < from; z += 0.3, i++) {
      block(i % 2 ? deckColors.light : deckColors.dark, x, 0.057, z + 0.05, x1 - x0 + 0.45, 0.01, 0.28)
    }
  }
  deck(wharfBridge, -10.2)
  deck(wharfDeck)
  deck(wharfJetty, wharfDeck.z0 - 0.15)
  const posts = [
    ...[wharfDeck.x0, -77, wharfBridge.x0, wharfBridge.x1, -65, wharfDeck.x1].flatMap((x) => [wharfDeck.z0, -21.8, wharfDeck.z1].map((z) => [x, z])),
    ...[wharfJetty.x0, wharfJetty.x1].flatMap((x) => [-32, wharfJetty.z0].map((z) => [x, z])),
    ...[wharfBridge.x0, wharfBridge.x1].map((x) => [x, wharfGate.z]),
  ]
  for (const [x, z] of posts) put(club.pile(deckColors.post, -foot, 0.21), x, -0.03, z)

  const rail = (ax: number, az: number, bx: number, bz: number) => {
    put(club.railing(Math.abs(bx - ax) + Math.abs(bz - az), metal), (ax + bx) / 2, 0.05, (az + bz) / 2, ax === bx ? Math.PI / 2 : 0)
  }
  const [west, east] = [wharfDeck.x0 - 0.2, wharfDeck.x1 + 0.2]
  const [south, north] = [wharfDeck.z0 - 0.2, wharfDeck.z1 + 0.2]
  for (const [side, end] of [[wharfBridge.x0 - 0.2, west], [wharfBridge.x1 + 0.2, east]]) {
    rail(side, -10.3, side, north)
    rail(side, north, end, north)
  }
  for (const [side, end] of [[wharfJetty.x0 - 0.2, west], [wharfJetty.x1 + 0.2, east]]) {
    rail(side, south, end, south)
    rail(side, south, side, wharfJetty.z0 + 1.6)
  }
  rail(east, south, east, north)
  // Open where the boat lies alongside.
  rail(west, south, west, wharfBoat.z - 1.2)
  rail(west, wharfBoat.z + 1.2, west, north)

  // The red gate over the bridge.
  put(club.seaGate(wharfGate.half + 0.2, red, metal), -71, 0.05, wharfGate.z)
  // A fish hangs from it: no words needed.
  put(items.move(items.fish('#f0b03f', '#e0862f', '#ffd27a'), 0, 0, 0, Math.PI / 2, 1.15), -71, 2.36, wharfGate.z)
  for (const dx of [-0.3, 0.3]) put(club.chain(0.3, metal), -71 + dx, 2.68, wharfGate.z)

  // The bait hut looks north, at whoever comes over the bridge.
  {
    const x = (baitHut.x0 + baitHut.x1) / 2
    const z = (baitHut.z0 + baitHut.z1) / 2
    const w = baitHut.x1 - baitHut.x0
    const d = baitHut.z1 - baitHut.z0
    const front = baitHut.z1
    put(club.baitHutPieces(w, d, '#5f8f8a', red, cream), x, 0.05, z)
    // Tubs of bait on the counter, an ice chest on a crate and a barrel by the wall.
    for (let i = 0; i < 4; i++) {
      put(items.bucket(0.17, 0.24, '#7a8f92', '#dfe6e4', ['#f0a03f', '#d9685a', '#8ec07a', '#f3dc8a'][i]), x - 1.5 + i, 1.2, front + 0.05)
    }
    put(crate(0.58, 0.46, '#a77b4e'), baitHut.x1 + 0.35, 0.06, z + 0.9)
    put(club.iceChest(), baitHut.x1 + 0.35, 0.52, z + 0.9)
    put(items.barrel(0.28, 0.7), baitHut.x1 + 0.4, 0.06, z + 0.1)
    put([items.bar(metal, [[0, 0.1, 0, 0.012], [0, 0.42, 0, 0.012]], { sides: 6 }), items.spun(metal, [[0, 0.06], [0.07, 0.07], [0.17, 0.02], [0.18, 0.04], [0.06, 0.12], [0, 0.13]])], x, 2.16, front + 0.2)
    shine(club.lampGlass('#ffdf9a', 0.11, 0.17), x, 2.13, front + 0.2)
  }

  // A long table with a bench on either side.
  {
    const { x, z } = wharfTable
    put(club.longTable(3.2), x, 0.05, z)
    put(items.platter(0.32), x - 0.7, 0.97, z)
    put(items.teapot(0.12, '#58888c', '#3f6a6e'), x + 0.6, 0.97, z + 0.2, 0.7)
    put(items.cup(0.06, '#f0b03f'), x + 1, 0.97, z - 0.2)
    put(items.cup(0.06, '#fff0d2'), x + 0.25, 0.97, z - 0.25)
  }

  // Lamps at the corners, and one at the end of the jetty.
  for (const { x, z } of wharfLamps) {
    put(club.harbourLamp(metal), x, 0.03, z)
    shine(club.lampGlass('#ffe3a8', 0.165, 0.34), x, 2.31, z)
  }

  // A rowing boat tied up on the west side.
  {
    const { x, z } = wharfBoat
    put(items.rowBoat(1.5, 4.4, 0.62), x, seaY - 0.1, z)
    put(items.oar(2.7), x + 0.22, seaY + 0.42, z, 0.08)
    // Bollard and rope.
    put([items.spun(timber, [[0, 0], [0.13, 0], [0.115, 0.36], [0.16, 0.42], [0.165, 0.5], [0.12, 0.56], [0, 0.58]])], wharfDeck.x0 + 0.1, 0.05, z + 1)
    put([items.bar('#e8d8b0', [[0.6, 0.42, 0, 0.025], [0.05, 0.12, 0, 0.025], [-0.5, 0.05, 0, 0.025]], { sides: 6 })], wharfDeck.x0 - 0.5, 0, z + 1)
  }
}
