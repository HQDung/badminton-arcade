import { Component, Suspense, lazy, useCallback, useState, type ComponentType, type ReactNode } from 'react'
import type { Copy } from './i18n'

// A screen the player did not need yet ships as its own chunk (PR #55). That is
// fine until the download fails on a flaky network: React then has nothing to
// render and unmounts the whole app, so a live match would disappear behind a
// white screen. Every lazy section below therefore sits in this boundary, which
// keeps the surrounding app alive and offers Retry.
//
// A failed dynamic import is remembered twice: the module loader caches the
// rejected promise and React.lazy caches the rejection on the lazy object it
// created. Retry must therefore build a brand new lazy() from the same loader,
// which asks the browser for the chunk again. Resetting boundary state (or
// changing a key around the same lazy object) would only show the same error.
export type ChunkLoader<P> = () => Promise<{ default: ComponentType<P> }>

type ChunkBoundaryProps = {
  text: Copy
  onRetry: () => void
  children: ReactNode
}

type ChunkBoundaryState = { failed: boolean }

// Error boundaries still have to be class components; the retry button resets
// this state and asks the owner for a fresh lazy component in one update.
class ChunkBoundary extends Component<ChunkBoundaryProps, ChunkBoundaryState> {
  state: ChunkBoundaryState = { failed: false }

  static getDerivedStateFromError(): ChunkBoundaryState {
    return { failed: true }
  }

  private retry = () => {
    this.setState({ failed: false })
    this.props.onRetry()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="chunk-error" role="alert">
        <p>{this.props.text.chunk.failed}</p>
        <button type="button" className="mode-secondary" onClick={this.retry}>{this.props.text.chunk.retry}</button>
      </div>
    )
  }
}

// Loaders are module-level constants, so the lazy component is built once per
// section and replaced only by Retry.
export function LazyChunk<P extends object>({ load, fallback = null, text, children }: {
  load: ChunkLoader<P>
  fallback?: ReactNode
  text: Copy
  /** Renders the current lazy component; a new one arrives after Retry. */
  children: (Chunk: ComponentType<P>) => ReactNode
}) {
  const [state, setState] = useState<{ attempt: number; Component: ComponentType<P> }>(
    () => ({ attempt: 0, Component: lazy(load) }),
  )
  const retry = useCallback(() => {
    setState((previous) => ({ attempt: previous.attempt + 1, Component: lazy(load) }))
  }, [load])
  const Chunk = state.Component
  return (
    <ChunkBoundary text={text} onRetry={retry}>
      <Suspense fallback={fallback}>
        {children(Chunk)}
      </Suspense>
    </ChunkBoundary>
  )
}
