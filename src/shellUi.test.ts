import { describe, expect, it } from 'vitest'
import { canCompleteLobbyWalk, canOpenFishing, requestedOverlays, shellChrome, type ShellOverlay, type ShellState } from './shellUi'

const base: ShellState = { walking: true }

describe('shell overlay rules', () => {
  it('never lets two overlays own the screen at once', () => {
    const flags = [
      'racePaused', 'raceResult', 'onboard', 'menu', 'wheel', 'wallet', 'stamps', 'club', 'courtMenu', 'pvp',
      'nursing', 'friends', 'raid', 'house', 'fishing', 'shop', 'board',
    ] as const
    const combos: ShellState[] = []
    for (let a = 0; a < flags.length; a++) {
      for (let b = a; b < flags.length; b++) {
        const s: ShellState = { walking: true }
        s[flags[a]] = true
        s[flags[b]] = true
        combos.push(s)
      }
    }
    combos.push({ ...base, wallet: true, courtMenu: true, nursing: true, club: true, fishing: true, menu: true })
    for (const state of combos) {
      const chrome = shellChrome(state)
      expect(chrome.visible.length, JSON.stringify(state)).toBeLessThanOrEqual(1)
      expect(chrome.overlay === null, JSON.stringify(state)).toBe(requestedOverlays(state).length === 0)
      expect(chrome.visible).toEqual(chrome.overlay ? [chrome.overlay] : [])
    }
  })

  it('a card of the house never holds the screen once one has walked out of it', () => {
    expect(shellChrome({ ...base, house: true, overThere: false })).toMatchObject({ overlay: null, joystick: true, menuButton: true, worldInput: true })
    expect(shellChrome({ ...base, house: true, overThere: true }).overlay).toBe('house')
  })

  it('resolves overlaps by priority', () => {
    expect(shellChrome({ ...base, racePaused: true, raceResult: true, wallet: true }).overlay).toBe('racePause')
    expect(shellChrome({ ...base, menu: true, wallet: true, club: true }).overlay).toBe('menu')
    expect(shellChrome({ ...base, pvp: true, courtMenu: true }).overlay).toBe('pvp')
    expect(shellChrome({ ...base, courtMenu: true, shop: true }).overlay).toBe('court')
    expect(shellChrome({ ...base, menu: true, arcade: true }).overlay).toBe('menu')
    expect(shellChrome({ ...base, arcade: true, wallet: true }).overlay).toBe('arcade')
    expect(shellChrome({ ...base, wallet: true, nursing: true, board: true }).overlay).toBe('wallet')
    const mixed = shellChrome({ ...base, board: true, shop: true })
    expect(mixed.requested).toEqual(['shop', 'board'])
    expect(mixed.overlay).toBe('shop')
  })

  it('lays the friends book over the sheets of the house, and shows either only while walking', () => {
    const open = shellChrome({ ...base, house: true, overThere: true, friends: true, fishing: true })
    expect(open.requested).toEqual(['friends', 'house', 'fishing'])
    for (const state of [{ house: true, overThere: true }, { friends: true }]) {
      const chrome = shellChrome({ ...base, ...state })
      expect([chrome.pill, chrome.joystick, chrome.wallet, chrome.menuButton, chrome.worldInput]).toEqual([false, false, false, false, false])
      expect(shellChrome({ walking: false, ...state }).overlay).toBeNull()
    }
  })

  it('never opens the first-run welcome over a race pause or result', () => {
    expect(shellChrome({ ...base, onboard: true }).overlay).toBe('onboard')
    expect(shellChrome({ ...base, onboard: true, wallet: true, stamps: true }).overlay).toBe('onboard')
    expect(shellChrome({ ...base, racePaused: true, onboard: true }).overlay).toBe('racePause')
    expect(shellChrome({ ...base, raceResult: true, onboard: true }).overlay).toBe('raceResult')
    expect(shellChrome({ ...base, stamps: true, wallet: true }).overlay).toBe('wallet')
  })

  it('treats pvp as the court sheet, not a second overlay', () => {
    const chrome = shellChrome({ ...base, courtMenu: true, pvp: true })
    expect(chrome.requested).toEqual(['pvp'])
    expect(chrome.visible).toHaveLength(1)
  })

  it('hides the walking chrome while any overlay is open', () => {
    for (const flag of ['onboard', 'menu', 'wheel', 'arcade', 'wallet', 'stamps', 'club', 'courtMenu', 'pvp', 'nursing', 'fishing', 'shop', 'board'] as const) {
      const chrome = shellChrome({ ...base, [flag]: true })
      expect(chrome.overlay, flag).not.toBeNull()
      expect(chrome.worldInput, flag).toBe(false)
      expect(chrome.lobby, flag).toBe(false)
      expect(chrome.joystick, flag).toBe(false)
      expect(chrome.wallet, flag).toBe(false)
      expect(chrome.menuButton, flag).toBe(false)
      expect(chrome.pill, flag).toBe(false)
      expect(chrome.roomChip, flag).toBe(false)
      expect(chrome.banner, flag).toBe(false)
      expect(chrome.toast, flag).toBe(false)
      expect(chrome.raceHud, flag).toBe(false)
    }
  })

  it('keeps only the steer stick and wallet during a race', () => {
    const chrome = shellChrome({ walking: true, raceRunning: true })
    const hidden: ShellOverlay[] = ['racePause', 'raceResult', 'menu']
    expect(chrome.overlay).toBeNull()
    expect(chrome.visible).toEqual([])
    expect(chrome.racing).toBe(true)
    expect(chrome.lobby).toBe(false)
    expect(chrome.joystick).toBe(true)
    expect(chrome.wallet).toBe(true)
    expect(chrome.worldInput).toBe(true)
    expect(chrome.raceHud).toBe(true)
    expect(chrome.city).toBe(false)
    expect(chrome.pill).toBe(false)
    expect(chrome.menuButton).toBe(false)
    expect(chrome.roomChip).toBe(false)
    expect(hidden).not.toContain(chrome.overlay)
  })

  it('hides every race control while the pause or result sheet is up', () => {
    const paused = shellChrome({ walking: true, raceRunning: true, racePaused: true })
    expect(paused.overlay).toBe('racePause')
    expect(paused.joystick).toBe(false)
    expect(paused.wallet).toBe(false)
    expect(paused.worldInput).toBe(false)
    expect(paused.raceHud).toBe(false)
    const result = shellChrome({ walking: true, raceResult: true, raceRunning: false })
    expect(result.overlay).toBe('raceResult')
    expect(result.joystick).toBe(false)
    expect(result.pill).toBe(false)
    expect(result.menuButton).toBe(false)
    expect(result.worldInput).toBe(false)
    expect(shellChrome({ walking: true, raceResult: true, raceRunning: true }).overlay).toBeNull()
  })

  it('shows the normal lobby chrome only while walking without overlays', () => {
    expect(shellChrome({ walking: false }).joystick).toBe(false)
    expect(shellChrome({ walking: false }).overlay).toBeNull()
    const chrome = shellChrome(base)
    expect(chrome.overlay).toBeNull()
    expect(chrome.lobby).toBe(true)
    expect(chrome.racing).toBe(false)
    expect(chrome.joystick).toBe(true)
    expect(chrome.wallet).toBe(true)
    expect(chrome.menuButton).toBe(true)
    expect(chrome.pill).toBe(true)
    expect(chrome.roomChip).toBe(true)
    expect(chrome.banner).toBe(true)
    expect(chrome.toast).toBe(true)
    expect(chrome.worldInput).toBe(true)
    expect(chrome.raceHud).toBe(false)
  })

  it('does not open a race result while the race is still running', () => {
    expect(requestedOverlays({ walking: true, raceResult: true, raceRunning: true })).toEqual([])
    expect(requestedOverlays({ walking: true, raceResult: true })).toEqual(['raceResult'])
  })

  it('enforces priority rules for the radial activity wheel', () => {
    const alone = shellChrome({ walking: true, wheel: true })
    expect(alone.overlay).toBe('wheel')
    expect(alone.joystick).toBe(false)
    expect(alone.pill).toBe(false)
    expect(alone.worldInput).toBe(false)
    expect(alone.lobby).toBe(false)
    expect(shellChrome({ walking: true, menu: true, wheel: true }).overlay).toBe('menu')
    expect(shellChrome({ walking: true, onboard: true, wheel: true }).overlay).toBe('onboard')
    expect(shellChrome({ walking: true, racePaused: true, wheel: true }).overlay).toBe('racePause')
    expect(shellChrome({ walking: true, wheel: true, shop: true, board: true }).overlay).toBe('wheel')
  })

  it('allows opening fishing only in the clear lobby or while closing the wheel in city view', () => {
    expect(canOpenFishing(shellChrome(base))).toBe(true)
    expect(canOpenFishing(shellChrome({ ...base, wheel: true }))).toBe(false)
    expect(canOpenFishing(shellChrome({ ...base, wheel: true }), { closingWheel: true })).toBe(true)
    expect(canOpenFishing(shellChrome({ ...base, menu: true }), { closingWheel: true })).toBe(false)
    expect(canOpenFishing(shellChrome({ ...base, wheel: true, menu: true }), { closingWheel: true })).toBe(false)
    expect(canOpenFishing(shellChrome({ ...base, raceRunning: true }), { closingWheel: true })).toBe(false)
    expect(canOpenFishing(shellChrome({ walking: false, wheel: true }), { closingWheel: true })).toBe(false)
  })

  it('never allows city-only overlays to own the screen while off the walking map', () => {
    const offWalk = shellChrome({
      walking: false,
      stamps: true,
      wallet: true,
      wheel: true,
      raceEntry: true,
      club: true,
      nursing: true,
      fishing: true,
      shop: true,
      board: true,
    })
    expect(offWalk.overlay).toBeNull()
    expect(offWalk.requested).toEqual([])
    expect(shellChrome({ walking: false, menu: true, stamps: true, wallet: true }).overlay).toBe('menu')
  })

  it('allows async lobby walk arrivals only in the clear lobby with Character Studio closed', () => {
    expect(canCompleteLobbyWalk(shellChrome(base), false)).toBe(true)
    expect(canCompleteLobbyWalk(shellChrome(base), true)).toBe(false)
    expect(canCompleteLobbyWalk(shellChrome({ ...base, stamps: true }), false)).toBe(false)
    expect(canCompleteLobbyWalk(shellChrome({ ...base, wallet: true }), false)).toBe(false)
    expect(canCompleteLobbyWalk(shellChrome({ ...base, raceRunning: true }), false)).toBe(false)
    expect(canCompleteLobbyWalk(shellChrome({ walking: false }), false)).toBe(false)
  })
})
