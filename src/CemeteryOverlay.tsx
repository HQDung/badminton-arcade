// The cemetery's screen layer: the see-through frights, the lights dimming
// and one wordless hand button for keyboards and screen readers. The scene
// decides when (./cemeteryHaunt); this only plays it.
import { useEffect, useRef, useState } from 'react'
import type { HauntEvent, ScareKind, ThingId } from './cemeteryHaunt'
import { scareBuild, scareHold, softHold } from './cemeteryHaunt'
import type { GameController } from './court'
import type { Copy } from './i18n'

const portraits = {
  rush: new URL('./assets/cemetery/scares/rush.png', import.meta.url).href,
  stare: new URL('./assets/cemetery/scares/stare.png', import.meta.url).href,
  wake: new URL('./assets/cemetery/scares/wake.png', import.meta.url).href,
} as const
type Portrait = keyof typeof portraits
const faceOf: Record<ScareKind, Portrait> = { rush: 'rush', drop: 'rush', edge: 'rush', stare: 'stare', wake: 'wake' }

// Someone peeks in rather than lunging: a see-through face leans in over the
// scene and fades again. The view is never covered; no hard cut, shake or strobe.
const ghost = 0.5
const haze: Keyframe[] = [{ opacity: 0 }, { opacity: ghost, offset: 0.25 }, { opacity: ghost, offset: 0.65 }, { opacity: 0 }]
const heldHaze: Keyframe[] = [{ opacity: ghost }, { opacity: ghost, offset: 0.65 }, { opacity: 0 }]
const strikes: Record<ScareKind, Keyframe[]> = {
  rush: [{ transform: 'scale(0.5)' }, { transform: 'scale(0.72)', offset: 0.5 }, { transform: 'scale(0.76)' }],
  drop: [{ transform: 'translateY(-110%) rotate(180deg) scale(0.75)' }, { transform: 'translateY(-26%) rotate(180deg) scale(0.75)', offset: 0.5 }, { transform: 'translateY(-26%) rotate(180deg) scale(0.75)' }],
  edge: [{ transform: 'translateX(85%) rotate(-14deg) scale(0.75)' }, { transform: 'translateX(24%) rotate(-9deg) scale(0.75)', offset: 0.5 }, { transform: 'translateX(22%) rotate(-7deg) scale(0.75)' }],
  stare: [{ transform: 'scale(0.7)' }, { transform: 'scale(0.78)' }],
  wake: [{ transform: 'scale(0.7)' }, { transform: 'scale(0.76)' }],
}
const calmFace: Keyframe[] = [{ transform: 'scale(0.75)' }, { transform: 'scale(0.75)' }]
const softStrike: Keyframe[] = [{ opacity: 0 }, { opacity: 0.25, offset: 0.5 }, { opacity: 0 }]

export function CemeteryOverlay({ controller, inside, active, paused, soft, reduced, desktop, text }: {
  controller: { readonly current: GameController | null }
  inside: boolean
  // False while a trip or a sheet owns the action button.
  active: boolean
  paused: boolean
  soft: boolean
  reduced: boolean
  desktop: boolean
  text: Copy
}) {
  const layer = useRef<HTMLDivElement>(null)
  const face = useRef<HTMLDivElement>(null)
  const images = useRef<Partial<Record<Portrait, HTMLImageElement | null>>>({})
  const [dark, setDark] = useState<{ on: boolean; eyes: boolean }>({ on: false, eyes: false })
  const [offer, setOffer] = useState<ThingId | null>(null)
  // The portraits load on the first crossing and stay for the next visit.
  const [loaded, setLoaded] = useState(false)
  useEffect(() => { if (inside) setLoaded(true) }, [inside])

  const play = useRef<(event: HauntEvent) => void>(() => {})
  play.current = (event) => {
    const game = controller.current
    if (event.type === 'sound') game?.nightSound?.(event.name)
    else if (event.type === 'ambience') game?.nightAmbience?.(event.level)
    else if (event.type === 'dark') setDark({ on: event.on, eyes: event.eyes })
    else {
      const screen = layer.current
      const figure = face.current
      if (!screen?.animate || !figure) return
      const show = (portrait: Portrait) => {
        for (const [name, image] of Object.entries(images.current)) if (image) image.hidden = name !== portrait
      }
      for (const running of [...screen.getAnimations(), ...figure.getAnimations()]) running.cancel()
      show(faceOf[event.kind])
      if (event.soft) { screen.animate(softStrike, softHold); return }
      const strike = (held = false) => {
        if (event.kind === 'wake') show('rush')
        screen.animate(held ? heldHaze : haze, scareHold)
        figure.animate(reduced ? calmFace : strikes[event.kind], scareHold)
      }
      const build = scareBuild[event.kind]
      if (!build) { strike(); return }
      const slow = screen.animate([{ opacity: 0 }, { opacity: ghost, offset: 0.5 }, { opacity: ghost }], { duration: build, fill: 'forwards' })
      // Held until the strike takes over, or the face would blink in between.
      slow.onfinish = () => { strike(true); slow.cancel() }
    }
  }

  // The scene is built after this mounts, so the hook-up is checked as it goes.
  useEffect(() => {
    const listener = (event: HauntEvent) => play.current(event)
    const look = () => {
      const stage = controller.current?.cemetery?.()
      stage?.setListener(listener)
      stage?.setOptions({ soft, paused })
      setOffer(inside && active && !paused ? stage?.offer() ?? null : null)
    }
    look()
    const id = window.setInterval(look, 250)
    return () => window.clearInterval(id)
  }, [controller, inside, active, paused, soft])
  useEffect(() => () => {
    controller.current?.cemetery?.()?.setListener(undefined)
    controller.current?.nightAmbience?.(0)
  }, [controller])

  return (
    <>
      {inside && <div className="haunt-vignette" aria-hidden="true" />}
      {offer && (
        <button id="city-action-pill" className="haunt-touch gta-sq-btn" data-quiet={!desktop || undefined} type="button"
          aria-label={text.city.haunt[offer]} onClick={() => controller.current?.cemetery?.()?.act()}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-6.500a1.500 1.500 0 0 1 3 0V11m0-4.500a1.500 1.500 0 0 1 3 0V13m0-3.500a1.500 1.500 0 0 1 3 0V15c0 4-2.500 6.500-6 6.500s-5-1.500-6.500-4L4.500 14a1.600 1.600 0 0 1 2.600-1.800L8 13.500" />
          </svg>
        </button>
      )}
      <div className="haunt-dark" data-on={dark.on || undefined} data-eyes={dark.eyes || undefined} aria-hidden="true"><i /><i /></div>
      <div className="haunt-fright" ref={layer} aria-hidden="true">
        <div className="haunt-face" ref={face}>
          {loaded && (Object.keys(portraits) as Portrait[]).map((name) => (
            <img key={name} src={portraits[name]} alt="" hidden draggable={false} ref={(image) => { images.current[name] = image }} />
          ))}
        </div>
      </div>
    </>
  )
}
