// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRoot, type Root } from 'react-dom/client'
import { ChessTable } from './ChessTable'
import type { ChessCommand, ChessView } from './casiloChess'
import { copyFor } from './i18n'
import type { CasiloMoney } from './casiloWallet'
import { connectCasilo, type CasiloConnection } from './multiplayer/casiloClient'
import { isChessView } from './multiplayer/casiloProtocol'
import { createPvpServer, type PvpServerHandle } from '../server/roomManager.ts'
import { WebSocket as NodeWebSocket } from 'ws'

vi.stubGlobal('WebSocket', NodeWebSocket)
Object.defineProperty(window, 'WebSocket', { value: NodeWebSocket, configurable: true })

// Socket callbacks are external events, not synthetic React interactions.
// Enable act diagnostics only while explicitly flushing a test interaction.
let testingAct = false
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, get: () => testingAct })
const text = copyFor.en
let root: Root | undefined
let container: HTMLDivElement | undefined
let server: PvpServerHandle | undefined
let guest: CasiloConnection | undefined
const errors: unknown[] = []

function money(start: number): CasiloMoney {
  const purse = {
    xu: start,
    spend(amount: number) { purse.xu -= amount },
    earn(amount: number) { purse.xu += amount },
  }
  return purse
}

async function flush(callback: () => void | Promise<void>): Promise<void> {
  testingAct = true
  try { await act(callback) } finally { testingAct = false }
}

async function click(label: string): Promise<void> {
  const button = [...container!.querySelectorAll('button')].find((candidate) => candidate.textContent === label)
  expect(button, label).toBeDefined()
  await flush(async () => { button!.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
}

async function move(source: string, destination: string): Promise<void> {
  for (const square of [source, destination]) {
    const button = container!.querySelector<HTMLButtonElement>(`[data-square-name="${square}"]`)
    expect(button, square).not.toBeNull()
    await flush(async () => { button!.click() })
  }
  await until(() => expect(container!.querySelector(`[data-square-name="${destination}"]`)?.getAttribute('data-last')).toBe('true'))
}

async function until(check: () => void): Promise<void> {
  await vi.waitFor(async () => {
    // Deliver real socket state into React before inspecting its settlement.
    await flush(async () => {})
    check()
  })
  await flush(async () => {})
}

afterEach(async () => {
  guest?.leave()
  if (root) await flush(async () => root!.unmount())
  container?.remove()
  root = undefined
  container = undefined
  if (server) await server.close()
  server = undefined
  errors.length = 0
  vi.unstubAllGlobals()
})

describe('fixed-stake Xu wallet in a real chess room', () => {
  it('settles a real verdict and debits a rematch as a distinct match', async () => {
    server = await createPvpServer({
      port: 0, host: '127.0.0.1',
      casilo: { turnTimeoutMs: 10000, reconnectGraceMs: 700 },
    })
    const wallet = money(100)
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await flush(async () => {
      root!.render(<ChessTable text={text} onClose={() => {}} wallet={wallet} endpoint={`${server!.url}/ws/casilo`} />)
    })
    await click(text.casilo.chess.playOnline)
    await click(text.casilo.chess.createRoom)
    await until(() => {
      if (!container!.querySelector('.room-code-value')?.textContent) throw new Error(`Waiting for room: ${container!.textContent}`)
    })
    const code = container.querySelector('.room-code-value')!.textContent!
    expect(wallet.xu).toBe(100)

    let latest: ChessView | undefined
    let matchId = ''
    const opponents: ChessCommand[] = [
      { type: 'move', from: { x: 5, y: 6 }, to: { x: 5, y: 4 } },
      { type: 'move', from: { x: 6, y: 6 }, to: { x: 6, y: 4 } },
      { type: 'move', from: { x: 7, y: 6 }, to: { x: 7, y: 5 } },
    ]
    guest = connectCasilo({ type: 'join', game: 'chess', code }, {
      status: () => {},
      error: (failure) => { errors.push(failure) },
      closed: (failure) => { errors.push(failure) },
      view: (event) => {
        latest = event.view as ChessView
        matchId = event.matchId
      },
    }, server.url)
    await until(() => expect(container!.textContent).toContain('75 Xu in wallet'))
    const guestMove = async (index: number, ply: number) => {
      await flush(async () => { expect(guest!.act(opponents[index]!)).toBe(true) })
      await until(() => expect(latest?.ply).toBe(ply))
      await until(() => expect(container!.textContent).toContain(text.casilo.chess.plyLabel(ply)))
    }
    const playWinningGame = async (matchEnd = false) => {
      await until(() => expect(latest?.turn).toBe('white'))
      await until(() => expect(container!.textContent).toContain(text.casilo.chess.plyLabel(0)))
      await move('e2', 'e4')
      await until(() => expect(latest?.ply === 1 && latest.turn === 'black').toBe(true))
      await guestMove(0, 2)
      await move('f1', 'c4')
      await until(() => expect(latest?.ply === 3 && latest.turn === 'black').toBe(true))
      await guestMove(1, 4)
      await move('b1', 'c3')
      await until(() => expect(latest?.ply === 5 && latest.turn === 'black').toBe(true))
      await guestMove(2, 6)
      await move('d1', 'h5')
      await until(() => expect(latest?.phase).toBe(matchEnd ? 'matchOver' : 'gameOver'))
      expect(latest?.result?.winner).toBe('white')
    }
    await playWinningGame()
    expect(container.textContent).toContain(text.casilo.chess.gameWon)
    await until(() => expect(wallet.xu).toBe(125))
    // Preserve the four-game match: each game needs its accepted next-hand view.
    for (let hand = 2; hand <= 4; hand += 1) {
      await click(text.casilo.chess.nextGame)
      await until(() => expect(latest?.handNumber).toBe(hand))
      await playWinningGame(hand === 4)
    }
    await until(() => expect(latest?.phase).toBe('matchOver'))
    await until(() => expect(wallet.xu).toBe(200))
    const firstMatch = matchId
    await click(text.casilo.chess.rematch)
    await until(() => expect(container!.textContent).toContain(text.casilo.chess.rematchWaiting))
    // Pending acknowledgement repeats the old result; it must remain settled.
    expect(wallet.xu).toBe(200)
    await flush(async () => { guest!.rematch() })
    await until(() => expect(latest?.phase).toBe('playing'))
    await until(() => expect(matchId).not.toBe(firstMatch))
    await until(() => expect(wallet.xu).toBe(175))
    await click(text.casilo.chess.leave)
    expect(wallet.xu).toBe(175)
    guest?.leave()
    guest = undefined
    expect(errors).toEqual([])
  }, 30_000)

  it('keeps the settled result when the opponent requests the rematch first', async () => {
    server = await createPvpServer({
      port: 0, host: '127.0.0.1',
      casilo: { turnTimeoutMs: 10000, reconnectGraceMs: 700 },
    })
    const wallet = money(100)
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await flush(async () => {
      root!.render(<ChessTable text={text} onClose={() => {}} wallet={wallet} endpoint={`${server!.url}/ws/casilo`} />)
    })
    await click(text.casilo.chess.playOnline)
    await click(text.casilo.chess.createRoom)
    await until(() => expect(container!.querySelector('.room-code-value')?.textContent).toBeTruthy())
    const code = container.querySelector('.room-code-value')!.textContent!
    let latest: ChessView | undefined
    let matchId = ''
    let rematchAsked = false
    guest = connectCasilo({ type: 'join', game: 'chess', code }, {
      status: () => {},
      error: (failure) => { errors.push(failure) },
      closed: (failure) => { errors.push(failure) },
      view: (event) => {
        if (!isChessView(event.view)) throw new Error('Invalid chess snapshot')
        latest = event.view
        matchId = event.matchId
        rematchAsked = event.players.some((player) => player.rematch)
      },
    }, server.url)
    await until(() => expect(wallet.xu).toBe(75))
    const white = [['e2', 'e4'], ['f1', 'c4'], ['b1', 'c3'], ['d1', 'h5']]
    const black: ChessCommand[] = [
      { type: 'move', from: { x: 5, y: 6 }, to: { x: 5, y: 4 } },
      { type: 'move', from: { x: 6, y: 6 }, to: { x: 6, y: 4 } },
      { type: 'move', from: { x: 7, y: 6 }, to: { x: 7, y: 5 } },
    ]
    for (let hand = 1; hand <= 4; hand += 1) {
      await until(() => expect(latest?.turn === 'white' && latest.handNumber === hand).toBe(true))
      await until(() => expect(container!.textContent).toContain(text.casilo.chess.plyLabel(0)))
      for (let index = 0; index < 4; index += 1) {
        await move(white[index]![0]!, white[index]![1]!)
        expect(latest?.ply).toBe(index * 2 + 1)
        if (index < 3) {
          await flush(async () => { expect(guest!.act(black[index]!)).toBe(true) })
          await until(() => expect(latest?.ply).toBe(index * 2 + 2))
        }
      }
      expect(latest?.result?.winner).toBe('white')
      await until(() => expect(wallet.xu).toBe(100 + hand * 25))
      if (hand < 4) await click(text.casilo.chess.nextGame)
    }
    const firstMatch = matchId
    await flush(async () => { expect(guest!.rematch()).toBe(true) })
    await until(() => expect(rematchAsked).toBe(true))
    expect(latest?.phase).toBe('matchOver')
    expect(wallet.xu).toBe(200)
    await click(text.casilo.chess.rematch)
    await until(() => expect(latest?.phase).toBe('playing'))
    expect(matchId).not.toBe(firstMatch)
    expect(latest?.handNumber).toBe(1)
    await until(() => expect(wallet.xu).toBe(175))
    guest.leave()
    guest = undefined
    await click(text.casilo.chess.leave)
    // Four +25-Xu wins and one rematch reserve: 200 - 25 = 175.
    expect(wallet.xu).toBe(175)
    expect(errors).toEqual([])
  }, 30_000)

  it('settles the funded survivor when the opponent leaves mid-game', async () => {
    server = await createPvpServer({
      port: 0, host: '127.0.0.1',
      casilo: { turnTimeoutMs: 10000, reconnectGraceMs: 700 },
    })
    const wallet = money(100)
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    let latest: ChessView | undefined
    await flush(async () => {
      root!.render(<ChessTable text={text} onClose={() => {}} wallet={wallet} endpoint={`${server!.url}/ws/casilo`} />)
    })
    await click(text.casilo.chess.playOnline)
    await click(text.casilo.chess.createRoom)
    await until(() => expect(container!.querySelector('.room-code-value')?.textContent).toBeTruthy())
    const code = container.querySelector('.room-code-value')!.textContent!
    expect(wallet.xu).toBe(100)
    const departingSocket = new NodeWebSocket(`${server.url}/ws/casilo`)
    departingSocket.on('error', (error) => { errors.push(error) })
    departingSocket.on('message', (raw) => {
      const message = JSON.parse(String(raw)) as { type: string; view?: ChessView }
      if (message.type === 'casilo_view' && !isChessView(message.view)) errors.push({ rejected: message })
      if (message.view) latest = message.view
    })
    await new Promise<void>((resolve) => departingSocket.once('open', resolve))
    departingSocket.send(JSON.stringify({ v: 1, type: 'casilo_join', game: 'chess', code }))
    await until(() => expect(latest?.phase).toBe('playing'))
    await until(() => expect(wallet.xu).toBe(75))
    await flush(async () => {
      departingSocket.send(JSON.stringify({ v: 1, type: 'casilo_leave' }))
    })
    departingSocket.close()
    await until(() => expect(wallet.xu).toBe(125))
    expect(container.textContent).toContain(text.casilo.chess.youWinMatch)
    await flush(async () => {})
    expect(wallet.xu).toBe(125)
    await click(text.casilo.chess.leave)
    expect(wallet.xu).toBe(125)
    expect(errors).toEqual([])
  }, 5000)
})
