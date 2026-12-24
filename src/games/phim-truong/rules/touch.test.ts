import { expect, it } from 'vitest'
import { makeTouch } from './touch'

it('keeps holding when a second finger comes and goes', () => {
  const touch = makeTouch(false)
  touch.down(1, 0, 0, 0)
  touch.down(2, 50, 50, 10)
  touch.up(2)
  expect(touch.held).toBe(true)
  touch.up(1)
  expect(touch.held).toBe(false)
})

it('needs a new press after a release from outside', () => {
  const touch = makeTouch(false)
  touch.down(1, 0, 0, 0)
  touch.release()
  touch.move(1, 5, 0, 20)
  touch.tick(500)
  expect(touch.held).toBe(false)
  touch.up(1)
  touch.down(1, 0, 0, 600)
  expect(touch.held).toBe(true)
})

it('tells a swipe from a hold by 24 px within 200 ms', () => {
  const touch = makeTouch(true)
  touch.down(1, 0, 0, 0)
  expect(touch.held).toBe(false)
  expect(touch.move(1, 0, -25, 199)).toBe('up')
  touch.tick(400)
  expect(touch.held).toBe(false)
  touch.up(1)
  touch.down(1, 0, 0, 1000)
  touch.tick(1200)
  expect(touch.held).toBe(true)
})

it('takes a flick straight out of a hold, but not a slow drift', () => {
  const touch = makeTouch(true)
  touch.down(1, 0, 0, 0)
  touch.tick(200)
  for (let at = 250; at <= 1000; at += 50) expect(touch.move(1, at / 10, 0, at)).toBe(null)
  expect(touch.held).toBe(true)
  touch.move(1, 101, 0, 1300)
  expect(touch.move(1, 101, -30, 1380)).toBe('up')
  expect(touch.held).toBe(false)
  touch.tick(3000)
  expect(touch.held).toBe(false)
})

it('has no swipes where poses do not count', () => {
  const touch = makeTouch(false)
  touch.down(1, 0, 0, 0)
  expect(touch.move(1, 0, -80, 60)).toBe(null)
  expect(touch.held).toBe(true)
})

it('names the four ways of a swipe, once each press', () => {
  for (const [x, y, pose] of [[30, 4, 'right'], [-30, 4, 'left'], [4, 30, 'down'], [4, -30, 'up']] as const) {
    const touch = makeTouch(true)
    touch.down(1, 0, 0, 0)
    expect(touch.move(1, x, y, 50)).toBe(pose)
    expect(touch.move(1, x * 2, y * 2, 60)).toBe(null)
  }
})
