import { useEffect, useRef, useState } from 'react'
import type { DistrictId } from './gtaMap'
import { stingerDurationMs, stingerToneFor, type GtaStinger, type StingerTone } from './gtaStinger'
import type { Copy } from './i18n'

export function GtaStingerBanner({
  stinger,
  reduced,
  suppressFlash = false,
  onDone,
  text,
}: {
  stinger: GtaStinger
  reduced: boolean
  suppressFlash?: boolean
  onDone: () => void
  text: Copy
}) {
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const tone = stingerToneFor(stinger.kind)

  useEffect(() => {
    const id = window.setTimeout(() => doneRef.current(), stingerDurationMs(stinger.kind, reduced))
    return () => window.clearTimeout(id)
  }, [stinger.id, stinger.kind, reduced])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.repeat &&
        !event.defaultPrevented &&
        !document.querySelector('dialog[open]') &&
        !document.querySelector('.gta-wheel-dim')
      ) {
        event.preventDefault()
        doneRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      {!reduced && !suppressFlash && (
        <div
          key={`flash-${stinger.id}`}
          className="gta-stinger-flash"
          data-tone={tone}
          aria-hidden="true"
        />
      )}
      <button
        type="button"
        className="gta-stinger-band"
        data-kind={stinger.kind}
        data-tone={tone}
        data-reduced={reduced || undefined}
        role="status"
        aria-live="polite"
        aria-label={`${stinger.title} · ${text.gta.tapToSkip}`}
        onClick={onDone}
      >
        <strong className="gta-stinger-title">{stinger.title}</strong>
        <span className="gta-stinger-sub">{stinger.subtitle}</span>
        {stinger.rewardXu !== undefined && stinger.rewardXu > 0 && (
          <span className="gta-stinger-reward">+{stinger.rewardXu} {'Xu'}</span>
        )}
      </button>
    </>
  )
}

/**
 * Stays mounted across overlay interruptions so each stinger id fires its
 * synthesized chime and freeze-flash overlay at most once.
 */
export function GtaStingerHost({
  stinger,
  reduced,
  onDone,
  onSound,
  text,
}: {
  stinger: GtaStinger | null
  reduced: boolean
  onDone: (id: number) => void
  onSound?: (tone: StingerTone) => void
  text: Copy
}) {
  const playedSoundIds = useRef<Set<number>>(new Set())
  const interruptedIds = useRef<Set<number>>(new Set())
  const soundRef = useRef(onSound)
  soundRef.current = onSound

  const stingerId = stinger?.id ?? null
  const stingerKind = stinger?.kind ?? null

  useEffect(() => {
    if (stingerId === null || stingerKind === null) return
    if (!playedSoundIds.current.has(stingerId)) {
      playedSoundIds.current.add(stingerId)
      if (playedSoundIds.current.size > 32) {
        const oldest = playedSoundIds.current.values().next().value
        if (oldest !== undefined) playedSoundIds.current.delete(oldest)
      }
      soundRef.current?.(stingerToneFor(stingerKind))
    }
    return () => {
      interruptedIds.current.add(stingerId)
      if (interruptedIds.current.size > 32) {
        const oldest = interruptedIds.current.values().next().value
        if (oldest !== undefined) interruptedIds.current.delete(oldest)
      }
    }
  }, [stingerId, stingerKind])

  if (!stinger) return null
  return (
    <GtaStingerBanner
      stinger={stinger}
      reduced={reduced}
      suppressFlash={interruptedIds.current.has(stinger.id)}
      onDone={() => onDone(stinger.id)}
      text={text}
    />
  )
}

export function GtaDistrictBanner({
  district,
  visible,
  text,
}: {
  district: DistrictId
  visible: boolean
  text: Copy
}) {
  const [shown, setShown] = useState(false)
  // Announce a district once when the player walks into it, not again every
  // time a sheet closes and the HUD comes back.
  const announced = useRef<DistrictId | null>(null)

  useEffect(() => {
    if (!visible) {
      setShown(false)
      return
    }
    if (announced.current === district) return
    announced.current = district
    setShown(true)
    const id = window.setTimeout(() => setShown(false), 2000)
    return () => window.clearTimeout(id)
  }, [district, visible])

  if (!shown || !visible) return null
  const info = text.gta.districts[district]
  return (
    <div key={district} className="gta-district" aria-hidden="true">
      <div className="gta-district-name">{info.name}</div>
    </div>
  )
}
