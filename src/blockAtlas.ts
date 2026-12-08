import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'

// 128x16 grayscale multiplier atlas: 8 horizontal 16x16 tiles, one per BlockPattern.
// Drawn deterministically (seeded PRNG) so every build produces the exact same pixels.
// NEAREST sampling without mipmaps: fract() seams in the shader can never bleed.
export function makeBlockAtlas(scene: Scene) {
  const tex = new DynamicTexture('block pattern atlas', { width: 128, height: 16 }, scene, false, Texture.NEAREST_SAMPLINGMODE)
  const ctx = tex.getContext()
  let seed = 20240608
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  const gray = (x: number, y: number, v: number) => {
    const c = Math.max(0, Math.min(255, Math.round(v * 255)))
    ctx.fillStyle = `rgb(${c},${c},${c})`
    ctx.fillRect(x, y, 1, 1)
  }
  const tile = (index: number, paint: (x: number, y: number) => number) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) gray(index * 16 + x, y, paint(x, y))
    }
  }

  // 0 plain: very subtle noise so flat paint keeps a hint of texture.
  tile(0, () => 0.5 + (rand() - 0.5) * 0.06)
  // 1 stone: 4x4 cobble cells with dark mortar seams and per-cell shade.
  const cellShade: number[] = []
  for (let i = 0; i < 16; i++) cellShade.push(0.42 + rand() * 0.2)
  tile(1, (x, y) => {
    if (x % 4 === 0 || y % 4 === 0) return 0.22
    const cell = Math.floor(y / 4) * 4 + Math.floor(x / 4)
    return cellShade[cell] + (rand() - 0.5) * 0.08
  })
  // 2 planks: horizontal 4px boards with dark seams, grain streaks, per-board tone.
  const boardTone: number[] = []
  for (let i = 0; i < 4; i++) boardTone.push(0.44 + rand() * 0.14)
  tile(2, (x, y) => {
    if (y % 4 === 3) return 0.2
    if ((x + Math.floor(y / 4) * 5) % 8 === 0) return 0.28
    return boardTone[Math.floor(y / 4)] + (rand() - 0.5) * 0.1
  })
  // 3 log: vertical bark ridges.
  tile(3, (x) => 0.34 + 0.16 * Math.sin(x * 1.9) + (rand() - 0.5) * 0.12)
  // 4 leaves: dense noise with dark holes.
  tile(4, () => {
    const r = rand()
    if (r < 0.12) return 0.12
    return 0.36 + rand() * 0.34
  })
  // 5 grass: speckled mid noise.
  tile(5, () => 0.4 + (rand() - 0.5) * 0.24)
  // 6 sand: fine bright speckle.
  tile(6, () => 0.52 + (rand() - 0.5) * 0.12)
  // 7 brick: two offset brick courses with mortar.
  tile(7, (x, y) => {
    const row = Math.floor(y / 8)
    if (y % 8 === 0 || y % 8 === 7) return 0.24
    const shift = row % 2 === 0 ? 0 : 4
    if ((x + shift) % 8 === 0) return 0.24
    return 0.46 + (rand() - 0.5) * 0.1
  })

  tex.update()
  return tex
}
