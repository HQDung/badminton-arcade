// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { LazyChunk } from './LazyChunk'
import { copyFor } from './i18n'
import { outdated } from './outdated'

const front = (name: string) => vi.fn(async () => new Response(`<script type="module" crossorigin src="/assets/${name}.js"></script>`))
const open = (name: string) => { const script = document.createElement('script'); script.type = 'text/plain'; script.setAttribute('src', `/assets/${name}.js`); script.setAttribute('type', 'module'); return { querySelector: () => script } as unknown as Document }

beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.innerHTML = '' })

it('knows a page of an earlier build by its own script', async () => {
  expect(await outdated(front('index-new'), open('index-old'))).toBe(true)
  expect(await outdated(front('index-old'), open('index-old'))).toBe(false)
  // Offline, or an answer that is not the game: nobody can tell, so nothing is loaded again.
  expect(await outdated(vi.fn(async () => { throw new TypeError('offline') }), open('index-old'))).toBe(false)
  expect(await outdated(vi.fn(async () => new Response('Sign in to this network')), open('index-old'))).toBe(false)
})

async function fail(name: string) {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(document, 'querySelector').mockImplementation(open('index-old').querySelector as never)
  vi.stubGlobal('fetch', front(name))
  const reload = vi.spyOn(location, 'reload').mockImplementation(() => {}), load = vi.fn(async () => { throw new TypeError('Failed to fetch dynamically imported module') })
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box)
  await act(async () => root.render(<LazyChunk load={load} text={copyFor.en}>{(Part) => <Part />}</LazyChunk>))
  await act(async () => {})
  const said = box.textContent
  await act(async () => box.getElementsByTagName('button')[0].click())
  return { said, reload, load }
}

it('loads the page again when a part is gone because of a new build', async () => {
  const { said, reload, load } = await fail('index-new')
  expect(said).toContain(copyFor.en.chunk.outdated)
  expect(reload).toHaveBeenCalledOnce()
  expect(load).toHaveBeenCalledOnce()
})

it('only asks for the part again when the connection failed', async () => {
  const { said, reload, load } = await fail('index-old')
  expect(said).toContain(copyFor.en.chunk.failed)
  expect(reload).not.toHaveBeenCalled()
  expect(load).toHaveBeenCalledTimes(2)
})
