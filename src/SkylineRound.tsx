import { usePlayed } from './plays'
import { useEffect, useRef, useState } from 'react'
import { land, newTower, position, roundMs, wind, type Pair, type Tower } from './skyline'
import { load, mapped, save, type Keys } from './controls'
import { facade } from './harbor'
import { copyFor, defaultLocale, type Copy } from './i18n'

type SkyCopy = Copy['arcade']['skyline']

// Tower.last is plain data from skyline.ts ('Ready', 'Miss', 'Perfect +N',
// 'Built +N'); only its display is localized here.
function lastText(last: string, t: SkyCopy): string {
  const points = /^(Perfect|Built) \+(\d+)$/.exec(last)
  if (points) return points[1] === 'Perfect' ? t.perfect(Number(points[2])) : t.built(Number(points[2]))
  if (last === 'Ready') return t.ready
  if (last === 'Miss') return t.miss
  return last
}

// The server stores verdict() as English ('Host wins', 'Guest wins', 'Draw').
export function verdictText(result: string, t: SkyCopy): string {
  if (result === 'Host wins') return t.hostWins
  if (result === 'Guest wins') return t.guestWins
  if (result === 'Draw') return t.draw
  return result
}

function Stack({ tower, opponent = false, t }: { tower: Tower; opponent?: boolean; t: SkyCopy }) {
  return (
    <div className="sky-stack" data-rival={opponent}>
      <div className="harbor-sun" />
      <div className="harbor-town" />
      <strong>{t.stack(opponent ? t.rival : t.you, tower.score)}</strong>
      <small>{t.stackLine(lastText(tower.last, t), tower.centers)}</small>
      {tower.floors.length <= 9 && (
        <div className="sky-base" style={{ top: `${42 + (tower.floors.length - 1) * 7}%` }} />
      )}
      {tower.floors
        .slice(-9)
        .reverse()
        .map((x, i) => (
          <i key={i} style={{ left: `${50 + x * 0.255}%`, bottom: `${58 - i * 7}%` }} />
        ))}
    </div>
  )
}
export default function SkylineRound({
  pair,
  seat,
  send,
  clock,
  keys,
  text = copyFor[defaultLocale],
}: {
  pair: Pair | null
  seat: number
  send: (m: object) => void
  clock: () => number
  keys: Keys
  text?: Copy
}) {
  const t = text.arcade.skyline
  const [solo, setSolo] = useState(newTower)
  const [best, setBest] = useState(() => Number(load('skyline.v1', 0)) || 0)
  const [begin, reset] = useState(Date.now)
  const floor = useRef<HTMLDivElement>(null),
    timer = useRef<HTMLSpanElement>(null)
  const submitted = useRef(-1)
  const view = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const abort = new AbortController()
    void facade(abort.signal)
      .then((image) => view.current?.style.setProperty('--harbor', image))
      .catch(() => {
        /* CSS fallback */
      })
    return () => abort.abort()
  }, [])
  const tower = pair?.towers[seat] ?? solo,
    round = pair?.round ?? solo.floors.length - 1,
    seed = pair?.seed ?? 1
  const start = pair?.start ?? begin,
    done = pair ? pair.phase === 'result' : !solo.lives
  usePlayed(done)
  const disabled = done || pair?.paused || pair?.dropped[seat]
  function drop() {
    const at = (pair ? clock() : Date.now()) - start
    if (disabled || at < 0 || submitted.current === start || (pair && at > roundMs)) return
    submitted.current = start
    if (pair) return send({ op: 'drop', round, start, at })
    const next = land(solo, position(seed, round, at))
    setSolo(next)
    reset(Date.now() + 250)
    if (next.score > best) {
      save('skyline.v1', next.score)
      setBest(next.score)
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (mapped(keys, 'Skyline', e.code) !== 'Space' || e.altKey || e.ctrlKey || e.metaKey || done) return
      if (e.target instanceof HTMLButtonElement && e.target !== floor.current?.parentElement && e.code === 'Space')
        return
      e.preventDefault()
      if (!e.repeat) drop()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    if (disabled) return
    let id = 0
    function tick() {
      const at = (pair ? clock() : Date.now()) - start
      if (floor.current) floor.current.style.left = `${50 + position(seed, round, Math.max(0, at)) * 0.255}%`
      if (timer.current)
        timer.current.textContent =
          at < 0
            ? t.readyIn(Math.ceil(-at / 1000))
            : pair
              ? `${Math.max(0, (roundMs - at) / 1000).toFixed(1)}s`
              : t.bestValue(best)
      id = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(id)
  }, [disabled, start, seed, round, best, pair, clock, t])
  return (
    <>
      <strong>{pair ? t.duelRound(round + 1, 20) : t.soloLine(solo.lives, round)}</strong>
      <div>
        {done ? (
          (pair ? verdictText(pair.result, t) : t.gameOver(best))
        ) : pair?.paused ? (
          t.waitingReconnect
        ) : disabled ? (
          t.waitingFloor
        ) : (
          <span ref={timer} />
        )}{' '}
        · {t.wind(wind(seed, round) > 0)}
      </div>
      <div ref={view} className="sky-view">
        <button
          autoFocus
          aria-label={t.dropFloor}
          className="sky-field"
          onPointerDown={(e) => {
            if (e.button === 0 && e.isPrimary) drop()
          }}
          onClick={(e) => {
            if (!e.detail) drop()
          }}
        >
          <Stack tower={tower} t={t} />
          {!disabled && <div className="sky-floor" ref={floor} />}
        </button>
        {pair && <Stack tower={pair.towers[1 - seat]} opponent t={t} />}
      </div>
      {done ? (
        <button
          disabled={pair?.ready[seat]}
          onClick={() => {
            if (pair) send({ op: 'ready' })
            else {
              setSolo(newTower())
              reset(Date.now())
            }
          }}
        >
          {pair?.ready[seat] ? t.waiting : pair ? t.rematch : t.replay}
        </button>
      ) : (
        <button
          disabled={disabled}
          onPointerDown={(e) => {
            if (e.button === 0 && e.isPrimary) drop()
          }}
          onClick={(e) => {
            if (!e.detail) drop()
          }}
        >
          {t.drop(keys.Skyline.Drop.replace('Key', ''))}
        </button>
      )}
    </>
  )
}
