import { ChevronIcon } from "../../../icons"
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Copy } from '../../../i18n'

type Key = 'left' | 'right' | 'gas' | 'brake' | 'drift'
type Finger = { key: Key; carryGas: boolean }
export type RacePadProps = {
  onDrive?: (steer: number, throttle: number, brake: number) => void
  onDrift?: (down: boolean) => void
  onDriftCancel?: () => void
}

export function RacePad(props: RacePadProps & { text: Copy; tier: number; boost?: boolean; countdown?: boolean }) {
  const fingers = useRef(new Map<number, Finger>())
  const drifting = useRef(false)
  const [pressed, setPressed] = useState<Key[]>([])
  const actions = useRef(props)
  actions.current = props

  function sync(cancel = false) {
    const { onDrive, onDrift, onDriftCancel } = actions.current
    const held = [...fingers.current.values()]
    const keys = held.map(f => f.key)
    const brake = keys.includes('brake')
    const gas = !brake && held.some(f => f.key === 'gas' || f.carryGas)
    const drift = keys.includes('drift')
    if (cancel) onDriftCancel?.()
    onDrive?.(Number(keys.includes('right')) - Number(keys.includes('left')), Number(gas), Number(brake))
    if (drifting.current !== drift && (!cancel || !onDriftCancel)) onDrift?.(drift)
    drifting.current = drift
    setPressed(keys)
  }

  useEffect(() => {
    const clear = () => {
      fingers.current.clear()
      sync(true)
    }
    const hidden = () => { if (document.hidden) clear() }
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', hidden)
      if (fingers.current.size) clear()
    }
  }, [])

  function end(e: PointerEvent<HTMLButtonElement>) {
    const finger = fingers.current.get(e.pointerId)
    if (!finger) return
    fingers.current.delete(e.pointerId)
    sync(e.type !== 'pointerup' && finger.key === 'drift')
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const finger = fingers.current.get(e.pointerId)
    if (!finger) return
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-race-key]')
    const next = hit?.dataset.raceKey as Key | undefined
    if (!next || next === finger.key || hit?.parentElement !== e.currentTarget.parentElement) return
    if ([...fingers.current.values()].some(f => f.key === next)) return
    finger.carryGas = finger.key === 'gas' && next === 'drift'
    finger.key = next
    sync()
  }

  function button(key: Key, label: string, aria = label) {
    return <button type="button" key={key} data-race-key={key} aria-label={aria}
      className={key === 'drift' ? 'race-drift-btn gta-sq-btn' : 'gta-sq-btn'}
      data-tier={key === 'drift' ? props.tier : undefined}
      aria-pressed={pressed.includes(key)}
      onPointerDown={e => {
        if (e.button !== 0 || fingers.current.has(e.pointerId)) return
        e.preventDefault()
        if ([...fingers.current.values()].some(f => f.key === key)) return
        fingers.current.set(e.pointerId, { key, carryGas: false })
        if (e.currentTarget.hasPointerCapture?.(e.pointerId) === false) {
          try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* Synthetic pointers have no native capture. */ }
        }
        sync()
      }}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
    >{key === 'left' || key === 'right' ? <ChevronIcon /> : label}</button>
  }

  const t = props.text.race
  const drift = !props.countdown && button('drift', t.driftShort, t.driftButton)
  if (!props.onDrive) return drift
  return <div className="race-pad">
    {!props.countdown && <span className="race-turbo" data-charge={props.boost ? 'boost' : props.tier}
      aria-label={props.boost ? t.boost : props.tier ? t.driftLevel(props.tier) : t.turbo}>
      {t.turbo}<span><i /></span>
    </span>}
    <div>{button('left', t.padLeft, t.padLeft)}{button('right', t.padRight, t.padRight)}</div>
    <div>{button('brake', t.padBrake)}{button('gas', t.padGas)}{drift}</div>
  </div>
}
