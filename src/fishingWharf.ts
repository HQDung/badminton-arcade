// The 3D fishing wharf (layout in wharfLayout.ts): deck, bridge, jetty, bait hut,
// table and rowing boat, all as blocks that join the walkway's own batches.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { deckColors } from './sunsetSky'
import type { Rect } from './walkmap'
import { baitHut, wharfBoat, wharfBridge, wharfDeck, wharfGate, wharfJetty, wharfLamps, wharfTable } from './wharfLayout'
import * as items from './itemShapes'
import type { Piece } from './peopleShapes'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => Mesh

type Put = (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number) => void

export function buildFishingWharf(block: Block, glow: Block, put: Put, seaY: number) {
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
  for (const [x, z] of posts) block(deckColors.post, x, foot / 2 - 0.03, z, 0.38, -foot, 0.38)

  const rail = (ax: number, az: number, bx: number, bz: number) => {
    const w = Math.abs(bx - ax)
    const d = Math.abs(bz - az)
    const long = w + d
    const x = (ax + bx) / 2
    const z = (az + bz) / 2
    block(metal, x, 1.02, z, w + 0.11, 0.1, d + 0.11)
    block(metal, x, 0.5, z, w + 0.09, 0.09, d + 0.09)
    const n = Math.max(1, Math.round(long / 1.35))
    for (let i = 0; i <= n; i++) block(metal, ax + (bx - ax) * i / n, 0.55, az + (bz - az) * i / n, 0.1, 1, 0.1)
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
  for (const side of [-1, 1]) {
    const x = -71 + side * (wharfGate.half + 0.2)
    block(red, x, 1.65, wharfGate.z, 0.3, 3.3, 0.3)
    block(metal, x, 0.2, wharfGate.z, 0.42, 0.4, 0.42)
  }
  block(red, -71, 3.35, wharfGate.z, 6, 0.26, 0.4)
  block('#a93522', -71, 3.56, wharfGate.z, 6.6, 0.16, 0.52)
  block(red, -71, 2.8, wharfGate.z, 4.7, 0.16, 0.2)
  // A fish hangs from it: no words needed.
  put(items.move(items.fish('#f0b03f', '#e0862f', '#ffd27a'), 0, 0, 0, Math.PI / 2, 1.15), -71, 2.36, wharfGate.z)
  for (const dx of [-0.3, 0.3]) block(metal, -71 + dx, 2.68, wharfGate.z, 0.03, 0.22, 0.03)

  // The bait hut looks north, at whoever comes over the bridge.
  {
    const x = (baitHut.x0 + baitHut.x1) / 2
    const z = (baitHut.z0 + baitHut.z1) / 2
    const w = baitHut.x1 - baitHut.x0
    const d = baitHut.z1 - baitHut.z0
    const front = baitHut.z1
    block('#5f8f8a', x, 1.4, baitHut.z0 + 0.1, w, 2.7, 0.2)
    for (const side of [-1, 1]) block('#5f8f8a', x + side * (w / 2 - 0.1), 1.4, z, 0.2, 2.7, d)
    block('#5f8f8a', x, 0.55, front - 0.1, w, 1, 0.2)
    block('#5f8f8a', x, 2.55, front - 0.1, w, 0.4, 0.2)
    block('#e2b27c', x, 1.1, front, w + 0.1, 0.12, 0.5)
    block('#3a4a4c', x, 1.75, z - 0.3, w - 0.5, 1.2, 0.1)
    // Rods on the back wall, and tubs of bait on the counter.
    for (let i = 0; i < 5; i++) block(['#d9a05a', '#c8452f', '#f0d9a0', '#5fa8a0', '#d9a05a'][i], x - 1.5 + i * 0.75, 1.75, z - 0.2, 0.06, 1.15, 0.06)
    for (let i = 0; i < 4; i++) {
      put(items.bucket(0.17, 0.24, '#7a8f92', '#dfe6e4', ['#f0a03f', '#d9685a', '#8ec07a', '#f3dc8a'][i]), x - 1.5 + i, 1.16, front - 0.02)
    }
    // A pitched roof with a round ridge, and a striped awning over the counter.
    const slope = Math.atan2(0.85, d / 2 + 0.35), long = Math.hypot(0.85, d / 2 + 0.35)
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
      block(i % 2 ? '#b93f2b' : red, x + (i - 3.5) * (w + 0.7) / 8, 3.2, z + side * (d / 4 + 0.17), (w + 0.7) / 8, 0.12, long).rotation.x = side * slope
    }
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) block('#5f8f8a', x + side * (w / 2 - 0.1), 2.8 + i * 0.2, z, 0.16, 0.2, d * (0.92 - i * 0.24))
    put([items.bar('#a93522', [[-w / 2 - 0.4, 0, 0, 0.09], [w / 2 + 0.4, 0, 0, 0.09]])], x, 3.66, z)
    for (let i = 0; i < 8; i++) block(i % 2 ? cream : red, x - w / 2 + (i + 0.5) * w / 8, 2.42, front + 0.42, w / 8, 0.1, 0.95)
    for (let i = 0; i < 8; i++) block(i % 2 ? cream : red, x - w / 2 + (i + 0.5) * w / 8, 2.3, front + 0.88, w / 8, 0.22, 0.06)
    // Crates and a barrel by the wall.
    block('#a77b4e', baitHut.x1 + 0.35, 0.32, z + 0.9, 0.6, 0.52, 0.6)
    block('#7fb6c4', baitHut.x1 + 0.35, 0.6, z + 0.9, 0.46, 0.06, 0.46)
    put(items.barrel(0.28, 0.7), baitHut.x1 + 0.4, 0.06, z + 0.1)
    glow('#ffdf9a', x, 2.2, front + 0.2, 0.26, 0.2, 0.26)
  }

  // A long table with a bench on either side.
  {
    const { x, z } = wharfTable
    block('#d9a56c', x, 0.86, z, 3.2, 0.12, 1.2)
    for (const side of [-1, 1]) {
      block(timber, x + side * 1.2, 0.43, z, 0.16, 0.78, 0.9)
      block('#b5814f', x, 0.5, z + side * 1.3, 3, 0.12, 0.44)
      for (const end of [-1, 1]) block(timber, x + end * 1.2, 0.25, z + side * 1.3, 0.14, 0.42, 0.36)
    }
    put(items.platter(0.32), x - 0.7, 0.92, z)
    put(items.teapot(0.12, '#58888c', '#3f6a6e'), x + 0.6, 0.92, z + 0.2, 0.7)
    put(items.cup(0.06, '#f0b03f'), x + 1, 0.92, z - 0.2)
    put(items.cup(0.06, '#fff0d2'), x + 0.25, 0.92, z - 0.25)
  }

  // Lamps at the corners, and one at the end of the jetty.
  for (const { x, z } of wharfLamps) {
    block(metal, x, 1.1, z, 0.14, 2.1, 0.14)
    block(metal, x, 2.52, z, 0.44, 0.08, 0.44)
    glow('#ffe3a8', x, 2.31, z, 0.3, 0.32, 0.3)
  }

  // A rowing boat tied up on the west side.
  {
    const { x, z } = wharfBoat
    put(items.rowBoat(1.5, 4.4, 0.62), x, seaY - 0.1, z)
    put(items.oar(2.7), x + 0.22, seaY + 0.42, z, 0.08)
    // Bollard and rope.
    block(timber, wharfDeck.x0 + 0.1, 0.32, z + 1, 0.24, 0.55, 0.24)
    put([items.bar('#e8d8b0', [[0.6, 0.42, 0, 0.025], [0.05, 0.12, 0, 0.025], [-0.5, 0.05, 0, 0.025]], { sides: 6 })], wharfDeck.x0 - 0.5, 0, z + 1)
  }
}
