import { useEffect, useRef, useState, type RefObject } from 'react'
import type { GameController } from './court'
import { connectClub, type ClubStatus } from './multiplayer/clubClient'
import {
  CLUB_MAX_PLAYERS, clubErrors, isValidClubCode, isValidPlayerName, normalizeClubCode, normalizePlayerName,
} from './multiplayer/clubProtocol'

const nameKey = 'badminton-arcade.clubName'

export function ClubSession({ controller, visible }: { controller: RefObject<GameController | null>; visible: boolean }) {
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
  const [error, setError] = useState('')
  const [status, setStatus] = useState<ClubStatus>()
  const [copy, setCopy] = useState('')

  useEffect(() => () => disconnect.current?.(), [])
  useEffect(() => {
    if (!open || !visible) return
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    if (document.pointerLockElement) document.exitPointerLock()
    dialog.current?.showModal()
    nameInput.current?.focus({ preventScroll: true })
    if (new URLSearchParams(location.search).has('club')) {
      const url = new URL(location.href)
      url.searchParams.delete('club')
      history.replaceState(history.state, '', url)
    }
    return () => dialog.current?.close()
  }, [open, visible, controller])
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
    setError('')
    setCopy('')
  }

  function submit() {
    const display = normalizePlayerName(name)
    if (!isValidPlayerName(display)) return setError(clubErrors.INVALID_NAME)
    if (join && !isValidClubCode(code)) return setError(clubErrors.INVALID_CODE)
    setBusy(true)
    setError('')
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
      error: message => {
        setBusy(false)
        setStatus(undefined)
        setError(message)
        setOpen(true)
      },
    })
  }

  async function copyInvite(room: string) {
    const url = new URL(location.pathname, location.origin)
    url.searchParams.set('club', room)
    try {
      await navigator.clipboard.writeText(url.href)
      setCopy('Invite link copied')
    } catch { window.prompt('Copy this invite link', url.href) }
  }

  if (!visible) return null
  return <>
    <div className="club-pill">
      {status ? <>
        <button type="button" aria-label={`Room ${status.code} · ${status.count}/${CLUB_MAX_PLAYERS}. Copy invite link`}
          disabled={status.reconnecting} onClick={() => copyInvite(status.code)}>
          {status.reconnecting ? 'Reconnecting…' : <>Room {status.code} · {status.count}/{CLUB_MAX_PLAYERS} ⧉</>}
          {copy && !status.reconnecting && <span role="status">{copy}</span>}
        </button>
        <button type="button" onClick={leave}>Leave</button>
      </> : <button type="button" onClick={() => setOpen(true)}>Club room</button>}
    </div>
    {open && <dialog ref={dialog} className="club-dialog" role="dialog" aria-label="Club room" onCancel={leave}>
      <form noValidate onSubmit={event => { event.preventDefault(); if (!busy) submit() }}>
        <header><strong>Club room</strong><button type="button" onClick={leave} aria-label="Close">×</button></header>
        <div className="club-tabs">
          {[false, true].map(mode => <button key={String(mode)} type="button" aria-pressed={join === mode}
            disabled={busy} onClick={() => { setJoin(mode); setError('') }}>{mode ? 'Join' : 'Create'}</button>)}
        </div>
        <label>Display name <small>2–16 characters</small>
          <input ref={nameInput} required disabled={busy} autoComplete="nickname" value={name}
            onChange={event => { setName(event.target.value); setError('') }} />
        </label>
        {join && <label>Room code <small>4–6 characters</small>
          <input required disabled={busy} autoCapitalize="characters" spellCheck={false} value={code}
            onChange={event => { setCode(normalizeClubCode(event.target.value)); setError('') }} />
        </label>}
        {error && <div role="alert">{error}</div>}
        <button className="primary" disabled={busy}>{busy ? 'Connecting…' : join ? 'Join room' : 'Create room'}</button>
      </form>
    </dialog>}
  </>
}
