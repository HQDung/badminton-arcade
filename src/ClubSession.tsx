import { useEffect, useRef, useState, type RefObject } from 'react'
import type { GameController } from './court'
import { MusicControls, type MusicHandle } from './MusicControls'
import { connectClub, type ClubFailure, type ClubStatus } from './multiplayer/clubClient'
import { clubErrorText, copyFor, defaultLocale, type Copy } from './i18n'
import {
  CLUB_MAX_PLAYERS, isValidClubCode, isValidPlayerName, normalizeClubCode, normalizePlayerName,
} from './multiplayer/clubProtocol'
import { RoomSheet } from './RoomSheet'

const nameKey = 'badminton-arcade.clubName'

function savedName() {
  try { return localStorage.getItem(nameKey) ?? '' } catch { return '' }
}

export function ClubSession({ controller, visible, muted = false, sheet = false, chip = true, onSheet,
  openRequest = 0, musicRequest = 0, text = copyFor[defaultLocale] }: {
  controller: RefObject<GameController | null>; visible: boolean; muted?: boolean
  /** The walking HUD may show the room chip (set false while another room owns the chip slot). */
  chip?: boolean
  /** Bumped by the Menu's Club Room entry to open the room sheet. */
  openRequest?: number
  /** Bumped by the Menu's Music row to open the music sheet. */
  musicRequest?: number
  /** True while the shell lets the club dialog own the screen. */
  sheet?: boolean
  /** True while the club sheet is the one overlay allowed to show. */
  onSheet?: (open: boolean) => void
  text?: Copy
}) {
  const [invite] = useState(() => new URLSearchParams(location.search).get('club'))
  const nameInput = useRef<HTMLInputElement>(null)
  const disconnect = useRef<ReturnType<typeof connectClub> | undefined>(undefined)
  const music = useRef<MusicHandle>(null)
  const [open, setOpen] = useState(invite !== null)
  const [join, setJoin] = useState(invite !== null)
  const [code, setCode] = useState(normalizeClubCode(invite ?? ''))
  const [name, setName] = useState(savedName)
  const [saved, setSaved] = useState(savedName)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ClubFailure | null>(null)
  const [status, setStatus] = useState<ClubStatus>()
  const [copy, setCopy] = useState('')

  useEffect(() => () => { disconnect.current?.(); music.current?.stop() }, [])
  useEffect(() => { onSheet?.(open) }, [open])
  useEffect(() => { if (openRequest > 0) setOpen(true) }, [openRequest])
  useEffect(() => () => onSheet?.(false), [])
  // Only the club sheet (not a higher sheet) may show the dialog. An invite
  // link waits for the walk view so an early ?club= never blocks loading or
  // the race. The shared Sheet handles showModal, focus and closing.
  useEffect(() => {
    if (!open || !sheet) return
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    if (document.pointerLockElement) document.exitPointerLock()
    if (new URLSearchParams(location.search).has('club')) {
      const url = new URL(location.href)
      url.searchParams.delete('club')
      history.replaceState(history.state, '', url)
    }
  }, [open, sheet, controller])
  useEffect(() => {
    if (!copy) return
    const timer = setTimeout(() => setCopy(''), 2400)
    return () => clearTimeout(timer)
  }, [copy])

  function leave() {
    music.current?.stop()
    music.current?.room([])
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
      tracks: players => music.current?.room(players),
      ownMusic: track => music.current?.acknowledge(track),
      status: next => {
        if (next.reconnecting) music.current?.stop()
        setStatus(next)
        if (joined) return
        joined = true
        music.current?.share()
        setCode(next.code)
        setBusy(false)
        setOpen(false)
        setJoin(true)
        setSaved(display)
        try { localStorage.setItem(nameKey, display) } catch { /* Storage is optional. */ }
      },
      error: failure => {
        music.current?.stop()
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

  // Closing the sheet keeps a live room: the chip at the top-left still shows
  // it and opens the sheet again. Esc/✕ on the create/join form leaves instead.
  const close = () => { if (status) setOpen(false); else leave() }
  // Backdrop clicks are ignored while there are unsaved edits in the form.
  const dirty = !status && !invite && (name !== saved || code !== '')
  // While the sheet is open the chip stays in the DOM but yields (quiet), so
  // the Sheet keeps the same button as its opener and returns focus to it when
  // the sheet closes; while another sheet or the Menu owns the screen it hides.
  // Outside a room the chip is gone: the Menu's Arcade tab opens the sheet.
  const showChip = chip && (!!status || open) && (visible || open || sheet)

  return <>
    <MusicControls ref={music} controller={controller} visible={visible && !open} muted={muted}
      send={track => disconnect.current?.music(track)} openRequest={musicRequest} text={text} />
    {showChip && <div className={`room-chip-wrap${open && sheet ? ' room-chip-quiet' : ''}`}>
      {status ? (
        <button type="button" className="room-chip" data-in-room="true"
          aria-label={text.club.chipAria(status.code, status.count, CLUB_MAX_PLAYERS)}
          onClick={() => setOpen(true)}>
          <span className="room-chip-dot" data-reconnecting={status.reconnecting || undefined} aria-hidden="true" />
          <span className="room-chip-name">{status.reconnecting ? text.club.reconnecting : text.club.chip(status.code)}</span>
          {!status.reconnecting && <span className="room-chip-count">{status.count}/{CLUB_MAX_PLAYERS}</span>}
        </button>
      ) : (
        <button type="button" className="room-chip" onClick={() => setOpen(true)}>{text.club.open}</button>
      )}
    </div>}
    {open && sheet && (
      <RoomSheet kind="club" text={text} code={status?.code} count={status ? `${status.count}/${CLUB_MAX_PLAYERS}` : undefined}
        onClose={close} dismissible={!dirty} initialFocus={nameInput}>
        {status ? (
          <div className="room-live">
            <button type="button" className="mode-secondary room-copy"
              aria-label={text.club.copyAria(status.code, status.count, CLUB_MAX_PLAYERS)}
              disabled={status.reconnecting} onClick={() => copyInvite(status.code)}>
              {status.reconnecting ? text.club.reconnecting
                : <>{text.club.room} {status.code} · {status.count}/{CLUB_MAX_PLAYERS} ⧉</>}
              {copy && !status.reconnecting && <span role="status" className="room-copy-status">{copy}</span>}
            </button>
            <button type="button" className="mode-back" onClick={leave}>{text.club.leave}</button>
          </div>
        ) : (
          <form className="room-form" noValidate onSubmit={event => { event.preventDefault(); if (!busy) submit() }}>
            <div className="room-tabs">
              {[false, true].map(mode => <button key={String(mode)} type="button" aria-pressed={join === mode}
                disabled={busy} onClick={() => { setJoin(mode); setError(null) }}>{mode ? text.club.join : text.club.create}</button>)}
            </div>
            <label className="room-field">{text.club.displayName} <small>{text.club.nameHint}</small>
              <input ref={nameInput} required disabled={busy} autoComplete="nickname" value={name}
                onChange={event => { setName(event.target.value); setError(null) }} />
            </label>
            {join && <label className="room-field">{text.club.roomCode} <small>{text.club.codeHint}</small>
              <input required disabled={busy} autoCapitalize="characters" spellCheck={false} value={code}
                onChange={event => { setCode(normalizeClubCode(event.target.value)); setError(null) }} />
            </label>}
            {error && <div role="alert" className="room-alert">{error.code ? clubErrorText(error.code, error.message ?? '', text) : text.club.connectFailed}</div>}
            <button className="primary" disabled={busy}>{busy ? text.club.connecting : join ? text.club.joinRoom : text.club.createRoom}</button>
          </form>
        )}
      </RoomSheet>
    )}
  </>
}
