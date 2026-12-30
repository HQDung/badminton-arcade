import { expect, it } from 'vitest'
import { catchFeedbackKind, drawCatchFeedback } from './catchFeedback.hot'

function render(kind: number, age: number, reduced = false, milestone = false) {
  const rings: number[] = [], lines: number[] = [], colors: string[] = []
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key === 'ellipse') return (_x: number, _y: number, radius: number) => rings.push(radius)
      if (key === 'lineTo') return (x: number) => lines.push(x)
      return () => {}
    },
    set(_target, key, value) { if (key === 'strokeStyle') colors.push(value); return true },
  }) as CanvasRenderingContext2D
  drawCatchFeedback(ctx, kind, age, 100, 150, 1, reduced, milestone)
  return { rings, lines, colors }
}

it('distinguishes catch, perfect, miss and combo without stacking events', () => {
  expect(catchFeedbackKind(true, false, 'minnow')).toBe(1)
  expect(catchFeedbackKind(true, true, 'minnow')).toBe(2)
  expect(catchFeedbackKind(false, true, 'miss')).toBe(3)
  expect(catchFeedbackKind(false, false, 'shield')).toBe(0)
  expect(render(1, 0).rings).toHaveLength(1)
  expect(render(2, 0).rings).toHaveLength(2)
  expect(render(1, 0, false, true).rings).toHaveLength(2)
  expect(render(2, 0, false, true).rings).toHaveLength(3)
  expect(render(3, 0).lines).toHaveLength(2)
  expect(render(3, 0).colors).not.toEqual(render(1, 0).colors)
  expect(render(2, 700).rings).toHaveLength(0)
  expect(render(2, 0)).toEqual(render(2, 0))
})

it('keeps reduced-motion cues still and expires them on the game clock', () => {
  expect(render(2, 0, true)).toEqual(render(2, 500, true))
  expect(render(3, 700, true).rings).toHaveLength(0)
})
