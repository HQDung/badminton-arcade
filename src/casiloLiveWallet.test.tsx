// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { StrictMode, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { XiDachTable } from './XiDachTable'
import { HoldemTable } from './HoldemTable'
import { TienLenTable } from './TienLenTable'
import { ChessTable } from './ChessTable'
import { XiangqiTable } from './XiangqiTable'
import { BowlingTable } from './BowlingTable'
import { copyFor } from './i18n'
import type { CasiloMoney } from './casiloWallet'
import { shuffledTienLenDeck, TIEN_LEN_STAKE } from './casiloTienLen'
import { applyXiDach, newXiDachState, shuffledXiDachDeck, XI_DACH_POLICY, scoreXiDach } from './casiloXiDach'
import { CHESS_STAKE } from './casiloChess'
import { XIANGQI_STAKE } from './casiloXiangqi'
import { BOWLING_PROFILES, BOWLING_STAKE, bowlingRolls } from './casiloBowling'

const text = copyFor.en
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let container: HTMLDivElement
let root: Root
const flush = () => act(async () => { await Promise.resolve() })

function money(xu: number) {
  const purse = {
    xu,
    spend(amount: number) {
      if (!Number.isSafeInteger(amount) || amount < 0 || amount > purse.xu) throw new Error('Unaffordable')
      purse.xu -= amount
    },
    earn(amount: number) { purse.xu += amount },
  }
  return purse as CasiloMoney & { xu: number }
}

async function render(node: ReactNode) {
  await act(async () => { root.render(node) })
}
const buttons = () => [...container.querySelectorAll('button')]
async function click(label: string) {
  const button = buttons().find((candidate) => candidate.textContent === label)
  if (!button) throw new Error(`Missing button: ${label}`)
  await act(async () => { button.click() })
  await flush()
}

beforeEach(() => {
  // A hand left half played is remembered and would open in the next test.
  sessionStorage.clear()
  vi.useFakeTimers()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => { root.unmount() })
  container.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Casilô live wallet tables', () => {
  it('deducts an accepted Xì dách stake and pays its winner exactly once', async () => {
    const purse = money(3)
    // A natural player hand and a standing dealer makes the fixture finish
    // after one bot timer without drawing any values from a mock reducer.
    const seed = Array.from({ length: 5000 }, (_, index) => index + 1).find((candidate) => {
      const deck = shuffledXiDachDeck(candidate)
      return deck[0]!.rank === 1 && deck[2]!.rank === 1
        && scoreXiDach(deck.slice(1, 4).filter((_, index) => index % 2 === 0)).total >= XI_DACH_POLICY.dealerDrawBelow
    })
    expect(seed).toBeDefined()
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(input: T): T => {
      if (input instanceof Uint32Array) input[0] = seed!
      return input
    })
    await render(<XiDachTable text={text} onClose={() => {}} wallet={purse} />)
    await click(text.casilo.xiDach.playBot)
    const stakeThree = buttons().find((button) => button.textContent === text.casilo.xiDach.stakeButton(3))
    expect(stakeThree?.disabled).toBe(false)
    await click(text.casilo.xiDach.stakeButton(1))
    // The natural settles within this accepted reducer transition: +1 Xu.
    expect(purse.xu).toBe(4)
    expect(container.textContent).toContain(text.casilo.xiDach.outcomes.player)
    expect(container.textContent).toContain(text.casilo.xiDach.wallet(4))
    await act(async () => { await vi.advanceTimersByTimeAsync(650) })
    await flush()
    expect(purse.xu).toBe(4)
    expect(container.textContent).toContain(text.casilo.xiDach.outcomes.player)
    await click(text.casilo.xiDach.nextHand)
    await click(text.casilo.xiDach.stakeButton(1))
    expect([3, 5]).toContain(purse.xu)
  })

  // The deal is fixed for each case: left to chance, a rare hand where both hold a natural gave the stake back.
  it.each([
    ['an ordinary hand', null, 2],
    ['a natural', 'player', 4],
    ['a dealer natural', 'dealer', 2],
    ['two equal naturals', 'push', 3],
  ] as const)('charges a Xì dách hand once under a Strict Mode update replay: %s', async (_, outcome, xu) => {
    const seed = Array.from({ length: 20000 }, (_, index) => index + 1).find((candidate) => {
      const dealt = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 1, deck: shuffledXiDachDeck(candidate) })
      return dealt.ok && (dealt.state.result?.outcome ?? null) === outcome
    })
    expect(seed).toBeDefined()
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(input: T): T => {
      if (input instanceof Uint32Array) input[0] = seed!
      return input
    })
    const purse = money(3)
    await render(<StrictMode><XiDachTable text={text} onClose={() => {}} wallet={purse} /></StrictMode>)
    await click(text.casilo.xiDach.playBot)
    await click(text.casilo.xiDach.stakeButton(1))
    // No replay may repeat the stake or what is paid back.
    expect(purse.xu).toBe(xu)
  })

  it('funds the Hold’em blind once and loses only that reserve on a fold', async () => {
    const purse = money(3)
    await render(<HoldemTable text={text} onClose={() => {}} wallet={purse} />)
    await click(text.casilo.holdem.playBot)
    expect(purse.xu).toBe(1)
    expect(container.textContent).toContain(text.casilo.holdem.inPlay(2))
    await click(text.casilo.holdem.foldLabel)
    expect(purse.xu).toBe(1)
    expect(container.textContent).toContain(text.casilo.holdem.opponentWinsHand)
    await flush()
    expect(purse.xu).toBe(1)
  })

  it('blocks an unaffordable Tiến lên hand before the bot can act', async () => {
    const purse = money(TIEN_LEN_STAKE - 1)
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(input: T): T => {
      if (input instanceof Uint32Array) input[0] = 73129
      return input
    })
    const deck = shuffledTienLenDeck(73129)
    expect(deck.slice(0, 26).some((card) => card.rank === 3 && card.suit === 0)).toBe(true)
    await render(<TienLenTable text={text} onClose={() => {}} wallet={purse} />)
    await click(text.casilo.tienLen.playBot)
    expect(container.textContent).toContain(text.casilo.tienLen.walletError(TIEN_LEN_STAKE))
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(purse.xu).toBe(TIEN_LEN_STAKE - 1)
    expect(container.textContent).toContain(text.casilo.tienLen.walletError(TIEN_LEN_STAKE))
    expect(container.textContent).not.toContain(text.casilo.tienLen.inPlay(TIEN_LEN_STAKE))
  })

  it('charges chess, cờ tướng and bowling once, and blocks an unaffordable stake', async () => {
    const tables = [
      { render: (wallet: CasiloMoney) => <ChessTable text={text} onClose={() => {}} wallet={wallet} />, play: text.casilo.chess.playBot, stake: CHESS_STAKE, copy: text.casilo.chess },
      { render: (wallet: CasiloMoney) => <XiangqiTable text={text} onClose={() => {}} wallet={wallet} />, play: text.casilo.xiangqi.playBot, stake: XIANGQI_STAKE, copy: text.casilo.xiangqi },
      { render: (wallet: CasiloMoney) => <BowlingTable text={text} onClose={() => {}} wallet={wallet} />, play: text.casilo.bowling.playBot, stake: BOWLING_STAKE, copy: text.casilo.bowling },
    ]
    for (const table of tables) {
      const purse = money(100)
      await render(<StrictMode>{table.render(purse)}</StrictMode>)
      await click(table.play)
      await flush()
      expect(purse.xu).toBe(100 - table.stake)
      expect(container.textContent).toContain(table.copy.table(100))
      expect(container.textContent).toContain(table.copy.wallet(100 - table.stake))
      await flush()
      expect(purse.xu).toBe(100 - table.stake)

      const poorPurse = money(table.stake - 1)
      await act(async () => { root.unmount() })
      root = createRoot(container)
      await render(table.render(poorPurse))
      await click(table.play)
      await flush()
      expect(poorPurse.xu).toBe(table.stake - 1)
      expect(container.textContent).toContain(table.copy.walletError(table.stake))
      for (const button of buttons().filter((candidate) => candidate.matches('.ch-square, .bw-delivery, .xq-cell'))) {
        expect(button.disabled || button.getAttribute('aria-disabled') === 'true').toBe(true)
      }
      await act(async () => { root.unmount() })
      root = createRoot(container)
    }
  })

  it('keeps a funded game playable when only its held stake is affordable', async () => {
    const tables = [
      { render: (wallet: CasiloMoney) => <ChessTable text={text} onClose={() => {}} wallet={wallet} />, play: text.casilo.chess.playBot, stake: CHESS_STAKE, copy: text.casilo.chess },
      { render: (wallet: CasiloMoney) => <XiangqiTable text={text} onClose={() => {}} wallet={wallet} />, play: text.casilo.xiangqi.playBot, stake: XIANGQI_STAKE, copy: text.casilo.xiangqi },
      { render: (wallet: CasiloMoney) => <BowlingTable text={text} onClose={() => {}} wallet={wallet} />, play: text.casilo.bowling.playBot, stake: BOWLING_STAKE, copy: text.casilo.bowling },
    ]
    for (const table of tables) {
      const purse = money(table.stake)
      await render(<StrictMode>{table.render(purse)}</StrictMode>)
      await click(table.play)
      await flush()
      expect(purse.xu).toBe(0)
      expect(container.textContent).not.toContain(table.copy.walletError(table.stake))
      for (const button of buttons().filter((candidate) => candidate.matches('.ch-square, .bw-delivery, .xq-cell'))) {
        expect(button.disabled || button.getAttribute('aria-disabled') === 'true').toBe(false)
      }
      await act(async () => { root.unmount() })
      root = createRoot(container)
    }
  })

  it('explains an unaffordable cờ tướng room before opening a connection', async () => {
    const purse = money(XIANGQI_STAKE - 1)
    await render(<XiangqiTable text={text} onClose={() => {}} wallet={purse} />)
    await click(text.casilo.xiangqi.playOnline)
    await click(text.casilo.xiangqi.createRoom)
    expect(container.textContent).toContain(text.casilo.xiangqi.walletError(XIANGQI_STAKE))
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(text.casilo.xiangqi.walletError(XIANGQI_STAKE))
    expect(container.textContent).not.toContain(text.casilo.xiangqi.connecting)
    expect(purse.xu).toBe(XIANGQI_STAKE - 1)
  })

  it('rejects a duplicate human bowl when the first accepted roll strikes', async () => {
    const purse = money(100)
    const seed = Array.from({ length: 5000 }, (_, index) => index + 1).find((candidate) => {
      return bowlingRolls(candidate)[0]! < BOWLING_PROFILES.power.strikeBelow
    })
    expect(seed).toBeDefined()
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(input: T): T => {
      if (input instanceof Uint32Array) input[0] = seed!
      return input
    })
    await render(<BowlingTable text={text} onClose={() => {}} wallet={purse} />)
    await click(text.casilo.bowling.playBot)
    const power = container.querySelector<HTMLButtonElement>('.bw-power')!
    await act(async () => { power.click(); power.click() })
    const rollLabel = (seat: string) => text.casilo.bowling.rollLine(seat, 1, 1, '').replace(': ', '')
    expect(container.textContent).toContain(rollLabel(text.casilo.bowling.you))
    expect(container.textContent).not.toContain(rollLabel(text.casilo.bowling.opponent))
    await act(async () => { await vi.advanceTimersByTimeAsync(650) })
    await flush()
    expect(container.textContent).toContain(rollLabel(text.casilo.bowling.opponent))
    expect(purse.xu).toBe(75)
  })

})
