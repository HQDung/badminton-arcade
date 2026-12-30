import { useEffect, useRef, useState } from 'react'
import type { CasiloEscrowRecovery } from './casiloResume'
import type { TienLenView } from './casiloTienLen'
import { CASILO_BET_STEPS } from './casiloBetSteps'

/** A live bridge to App's one city-wallet ledger, never a copied balance. */
export type CasiloMoney = {
  readonly xu: number
  spend: (amount: number, reason: string) => void
  earn: (amount: number, reason: string) => void
}
/** Fund an accepted fixed-stake game and settle its result exactly once. */
export function useCasiloStakeEscrow<W extends string>(
  view: CasiloFixedView<W> | null,
  escrow: CasiloEscrow,
  stake: number,
  you?: W,
  tableId = '',
  seat?: W,
): { funded: boolean; shortOfStake: boolean } {
  const [shortHand, setShortHand] = useState<number | null>(null)
  useEffect(() => {
    if (!view) return
    if (tableId) escrow.reserveTable(tableId)
    // A delayed terminal/rematch snapshot must preserve its settlement marker,
    // never fund the same result again while the opponent considers a rematch.
    if (!view.result && !view.matchEndReason && !escrow.entered(view.handNumber)) {
      setShortHand(escrow.beginHand(view.handNumber, stake) ? null : view.handNumber)
    }
    escrow.syncFixed(view, you ?? seat ?? view.side, seat ?? view.side)
  }, [view, escrow, stake, you, tableId, seat])
  const funded = view ? escrow.entered(view.handNumber) : false
  return { funded, shortOfStake: shortHand === view?.handNumber && !funded }
}

export type CasiloWalletProps = { wallet?: CasiloMoney }
export type CasiloSeat = 'player' | 'dealer'
/** The common fixed-stake shape shared by Tiến lên, bowling and both chess games. */
export type CasiloFixedView<Winner extends string = CasiloSeat> = {
  handNumber: number
  you?: Winner
  /** Chess results use colours, rather than the player's table seat. */
  side?: Winner
  matchEndReason?: string | null
  /** Color for chess, table seat for bowling. The hook maps the viewer's side. */
  winner?: Winner | null
  result: { winner: Winner | null; stake: number } | null
}
export type HoldemStackView = {
  handNumber: number
  /** Authoritative opening stack, for recovering a skipped opening snapshot. */
  startingChips?: number
  /** Authoritative opponent opening investment, for forfeiture after reload. */
  opponentStartingChips?: number
  chips: Record<CasiloSeat, number>
  committed: Record<CasiloSeat, number>
  result: { awarded: Record<CasiloSeat, number>; reason?: 'fold' | 'showdown' } | null
  /** Chips from completed streets and the current street, including blinds. */
  pot: number
  matchEndReason?: 'chips' | 'forfeit' | null
  winner?: CasiloSeat | null
}

const NO_MONEY: CasiloMoney = { xu: Infinity, spend: () => {}, earn: () => {} }

/**
 * Real-Xu participation of the local player only. Internal table stacks remain
 * protocol state: an opponent or a bot never spends or earns this player's Xu.
 * Leaving an unfinished hand forfeits its reserve; no abandoned match is won.
 * Online rooms retain their authoritative card reducer, not a wallet service.
 */
export class CasiloEscrow {
  private money: CasiloMoney
  private hand = 0
  private held = 0
  private participating = false
  private settledHand = 0
  private table = ''
  private reservedViews = new WeakSet<object>()
  private fundedViews = new WeakSet<object>()
  private holdemStartingChips = 100
  private listeners = new Set<() => void>()

  constructor(money?: CasiloMoney, recovery?: CasiloEscrowRecovery, startingChips = 100, table = '') {
    this.money = money ?? NO_MONEY
    this.table = table
    this.holdemStartingChips = startingChips
    if (!recovery) return
    this.hand = recovery.hand
    this.held = recovery.held
    this.participating = recovery.participating
    if (recovery.settled === recovery.hand && Number.isSafeInteger(recovery.hand) && recovery.hand > 0
      && !recovery.participating && recovery.held === 0) this.settledHand = recovery.hand
  }
  update(money?: CasiloMoney): void { this.money = money ?? NO_MONEY }
  get available(): number { return Math.max(0, this.money.xu) }
  get committed(): number { return this.held }
  get hasRisk(): boolean { return this.participating }
  get startingChips(): number { return this.holdemStartingChips }
  /** Restoring this creates no payment: the entry was already debited. */
  get recovery(): CasiloEscrowRecovery {
    return { hand: this.hand, held: this.held, participating: this.participating, ...(this.settledHand ? { settled: this.settledHand } : {}) }
  }
  /** A non-betting Xi dealer still owns its terminal processing marker. */
  acknowledgeFree(handNumber: number): void {
    // A reconnect can skip every betting view between two dealer terminals.
    // The old acknowledgement belongs to its own hand, not to this new one.
    if (!Number.isSafeInteger(handNumber) || handNumber < 1 || handNumber < this.hand
      || this.participating || this.held !== 0 || this.settledHand === handNumber) return
    this.hand = handNumber
    this.settledHand = handNumber
  }
  /** Local reducers do not rerender again merely because the purse settled. */
  acknowledged(handNumber: number): boolean {
    return this.settledHand === handNumber && !this.participating
  }
  entered(handNumber: number): boolean { return this.hand === handNumber && this.participating && !this.settledHand }
  /** Whether this client still has to fund a newly observed hand. */
  needsEntry(handNumber: number): boolean {
    return Number.isSafeInteger(handNumber) && handNumber > 0 && handNumber >= this.hand
      && !this.participating && this.settledHand !== handNumber
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  private notify(): void {
    for (const listener of this.listeners) listener()
  }
  canDebit(amount: number): boolean {
    return Number.isSafeInteger(amount) && amount >= 0 && amount <= this.available
  }
  private debit(amount: number): boolean {
    if (!this.canDebit(amount)) return false
    if (amount) this.money.spend(amount, 'Casilô: table stake')
    this.held += amount
    this.participating = true
    this.notify()
    return true
  }
  private credit(amount: number): void {
    if (!Number.isSafeInteger(amount) || amount < 0) return
    if (amount) this.money.earn(amount, 'Casilô: table settlement')
    this.notify()
  }

  /** Move the bet marker without moving money, e.g. on the next-hand screen. */
  beginView(handNumber: number): void {
    if (!Number.isSafeInteger(handNumber) || handNumber < 1 || handNumber <= this.hand || (this.participating && !this.settledHand)) return
    this.hand = handNumber
    this.settledHand = 0
    this.reservedViews = new WeakSet<object>()
    this.fundedViews = new WeakSet<object>()
  }

  /** Idempotent fixed-stake hand entry, for every action and repeated snapshot. */
  beginHand(handNumber: number, amount: number): boolean {
    if (this.entered(handNumber) || this.settledHand === handNumber) return true
    // A later hand is a new reserve, even when the previous hand's settle
    // marker is retained to replay its result without crediting it again.
    if (!Number.isSafeInteger(handNumber) || handNumber < 1 || handNumber <= this.hand || this.participating) return false
    if (!this.debit(amount)) return false
    this.hand = handNumber
    this.settledHand = 0
    this.reservedViews = new WeakSet<object>()
    this.fundedViews = new WeakSet<object>()
    return true
  }

  /** Reserve at most one bet originating from a particular immutable view. */
  reserve(amount: number, source?: object): boolean {
    if (source && this.reservedViews.has(source)) return true
    // Watching a free hand or a rejected command creates no wallet position.
    if (amount === 0 && this.canDebit(0)) {
      if (source) this.reservedViews.add(source)
      return true
    }
    if (!this.debit(amount)) return false
    if (source) this.reservedViews.add(source)
    return true
  }

  /** Refund an unaccepted online command, at most once. */
  cancel(source: object, amount: number): void {
    if (!this.reservedViews.has(source) || this.settledHand || !Number.isSafeInteger(amount) || amount < 0 || amount > this.held) return
    this.reservedViews.delete(source)
    this.held -= amount
    this.credit(amount)
  }

  /** Reconcile a fixed stake after a funded hand; observers are never paid. */
  syncFixed<Winner extends string>(
    view: CasiloFixedView<Winner> | null,
    you: Winner | undefined = view?.side ?? view?.you,
    seat: Winner | undefined = view?.side ?? view?.you,
  ): void {
    if (!view || !this.hasRisk || view.handNumber !== this.hand) return
    if (view.result) {
      // Draw rules deliberately have no match-unit winner's stake. The real
      // Xu reserve still belongs to its owner and must be refunded in full.
      const payout = view.result.winner === null ? this.held : view.result.winner === you ? view.result.stake * 2 : 0
      this.settle(view.handNumber, payout)
    } else if (view.matchEndReason === 'forfeit') {
      this.settle(view.handNumber, view.winner === null ? this.held : view.winner === seat ? this.held * 2 : 0)
    }
  }

  /**
   * Sync a legal local/server Hold'em transition for this client's own seat.
   * Chips paid out of the current stack are debited; an uncalled overbet is
   * credited before the separate award settles. Opponent-only changes are free.
   * Calling with the opening state twice funds its blinds exactly once.
   */
  syncHoldem(before: HoldemStackView, after: HoldemStackView, you: CasiloSeat): boolean {
    if (this.fundedViews.has(after)) return true
    // Reconnect/projected copies of a settled view must not fund it again.
    if (before.handNumber === after.handNumber && this.settledHand === after.handNumber) return true
    if (after.matchEndReason === 'forfeit') {
      // The original seat may reconnect to a forfeit before any opening view.
      // Its authoritative opening stack reconstructs the blind contribution;
      // this is not an inheritedHand replacement, which owns no such reserve.
      if (!this.entered(after.handNumber) && after.handNumber > this.hand && this.settledHand !== after.handNumber
        && after.startingChips !== undefined) {
        const own = after.startingChips - after.chips[you] - after.committed[you]
        if (!Number.isSafeInteger(own) || own < 0 || !this.beginHand(after.handNumber, own)) return false
        this.holdemStartingChips = after.startingChips
      }
      if (!this.entered(after.handNumber)) return false
      const opponent = you === 'player' ? 'dealer' : 'player'
      // The server exposes both stacks' opening investment. Chips already
      // exclude current-street commitments, so subtracting `committed` again
      // would omit exactly the opponent's unpaid-for wager from its forfeit.
      // Legacy local/test views keep their old reconstruction; live server
      // snapshots no longer assume an opening total of 200.
      const lost = after.opponentStartingChips !== undefined
        ? after.opponentStartingChips - after.chips[opponent]
        : before.result || before.matchEndReason
          ? 200 - after.chips[opponent]
          : before.pot - (this.holdemStartingChips - before.chips[you])
      if (!Number.isSafeInteger(lost) || lost < 0) return false
      this.settle(after.handNumber, after.winner === you ? this.held + lost : 0)
      return true
    }
    if (before.handNumber !== after.handNumber) {
      if (this.hand && !this.settledHand) return false
      // A settled Hold'em state has already added its award and collected all
      // streets into `chips`. Its committed entries are zero. Never subtract
      // that award again: the carried stack is the next hand's real basis.
      // This also covers an all-in blind that ends on the very next deal.
      const starting = before.handNumber === 0 ? after.startingChips ?? this.holdemStartingChips : before.chips[you] + before.committed[you]
      const contribution = starting - after.chips[you] + (after.result?.awarded[you] ?? 0)
      if (!Number.isSafeInteger(starting) || starting < 0 || !Number.isSafeInteger(contribution) || contribution < 0
        || !this.canDebit(contribution) || !this.beginHand(after.handNumber, contribution)) return false
      this.holdemStartingChips = starting
      this.fundedViews.add(after)
      return true
    }
    const opening = !this.entered(after.handNumber)
    const starting = after.startingChips ?? after.chips[you] + after.committed[you] + (after.result?.awarded[you] ?? 0)
    // Reconcile to the authoritative snapshot. Terminal chips include the
    // award, so adding it back recovers this seat's own contribution, not a pot.
    const contribution = (opening ? starting : this.holdemStartingChips) - after.chips[you] + (after.result?.awarded[you] ?? 0)
    const delta = contribution - this.held
    if (!Number.isSafeInteger(contribution) || contribution < 0 || !this.canDebit(Math.max(0, delta))) return false
    if (opening) {
      this.holdemStartingChips = starting
      this.beginView(after.handNumber)
    }
    if (delta > 0) {
      if (!this.debit(delta)) return false
    } else if (delta < 0) {
      // All-in normalization or the terminal neutralization can return an
      // uncalled contribution. It is still backed by this seat's own reserve.
      this.held += delta
      this.credit(-delta)
    }
    this.fundedViews.add(after)
    return true
  }

  /** Credit a fixed-stake or Hold'em award once, including the player's stake. */
  settle(handNumber: number, payout: number): void {
    if (handNumber !== this.hand || !this.participating) return
    // Observers still remember their completed hand, so a replay never
    // converts a later betting view into another creditable settlement.
    if (this.settledHand === handNumber && this.held === 0) return
    if (!Number.isSafeInteger(payout) || payout < 0) return
    this.settledHand = handNumber
    this.held = 0
    this.participating = false
    this.credit(payout)
  }

  /**
   * Bind an in-flight hand to its authoritative match id without debiting it
   * twice. Only a genuinely new match clears an already settled hand marker.
   * Returns true for a match switch so the caller drops its previous view.
   */
  reserveTable(tableId: string, handNumber?: number): boolean {
    if (tableId === this.table) return false
    // The saved table id distinguishes a rematch's hand one from the old
    // terminal. Only records without that legacy id retain their first marker.
    if (!this.table) {
      this.table = tableId
      return false
    }
    const replaced = this.table !== ''
    this.replaceTable(tableId)
    return replaced
  }

  /**
   * Reset a superseded online table's marker, returning its unfinished reserve.
   * A rematch restarts at hand one, so its match id is part of the identity.
   */
  replaceTable(tableId: string): void {
    if (tableId === this.table) return
    this.credit(this.held)
    this.reset()
    this.table = tableId
  }

  reset(): void {
    // Deliberately do not refund an unfinished hand when leaving/restarting.
    this.hand = 0
    this.held = 0
    this.participating = false
    this.settledHand = 0
    this.reservedViews = new WeakSet<object>()
    this.fundedViews = new WeakSet<object>()
    this.notify()
  }
}

export function useCasiloEscrow(money?: CasiloMoney, recovery?: CasiloEscrowRecovery, startingChips?: number, table?: string): CasiloEscrow {
  const ref = useRef<CasiloEscrow | null>(null)
  ref.current ??= new CasiloEscrow(money, recovery, startingChips, table)
  ref.current.update(money)
  const wallet = ref.current
  const [, showWallet] = useState(0)
  useEffect(() => wallet.subscribe(() => showWallet((value) => value + 1)), [wallet])
  return wallet
}

export function casiloWagers(minimum: number, maximum: number, available: number): number[] {
  return CASILO_BET_STEPS.filter((amount) => amount >= minimum && amount <= maximum && amount <= available)
}
