// The cemetery's screen layer: a soft edge of night, the ghosts' sounds, one book of ghosts met,
// and the button that makes friends with one. Nothing else covers the view; the ghosts live in the scene.
import { useEffect, useRef, useState } from 'react'
import { CareIcon, careOf } from '../../../careArt'
import { befriend, canBefriend, heartsOf, type FriendsSave } from '../../../friends'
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

export function CemeteryOverlay({ controller, inside, active, paused, soft, friends, onFriend, onPill, text }: {
  controller: { readonly current: GameController | null }
  inside: boolean
  // False while a trip or a sheet owns the action button.
  active: boolean
  paused: boolean
  soft: boolean
  friends: FriendsSave
  onFriend: (change: (save: FriendsSave) => FriendsSave) => void
  // Told when a ghost's button takes the place of the App's action button.
  onPill?: (taken: boolean) => void
  text: Copy
}) {
  const [ghost, setGhost] = useState<{ id: string; x: number; z: number } | null>(null)
  const taken = ghost !== null
  useEffect(() => {
    onPill?.(taken)
    return () => onPill?.(false)
  }, [taken, onPill])
  const known = useRef(friends)
  known.current = friends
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
      else setMet((known) => known.includes(event.id) ? known : [...known, event.id])
    }
    const look = () => {
      const stage = controller.current?.cemetery?.()
      stage?.setListener(listener)
      // Ghosts wait while their book is being read.
      stage?.setOptions({ soft, paused: paused || bookOpen })
      const near = inside && active && !paused && !bookOpen ? stage?.near?.() ?? null : null
      setGhost(near && canBefriend(known.current, `ghost:${near.id}`) ? near : null)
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
      {ghost && (() => {
        const id = `ghost:${ghost.id}` as const, care = careOf(friends, id), first = !heartsOf(friends, id)
        return <button id="city-action-pill" className="haunt-touch gta-sq-btn" data-befriend type="button" aria-label={first ? text.friends.befriend : text.friends.care[care]} onClick={() => {
          controller.current?.befriend?.(care, ghost.x, 0, ghost.z)
          onFriend((save) => befriend(save, id))
          setGhost(null)
        }}><CareIcon care={care} first={first} /></button>
      })()}
    </>
  )
}
