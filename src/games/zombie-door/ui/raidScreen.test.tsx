// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { copyFor, loadCopy } from '../../../i18n'
import RaidScreen from './RaidScreen'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const on = { onSkip: vi.fn(), onGo: vi.fn(), onAgain: vi.fn() }
beforeEach(async () => { await loadCopy('vi'); vi.clearAllMocks(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
const show = (film: boolean, trial = false) => act(async () => root.render(<RaidScreen text={copyFor.vi} film={film} trial={trial} {...on} />))
const press = (key: string) => act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true })) })

it('has nothing over the film but the button that skips it, and Escape does the same', async () => {
  await show(true)
  expect(host.querySelectorAll('button')).toHaveLength(1)
  await act(async () => host.querySelector<HTMLButtonElement>('[data-skip]')!.click())
  await press('Escape')
  expect(on.onSkip).toHaveBeenCalledTimes(2)
  expect(on.onAgain).not.toHaveBeenCalled()
  expect(on.onGo).not.toHaveBeenCalled()
})

it('then shows how to help, with one main button and a way to try again', async () => {
  await show(false)
  expect(host.querySelectorAll('img').length).toBeGreaterThanOrEqual(3)
  expect(host.textContent).toContain(copyFor.vi.door.help)
  await act(async () => host.querySelector<HTMLButtonElement>('[data-go]')!.click())
  expect(on.onGo).toHaveBeenCalledTimes(1)
  await act(async () => host.querySelector<HTMLButtonElement>('.door-word')!.click())
  expect(on.onAgain).toHaveBeenCalledTimes(1)
  await press('Escape')
  expect(on.onGo).toHaveBeenCalledTimes(2)
})

it('after the lesson the film says that only in the real game they bite for real, then come the tips', async () => {
  const { film, why, tip } = copyFor.vi.house.demo
  await show(true, true)
  expect(host.querySelector('strong')!.textContent).toBe(film.real[1])
  expect(host.textContent).toContain(film.now)
  expect(host.querySelectorAll('button')).toHaveLength(1)
  await show(false, true)
  for (const line of [why, ...tip]) expect(document.body.textContent).toContain(line)
  await act(async () => document.querySelector<HTMLButtonElement>('[data-again]')!.click())
  expect(on.onAgain).toHaveBeenCalledTimes(1)
  await act(async () => document.querySelector<HTMLButtonElement>('[data-real]')!.click())
  expect(on.onGo).toHaveBeenCalledTimes(1)
})

it('offers to ask friends in only where that is possible', async () => {
  await show(false)
  expect(host.querySelector('[data-friends]')).toBeNull()
  const onFriends = vi.fn()
  await act(async () => root.render(<RaidScreen text={copyFor.vi} film={false} {...on} onFriends={onFriends} />))
  await act(async () => host.querySelector<HTMLButtonElement>('[data-friends]')!.click())
  expect(onFriends).toHaveBeenCalledTimes(1)
})
