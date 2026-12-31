// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { connectCasilo, type CasiloConnection, type CasiloEvents, type CasiloRequest } from './multiplayer/casiloClient'
import { applyHoldem, holdemTurn, holdemView, newHoldemMatch, shuffledHoldemDeck, type HoldemView } from './casiloHoldem'
import { applyTienLen, newTienLenMatch, shuffledTienLenDeck, tienLenBotChoice, tienLenRankLabel, tienLenTurn, tienLenView, type TienLenView } from './casiloTienLen'
import { applyXiDach, newXiDachState, shuffledXiDachDeck, xiDachBotChoice, xiDachTurn, xiDachView, type XiDachAction } from './casiloXiDach'
import { XiDachTable } from './XiDachTable'
import { HoldemTable } from './HoldemTable'
import { TienLenTable } from './TienLenTable'
import { copyFor } from './i18n'
import { casiloRecoveredGame } from './App'
import { readCasiloRoundRecovery } from './casiloResume'

const network = vi.hoisted(() => ({ requests: [] as CasiloRequest[], events: null as CasiloEvents | null }))
vi.mock('./multiplayer/casiloClient', async (load) => ({
  ...await load<typeof import('./multiplayer/casiloClient')>(),
  connectCasilo: vi.fn((request, events): CasiloConnection => {
    network.requests.push(request)
    network.events = events
    return {
      act: vi.fn(() => true), acknowledgeSettlement: vi.fn(() => true), rematch: vi.fn(() => true),
      leave: vi.fn((complete?: (left: boolean) => void) => { complete?.(true) }),
    }
  }),
}))

describe('live card table stays on its hand across navigation and reload', () => {
  let container: HTMLDivElement
  let root: Root
  let purse: { xu: number }
  let onClose: () => void
  const wallet = {
    get xu() { return purse.xu },
    spend(value: number) { purse.xu -= value }, earn(value: number) { purse.xu += value },
  }
  const button = (label: string) => [...container.querySelectorAll<HTMLButtonElement>('button')]
    .find((node) => node.textContent === label || node.getAttribute('aria-label') === label)

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    vi.useFakeTimers()
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation((array) => { (array as Uint32Array).fill(520); return array })
    network.events = null
    network.requests.length = 0
    purse = { xu: 100 }
    onClose = vi.fn()
    container = document.body.appendChild(document.createElement('div'))
    root = createRoot(container)
  })
  afterEach(() => {
    sessionStorage.clear()
    act(() => root.unmount())
    container.remove()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('blocks table exit, warns before unload, then recalls the same live escrow after reload', async () => {
    const text = copyFor.en.casilo.xiDach
    await act(async () => { root.render(<XiDachTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playBot)?.click() })
    const close = button(text.close)
    expect(close?.disabled).toBe(false)
    const live = (key: string) => sessionStorage.getItem(key)
    expect(live('badminton-arcade.casilo.xi-dach.round.v1')).toBeNull()
    await act(async () => { button(text.stakeButton(8))?.click() })
    const raw = live('badminton-arcade.casilo.xi-dach.round.v1')
    if (!raw) throw new Error('The reducer and escrow must save together')
    const saved = JSON.parse(raw)
    expect(saved.state.phase).toBe('playerTurn')
    expect(purse.xu).toBe(92)
    expect(readCasiloRoundRecovery('xi-dach')?.mode).toBe('local')
    expect(saved.escrow.held).toBe(8)
    expect(readCasiloRoundRecovery('xi-dach')).toEqual(saved)
    expect(close?.disabled).toBe(true)
    await act(async () => { close?.click(); button(text.back)?.click() })
    await act(async () => { container.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true })) })
    expect(onClose).not.toHaveBeenCalled()
    const beforeUnload = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(beforeUnload)
    expect(beforeUnload.defaultPrevented).toBe(true)
    expect(container.textContent).toContain(copyFor.en.casilo.finishRoundHint)
  })

  it('reopens an unfinished local hand using its recovered escrow, without a second bet', async () => {
    const text = copyFor.en.casilo.xiDach
    await act(async () => { root.render(<XiDachTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playBot)?.click() })
    await act(async () => { button(text.stakeButton(8))?.click() })
    const held = readCasiloRoundRecovery('xi-dach')
    if (held?.mode !== 'local') throw new Error('The active hand must have an escrow')
    const before = JSON.stringify(held.state)
    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<XiDachTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    expect(purse.xu).toBe(92)
    const reopened = readCasiloRoundRecovery('xi-dach')
    expect(reopened?.mode === 'local' && JSON.stringify(reopened.state)).toBe(before)
    expect(button(text.close)?.disabled).toBe(true)
    expect(casiloRecoveredGame()).toBe('xi-dach')
  })

  it.each([
    { game: 'holdem' as const, Table: HoldemTable, stake: 2 },
    { game: 'tien-len' as const, Table: TienLenTable, stake: 25 },
  ])('reloads $game’s exact local hand and escrow without redebiting its blind or stake', async ({ game, Table, stake }) => {
    const text = copyFor.en.casilo[game === 'tien-len' ? 'tienLen' : game]
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playBot)?.click() })
    const recovery = readCasiloRoundRecovery(game)
    if (recovery?.mode !== 'local') throw new Error('The opening hand must be recoverable')
    expect(purse.xu).toBe(100 - stake)
    expect(button(text.close)?.disabled).toBe(true)
    expect(recovery.escrow.held).toBe(stake)
    expect(casiloRecoveredGame()).toBe(game)

    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    expect(purse.xu).toBe(100 - stake)
    expect(readCasiloRoundRecovery(game)?.mode === 'local' &&
      JSON.stringify(readCasiloRoundRecovery(game))).toBe(JSON.stringify(recovery))
    expect(casiloRecoveredGame()).toBe(game)
    expect(button(text.close)?.disabled).toBe(true)
  })

  it('keeps an online terminal hand locked through duplicate status packets', async () => {
    const dealt = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 8, deck: shuffledXiDachDeck(520) })
    if (!dealt.ok) throw new Error('The live fixture must deal')
    const stood = applyXiDach(dealt.state, 'player', { type: 'stand' })
    if (!stood.ok) throw new Error('The terminal fixture must stand')
    let settled = stood
    // Standing hands the turn to the dealer, not immediately to the result.
    for (let i = 0; i < 24 && !settled.state.result; i++) {
      const choice = xiDachBotChoice(xiDachView(settled.state, 'dealer'))
      if (!choice) throw new Error('The dealer fixture must have a legal action')
      const action: XiDachAction = choice.type === 'bet'
        ? { ...choice, deck: shuffledXiDachDeck(520 + i) }
        : choice
      const next = applyXiDach(settled.state, 'dealer', action)
      if (!next.ok) throw new Error('The dealer fixture must settle')
      settled = next
    }
    if (!settled.state.result) throw new Error('The terminal fixture must settle')
    await act(async () => root.render(<XiDachTable text={copyFor.en} wallet={wallet} onClose={onClose} />))
    await act(async () => { button(copyFor.en.casilo.xiDach.playOnline)?.click() })
    await act(async () => { button(copyFor.en.casilo.xiDach.createRoom)?.click() })
    const live = xiDachView(dealt.state, 'player')
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    await act(async () => {
      const snapshot = { code: 'ABCD', matchId: 'hand-1', view: live, players, serverSeq: 1 }
      network.events?.status({ state: 'seated', ...snapshot, seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
      network.events?.view(snapshot)
    })
    expect(button(copyFor.en.casilo.xiDach.close)?.disabled, container.textContent).toBe(true)
    expect(readCasiloRoundRecovery('xi-dach'), `live phase ${live.phase}`).not.toBeNull()
    // A status/rejoin packet can duplicate the last server view. It must not
    // release the stale-lock window before the accepted terminal view is saved.
    const terminal = xiDachView(settled.state, 'player')
    await act(async () => {
      const lastLive = { code: 'ABCD', matchId: 'hand-1', view: terminal, players, serverSeq: 2 }
      network.events?.status({ state: 'seated', ...lastLive, seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
    })
    expect(button(copyFor.en.casilo.xiDach.close)?.disabled).toBe(true)
    await act(async () => {
      network.events?.view({ code: 'ABCD', matchId: 'hand-1', view: terminal, players, serverSeq: 3 })
    })
    expect(button(copyFor.en.casilo.xiDach.close)?.disabled).toBe(false)
  })

  it.each([
    { game: 'holdem' as const, Table: HoldemTable },
    { game: 'tien-len' as const, Table: TienLenTable },
  ])('keeps a $game terminal hand locked until its snapshot reconciles', async ({ game, Table }) => {
    const text = copyFor.en.casilo[game === 'tien-len' ? 'tienLen' : game]
    const initial = game === 'holdem' ? newHoldemMatch(shuffledHoldemDeck(44), 'player') : newTienLenMatch(shuffledTienLenDeck(55))
    let terminal: HoldemView | TienLenView
    if (game === 'holdem') {
      const folded = applyHoldem(initial as never, 'player', { type: 'fold' })
      if (!folded.ok) throw new Error('The Hold’em fixture must fold')
      terminal = holdemView(folded.state, 'player')
    } else {
      let state = initial as never
      for (let turns = 0; !(state as { result: unknown }).result && turns < 200; turns++) {
        const actor = tienLenTurn(state)
        const action = actor && tienLenBotChoice(tienLenView(state, actor))
        if (!actor || !action) throw new Error('The Tiến lên fixture needs a move')
        const applied = applyTienLen(state, actor, action)
        if (!applied.ok) throw new Error('The Tiến lên fixture must be legal')
        state = applied.state as never
      }
      terminal = tienLenView(state, 'player')
    }
    const live = game === 'holdem' ? holdemView(initial as never, 'player') : tienLenView(initial as never, 'player')
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    const packet = (view: HoldemView | TienLenView, serverSeq: number) => ({ code: 'ABCD', matchId: 'hand-1', view: view as never, players, serverSeq })
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    await act(async () => {
      network.events?.status({ state: 'seated', ...packet(live, 1), seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
      network.events?.view(packet(live, 1))
    })
    expect(button(text.close)?.disabled).toBe(true)
    await act(async () => {
      network.events?.status({ state: 'seated', ...packet(terminal, 2), seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
    })
    expect(button(text.close)?.disabled, `${game} status cannot settle without its view`).toBe(true)
    await act(async () => {
      network.events?.status({ state: 'seated', ...packet(terminal, 2), seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
    })
    expect(button(text.close)?.disabled, `${game} duplicate status cannot settle early`).toBe(true)
    await act(async () => { network.events?.view(packet(terminal, 3)) })
    expect(readCasiloRoundRecovery(game)).toMatchObject({ mode: 'online', token: 'ABCDEFGHIJKLMNOP',
      view: terminal, escrow: { hand: 1, held: 0, participating: false } })
    expect(button(text.close)?.disabled).toBe(false)
  })

  it.each([
    { game: 'holdem' as const, Table: HoldemTable, expectedXu: 104 },
    { game: 'tien-len' as const, Table: TienLenTable, expectedXu: 125 },
  ])('settles a $game opponent forfeit before unlocking table exit', async ({ game, Table, expectedXu }) => {
    const text = copyFor.en.casilo[game === 'tien-len' ? 'tienLen' : game]
    const state = game === 'holdem' ? newHoldemMatch(shuffledHoldemDeck(44), 'player') : newTienLenMatch(shuffledTienLenDeck(55))
    const live = game === 'holdem' ? holdemView(state as never, 'player') : tienLenView(state as never, 'player')
    const forfeit = { ...live, phase: 'matchOver' as const, winner: 'player' as const, matchEndReason: 'forfeit' as const,
      result: null, turn: null } as HoldemView | TienLenView
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
    ]
    const packet = (view: HoldemView | TienLenView, serverSeq: number) => ({ code: 'ABCD', matchId: 'hand-1', view: view as never, players, serverSeq })
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    await act(async () => {
      network.events?.status({ state: 'seated', ...packet(live, 1), seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
      network.events?.view(packet(live, 1))
    })
    expect(button(text.close)?.disabled).toBe(true)
    await act(async () => { network.events?.view(packet(forfeit, 2)) })
    expect(purse.xu, `${game} purse; saved=${sessionStorage.getItem(`badminton-arcade.casilo.${game}.round.v1`)}; text=${container.textContent}`).toBe(expectedXu)
    expect(button(text.close)?.disabled).toBe(false)
    // A finished table can be closed now, but a refresh still replays its
    // settled result instead of paying it out a second time or losing the seat.
    expect(readCasiloRoundRecovery(game)).toMatchObject({ mode: 'online', token: 'ABCDEFGHIJKLMNOP',
      escrow: { hand: 1, held: 0, participating: false, settled: 1 } })
  })

  it('locks exit while the server answers Next hand, retaining match credentials', async () => {
    const text = copyFor.en.casilo.holdem
    let state = newHoldemMatch(shuffledHoldemDeck(44), 'player')
    const folded = applyHoldem(state, 'player', { type: 'fold' })
    if (!folded.ok) throw new Error('Fold fixture must be accepted')
    state = folded.state
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    const packet = (view: HoldemView, serverSeq: number) => ({ code: 'ABCD', matchId: 'hand-1', view, players, serverSeq })
    await act(async () => { root.render(<HoldemTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    const live = holdemView(newHoldemMatch(shuffledHoldemDeck(44), 'player'), 'player')
    await act(async () => {
      network.events?.status({ state: 'seated', ...packet(live, 1), seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
      network.events?.view(packet(live, 1))
    })
    await act(async () => { network.events?.view(packet(holdemView(state, 'player'), 2)) })
    expect(button(text.close)?.disabled).toBe(false)
    await act(async () => { button(text.nextHand)?.click() })
    expect(button(text.close)?.disabled).toBe(true)
    expect(readCasiloRoundRecovery('holdem')).toMatchObject({
      token: 'ABCDEFGHIJKLMNOP', pendingMatch: 'hand-1', escrow: { hand: 1, held: 0, settled: 1 },
    })
    expect(vi.mocked(connectCasilo).mock.results[0].value.act).toHaveBeenCalledWith({ type: 'nextHand' })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('distinguishes a new match hand one after reload from its settled predecessor', async () => {
    const text = copyFor.en.casilo.holdem
    let state = newHoldemMatch(shuffledHoldemDeck(71), 'player')
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    const packet = (view: HoldemView, matchId: string, serverSeq: number) => ({ code: 'ABCD', matchId, view, players, serverSeq })
    await act(async () => { root.render(<HoldemTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    await act(async () => {
      const live = holdemView(state, 'dealer')
      network.events?.status({ state: 'seated', ...packet(live, 'match-one', 1), seat: 1, role: 'dealer', reconnectToken: 'ABCDEFGHIJKLMNOP' })
      network.events?.view(packet(live, 'match-one', 1))
    })
    for (const [actor, action] of [['player', { type: 'allIn' }], ['dealer', { type: 'call' }]] as const) {
      const next = applyHoldem(state, actor, action)
      if (!next.ok) throw new Error('All-in fixture must be accepted')
      state = next.state
      await act(async () => { network.events?.view(packet(holdemView(state, 'dealer'), 'match-one', 2)) })
    }
    expect(purse.xu).toBe(200)
    await act(async () => { button(text.rematch)?.click() })
    await act(async () => { network.events?.view(packet(holdemView(state, 'dealer'), 'match-one', 3)) })
    expect(purse.xu).toBe(200)
    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<HoldemTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    const fresh = holdemView(newHoldemMatch(shuffledHoldemDeck(73), 'player'), 'dealer')
    await act(async () => { network.events?.view(packet(fresh, 'match-two', 4)) })
    expect(purse.xu).toBe(196)
    expect(readCasiloRoundRecovery('holdem')).toMatchObject({ table: 'match-two', escrow: { hand: 1, held: 4, participating: true } })
    expect(button(text.close)?.disabled).toBe(true)
  })

  it('retains an online seat, paid stake and token, then reconnects without charging again', async () => {
    const text = copyFor.en.casilo.xiDach
    await act(async () => { root.render(<XiDachTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    expect(network.requests[0]).toEqual({ type: 'create' })
    // Sending a bet is not itself an accepted wager: closing now cannot have
    // orphaned Xu. Only the server's accepted view below funds the hand.
    expect(purse.xu).toBe(100)
    expect(connectCasilo).toHaveBeenCalledTimes(1)
    const dealt = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 8, deck: shuffledXiDachDeck(520) })
    if (!dealt.ok) throw new Error('The recovery fixture must deal')
    const view = xiDachView(dealt.state, 'player')
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    const seat = { code: 'ABCD', matchId: 'hand-1', view, players, serverSeq: 1 }
    await act(async () => {
      network.events?.status({ state: 'seated', ...seat, seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
      network.events?.view(seat)
    })
    expect(purse.xu).toBe(92)
    expect(button(text.close)?.disabled).toBe(true)
    const recovery = readCasiloRoundRecovery('xi-dach')
    expect(recovery).toMatchObject({ mode: 'online', code: 'ABCD', token: 'ABCDEFGHIJKLMNOP', view, escrow: { hand: 1, held: 8, participating: true } })

    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<XiDachTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    expect(network.requests[1]).toEqual({ type: 'join', game: 'xi-dach', code: 'ABCD', reconnectToken: 'ABCDEFGHIJKLMNOP' })
    await act(async () => {
      network.events?.status({ state: 'reconnecting', code: 'ABCD', seat: 0, role: 'player', players, reconnectToken: 'ABCDEFGHIJKLMNOP' })
      network.events?.status({ state: 'seated', ...seat, seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
    })
    expect(purse.xu).toBe(92)
    const restored = readCasiloRoundRecovery('xi-dach')
    expect(restored?.mode === 'online' && restored.view).toEqual(view)
  })

  it.each([
    { game: 'holdem' as const, Table: HoldemTable },
    { game: 'tien-len' as const, Table: TienLenTable },
  ])('reconnects $game to its authoritative room, then settles and unlocks without another debit', async ({ game, Table }) => {
    const text = copyFor.en.casilo[game === 'tien-len' ? 'tienLen' : game]
    const initial = game === 'holdem' ? newHoldemMatch(shuffledHoldemDeck(44), 'player') : newTienLenMatch(shuffledTienLenDeck(55))
    const live = game === 'holdem' ? holdemView(initial as never, 'player') : tienLenView(initial as never, 'player')
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    const record = (view: HoldemView | TienLenView, serverSeq: number) => ({ code: 'ABCD', matchId: 'hand-1', view: view as never, players, serverSeq })
    const publish = async (view: HoldemView | TienLenView, serverSeq: number) => {
      await act(async () => {
        network.events?.status({ state: 'seated', ...record(view, serverSeq), seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
        network.events?.view(record(view, serverSeq))
      })
    }
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    await publish(live, 1)
    const paid = game === 'holdem' ? 2 : 25
    expect(purse.xu).toBe(100 - paid)
    expect(readCasiloRoundRecovery(game)).toMatchObject({ mode: 'online', view: live, escrow: { hand: 1, held: paid, participating: true } })

    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    expect(network.requests[1]).toEqual({ type: 'join', game, code: 'ABCD', reconnectToken: 'ABCDEFGHIJKLMNOP' })
    await publish(live, 2)
    expect(purse.xu).toBe(100 - paid)
    expect(button(text.close)?.disabled).toBe(true)

    let result: HoldemView['result'] | TienLenView['result'] | null = null
    if (game === 'holdem') {
      const folded = applyHoldem(initial as never, 'player', { type: 'fold' })
      if (!folded.ok) throw new Error('Fold fixture must be accepted')
      result = folded.state.result
      await publish(holdemView(folded.state, 'player'), 3)
    } else {
      let state = newTienLenMatch(shuffledTienLenDeck(55))
      let turns = 0
      while (!state.result && turns++ < 200) {
        const actor = tienLenTurn(state)
        const action = actor && tienLenBotChoice(tienLenView(state, actor))
        if (!actor || !action) throw new Error('Bot fixture must have an action')
        const applied = applyTienLen(state, actor, action)
        if (!applied.ok) throw new Error('Bot fixture must be legal')
        state = applied.state
      }
      result = state.result
      await publish(tienLenView(state, 'player'), 3)
    }
    expect(result).not.toBeNull()
    const payout = game === 'holdem'
      ? (result as HoldemView['result'])!.awarded.player
      : (result as TienLenView['result'])!.winner === 'player' ? 50 : 0
    expect(purse.xu).toBe(100 - paid + payout)
    // Releasing navigation must not discard the terminal replay: a reload
    // still needs its exact result until the server advances the hand.
    expect(readCasiloRoundRecovery(game)).toMatchObject({ mode: 'online', view: result ? { handNumber: 1 } : {},
      escrow: { hand: 1, held: 0, participating: false } })
    expect(button(text.close)?.disabled).toBe(false)
    const transport = vi.mocked(connectCasilo).mock.results.at(-1)!.value
    vi.mocked(transport.leave).mockImplementationOnce((complete?: (left: boolean) => void) => { complete?.(false) })
    await act(async () => { button(text.close)?.click() })
    // A synchronous refusal must neither drop recovery nor orphan a later
    // Close request with an uncleared navigation-pending flag.
    expect(onClose).not.toHaveBeenCalled()
    expect(readCasiloRoundRecovery(game)).not.toBeNull()
    expect(button(text.close)?.disabled, container.textContent).toBe(false)
    await act(async () => { button(text.close)?.click() })
    expect(transport.leave).toHaveBeenCalledTimes(2)
    // An accepted Leave returns to the mode menu. It clears the completed
    // session, but does not close the whole table behind the player's Back.
    expect(onClose).not.toHaveBeenCalled()
    expect(readCasiloRoundRecovery(game)).toBeNull()
    expect(button(text.playBot)).not.toBeUndefined()
    await act(async () => { button(text.close)?.click() })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it.each([
    { game: 'xi-dach' as const, Table: XiDachTable },
    { game: 'holdem' as const, Table: HoldemTable },
    { game: 'tien-len' as const, Table: TienLenTable },
  ])('unlocks a recovered failed online attempt ($game)', async ({ game, Table }) => {
    const text = copyFor.en.casilo[game === 'tien-len' ? 'tienLen' : game === 'xi-dach' ? 'xiDach' : game]
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    const state = game === 'xi-dach' ? newXiDachState() : game === 'holdem' ? newHoldemMatch(shuffledHoldemDeck(44), 'player') : newTienLenMatch(shuffledTienLenDeck(55))
    const live = game === 'xi-dach' ? xiDachView(state as never, 'player') : game === 'holdem' ? holdemView(state as never, 'player') : tienLenView(state as never, 'player')
    const players = [{ seat: 0 as const, role: 'player' as const, connected: true, rematch: false }]
    await act(async () => {
      const seat = { code: 'ABCD', matchId: 'hand-1', view: live as never, players, serverSeq: 1 }
      network.events?.status({ state: 'seated', ...seat, seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
      network.events?.view(seat)
    })
    if (game === 'xi-dach') {
      const dealt = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 8, deck: shuffledXiDachDeck(520) })
      if (!dealt.ok) throw new Error('Bet fixture must deal')
      const view = xiDachView(dealt.state, 'player')
      await act(async () => {
        const seat = { code: 'ABCD', matchId: 'hand-1', view, players, serverSeq: 2 }
        network.events?.status({ state: 'seated', ...seat, seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
        network.events?.view(seat)
      })
    }
    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { network.events?.closed({ code: 'room_expired' }) })
    expect(button(text.close)?.disabled).toBe(false)
    expect(button(text.joinRoom)).not.toBeUndefined()
    expect(readCasiloRoundRecovery(game)).toBeNull()
  })

  it('keeps insufficient-funds local opening hands escapable', async () => {
    for (const Table of [HoldemTable, TienLenTable]) {
      const game = Table === HoldemTable ? 'holdem' : 'tien-len'
      const text = copyFor.en.casilo[game === 'tien-len' ? 'tienLen' : game]
      purse.xu = 0
      await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
      await act(async () => { button(text.playBot)?.click() })
      expect(button(text.close)?.disabled).toBe(false)
      expect(readCasiloRoundRecovery(game)).toBeNull()
      expect(purse.xu).toBe(0)
      await act(async () => { root.unmount() })
      root = createRoot(container)
    }
  })

  it('carries Hold’em losses into the next hand’s recovery baseline', async () => {
    const text = copyFor.en.casilo.holdem
    await act(async () => { root.render(<HoldemTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playBot)?.click() })
    await act(async () => { button(text.foldLabel)?.click() })
    expect(purse.xu).toBe(98)
    await act(async () => { button(text.nextHand)?.click() })
    const raw = sessionStorage.getItem('badminton-arcade.casilo.holdem.round.v1')
    const saved = readCasiloRoundRecovery('holdem')
    expect(saved, `raw=${raw}; purse=${purse.xu}`).toMatchObject({ startingChips: 98, escrow: { hand: 2, held: 4, participating: true } })
    expect(purse.xu).toBe(94)
    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<HoldemTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    expect(purse.xu).toBe(94)
    expect(readCasiloRoundRecovery('holdem')?.startingChips).toBe(98)
  })

  it.each([
    { game: 'xi-dach' as const, Table: XiDachTable },
    { game: 'holdem' as const, Table: HoldemTable },
    { game: 'tien-len' as const, Table: TienLenTable },
  ])('finishes a reloaded $game hand, pays once and permits its exit', async ({ game, Table }) => {
    const text = copyFor.en.casilo[game === 'xi-dach' ? 'xiDach' : game === 'tien-len' ? 'tienLen' : game]
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playBot)?.click() })
    if (game === 'xi-dach') await act(async () => { button(copyFor.en.casilo.xiDach.stakeButton(8))?.click() })
    const initial = readCasiloRoundRecovery(game)
    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    if (initial?.mode !== 'local') throw new Error('The reloaded fixture must begin mid-hand')

    const initialBalance = purse.xu
    if (game === 'xi-dach') {
      const xiDach = copyFor.en.casilo.xiDach
      // The persisted J/J player can stand against the dealer's 5/K. Advance
      // the real bot timer, then observe its payout and terminal UI rather
      // than reconstructing a possibly different bot transition in the test.
      await act(async () => { button(xiDach.stand)?.click() })
      await act(async () => { await vi.advanceTimersByTimeAsync(700) })
      expect(container.textContent).toContain(xiDach.outcomes.player)
      expect(purse.xu).toBe(initialBalance + 16)
      expect(readCasiloRoundRecovery(game)).toBeNull()
      expect(button(text.close)?.disabled).toBe(false)
      await act(async () => { button(text.close)?.click() })
      expect(onClose).toHaveBeenCalledTimes(1)
      return
    }

    let settled: { handNumber: number; result: unknown; awarded: number } | null = null
    for (let move = 0; move < 150 && !settled; move += 1) {
      const saved = readCasiloRoundRecovery(game)
      if (!saved) break // Tiến lên's terminal snapshot clears the recovery.
      if (saved.mode !== 'local') throw new Error('The local fixture must stay local')
      if (game === 'holdem') {
        const applied = applyHoldem(saved.state as never, 'player', { type: 'fold' })
        if (!applied.ok) throw new Error('Fold must finish the local fixture')
        settled = { handNumber: applied.state.handNumber, result: applied.state.result, awarded: applied.state.result!.awarded.player }
        await act(async () => { button(copyFor.en.casilo.holdem.foldLabel)?.click() })
      } else {
        const state = saved.state as never
        const action = tienLenBotChoice(tienLenView(state, 'player'))
        if (!action || (action.type !== 'play' && action.type !== 'pass')) throw new Error('Player must have a fixture move')
        const applied = applyTienLen(state, 'player', action)
        if (!applied.ok) throw new Error('The UI fixture action must be legal')
        if (applied.state.result) settled = { handNumber: applied.state.handNumber, result: applied.state.result,
          awarded: applied.state.result.winner === 'player' ? 50 : 0 }
        for (const card of action.type === 'play' ? action.cards : []) {
          const label = copyFor.en.casilo.tienLen.cardAria(tienLenRankLabel(card.rank), copyFor.en.casilo.tienLen.cardSuits[card.suit]!)
          await act(async () => { container.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)?.click() })
        }
        await act(async () => { button(action.type === 'play' ? copyFor.en.casilo.tienLen.playLabel : copyFor.en.casilo.tienLen.passLabel)?.click() })
      }
      await act(async () => { await vi.advanceTimersByTimeAsync(700) })
    }
    expect(settled).not.toBeNull()
    expect(readCasiloRoundRecovery(game)).toBeNull()
    expect(purse.xu).toBe(initialBalance + settled!.awarded)
    expect(button(text.close)?.disabled).toBe(false)
    await act(async () => { button(text.close)?.click() })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it.each([
    { game: 'xi-dach' as const, Table: XiDachTable, insufficient: 7 },
    { game: 'holdem' as const, Table: HoldemTable, insufficient: 1 },
    { game: 'tien-len' as const, Table: TienLenTable, insufficient: 24 },
  ])('leaves an unfunded $game table dismissible, without a hand or phantom escrow', async ({ game, Table, insufficient }) => {
    purse.xu = insufficient
    await act(async () => { root.render(<Table text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(copyFor.en.casilo[game === 'xi-dach' ? 'xiDach' : game === 'tien-len' ? 'tienLen' : game].playBot)?.click() })
    const text = copyFor.en.casilo[game === 'xi-dach' ? 'xiDach' : game === 'tien-len' ? 'tienLen' : game]
    if (game === 'xi-dach') await act(async () => { button(copyFor.en.casilo.xiDach.stakeButton(8))?.click() })
    else await act(async () => { await vi.advanceTimersByTimeAsync(700) })
    expect(purse.xu).toBe(insufficient)
    expect(readCasiloRoundRecovery(game)).toBeNull()
    expect(button(text.close)?.disabled).toBe(false)
    await act(async () => { button(text.close)?.click() })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not charge a recovered Xì dách hand again on its settled snapshot', async () => {
    const text = copyFor.en.casilo.xiDach
    const dealt = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 8, deck: shuffledXiDachDeck(520) })
    if (!dealt.ok) throw new Error('Bet fixture must deal')
    let state = dealt.state
    while (!state.result) {
      const actor = xiDachTurn(state)
      if (!actor) throw new Error('Live hand must have an actor')
      const legal = xiDachView(state, actor).legal
      const action = actor === 'dealer' ? xiDachBotChoice(xiDachView(state, actor)) : legal.includes('stand') ? { type: 'stand' as const } : { type: 'hit' as const }
      if (!action) throw new Error('Bot must have a legal action')
      const applied = applyXiDach(state, actor, action as XiDachAction)
      if (!applied.ok) throw new Error('Fixture play must be legal')
      state = applied.state
    }
    const live = xiDachView(dealt.state, 'player')
    const settled = xiDachView(state, 'player')
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    const record = (view: typeof live, serverSeq: number) => ({ code: 'ABCD', matchId: 'hand-1', view, players, serverSeq })
    await act(async () => { root.render(<XiDachTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    await act(async () => {
      network.events?.status({ state: 'seated', ...record(live, 1), seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
      network.events?.view(record(live, 1))
    })
    expect(purse.xu).toBe(92)
    await act(async () => {
      network.events?.status({ state: 'seated', ...record(settled, 2), seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
      network.events?.view(record(settled, 2))
      network.events?.view(record(settled, 3))
    })
    const payout = settled.result?.outcome === 'player' ? 16 : settled.result?.outcome === 'push' ? 8 : 0
    expect(purse.xu).toBe(92 + payout)
  })

  it('recovers a pending wager on Xì dách hand two without deleting its seat', async () => {
    const text = copyFor.en.casilo.xiDach
    const dealt = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 8, deck: shuffledXiDachDeck(520) })
    if (!dealt.ok) throw new Error('Bet fixture must deal')
    let first = dealt.state
    for (let turn = 0; !first.result && turn < 30; turn += 1) {
      const actor = xiDachTurn(first)
      const action = actor && xiDachBotChoice(xiDachView(first, actor))
      if (!actor || !action) throw new Error('Hand fixture must have a legal action')
      const applied = applyXiDach(first, actor, action as XiDachAction)
      if (!applied.ok) throw new Error('Hand fixture must be legal')
      first = applied.state
    }
    const next = applyXiDach(first, 'player', { type: 'nextHand' })
    if (!next.ok) throw new Error('The accepted second hand must deal')
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    const publish = async (state: typeof first, serverSeq: number) => {
      await act(async () => {
        const packet = { code: 'ABCD', matchId: 'hand-1', view: xiDachView(state, 'player'), players, serverSeq }
        network.events?.status({ state: 'seated', ...packet, seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
        network.events?.view(packet)
      })
    }
    await act(async () => { root.render(<XiDachTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    await publish(next.state, 1)
    await act(async () => { button(text.stakeButton(8))?.click() })
    expect(readCasiloRoundRecovery('xi-dach'), sessionStorage.getItem('badminton-arcade.casilo.xi-dach.round.v1') ?? 'empty').toMatchObject({ pending: true, code: 'ABCD', token: 'ABCDEFGHIJKLMNOP',
      view: { handNumber: 2, phase: 'betting' }, escrow: { hand: 2, held: 0, participating: false } })
    expect(purse.xu, `xu; saved=${sessionStorage.getItem('badminton-arcade.casilo.xi-dach.round.v1')}; text=${container.textContent}`).toBe(100)
  })

  it('does not debit or credit again when a settled online terminal is reloaded', async () => {
    const first = newHoldemMatch(shuffledHoldemDeck(64), 'player')
    const called = applyHoldem(first, 'player', { type: 'call' })
    if (!called.ok) throw new Error('Call fixture must be legal')
    const folded = applyHoldem(called.state, 'dealer', { type: 'fold' })
    if (!folded.ok) throw new Error('Fold fixture must be legal')
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    const publish = async (view: HoldemView, serverSeq: number) => {
      await act(async () => {
        const packet = { code: 'ABCD', matchId: 'hand-1', view, players, serverSeq }
        network.events?.status({ state: 'seated', ...packet, seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
        network.events?.view(packet)
      })
    }
    const text = copyFor.en.casilo.holdem
    await act(async () => { root.render(<HoldemTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    await publish(holdemView(first, 'player'), 1)
    await publish(holdemView(called.state, 'player'), 2)
    await publish(holdemView(folded.state, 'player'), 3)
    expect(purse.xu, sessionStorage.getItem('badminton-arcade.casilo.holdem.round.v1') ?? 'empty').toBe(104)
    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<HoldemTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await publish(holdemView(folded.state, 'player'), 4)
    expect(purse.xu).toBe(104)
    expect(readCasiloRoundRecovery('holdem')).toMatchObject({ token: 'ABCDEFGHIJKLMNOP', view: { handNumber: 1, phase: 'handOver' } })
    expect(button(text.close)?.disabled).toBe(false)
  })

  it('does not debit or credit a reloaded settled Xì dách terminal again', async () => {
    const dealt = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 8, deck: shuffledXiDachDeck(520) })
    if (!dealt.ok) throw new Error('Bet fixture must deal')
    let state = dealt.state
    for (let turn = 0; !state.result && turn < 30; turn += 1) {
      const actor = xiDachTurn(state)
      const action = actor && xiDachBotChoice(xiDachView(state, actor))
      if (!actor || !action) throw new Error('Hand fixture must have a legal action')
      const applied = applyXiDach(state, actor, action as XiDachAction)
      if (!applied.ok) throw new Error('Hand fixture must be legal')
      state = applied.state
    }
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    const publish = async (next: typeof state, serverSeq: number) => {
      await act(async () => {
        const packet = { code: 'ABCD', matchId: 'hand-1', view: xiDachView(next, 'player'), players, serverSeq }
        network.events?.status({ state: 'seated', ...packet, seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
        network.events?.view(packet)
      })
    }
    const text = copyFor.en.casilo.xiDach
    await act(async () => { root.render(<XiDachTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    await publish(dealt.state, 1)
    await publish(state, 2)
    const expected = purse.xu
    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<XiDachTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await publish(state, 3)
    expect(purse.xu).toBe(expected)
    expect(readCasiloRoundRecovery('xi-dach')).toMatchObject({ token: 'ABCDEFGHIJKLMNOP', view: { handNumber: 1, phase: 'handOver' } })
    expect(button(text.close)?.disabled).toBe(false)
  })

  it('retains the settled Tiến lên token and replay after a refresh', async () => {
    const first = newTienLenMatch(shuffledTienLenDeck(67))
    let state = first
    for (let turn = 0; !state.result && turn < 200; turn += 1) {
      const actor = tienLenTurn(state)
      const action = actor && tienLenBotChoice(tienLenView(state, actor))
      if (!actor || !action) throw new Error('Hand fixture must have a legal action')
      const applied = applyTienLen(state, actor, action)
      if (!applied.ok) throw new Error('Hand fixture must be legal')
      state = applied.state
    }
    const players = [
      { seat: 0 as const, role: 'player' as const, connected: true, rematch: false },
      { seat: 1 as const, role: 'dealer' as const, connected: true, rematch: false },
    ]
    const publish = async (next: typeof state, serverSeq: number) => {
      await act(async () => {
        const packet = { code: 'ABCD', matchId: 'hand-1', view: tienLenView(next, 'player'), players, serverSeq }
        network.events?.status({ state: 'seated', ...packet, seat: 0, role: 'player', reconnectToken: 'ABCDEFGHIJKLMNOP' })
        network.events?.view(packet)
      })
    }
    const text = copyFor.en.casilo.tienLen
    await act(async () => { root.render(<TienLenTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await act(async () => { button(text.playOnline)?.click() })
    await act(async () => { button(text.createRoom)?.click() })
    await publish(first, 1)
    await publish(state, 2)
    const expected = purse.xu
    expect(readCasiloRoundRecovery('tien-len')).not.toBeNull()
    await act(async () => { root.unmount() })
    root = createRoot(container)
    await act(async () => { root.render(<TienLenTable text={copyFor.en} wallet={wallet} onClose={onClose} />) })
    await publish(state, 3)
    expect(purse.xu).toBe(expected)
    expect(readCasiloRoundRecovery('tien-len')).toMatchObject({ token: 'ABCDEFGHIJKLMNOP',
      view: { handNumber: 1, phase: 'handOver' }, escrow: { hand: 1, held: 0, participating: false } })
    expect(button(text.close)?.disabled).toBe(false)
  })
})
