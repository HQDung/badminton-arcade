import { useEffect, useImperativeHandle, useRef, useState, type Ref, type RefObject } from 'react'
import type { GameController } from './court'
import type { Copy } from './i18n'
import { Sheet } from './Sheet'
import { reconcileMusicAck, sameMusicTrack, type MusicAckIntent } from './musicAck'
import { extractYouTubeVideoId, formatTimestampSec, maxMusicDuration, parseTimestampSec, validateTrimRange } from './musicMath'
import { ClubMusic, usesDeviceVolume } from './multiplayer/clubMusic'
import type { ClubMusicState, ClubPlayerSnapshot, MusicClip } from './multiplayer/clubProtocol'

export type MusicHandle = {
  room: (players: ClubPlayerSnapshot[]) => void
  acknowledge: (track: ClubMusicState | null) => void
  share: () => void
  stop: () => void
}

type MusicError = '' | 'invalidLink' | 'fetchFailed' | 'remoteFailed'

type Props = {
  ref: Ref<MusicHandle>
  controller: RefObject<GameController | null>
  visible: boolean
  muted: boolean
  send: (track: MusicClip | null) => void
  /** Bumped by the Menu's Music row to open the music sheet. */
  openRequest?: number
  text: Copy
}

export function MusicControls({ ref, controller, visible, muted, send, openRequest = 0, text }: Props) {
  const screen = useRef<HTMLDivElement>(null)
  const urlInput = useRef<HTMLInputElement>(null)
  const current = useRef<ClubMusicState | null>(null)
  const pending = useRef<ClubMusicState | null>(null)
  const intent = useRef<MusicAckIntent>('stopped')
  const pendingVolume = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [open, setOpen] = useState(false)
  const [muteOthers, setMuteOthers] = useState(false)
  const [hasDjs, setHasDjs] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<MusicError>('')
  const [link, setLink] = useState('')
  const [song, setSong] = useState<Awaited<ReturnType<ClubMusic['fetchSong']>>>()
  const [start, setStart] = useState('0:00')
  const [end, setEnd] = useState('')
  const [volume, setVolume] = useState(70)
  const [audio] = useState(() => new ClubMusic({
    container: () => screen.current!,
    positions: () => controller.current?.club.getPlayerPositions(),
    blocked: setBlocked,
    error: (_message, local) => {
      if (local) {
        stop()
        setSong(undefined)
        setError('fetchFailed')
      } else setError('remoteFailed')
    },
  }))

  function update(track: ClubMusicState | null) {
    current.current = track
    setPlaying(!!track)
    controller.current?.club.setLocalMusic(!!track)
    audio.local(track)
  }

  function stop() {
    clearTimeout(pendingVolume.current)
    intent.current = 'stopped'
    pending.current = null
    update(null)
    send(null)
  }

  useImperativeHandle(ref, () => ({
    room(players) {
      audio.room(players)
      setHasDjs(players.some(p => p.music?.playing))
    },
    acknowledge(track) {
      const next = reconcileMusicAck(current.current, pending.current, track, intent.current)
      if (next === undefined) return
      clearTimeout(pendingVolume.current)
      if (!next) {
        pending.current = null
        update(null)
        return
      }
      if (pending.current && sameMusicTrack(pending.current, next)) pending.current = null
      update({ ...next, volume: current.current?.volume ?? next.volume })
    },
    share() {
      if (!current.current) return
      intent.current = 'playing'
      pending.current = current.current
      send(current.current)
    },
    stop,
  }))

  useEffect(() => { if (openRequest > 0) setOpen(true) }, [openRequest])
  useEffect(() => () => {
    clearTimeout(pendingVolume.current)
    audio.dispose()
  }, [audio])
  useEffect(() => audio.setMuted(muted, muteOthers), [audio, muted, muteOthers])
  useEffect(() => {
    if (!open && !playing && !busy) {
      audio.discardPreview()
      setSong(undefined)
    }
    audio.setVisible(visible)
  }, [audio, visible, open, playing, busy])
  useEffect(() => {
    if (!open || !visible) return
    audio.warm()
    controller.current?.clearLobbyKeys()
    controller.current?.setLobbyMove(0, 0)
    if (document.pointerLockElement) document.exitPointerLock()
  }, [open, visible, controller, audio])

  async function fetchSong() {
    const id = extractYouTubeVideoId(link)
    if (!id) return setError('invalidLink')
    if (playing) stop()
    setSong(undefined)
    setBusy(true)
    setError('')
    try {
      const result = await audio.fetchSong(id)
      setSong(result)
      setStart('0:00')
      setEnd(formatTimestampSec(Math.min(result.duration, maxMusicDuration)))
    } catch {
      setError('fetchFailed')
    } finally { setBusy(false) }
  }

  const startSec = parseTimestampSec(start)
  const endSec = parseTimestampSec(end)
  const valid = !!song && startSec !== null && endSec !== null &&
    validateTrimRange(startSec, endSec, Math.min(song.duration, maxMusicDuration))

  function play() {
    if (!valid || !song || startSec === null || endSec === null) return
    const track = { videoId: song.videoId, title: song.title, startSec, endSec, volume, playing: true, startedAtMs: Date.now() }
    clearTimeout(pendingVolume.current)
    intent.current = 'playing'
    pending.current = track
    update(track)
    send(track)
    setOpen(false)
    setError('')
  }

  function adjust(value: number) {
    setVolume(value)
    if (!current.current) return
    update({ ...current.current, volume: value })
    clearTimeout(pendingVolume.current)
    pendingVolume.current = setTimeout(() => {
      pending.current = current.current
      send(current.current)
    }, 150)
  }

  const copy = text.music
  return <>
    <div ref={screen} className="music-screen" hidden={!visible} />
    {/* The HUD button only shows while music plays here or nearby; the
        Menu's Settings tab is the way in otherwise. */}
    {visible && (playing || hasDjs) && <div className="music-hud">
      <button type="button" aria-label={copy.action} title={copy.action} data-active={playing}
        onClick={() => setOpen(true)}>♫<span>{copy.action}</span></button>
      {hasDjs && <button type="button" aria-label={muteOthers ? copy.unmuteOthers : copy.muteOthers}
        aria-pressed={muteOthers} title={muteOthers ? copy.unmuteOthers : copy.muteOthers}
        onClick={() => setMuteOthers(!muteOthers)}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path d="M2 9h4l6-5v16l-6-5H2z" />
          <path d={muteOthers ? 'M15 9l6 6m0-6l-6 6' : 'M15 8q4 4 0 8M18 5q7 7 0 14'}
            stroke="currentColor" strokeWidth="2" fill="none" />
        </svg>
      </button>}
    </div>}
    {visible && blocked && !muted && <button type="button" className="music-unlock"
      onClick={() => { audio.unlock(); setBlocked(false) }}>{copy.unlock}</button>}
    <Sheet open={open} onClose={() => setOpen(false)} title={copy.title} closeLabel={copy.close}
      placement="center" className="music-sheet" initialFocus={urlInput}>
      <form className="music-form" onSubmit={event => { event.preventDefault(); play() }}>
        <label htmlFor="music-url">{copy.link}</label>
        <div className="music-row">
          <input id="music-url" ref={urlInput} inputMode="url" autoComplete="off" spellCheck={false} value={link}
            onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void fetchSong() } }}
            placeholder={copy.placeholder} disabled={busy}
            onChange={event => { setLink(event.target.value); setError('') }} />
          <button type="button" disabled={busy} onClick={fetchSong}>{busy ? copy.loading : copy.fetch}</button>
        </div>
        {song && <>
          <div className="music-song"><strong>{song.title}</strong><time>{formatTimestampSec(song.duration)}</time></div>
          <div className="music-row">
            <label>{copy.start} <small>{copy.timeHint}</small><input value={start} onChange={e => setStart(e.target.value)} /></label>
            <label>{copy.end} <small>{copy.timeHint}</small><input value={end} onChange={e => setEnd(e.target.value)} /></label>
          </div>
          {valid ? <small>{copy.loop(formatTimestampSec(endSec! - startSec!))}</small> :
            <div role="alert">{copy.invalidTrim}</div>}
        </>}
        <label>{copy.volume} <output>{volume}%</output>
          <input aria-label={copy.volume} type="range" min="0" max="100" value={volume}
            onChange={e => adjust(Number(e.target.value))} />
        </label>
        {muted && <small>{copy.muted}</small>}
        {usesDeviceVolume() && <small>{copy.deviceVolume}</small>}
        {error && <div role="alert">{copy[error]}</div>}
        <div className="music-row">
          <button className="primary" disabled={!valid || busy || extractYouTubeVideoId(link) !== song?.videoId}>{copy.play}</button>
          <button type="button" disabled={!playing} onClick={stop}>{copy.stop}</button>
        </div>
      </form>
    </Sheet>
  </>
}
