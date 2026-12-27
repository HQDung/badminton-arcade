// The cemetery's screen layer: a soft edge of night, the ghosts' sounds and one
// book of ghosts met, a wordless hand button to poke the ghost in sight (for keyboards and screen
// readers). Nothing else covers the view; the ghosts live in the scene.
import { useEffect, useRef, useState } from 'react'
import { ghostIds, type GhostEvent } from '../gameplay/cemeteryGhosts'
import { spiritIds, type SpiritEvent } from '../gameplay/cemeterySpirits'
import { GhostBook, type MetId } from './GhostBook'
import type { GameController } from '../../../court'
import type { Copy } from '../../../i18n'

const metKey = 'badminton-arcade.ghosts-met'
function readMet(): MetId[] {
  try {
    const saved = (localStorage.getItem(metKey) ?? '').split(',')
    return [...ghostIds, ...spiritIds].filter((id) => saved.includes(id))
  } catch { return [] }
}

export function CemeteryOverlay({ controller, inside, active, paused, soft, desktop, onWatched, text }: {
  controller: { readonly current: GameController | null }
  inside: boolean
  // False while a trip or a sheet owns the action button.
  active: boolean
  paused: boolean
  soft: boolean
  desktop: boolean
  /** A ghost has played a trick to its end. */
  onWatched?: (ghost: string, nth?: number) => void
  text: Copy
}) {
  const watched = useRef(onWatched)
  watched.current = onWatched
  const [offer, setOffer] = useState(false)
  const [met, setMet] = useState(readMet)
  const [bookOpen, setBookOpen] = useState(false)
  useEffect(() => { if (!inside) setBookOpen(false) }, [inside])
  useEffect(() => {
    try { localStorage.setItem(metKey, met.join(',')) } catch { /* the book lasts this visit only */ }
  }, [met])

  // The scene is built after this mounts, so the hook-up is checked as it goes.
  useEffect(() => {
    const listener = (event: GhostEvent | SpiritEvent) => {
      if (event.type === 'sound') controller.current?.nightSound?.(event.name)
      else if (event.type === 'ambience') controller.current?.nightAmbience?.(event.level)
      else if (event.type === 'tricked') watched.current?.(event.id, 'n' in event ? event.n : undefined)
      else setMet((known) => known.includes(event.id) ? known : [...known, event.id])
    }
    const look = () => {
      const stage = controller.current?.cemetery?.()
      stage?.setListener(listener)
      // Ghosts wait while their book is being read.
      stage?.setOptions({ soft, paused: paused || bookOpen })
      setOffer(inside && active && !paused && !bookOpen && !!stage?.offer())
    }
    look()
    const id = window.setInterval(look, 250)
    return () => window.clearInterval(id)
  }, [controller, inside, active, paused, soft, bookOpen])
  useEffect(() => () => {
    controller.current?.cemetery?.()?.setListener(undefined)
    controller.current?.nightAmbience?.(0)
  }, [controller])

  return (
    <>
      {inside && <div className="haunt-vignette" aria-hidden="true" />}
      {inside && !paused && <GhostBook met={met} open={bookOpen} onOpen={setBookOpen} text={text} />}
      {offer && (
        <button id="city-action-pill" className="haunt-touch gta-sq-btn" data-quiet={!desktop || undefined} type="button"
          aria-label={text.city.pokeGhost} onClick={() => controller.current?.cemetery?.()?.act()}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-6.500a1.500 1.500 0 0 1 3 0V11m0-4.500a1.500 1.500 0 0 1 3 0V13m0-3.500a1.500 1.500 0 0 1 3 0V15c0 4-2.500 6.500-6 6.500s-5-1.500-6.500-4L4.500 14a1.600 1.600 0 0 1 2.600-1.800L8 13.500" />
          </svg>
        </button>
      )}
    </>
  )
}
