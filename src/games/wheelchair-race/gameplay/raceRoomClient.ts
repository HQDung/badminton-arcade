import {
  raceRoomPath,
  type RaceEmoteId,
  type RaceRoomCommand,
  type RaceRoomError,
  type RaceRoomEvent,
} from './raceRoomProtocol.ts'
import type { PaceClass } from './raceRules.ts'
import type { RaceTrackId } from '../track/tracks.ts'

export type RaceRoomState = Extract<RaceRoomEvent, { type: 'race_state' }>

export type RaceRoomClientHandlers = {
  onJoined?: (code: string, seat: string) => void
  onState?: (state: RaceRoomState, seat: string) => void
  onError?: (code: RaceRoomError) => void
  onReconnecting?: () => void
  onClose?: () => void
}

export class RaceRoomClient {
  private ws: WebSocket | null = null
  private seat?: string
  private inputRound = -1
  private inputSequence = 0
  private lastSteer = 0
  private lastThrottle = 0
  private lastBrake = 0
  private lastDrift = false
  private inputAt = -Infinity
  private joinTimer?: ReturnType<typeof setTimeout>

  private resumeTimer?: ReturnType<typeof setTimeout>
  private resumeUntil = 0

  constructor(private readonly handlers: RaceRoomClientHandlers) {}

  connect(initial: Extract<RaceRoomCommand, { type: 'race_create' | 'race_join' | 'race_quick_match' }>) {
    this.close()
    this.resumeUntil = 0
    this.open(initial)
  }

  private open(initial: Extract<RaceRoomCommand, { type: 'race_create' | 'race_join' | 'race_quick_match' }>) {
    this.seat = undefined
    this.inputRound = -1
    const proto = typeof location !== 'undefined' && location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = typeof location !== 'undefined' ? location.host : 'localhost'
    const ws = new WebSocket(`${proto}//${host}${raceRoomPath}`)
    this.ws = ws
    let joinedCode: string | undefined
    const lost = (replaced = false) => {
      if (this.ws !== ws) return
      const resume = this.seat ?? (initial.type === 'race_join' ? initial.resume : undefined)
      const code = joinedCode ?? (initial.type === 'race_join' ? initial.code : undefined)
      this.close()
      if (joinedCode) this.resumeUntil = Date.now() + 12_000
      if (!replaced && code && resume && Date.now() < this.resumeUntil) {
        this.handlers.onReconnecting?.()
        this.resumeTimer = setTimeout(() => this.open({ type: 'race_join', token: initial.token, code, resume }), 500)
      } else this.handlers.onClose?.()
    }
    this.joinTimer = setTimeout(lost, initial.type === 'race_join' && initial.resume ? 2500 : 8000)
    ws.addEventListener('open', () => {
      if (this.ws === ws) this.send(initial)
    })
    ws.addEventListener('message', ev => {
      if (this.ws !== ws || typeof ev.data !== 'string') return
      try {
        const msg = JSON.parse(ev.data) as RaceRoomEvent
        if (msg.type === 'race_joined') {
          clearTimeout(this.joinTimer)
          joinedCode = msg.code
          this.seat = msg.seat
          this.handlers.onJoined?.(msg.code, msg.seat)
        } else if (msg.type === 'race_state' && this.seat) this.handlers.onState?.(msg, this.seat)
        else if (msg.type === 'race_error') {
          if (!this.seat) {
            this.close()
            if (initial.type === 'race_join' && initial.resume) this.handlers.onClose?.()
          }
          this.handlers.onError?.(msg.code)
        }
      } catch {
        // Ignore malformed server frames
      }
    })
    ws.addEventListener('close', event => lost(event.code === 4001))
  }

  send(cmd: RaceRoomCommand) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(cmd))
    }
  }

  selectCar(pace: PaceClass) { this.send({ type: 'race_car', pace }) }
  setConfig(config: { pace?: PaceClass; trackId?: RaceTrackId; laps?: number }) { this.send({ type: 'race_config', ...config }) }
  setReady(ready: boolean) { this.send({ type: 'race_ready', ready }) }
  pushOff() { this.send({ type: 'race_push_off' }) }
  sendEmote(emote: RaceEmoteId) { this.send({ type: 'race_emote', emote }) }
  steer(round: number, value: number, now: number, throttle = 0, brake = 0, drift = false, driftCancel = false) {
    if (this.inputRound !== round) {
      this.inputRound = round
      this.inputSequence = 0
      this.inputAt = -Infinity
    }
    const effectiveDrift = driftCancel ? false : drift
    const unchanged =
      Math.abs(value - this.lastSteer) < 0.02 &&
      Math.abs(throttle - this.lastThrottle) < 0.02 &&
      Math.abs(brake - this.lastBrake) < 0.02 &&
      effectiveDrift === this.lastDrift
    const allZero = value === 0 && throttle === 0 && brake === 0 && !effectiveDrift
    // Always forward explicit driftCancel immediately so blur/pause never drops or converts into a release.
    if (!driftCancel) {
      // Keep held input alive before the server's 750 ms stale-input cutoff.
      if (unchanged && now - this.inputAt < 250 && !allZero) return
      if (value === this.lastSteer && throttle === this.lastThrottle && brake === this.lastBrake && effectiveDrift === this.lastDrift && now - this.inputAt < 250) return
    }
    this.lastSteer = value
    this.lastThrottle = throttle
    this.lastBrake = brake
    this.lastDrift = effectiveDrift
    this.inputAt = now
    this.send({ type: 'race_input', round, seq: ++this.inputSequence, steer: value, throttle, brake, drift: effectiveDrift, ...(driftCancel ? { driftCancel: true } : {}) })
  }
  useItem(round: number) { this.send({ type: 'race_item', round }) }
  trick(round: number) { this.send({ type: 'race_trick', round }) }
  rematch() { this.send({ type: 'race_rematch' }) }

  leave() {
    this.send({ type: 'race_leave' })
    this.close()
  }

  close() {
    clearTimeout(this.joinTimer)
    clearTimeout(this.resumeTimer)
    const socket = this.ws
    this.ws = null
    this.seat = undefined
    this.lastSteer = 0
    this.lastThrottle = 0
    this.lastBrake = 0
    this.lastDrift = false
    this.inputAt = -Infinity
    socket?.close()
  }
}
