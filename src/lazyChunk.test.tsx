// @vitest-environment happy-dom
import { act, type ComponentType } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LazyChunk } from './LazyChunk'
import { copyFor } from './i18n'

// PR #55 deferred screens into their own chunks. A dropped chunk download used
// to unmount the whole app, so this proves the real DOM behaviour players get:
// the section keeps the rest of the game mounted, shows a localized retry
// notice, and Retry rebuilds the React.lazy object instead of re-throwing the
// failure the loader memorised.
const text = copyFor.en

type StubProps = { label: string }

// The first `failures` attempts reject like a dropped chunk download, later
// attempts resolve. Anything that recovers must therefore have asked the
// browser for the chunk again.
function chunkLoader(failures = 1) {
  let attempts = 0
  const load = vi.fn(async (): Promise<{ default: ComponentType<StubProps> }> => {
    attempts += 1
    if (attempts <= failures) throw new Error('Failed to fetch dynamically imported module: /assets/SkylineRound-abc123.js')
    return { default: ({ label }) => <p>{label}</p> }
  })
  return load
}

let container: HTMLDivElement
let root: Root | null

// Renders the boundary next to an unrelated sibling, which stands in for the
// live match the player would lose if the chunk took the page down.
async function renderSection(load: () => Promise<{ default: ComponentType<StubProps> }>, seen: ComponentType<StubProps>[]) {
  root = createRoot(container, { onCaughtError: () => {}, onUncaughtError: () => {} })
  await act(async () => {
    root!.render(
      <>
        <p>Match in progress</p>
        <LazyChunk load={load} text={text}>
          {(Chunk) => {
            seen.push(Chunk)
            return <Chunk label="Arcade screen loaded" />
          }}
        </LazyChunk>
      </>,
    )
  })
  // Let the rejected import settle and the boundary re-render.
  await act(async () => { await Promise.resolve() })
}

function retryButton() {
  return container.querySelector<HTMLButtonElement>('.chunk-error button')
}

describe('LazyChunk', () => {
  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    // React reports a caught render error to the console; the boundary is the
    // behaviour under test, so keep the run quiet.
    vi.spyOn(console, 'error').mockImplementation(() => {})
    container = document.createElement('div')
    document.body.append(container)
  })

  afterEach(async () => {
    const mounted = root
    root = null
    if (mounted) await act(async () => { mounted.unmount() })
    container.remove()
    vi.restoreAllMocks()
  })

  it('keeps the page mounted and shows a retry notice when the chunk fails', async () => {
    const load = chunkLoader(1)
    const seen: ComponentType<StubProps>[] = []
    await renderSection(load, seen)

    expect(container.textContent).toContain('Match in progress')
    expect(container.textContent).toContain(text.chunk.failed)
    expect(container.textContent).not.toContain('Arcade screen loaded')
    expect(container.querySelector('.chunk-error')?.getAttribute('role')).toBe('alert')
    expect(retryButton()?.textContent).toBe(text.chunk.retry)
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('reloads the chunk with a fresh lazy component when Retry is pressed', async () => {
    const load = chunkLoader(1)
    const seen: ComponentType<StubProps>[] = []
    await renderSection(load, seen)

    const button = retryButton()
    expect(button).toBeTruthy()
    await act(async () => { button!.click() })
    await act(async () => { await Promise.resolve() })

    expect(load).toHaveBeenCalledTimes(2)
    // A fresh React.lazy object, not a reset boundary around the cached one.
    expect(seen.length).toBeGreaterThan(1)
    expect(seen[seen.length - 1]).not.toBe(seen[0])
    expect(container.textContent).toContain('Arcade screen loaded')
    expect(container.textContent).not.toContain(text.chunk.failed)
    expect(container.textContent).toContain('Match in progress')
  })

  it('stays on the retry notice while the chunk keeps failing', async () => {
    const load = chunkLoader(Number.POSITIVE_INFINITY)
    const seen: ComponentType<StubProps>[] = []
    await renderSection(load, seen)

    await act(async () => { retryButton()!.click() })
    await act(async () => { await Promise.resolve() })

    expect(load).toHaveBeenCalledTimes(2)
    expect(container.textContent).toContain(text.chunk.failed)
    expect(container.textContent).toContain('Match in progress')
    expect(container.textContent).not.toContain('Arcade screen loaded')
    // The retry notice is still offered, so a later attempt can still work.
    expect(retryButton()?.textContent).toBe(text.chunk.retry)
  })
})
