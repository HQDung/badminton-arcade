import { phoRecipes, type PhoToppings } from './phoShift'

export function phoArrow(code: string) {
  switch (code) {
    case 'ArrowUp':
    case 'ArrowDown':
    case 'ArrowLeft':
    case 'ArrowRight': return code
    default: return null
  }
}

export function isPhoEnter(code: string) {
  return code === 'Enter' || code === 'NumpadEnter'
}

type PhoCommand = 'walk' | 'context' | 'confirm' | 'ingredient' | 'discard' | 'orders' | 'escape'

export function phoCommand(code: string, assembly: boolean, nativeButton: boolean, modal: boolean): PhoCommand | null {
  if (modal) return null
  if (code === 'Escape') return 'escape'
  if (code === 'KeyQ') return 'discard'
  if (assembly) {
    if (isPhoEnter(code)) return 'confirm'
    if (/^(Digit|Numpad)[1-5]$/.test(code)) return 'ingredient'
    return null
  }
  if (phoArrow(code)) return 'walk'
  if (code === 'Tab') return 'orders'
  if (isPhoEnter(code)) return 'context'
  if (code === 'Space' && !nativeButton) return 'context'
  return null
}

export function choosePhoIngredient(toppings: PhoToppings, code: string): PhoToppings {
  const number = Number(code.at(-1))
  if (number >= 1 && number <= 3) return { ...toppings, recipe: phoRecipes[number - 1] }
  if (number === 4) return { ...toppings, onions: !toppings.onions }
  if (number === 5) return { ...toppings, extra: !toppings.extra }
  return toppings
}

type PhoMenuIntent =
  | { kind: 'focus' | 'activate'; index: number }
  | { kind: 'suppress' }

export function phoMenuIntent(code: string, repeat: boolean, focused: number, count: number): PhoMenuIntent | null {
  if (!count) return null
  if (isPhoEnter(code)) {
    if (repeat) return { kind: 'suppress' }
    return { kind: 'activate', index: Math.max(0, focused) }
  }
  const direction = code === 'ArrowUp' || code === 'ArrowLeft' ? -1 : code === 'ArrowDown' || code === 'ArrowRight' ? 1 : 0
  if (!direction) return null
  return { kind: 'focus', index: focused < 0 ? (direction < 0 ? count - 1 : 0) : (focused + direction + count) % count }
}
