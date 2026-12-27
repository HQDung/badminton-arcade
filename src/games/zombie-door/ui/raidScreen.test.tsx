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
const show = (film: boolean) => act(async () => root.render(<RaidScreen text={copyFor.vi} film={film} {...on} />))
const press = (key: string) => act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true })) })

it('only shows a way past the film while it runs', async () => {
  await show(true)
  expect(host.querySelectorAll('button')).toHaveLength(1)
  await act(async () => host.querySelector('button')!.click())
  await press('Escape')
  expect(on.onSkip).toHaveBeenCalledTimes(2)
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
