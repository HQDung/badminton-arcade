// Authoritative multiplayer room engine for "Đấm vào mồm" (Jawbreaker Ring).
// Runs identically in the local Node WebSocket server (server/roomManager.ts)
// and inside the Cloudflare Durable Object (worker/index.ts).
import type { PvpSocket } from './roomCore.ts'
import {
  BOT_NAMES,
  BOXING_DEFAULT_FIGHTERS,
  BOXING_DT,
  BOXING_MAX_FIGHTERS,
  BOXING_MIN_FIGHTERS,
  FIGHTER_PALETTE,
  createBoxingMatch,
  type BoxingMatch,
  type FighterSeed,
} from '../src/games/boxing/gameplay/boxingRules.ts'
import { stepBoxingTick } from '../src/games/boxing/gameplay/boxingSim.hot.ts'
import { stepBoxingBots } from '../src/games/boxing/gameplay/boxingBot.ts'
import {
  parseBoxingRoomCommand,
  type BoxingFighterNet,
  type BoxingRoomError,
  type BoxingRoomEvent,
  type BoxingSeatView,
} from '../src/games/boxing/gameplay/boxingRoomProtocol.ts'

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

type Seat = {
  id: string
  socket: PvpSocket
  name: string
  color: string
  look?: string | null
  ready: boolean
  connected: boolean
  host: boolean
}

type Room = {
  code: string
  phase: 'lobby' | 'countdown' | 'fighting' | 'finished'
  maxFighters: number
  fillBots: boolean
  seats: Seat[]
  match: BoxingMatch | null
  timer: ReturnType<typeof setInterval> | null
  broadcastSkip: number
  seedCounter: number
}

export type BoxingRoomEngineOptions = {
  /** Disable setInterval timer in deterministic unit tests. */
  manualTicks?: boolean
}

export class BoxingRoomEngine {
  private readonly rooms = new Map<string, Room>()
  private readonly socketRoom = new Map<PvpSocket, { room: Room; seat: Seat }>()
  private readonly manualTicks: boolean
  private nextSeatNum = 1

  constructor(options: BoxingRoomEngineOptions = {}) {
    this.manualTicks = Boolean(options.manualTicks)
  }

  getRoomCount(): number {
    return this.rooms.size
  }

  handleRawMessage(socket: PvpSocket, raw: string): void {
    const cmd = parseBoxingRoomCommand(raw)
    if (!cmd) {
      this.send(socket, { type: 'boxing_error', code: 'invalid' })
      return
    }
    switch (cmd.type) {
      case 'boxing_create':
        this.onCreate(socket, cmd.name, cmd.look, cmd.maxFighters, cmd.fillBots)
        break
      case 'boxing_join':
        this.onJoin(socket, cmd.code, cmd.name, cmd.look)
        break
      case 'boxing_ready':
        this.onReady(socket, cmd.ready)
        break
      case 'boxing_start':
        this.onStart(socket)
        break
      case 'boxing_input':
        this.onInput(socket, cmd.moveX, cmd.moveZ, cmd.punchHeld, cmd.dash)
        break
      case 'boxing_rematch':
        this.onRematch(socket)
        break
      case 'boxing_leave':
        this.handleClose(socket)
        break
    }
  }

  handleClose(socket: PvpSocket): void {
    const ref = this.socketRoom.get(socket)
    if (!ref) return
    this.socketRoom.delete(socket)
    const { room, seat } = ref
    seat.connected = false

    if (room.phase === 'lobby') {
      room.seats = room.seats.filter((s) => s !== seat)
      if (seat.host && room.seats.length > 0) room.seats[0].host = true
    } else if (room.match) {
      // Hand disconnected fighter over to bot AI so the match continues cleanly
      const fighter = room.match.fighters.find((f) => f.id === seat.id)
      if (fighter) fighter.bot = true
    }

    const anyConnected = room.seats.some((s) => s.connected)
    if (!anyConnected) {
      this.destroyRoom(room)
      return
    }
    this.broadcastState(room)
  }

  /** Deterministic tick driver for unit tests. */
  stepRoomForTest(code: string, ticks = 1): void {
    const room = this.rooms.get(code)
    if (!room) return
    for (let i = 0; i < ticks; i++) this.tickRoom(room)
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 40; attempt++) {
      let code = ''
      for (let i = 0; i < 6; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
      if (!this.rooms.has(code)) return code
    }
    return `BX${String(this.rooms.size + 1000).slice(-4)}`
  }

  private onCreate(
    socket: PvpSocket,
    name?: string,
    look?: string | null,
    maxFighters?: number,
    fillBots = true,
  ): void {
    this.handleClose(socket)
    const code = this.generateCode()
    const seat: Seat = {
      id: `p${this.nextSeatNum++}`,
      socket,
      name: name ?? 'Boxer 1',
      color: FIGHTER_PALETTE[0],
      look: look ?? null,
      ready: true,
      connected: true,
      host: true,
    }
    const room: Room = {
      code,
      phase: 'lobby',
      maxFighters: Math.max(BOXING_MIN_FIGHTERS, Math.min(BOXING_MAX_FIGHTERS, maxFighters ?? BOXING_DEFAULT_FIGHTERS)),
      fillBots,
      seats: [seat],
      match: null,
      timer: null,
      broadcastSkip: 0,
      seedCounter: 73129,
    }
    this.rooms.set(code, room)
    this.socketRoom.set(socket, { room, seat })
    this.send(socket, { type: 'boxing_joined', code, seat: seat.id, host: true })
    this.broadcastState(room)
  }

  private onJoin(socket: PvpSocket, code: string, name?: string, look?: string | null): void {
    const room = this.rooms.get(code)
    if (!room) {
      this.sendError(socket, 'not_found')
      return
    }
    if (room.phase !== 'lobby') {
      this.sendError(socket, 'in_progress')
      return
    }
    if (room.seats.length >= room.maxFighters) {
      this.sendError(socket, 'full')
      return
    }
    this.handleClose(socket)
    const seatIndex = room.seats.length
    const seat: Seat = {
      id: `p${this.nextSeatNum++}`,
      socket,
      name: name ?? `Boxer ${seatIndex + 1}`,
      color: FIGHTER_PALETTE[seatIndex % FIGHTER_PALETTE.length],
      look: look ?? null,
      ready: false,
      connected: true,
      host: false,
    }
    room.seats.push(seat)
    this.socketRoom.set(socket, { room, seat })
    this.send(socket, { type: 'boxing_joined', code, seat: seat.id, host: false })
    this.broadcastState(room)
  }

  private onReady(socket: PvpSocket, ready: boolean): void {
    const ref = this.socketRoom.get(socket)
    if (!ref || ref.room.phase !== 'lobby') return
    ref.seat.ready = ready
    this.broadcastState(ref.room)
    // Auto-start when room is full and everyone is ready
    if (ref.room.seats.length >= ref.room.maxFighters && ref.room.seats.every((s) => s.ready)) {
      this.startMatch(ref.room)
    }
  }

  private onStart(socket: PvpSocket): void {
    const ref = this.socketRoom.get(socket)
    if (!ref || ref.room.phase !== 'lobby' || !ref.seat.host) return
    if (ref.room.seats.length < BOXING_MIN_FIGHTERS && !ref.room.fillBots) {
      this.sendError(socket, 'need_players')
      return
    }
    this.startMatch(ref.room)
  }

  private onRematch(socket: PvpSocket): void {
    const ref = this.socketRoom.get(socket)
    if (!ref || ref.room.phase !== 'finished') return
    // Prune disconnected seats before starting the next round
    ref.room.seats = ref.room.seats.filter((s) => s.connected)
    if (ref.room.seats.length === 0) {
      this.destroyRoom(ref.room)
      return
    }
    if (!ref.room.seats.some((s) => s.host)) ref.room.seats[0].host = true
    this.startMatch(ref.room)
  }

  private onInput(socket: PvpSocket, moveX: number, moveZ: number, punchHeld: boolean, dash: boolean): void {
    const ref = this.socketRoom.get(socket)
    if (!ref || !ref.room.match || ref.room.phase !== 'fighting') return
    const fighter = ref.room.match.fighters.find((f) => f.id === ref.seat.id)
    if (!fighter || !fighter.alive) return
    fighter.inputX = moveX
    fighter.inputZ = moveZ
    fighter.inputPunchHeld = punchHeld
    if (dash) fighter.inputDash = true
  }

  private startMatch(room: Room): void {
    this.stopTimer(room)
    const roster: FighterSeed[] = room.seats.map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      look: s.look ?? null,
      bot: !s.connected,
    }))
    if (room.fillBots) {
      let botNum = 0
      while (roster.length < room.maxFighters) {
        const idx = roster.length
        roster.push({
          id: `bot-${++botNum}`,
          name: BOT_NAMES[(botNum - 1) % BOT_NAMES.length],
          color: FIGHTER_PALETTE[idx % FIGHTER_PALETTE.length],
          bot: true,
        })
      }
    }
    room.seedCounter = (room.seedCounter + 7919) >>> 0
    room.match = createBoxingMatch(roster, 'brawl', room.seedCounter)
    room.phase = 'countdown'
    room.broadcastSkip = 0
    this.broadcastState(room)

    if (!this.manualTicks) {
      room.timer = setInterval(() => this.tickRoom(room), Math.round(BOXING_DT * 1000))
    }
  }

  private tickRoom(room: Room): void {
    const match = room.match
    if (!match) return
    const prevPhase = match.phase
    stepBoxingBots(match)
    stepBoxingTick(match, BOXING_DT)
    room.phase = match.phase

    const important = match.phase !== prevPhase || match.lastKoVictim >= 0 || match.lastHitPower > 7
    room.broadcastSkip += 1
    if (important || room.broadcastSkip >= 3) {
      room.broadcastSkip = 0
      this.broadcastState(room)
    }
    if (match.phase === 'finished') {
      this.stopTimer(room)
    }
  }

  private stopTimer(room: Room): void {
    if (room.timer) {
      clearInterval(room.timer)
      room.timer = null
    }
  }

  private destroyRoom(room: Room): void {
    this.stopTimer(room)
    this.rooms.delete(room.code)
  }

  private send(socket: PvpSocket, event: BoxingRoomEvent): void {
    if (socket.isOpen()) socket.send(JSON.stringify(event))
  }

  private sendError(socket: PvpSocket, code: BoxingRoomError): void {
    this.send(socket, { type: 'boxing_error', code })
  }

  private broadcastState(room: Room): void {
    const match = room.match
    const seats: BoxingSeatView[] = room.seats.map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      look: s.look ?? null,
      ready: s.ready,
      connected: s.connected,
      host: s.host,
    }))
    const fighters: BoxingFighterNet[] = match
      ? match.fighters.map((f) => ({
        id: f.id,
        name: f.name,
        color: f.color,
        look: f.look ?? null,
        bot: f.bot,
        x: Math.round(f.x * 100) / 100,
        y: Math.round(f.y * 100) / 100,
        z: Math.round(f.z * 100) / 100,
        vx: Math.round(f.vx * 100) / 100,
        vy: Math.round(f.vy * 100) / 100,
        vz: Math.round(f.vz * 100) / 100,
        yaw: Math.round(f.yaw * 100) / 100,
        daze: Math.round(f.daze),
        alive: f.alive,
        stunSec: Math.round(f.stunSec * 100) / 100,
        punchActiveSec: Math.round(f.punchActiveSec * 100) / 100,
        chargeSec: Math.round(f.chargeSec * 100) / 100,
        kos: f.kos,
      }))
      : []
    const payload: BoxingRoomEvent = {
      type: 'boxing_state',
      code: room.code,
      phase: room.phase,
      countdownSec: match ? Math.round(match.countdownSec * 10) / 10 : 0,
      elapsedSec: match ? Math.round(match.elapsedSec * 10) / 10 : 0,
      suddenDeath: match?.suddenDeath ?? false,
      winnerIndex: match?.winnerIndex ?? -1,
      lastKoVictim: match?.lastKoVictim ?? -1,
      lastKoAttacker: match?.lastKoAttacker ?? -1,
      lastHitPower: match ? Math.round(match.lastHitPower * 10) / 10 : 0,
      maxFighters: room.maxFighters,
      fillBots: room.fillBots,
      seats,
      fighters,
    }
    const text = JSON.stringify(payload)
    for (const s of room.seats) {
      if (s.connected && s.socket.isOpen()) s.socket.send(text)
    }
  }
}
