import { useEffect, useRef, useState } from 'react'
import type { DistrictId } from './gtaMap'
import { stingerDurationMs, stingerToneFor, type GtaStinger, type StingerTone } from './gtaStinger'
import type { Copy } from './i18n'

export function GtaStingerBanner({
  stinger,
  reduced,
  onDone,
  onSound,
  text,
}: {
  stinger: GtaStinger
  reduced: boolean
  onDone: () => void
  onSound?: (tone: StingerTone) => void
  text: Copy
}) {
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const soundRef = useRef(onSound)
  soundRef.current = onSound
  const tone = stingerToneFor(stinger.kind)

  useEffect(() => {
    soundRef.current?.(tone)
  }, [stinger.id, tone])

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
      {!reduced && (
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

  useEffect(() => {
    if (!visible) {
      setShown(false)
      return
    }
    setShown(true)
    const id = window.setTimeout(() => setShown(false), 2600)
    return () => window.clearTimeout(id)
  }, [district, visible])

  if (!shown || !visible) return null
  const info = text.gta.districts[district]
  return (
    <div key={district} className="gta-district" aria-hidden="true">
      <div className="gta-district-name">{info.name}</div>
      <div className="gta-district-sub">{info.sub}</div>
    </div>
  )
}
