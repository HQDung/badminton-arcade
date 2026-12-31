import { Component, Suspense, lazy, useCallback, useState, type ComponentType, type ReactNode } from 'react'
import type { Copy } from './i18n'
import { outdated } from './outdated'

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
  /** Present when the owner is an overlay that hid the rest of the game. */
  onDismiss?: () => void
  children: ReactNode
}

type ChunkBoundaryState = { failed: boolean; outdated?: boolean }

// Error boundaries still have to be class components; the retry button resets
// this state and asks the owner for a fresh lazy component in one update.
class ChunkBoundary extends Component<ChunkBoundaryProps, ChunkBoundaryState> {
  state: ChunkBoundaryState = { failed: false }

  static getDerivedStateFromError(): ChunkBoundaryState {
    return { failed: true }
  }

  // After a deploy the files of the open page are gone, so asking for them again never helps.
  componentDidCatch() {
    void outdated().then((is) => { if (is) this.setState({ outdated: true }) })
  }

  private retry = () => {
    if (this.state.outdated) return location.reload()
    this.setState({ failed: false })
    this.props.onRetry()
  }

  render() {
    if (!this.state.failed) return this.props.children
    // An overlay that failed to load has already hidden the controls it would
    // have closed with (its close button, its Escape listener), so Retry alone
    // would leave the player with no way back. Dismiss belongs to the owner.
    const { text, onDismiss } = this.props
    return (
      <div className="chunk-error" role="alert">
        <p>{this.state.outdated ? text.chunk.outdated : text.chunk.failed}</p>
        <button type="button" className="mode-secondary" onClick={this.retry}>{this.state.outdated ? text.chunk.reload : text.chunk.retry}</button>
        {onDismiss && (
          <button type="button" className="mode-secondary" onClick={onDismiss}>{text.chunk.dismiss}</button>
        )}
      </div>
    )
  }
}

// Loaders are module-level constants, so the lazy component is built once per
// section and replaced only by Retry.
export function LazyChunk<P extends object>({ load, fallback = null, text, onDismiss, children }: {
  load: ChunkLoader<P>
  fallback?: ReactNode
  text: Copy
  /** Closes the overlay this chunk renders, when it is one. */
  onDismiss?: () => void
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
    <ChunkBoundary text={text} onRetry={retry} onDismiss={onDismiss}>
      <Suspense fallback={fallback}>
        {children(Chunk)}
      </Suspense>
    </ChunkBoundary>
  )
}
