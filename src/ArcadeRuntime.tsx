import { memo, useEffect, useRef } from 'react'
import { useArcadeHub, type ArcadeHubView } from './ArcadeHub'
import type { GameController } from './court'
import type { Keys } from './controls'
import type { Copy } from './i18n'

type Props = {
  game: GameController | null
  keys: Keys
  enabled: boolean
  text: Copy
  onAction: () => void
  onOpenArcade: () => void
  onView: (view: ArcadeHubView) => void
}

// Runs the Arcade session hook in a lazily loaded chunk so the Arcade UI, CSS
// and websocket bookkeeping stay out of the entry bundle. Every prop is stable
// in the parent, so reporting the new view never loops back into a re-render.
export const ArcadeRuntime = memo(function ArcadeRuntime({
  game, keys, enabled, text, onAction, onOpenArcade, onView,
}: Props) {
  const view = useArcadeHub({ game, keys, enabled, text, onAction, onOpenArcade })
  const latest = useRef(onView)
  latest.current = onView
  useEffect(() => {
    latest.current(view)
  })
  return null
})

export default ArcadeRuntime
