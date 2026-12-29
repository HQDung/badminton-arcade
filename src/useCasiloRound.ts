import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { CasiloRequest, CasiloStatus } from './multiplayer/casiloClient'
import type { CasiloMoney } from './casiloWallet'
import { useCasiloEscrow, type CasiloEscrow } from './casiloWallet'
import { casiloCardRoundActive, type CasiloCardGame } from './casiloRound'
import type { CasiloView } from './multiplayer/casiloProtocol'
import {
  clearCasiloRoundRecovery, readCasiloRoundRecovery, saveCasiloLocalRound, saveCasiloOnlineRound,
  type CasiloLocalRecovery, type CasiloRoundRecovery,
} from './casiloResume'

/** The browser owns the final refresh confirmation; a committed hand must not vanish. */
export function useCasiloBeforeUnload(active: boolean): void {
  useEffect(() => {
    if (!active) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      // Chromium requires a value; browsers deliberately use their own prompt text.
      event.returnValue = 'This hand is still in progress.'
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [active])
}

export function useCasiloCardScreen(
  game: CasiloCardGame, money: CasiloMoney | undefined, onClose: () => void,
  onLockChange?: (active: boolean) => void,
): {
  wallet: CasiloEscrow; recovery: CasiloRoundRecovery | null; initialScreen: 'local' | 'online' | null
  locked: boolean; blocked: boolean; setLocked: (active: boolean) => void; dismiss: () => void; request: CasiloRequest | null
  guardExit: (request: (() => void) | null) => void
} {
  const [recovery] = useState<CasiloRoundRecovery | null>(() => readCasiloRoundRecovery(game))
  const lockListener = useRef(onLockChange)
  const activeRef = useRef(false)
  lockListener.current = onLockChange
  const wallet = useCasiloEscrow(money, recovery?.escrow, recovery?.startingChips, recovery?.mode === 'online' ? recovery.table : undefined)
  const [locked, setActive] = useState(recovery !== null)
  const [blocked, setBlocked] = useState(false)
  const exitGuard = useRef<(() => void) | null>(null)
  const guardExit = useCallback((request: (() => void) | null) => { exitGuard.current = request }, [])
  const setLocked = useCallback((active: boolean) => {
    activeRef.current = active
    lockListener.current?.(active)
    setActive(active)
    if (!active) setBlocked(false)
  }, [])
  useEffect(() => {
    lockListener.current?.(recovery !== null)
    return () => { lockListener.current?.(false) }
  }, [recovery])
  useCasiloBeforeUnload(locked)
  const finishClose = () => {
    if (locked || activeRef.current) { setBlocked(true); return }
    clearCasiloRoundRecovery(game)
    onClose()
  }
  const dismiss = () => {
    if (exitGuard.current) { exitGuard.current(); return }
    finishClose()
  }
  return {
    wallet, recovery, locked, blocked, setLocked, dismiss, guardExit,
    initialScreen: recovery?.mode ?? null,
    request: recovery?.mode === 'online'
      ? { type: 'join', game, code: recovery.code, reconnectToken: recovery.token }
      : null,
  }
}

/** The accepted reducer state and the already-paid reserve move together. */
export function useLocalCasiloRound<S extends { phase: string; handNumber: number }, G extends CasiloCardGame>(
  game: G, fresh: () => S, wallet: CasiloEscrow, onActive: (active: boolean) => void,
): [S, Dispatch<SetStateAction<S>>, boolean] {
  const [state, setState] = useState<S>(() => {
    const recovery = readCasiloRoundRecovery(game)
    return (recovery?.mode === 'local' ? recovery.state : fresh()) as S
  })
  const listener = useRef(onActive)
  listener.current = onActive
  const active = casiloCardRoundActive(game, state.phase) && wallet.hasRisk
    || (state.phase === 'handOver' || state.phase === 'matchOver') && wallet.hasRisk && !wallet.acknowledged(state.handNumber)
  useEffect(() => {
    saveCasiloLocalRound(game, state as unknown as CasiloLocalRecovery<G>['state'], wallet.recovery, game === 'holdem' ? wallet.startingChips : undefined)
    listener.current(active)
  }, [game, state, active, wallet, wallet.committed, wallet.hasRisk])
  return [state, setState, active]
}

/** Automatic reconnection restores a bet without recharging the shared Xu wallet. */
export function useOnlineCasiloRound(
  game: CasiloCardGame, status: CasiloStatus | null, wallet: CasiloEscrow, onActive: (active: boolean) => void,
  reconciled: boolean, seatView: CasiloView | null, pending = false,
): boolean {
  // Recovery exists before the socket handshake starts. A null initial status
  // or a sent-but-unanswered wager is not permission to discard that session.
  const restored = useRef(readCasiloRoundRecovery(game) !== null)
  const listener = useRef(onActive)
  listener.current = onActive
  const reconciledTerminal = reconciled && !wallet.hasRisk && (seatView?.phase === 'handOver' || seatView?.phase === 'matchOver')
  const serverActive = status?.state === 'seated' && casiloCardRoundActive(game, status.view.phase) && !reconciledTerminal
  const incoming = status?.state === 'seated' && status.view !== seatView && !reconciledTerminal
  const connecting = status?.state === 'connecting' || status?.state === 'reconnecting'
  // A joined packet may lag behind the match-start view. The real connection
  // already knows the authoritative match id; waiting-room Leave is not a gap.
  const waitingForAcceptedView = status?.state === 'waiting' && Boolean(status.matchId)
  const locked = connecting ? restored.current
    : status?.state === 'seated' ? incoming || !reconciled || pending || serverActive || wallet.hasRisk
      : waitingForAcceptedView || restored.current
  useEffect(() => {
    if (status?.state === 'waiting' && !waitingForAcceptedView) {
      // A waiting seat is also reconnectable. It is safe to navigate only
      // after the server accepts Leave, not by forgetting its token here.
      restored.current = false
    } else if (status === null || status?.state === 'seated' && reconciled && !pending && !serverActive && !wallet.hasRisk) {
      restored.current = false
    } else if (connecting || pending || serverActive || waitingForAcceptedView || wallet.hasRisk) {
      restored.current = true
    }
    listener.current(locked)
  }, [game, status === null, status?.state, reconciled, incoming, locked, connecting, pending, serverActive, waitingForAcceptedView, wallet.hasRisk])
  return locked
}

