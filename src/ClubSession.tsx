import { useEffect, useRef, useState, type RefObject } from 'react'
import type { GameController } from './court'
import { connectClub, type ClubFailure, type ClubStatus } from './multiplayer/clubClient'
import { clubErrorText, copyFor, defaultLocale, type Copy } from './i18n'
import {
  CLUB_MAX_PLAYERS, isValidClubCode, isValidPlayerName, normalizeClubCode, normalizePlayerName,
} from './multiplayer/clubProtocol'

const nameKey = 'badminton-arcade.clubName'

export function ClubSession({ controller, visible, sheet = false, onSheet, text = copyFor[defaultLocale] }: {
  controller: RefObject<GameController | null>; visible: boolean
  /** True while the shell lets the club dialog own the screen. */
  sheet?: boolean
  /** True while the club sheet is the one overlay allowed to show. */
  onSheet?: (open: boolean) => void
  text?: Copy
}) {
  const [invite] = useState(() => new URLSearchParams(location.search).get('club'))
  const dialog = useRef<HTMLDialogElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const disconnect = useRef<() => void>(undefined)
  const [open, setOpen] = useState(invite !== null)
  const [join, setJoin] = useState(invite !== null)
  const [code, setCode] = useState(normalizeClubCode(invite ?? ''))
  const [name, setName] = useState(() => {
    try { return localStorage.getItem(nameKey) ?? '' } catch { return '' }
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ClubFailure | null>(null)
  const [status, setStatus] = useState<ClubStatus>()
  const [copy, setCopy] = useState('')

  useEffect(() => () => disconnect.current?.(), [])
  useEffect(() => { onSheet?.(open) }, [open])
  useEffect(() => () => onSheet?.(false), [])
  // Only the club sheet (not a higher sheet) may show the dialog. The modal
  // opens on the click that asks for it; an invite link waits for the walk
  // view so an early ?club= never blocks loading or the race.
  useEffect(() => {
    if (!open || !sheet) return
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    if (document.pointerLockElement) document.exitPointerLock()
    const element = dialog.current
    if (element && !element.open) element.showModal()
    nameInput.current?.focus({ preventScroll: true })
    if (new URLSearchParams(location.search).has('club')) {
      const url = new URL(location.href)
      url.searchParams.delete('club')
      history.replaceState(history.state, '', url)
    }
    return () => {
      if (element?.open) element.close()
    }
  }, [open, sheet, controller])
  useEffect(() => {
    const element = dialog.current
    if (!open && element?.open) element.close()
  }, [open])
  useEffect(() => {
    if (!copy) return
    const timer = setTimeout(() => setCopy(''), 2400)
    return () => clearTimeout(timer)
  }, [copy])

  function leave() {
    disconnect.current?.()
    disconnect.current = undefined
    setStatus(undefined)
    setBusy(false)
    setOpen(false)
    setError(null)
    setCopy('')
  }

  function submit() {
    const display = normalizePlayerName(name)
    if (!isValidPlayerName(display)) return setError({ code: 'INVALID_NAME' })
    if (join && !isValidClubCode(code)) return setError({ code: 'INVALID_CODE' })
    setBusy(true)
    setError(null)
    let joined = false
    disconnect.current = connectClub(join ? { type: 'club_join', name: display, code } :
      { type: 'club_create', name: display }, {
      pose: () => controller.current?.club.getLocalPlayerPose(),
      arrive: spot => controller.current?.club.arrive(spot),
      sync: players => controller.current?.club.syncRemotePlayers(players),
      status: next => {
        setStatus(next)
        if (joined) return
        joined = true
        setCode(next.code)
        setBusy(false)
        setOpen(false)
        setJoin(true)
        try { localStorage.setItem(nameKey, display) } catch { /* Storage is optional. */ }
      },
      error: failure => {
        setBusy(false)
        setStatus(undefined)
        setError(failure)
        setOpen(true)
      },
    })
  }

  async function copyInvite(room: string) {
    const url = new URL(location.pathname, location.origin)
    url.searchParams.set('club', room)
    try {
      await navigator.clipboard.writeText(url.href)
      setCopy(text.club.inviteCopied)
    } catch { window.prompt(text.club.copyPrompt, url.href) }
  }

  // The pill and the dialog follow the shell: while a sheet or race owns the
  // screen, an open club dialog is closed and the pill is not rendered.
  return <>
    {visible && <div className="club-pill">
      {status ? <>
        <button type="button" aria-label={text.club.copyAria(status.code, status.count, CLUB_MAX_PLAYERS)}
          disabled={status.reconnecting} onClick={() => copyInvite(status.code)}>
          {status.reconnecting ? text.club.reconnecting
            : <>{text.club.room} {status.code} · {status.count}/{CLUB_MAX_PLAYERS} ⧉</>}
          {copy && !status.reconnecting && <span role="status">{copy}</span>}
        </button>
        <button type="button" onClick={leave}>{text.club.leave}</button>
      </> : <button type="button" onClick={() => setOpen(true)}>{text.club.open}</button>}
    </div>}
    {open && <dialog ref={dialog} className="club-dialog" role="dialog" aria-label={text.club.room} onCancel={(event) => { event.preventDefault(); leave() }}>
      <form noValidate onSubmit={event => { event.preventDefault(); if (!busy) submit() }}>
        <header><strong>{text.club.room}</strong><button type="button" onClick={leave} aria-label={text.club.close}>×</button></header>
        <div className="club-tabs">
          {[false, true].map(mode => <button key={String(mode)} type="button" aria-pressed={join === mode}
            disabled={busy} onClick={() => { setJoin(mode); setError(null) }}>{mode ? text.club.join : text.club.create}</button>)}
        </div>
        <label>{text.club.displayName} <small>{text.club.nameHint}</small>
          <input ref={nameInput} required disabled={busy} autoComplete="nickname" value={name}
            onChange={event => { setName(event.target.value); setError(null) }} />
        </label>
        {join && <label>{text.club.roomCode} <small>{text.club.codeHint}</small>
          <input required disabled={busy} autoCapitalize="characters" spellCheck={false} value={code}
            onChange={event => { setCode(normalizeClubCode(event.target.value)); setError(null) }} />
        </label>}
        {error && <div role="alert">{error.code ? clubErrorText(error.code, error.message ?? '', text) : text.club.connectFailed}</div>}
        <button className="primary" disabled={busy}>{busy ? text.club.connecting : join ? text.club.joinRoom : text.club.createRoom}</button>
      </form>
    </dialog>}
  </>
}
