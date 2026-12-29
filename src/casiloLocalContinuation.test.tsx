// @vitest-environment happy-dom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import type { ChessView } from './casiloChess'
import type { CasiloMoney } from './casiloWallet'

vi.mock('./casiloChess', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./casiloChess')>()
  return {
    ...actual,
    chessBotChoice: (view: ChessView) => view.phase === 'playing'
      ? view.ply <= 1
        ? { type: 'move' as const, from: { x: 4, y: 6 }, to: { x: 4, y: 4 } }
        : { type: 'move' as const, from: { x: 3, y: 7 }, to: { x: 7, y: 3 } }
      : actual.chessBotChoice(view),
  }
})

vi.mock('./casiloXiangqi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./casiloXiangqi')>()
  return { ...actual,
    // A legal checkmate setup from the reducer's own checked test position.
    newXiangqiMatch: () => {
      const state = actual.newXiangqiMatch()
      const board = Array(actual.XIANGQI_SQUARES).fill(null)
      for (const [type, color, x, y] of [['K', 'red', 3, 0], ['K', 'black', 4, 9], ['R', 'red', 0, 8], ['R', 'red', 8, 8]] as const)
        board[y * actual.XIANGQI_FILES + x] = { type, color }
      return { ...state, board }
    },
  }
})
vi.mock('./casiloBowling', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./casiloBowling')>()
  return { ...actual, bowlingRolls: () => Array.from({ length: actual.BOWLING_ROLLS_PER_MATCH }, () => 0),
    bowlingBotChoice: () => ({ type: 'roll' as const, delivery: 'hook' as const }) }
})

import { ChessTable } from './ChessTable'
import { XiangqiTable } from './XiangqiTable'
import { BowlingTable } from './BowlingTable'
import { copyFor } from './i18n'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
describe('local fixed-stake game continuation', () => {
  let container: HTMLDivElement
  let root: Root
  beforeEach(() => {
    vi.useFakeTimers()
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  })
  afterEach(() => { act(() => { root.unmount() }); container.remove(); vi.useRealTimers() })
  it('opens the next game and restarts a match without recharging a settled game', async () => {
    const purse = { xu: 1000 }
    const wallet: CasiloMoney = { get xu() { return purse.xu }, spend(n) { if (n > purse.xu) throw new Error('No Xu'); purse.xu -= n }, earn(n) { purse.xu += n } }
    const text = copyFor.en.casilo.chess
    act(() => { root.render(<ChessTable text={copyFor.en} onClose={() => {}} wallet={wallet} />) })
    const button = (label: string) => [...container.querySelectorAll('button')].find((node) => node.textContent === label)!
    const loseGame = async () => {
      for (const [from, to] of [['f2', 'f3'], ['g2', 'g4']]) {
        await act(async () => { (container.querySelector(`[data-square-name="${from}"]`) as HTMLButtonElement).click() })
        await act(async () => { (container.querySelector(`[data-square-name="${to}"]`) as HTMLButtonElement).click() })
        await act(async () => { await vi.advanceTimersByTimeAsync(650) })
      }
    }
    await act(async () => { button(text.playBot).click() })
    for (let game = 1; game <= 4; game += 1) {
      await loseGame()
      expect(wallet.xu, container.textContent ?? '').toBe(1000 - game * 25)
      if (game < 4) {
        expect(button(text.nextGame).disabled).toBe(false)
        await act(async () => { button(text.nextGame).click() })
        expect(wallet.xu).toBe(975 - game * 25)
        expect(container.textContent).toContain(text.gameLabel(game + 1))
      }
    }
    expect(button(text.playAgain).disabled).toBe(false)
    await act(async () => { button(text.playAgain).click() })
    expect(wallet.xu).toBe(875)
    expect(container.textContent).toContain(text.gameLabel(1))
  })

  const click = async (node: Element) => { await act(async () => { (node as HTMLButtonElement).click() }) }
  const square = (name: string) => container.querySelector(`[data-square="${name.charCodeAt(0) - 97},${Number(name.slice(1)) - 1}"]`)!
  const buttons = (text: string) => [...container.querySelectorAll('button')].filter((node) => node.textContent === text)

  it('lets a Xiangqi winner start the next game', async () => {
    const wallet = { xu: 100 }
    const purse: CasiloMoney = {
      get xu() { return wallet.xu },
      spend(n) { wallet.xu -= n }, earn(n) { wallet.xu += n },
    }
    const text = copyFor.en.casilo.xiangqi
    await act(async () => { root.render(<XiangqiTable text={copyFor.en} onClose={() => {}} wallet={purse} />) })
    await click(buttons(text.playBot)[0]!)
    expect(square('i9').outerHTML).toContain('data-piece="R"')
    for (const [from, to] of [['i9', 'i10']]) {
      await click(square(from!))
      expect(square(to!).getAttribute('data-target'), `target ${from}→${to}: ${container.textContent ?? ''}`).toBe('true')
      await click(square(to!))
      await act(async () => { await vi.advanceTimersByTimeAsync(650) })
    }
    expect(wallet.xu, container.textContent ?? '').toBe(125)
    expect(buttons(text.nextGame).length).toBe(1)
    await click(buttons(text.nextGame)[0]!)
    expect(wallet.xu).toBe(100)
    expect(container.textContent).toContain(text.gameLabel(2))
  })

  it('returns a drawn bowling stake and charges exactly once for its next game', async () => {
    const wallet = { xu: 100, spend(n: number) { this.xu -= n }, earn(n: number) { this.xu += n } }
    const text = copyFor.en.casilo.bowling
    await act(async () => { root.render(<BowlingTable text={copyFor.en} onClose={() => {}} wallet={wallet} />) })
    await click(buttons(text.playBot)[0]!)
    expect(wallet.xu).toBe(75)
    for (let roll = 0; roll < 21; roll += 1) {
      if (buttons(text.nextGame).length === 1) break
      for (let step = 0; step < 3 && !container.querySelector('.bw-straight') && buttons(text.nextGame).length === 0; step += 1) {
        await act(async () => { await vi.advanceTimersByTimeAsync(650) })
      }
      const delivery = container.querySelector('.bw-straight')
      if (!delivery && buttons(text.nextGame).length === 1) break
      expect(delivery, `before delivery ${roll + 1}: ${container.textContent ?? ''}`).not.toBeNull()
      await click(delivery!)
    }
    for (let step = 0; step < 3 && buttons(text.nextGame).length === 0; step += 1) {
      await act(async () => { await vi.advanceTimersByTimeAsync(650) })
    }
    expect(wallet.xu, container.textContent ?? '').toBe(100)
    expect(buttons(text.nextGame).length).toBe(1)
    expect(container.textContent).not.toContain(text.walletError(25))
    await click(buttons(text.nextGame)[0]!)
    expect(wallet.xu).toBe(75)
    expect(container.textContent).toContain(text.gameLabel(2))
  })
})
