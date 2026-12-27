// What the house's HUD shows, kept outside React: only the HUD hears of a change, not the whole app.
import type { GuardView } from './houseGuard'

export function makeHouseStore() {
  let view: GuardView | null = null
  const heard = new Set<() => void>()
  return {
    get: () => view,
    set(next: GuardView | null) {
      view = next
      for (const tell of heard) tell()
    },
    subscribe(tell: () => void) {
      heard.add(tell)
      return () => { heard.delete(tell) }
    },
  }
}
export type HouseStore = ReturnType<typeof makeHouseStore>
