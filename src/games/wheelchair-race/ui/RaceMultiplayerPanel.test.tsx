// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { RaceRoomEngine } from '../../../../server/raceRoom'
import type { PvpSocket } from '../../../../server/roomCore'
import { copyFor } from '../../../i18n'
import { ParkControls } from '../../../multiplayer/park/ParkControls'
import type { ClubPlayerSnapshot } from '../../../multiplayer/clubProtocol'
import { raceRenderOrder, type OnlineRaceRound } from '../gameplay/onlineRaceRound'
import { interpolateRaceCar } from '../app/onlineRace.hot'
import { RaceMultiplayerPanel } from './RaceMultiplayerPanel'
import { RaceEntrySheet } from './RaceEntrySheet'
import { dailyChallengeFor, defaultChairParts, defaultRacePrefs, defaultRaceProgress } from '../modes/raceModes'

const identity = vi.hoisted(() => ({ token: '', profile: 'guest' }))
vi.mock('../../../cloudSave/client', () => ({ readMeta: () => ({ ...identity }) }))

it('opens the race entry and Park paths, binds each 3D round and steering to its own seat, then rematches and leaves', async () => {
  const env = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = env.IS_REACT_ACT_ENVIRONMENT
  env.IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  const engine = new RaceRoomEngine({ identify: async token => token, links: async () => [], change: async () => false })
  const sockets: RaceSocket[] = []
  class RaceSocket extends EventTarget {
    static OPEN = 1
    readyState = 0
    commands: Record<string, unknown>[] = []
    peer: PvpSocket = {
      isOpen: () => this.readyState === RaceSocket.OPEN,
      send: data => this.dispatchEvent(new MessageEvent('message', { data })),
      close: () => this.close(),
    }

    constructor(readonly url: string) {
      super()
      sockets.push(this)
      setTimeout(() => {
        if (this.readyState !== 0) return
        this.readyState = RaceSocket.OPEN
        this.dispatchEvent(new Event('open'))
      }, 0)
    }

    send(data: string) {
      this.commands.push(JSON.parse(data))
      void engine.handleRawMessage(this.peer, data)
    }

    close() {
      this.readyState = 3
      engine.handleClose(this.peer)
      this.dispatchEvent(new Event('close'))
    }
  }
  vi.stubGlobal('WebSocket', RaceSocket)

  const text = copyFor.en
  const day = '2026-12-27'
  const hostToken = '1'.repeat(64)
  const guestToken = '2'.repeat(64)
  const host = document.body.appendChild(document.createElement('div'))
  const guest = document.body.appendChild(document.createElement('div'))
  const hostRoot = createRoot(host)
  const guestRoot = createRoot(guest)
  const onHostRound = vi.fn<(round: OnlineRaceRound | null) => void>()
  const onGuestRound = vi.fn<(round: OnlineRaceRound | null) => void>()
  const onMultiplayer = vi.fn()
  const parkSend = vi.fn()
  const noop = () => {}
  async function click(container: HTMLElement, label: string) {
    const button = Array.from(container.querySelectorAll('button'))
      .find(item => item.textContent === label || item.getAttribute('aria-label') === label)
    expect(button?.disabled).toBe(false)
    await act(async () => { button!.click() })
  }

  try {
    await act(async () => {
      hostRoot.render(<RaceEntrySheet open text={text} xu={0} mode="quick" best={null} ghostSeconds={null}
        prefs={defaultRacePrefs()} parts={defaultChairParts()} progress={defaultRaceProgress()} cupStandings={null}
        daily={dailyChallengeFor(day)} dailyState={{ day, completed: false }} onModeChange={noop}
        onPrefsChange={noop} onBuyOrEquipPart={noop} onStart={noop} onClose={noop} onMultiplayer={onMultiplayer} />)
      guestRoot.render(<ParkControls text={text.parkOnline} selected={{ playerId: 'host', name: 'Host' } as ClubPlayerSnapshot}
        relationship="none" send={parkSend} disabled={false} />)
    })
    await click(host, text.raceOnline.title)
    expect(onMultiplayer).toHaveBeenCalledOnce()
    await click(guest, text.parkOnline.inviteRace)
    expect(parkSend).toHaveBeenCalledWith({ type: 'park_action', action: 'invite', target: 'host', activity: 'race' })

    const match = engine.reserveParkMatch({ host: hostToken, guest: guestToken })!
    identity.token = hostToken
    await act(async () => {
      hostRoot.render(<RaceMultiplayerPanel text={text} initialInvite={{ code: match.code, ticket: match.host! }}
        onClose={noop} onRound={onHostRound} />)
    })
    await act(async () => { await vi.advanceTimersByTimeAsync(1) })
    identity.token = guestToken
    await act(async () => {
      guestRoot.render(<RaceMultiplayerPanel text={text} initialInvite={{ code: match.code, ticket: match.guest }}
        onClose={() => guestRoot.render(null)} onRound={onGuestRound} />)
    })
    await act(async () => { await vi.advanceTimersByTimeAsync(1) })
    expect(sockets.every(socket => socket.url.endsWith('/ws/race'))).toBe(true)
    expect(sockets[1].commands[0]).toMatchObject({ type: 'race_join', code: match.code, ticket: match.guest })
    expect(host.textContent).toContain(text.raceOnline.players(2, 6))
    await click(host, text.raceOnline.ready)
    await click(guest, text.raceOnline.ready)
    expect(guest.textContent).toContain(text.raceOnline.starts(3))
    expect(onHostRound.mock.calls[0][0]?.snapshot.phase).toBe('countdown')
    expect(onGuestRound.mock.calls[0][0]?.snapshot.phase).toBe('countdown')
    expect(onGuestRound.mock.calls[0][0]?.snapshot.cars).toHaveLength(6)
    await act(async () => { await vi.advanceTimersByTimeAsync(3000) })

    const hostRound = onHostRound.mock.calls[0][0]!
    const guestRound = onGuestRound.mock.calls[0][0]!
    expect(hostRound.seat).not.toBe(guestRound.seat)
    expect(raceRenderOrder(hostRound.snapshot, hostRound.seat)[0]).toBe(0)
    const playerIndex = raceRenderOrder(guestRound.snapshot, guestRound.seat)[0]
    expect(playerIndex).toBe(1)
    expect(guest.querySelector('dialog')).toBeNull()
    await act(async () => {
      const snapshot = structuredClone(guestRound.snapshot)
      snapshot.tick = 20
      snapshot.cars[playerIndex].xuCount = 4
      snapshot.cars[playerIndex].drafting = true
      snapshot.cars[playerIndex].carve = true
      snapshot.cars[playerIndex].carveLevel = 2
      snapshot.cars[playerIndex].carveSign = -1
      sockets[1].dispatchEvent(new MessageEvent('message', { data: JSON.stringify(snapshot) }))
    })
    expect(guest.querySelector('[aria-label="' + text.race.xuAria(4, 10) + '"]')).not.toBeNull()
    expect(guest.textContent).toContain(text.race.drafting)
    expect(guest.textContent).toContain(text.race.driftLevel(2))
    expect(guest.textContent).toContain('0:01.0')
    await act(async () => {
      const snapshot = structuredClone(guestRound.snapshot)
      snapshot.tick = 367 // A dropped snapshot need not land on a multiple of five.
      snapshot.cars[playerIndex].carveLevel = 0
      snapshot.cars[playerIndex].driftReleaseTick = 366
      snapshot.cars[playerIndex].driftReleaseLevel = 2
      sockets[1].dispatchEvent(new MessageEvent('message', { data: JSON.stringify(snapshot) }))
    })
    expect(guest.textContent).toContain('0:18.4')
    expect(guest.textContent).toContain(text.race.driftBoost(2))
    guestRound.trick()
    expect(sockets[1].commands.at(-1)).toEqual({ type: 'race_trick', round: 1 })
    const view = { ...guestRound.snapshot.cars[playerIndex] }
    await act(async () => {
      guestRound.steer(-0.75, 0)
      guestRound.steer(-0.75, 250)
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(sockets[1].commands.slice(-2)).toEqual([
      { type: 'race_input', round: 1, seq: 1, steer: -0.75 },
      { type: 'race_input', round: 1, seq: 2, steer: -0.75 },
    ])
    const target = guestRound.snapshot.cars[playerIndex]
    interpolateRaceCar(view, target, 0.5)
    expect(view.total).toBeGreaterThan(0)
    expect(view.total).toBeLessThan(target.total)
    expect(target.lat).toBeLessThan(1)
    const hostLat = hostRound.snapshot.cars[0].lat
    await act(async () => {
      guestRound.steer(1, 550)
      await vi.advanceTimersByTimeAsync(300)
    })
    const afterRight = guestRound.snapshot.cars[playerIndex].lat
    expect(afterRight).toBeGreaterThan(target.lat)
    await act(async () => {
      guestRound.steer(0, 850)
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(sockets[1].commands.at(-1)).toMatchObject({ type: 'race_input', steer: 0 })
    expect(Math.abs(guestRound.snapshot.cars[playerIndex].lat - afterRight)).toBeLessThan(0.1)
    expect(Math.abs(hostRound.snapshot.cars[0].lat - hostLat)).toBeLessThan(0.1)
    expect(onGuestRound).toHaveBeenCalledOnce()
    await act(async () => {
      sockets[1].close()
      await vi.advanceTimersByTimeAsync(501)
    })
    expect(sockets[2].commands[0]).toMatchObject({ type: 'race_join', code: match.code, resume: guestRound.seat })
    expect(onGuestRound).toHaveBeenCalledOnce()
    expect(guestRound.active).toBe(true)

    await act(async () => { await vi.advanceTimersByTimeAsync(300_000) })
    expect(guestRound.active).toBe(false)
    expect(onGuestRound).toHaveBeenLastCalledWith(null)
    expect(guest.textContent).toContain(text.raceOnline.results)
    expect(guest.querySelectorAll('ol li')).toHaveLength(6)
    await click(guest, text.race.playAgain)
    expect(host.textContent).toContain(text.raceOnline.players(2, 6))
    await click(guest, text.raceOnline.leave)
    expect(sockets[2].commands.at(-1)).toEqual({ type: 'race_leave' })
    expect(host.textContent).toContain(text.raceOnline.players(1, 6))
  } finally {
    await act(async () => { hostRoot.unmount(); guestRoot.unmount() })
    engine.dispose()
    host.remove()
    guest.remove()
    vi.unstubAllGlobals()
    vi.useRealTimers()
    env.IS_REACT_ACT_ENVIRONMENT = previous
  }
})
