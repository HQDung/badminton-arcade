// Pure rules for the city: Xu wallet, shops and people. No Babylon or DOM
// imports. Every player-visible string lives in ./i18n, one dictionary per
// locale; this module keeps ids, prices and rules.
import { copyFor, defaultLocale, type Copy } from './i18n'

export const xuStorageKey = 'badminton-arcade.xu'
export const startsWithXu = 20

export type Wallet = { xu: number }

export function createWallet(xu = startsWithXu): Wallet {
  return { xu: Math.max(0, Math.floor(xu)) }
}

export function earn(wallet: Wallet, amount: number): Wallet {
  return { xu: wallet.xu + Math.max(0, Math.floor(amount)) }
}

// Signed change between two wallet snapshots, for the coin HUD floater.
export function walletDelta(previous: Wallet, next: Wallet): number {
  return next.xu - previous.xu
}

export function canAfford(wallet: Wallet, price: number): boolean {
  return wallet.xu >= Math.max(0, price)
}

export function spend(wallet: Wallet, price: number): { wallet: Wallet; ok: boolean } {
  const cost = Math.max(0, Math.floor(price))
  if (!canAfford(wallet, cost)) return { wallet, ok: false }
  return { wallet: { xu: wallet.xu - cost }, ok: true }
}

// --- Shops ---------------------------------------------------------------
export type ShopItem = { id: string; price: number }
export type Owned = Record<string, number>

export const groceryItems: readonly ShopItem[] = [
  { id: 'nuoc-cam', price: 5 },
  { id: 'banh-mi', price: 8 },
  { id: 'grip', price: 15 },
  { id: 'keo-ba', price: 6 },
]

export function buyItem(wallet: Wallet, owned: Owned, item: ShopItem): { wallet: Wallet; owned: Owned; ok: boolean } {
  const paid = spend(wallet, item.price)
  if (!paid.ok) return { wallet, owned, ok: false }
  return { wallet: paid.wallet, owned: { ...owned, [item.id]: (owned[item.id] ?? 0) + 1 }, ok: true }
}

// The shop shows the locale's name; an item added without copy falls back to
// its id instead of leaving an empty row.
export function itemName(item: ShopItem, text: Copy = copyFor[defaultLocale]): string {
  return text.city.items[item.id] ?? item.id
}

export type PhoChoice = 'bo' | 'ga' | 'dac-biet'
export const phoMenu: readonly { id: PhoChoice; price: number }[] = [
  { id: 'bo', price: 12 },
  { id: 'ga', price: 10 },
  { id: 'dac-biet', price: 15 },
]

// --- People --------------------------------------------------------------
export type NpcId = 'anh-ti' | 'co-ba' | 'may' | 'ba-sau' | 'cu-hung' | 'ong-tu' | 'bin' | 'chi-che' | 'co-lan' | 'chu-bay' | 'cu-an' | 'cu-tap' | 'cu-che'

export function npcLine(npc: NpcId, turn: number, text: Copy = copyFor[defaultLocale]): string {
  return text.city.npc[npc].lines[Math.abs(Math.floor(turn)) % 2]
}

// --- Onboarding ----------------------------------------------------------
// The first-run welcome and two coach marks are shown once per browser.
export const onboardedStorageKey = 'badminton-arcade.onboarded'
export type OnboardStep = 'welcome' | 'joystick' | 'pill' | 'done'

export function readOnboardStep(raw: string | null | undefined): OnboardStep {
  return raw === '1' ? 'done' : 'welcome'
}

export function randomWish(seed: number, text: Copy = copyFor[defaultLocale]): string {
  return text.city.wishes[Math.abs(Math.floor(seed)) % text.city.wishes.length]
}

export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
