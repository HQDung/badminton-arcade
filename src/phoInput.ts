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

type PhoCommand = 'walk' | 'context' | 'confirm' | 'ingredient' | 'discard' | 'orders' | 'escape'

export function phoCommand(code: string, assembly: boolean, nativeButton: boolean, modal: boolean): PhoCommand | null {
  if (modal) return null
  if (code === 'Escape') return 'escape'
  if (code === 'KeyQ') return 'discard'
  if (assembly) {
    if (code === 'Enter' || code === 'NumpadEnter') return 'confirm'
    if (/^(Digit|Numpad)[1-5]$/.test(code)) return 'ingredient'
    return null
  }
  if (phoArrow(code)) return 'walk'
  if (code === 'Tab') return 'orders'
  if (nativeButton) return null
  if (code === 'Space') return 'context'
  if (code === 'Enter' || code === 'NumpadEnter') return 'confirm'
  return null
}

export function choosePhoIngredient(toppings: PhoToppings, code: string): PhoToppings {
  const number = Number(code.at(-1))
  if (number >= 1 && number <= 3) return { ...toppings, recipe: phoRecipes[number - 1] }
  if (number === 4) return { ...toppings, onions: !toppings.onions }
  if (number === 5) return { ...toppings, extra: !toppings.extra }
  return toppings
}
