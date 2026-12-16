// Pure rules for Binh Minh City: Xu wallet and the "Mot ngay o Binh Minh"
// quest chain. No Babylon or DOM imports. Every player-visible string lives in
// ./i18n, one dictionary per locale; this module keeps ids, prices and rules.
import { copyFor, defaultLocale, type Copy } from './i18n'

export const xuStorageKey = 'badminton-arcade.xu'
export const startsWithXu = 20
export const questRewardXu = 50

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

export const marketItems: readonly ShopItem[] = [
  { id: 'cam-sanh', price: 5 },
  { id: 'xoai', price: 8 },
  { id: 'hoa-cuc', price: 6 },
  { id: 'keo-dua', price: 12 },
]

export const foodItems: readonly ShopItem[] = [
  { id: 'banh-mi-stall', price: 10 },
  { id: 'che', price: 8 },
  { id: 'nuoc-mia', price: 6 },
]

// --- Quest chain ---------------------------------------------------------
// Every step names a stop that exists on the current map (walkmap cityStops)
// and an action that stop actually triggers: buy the bread, deliver it, fly
// the kite, harvest, finish the stage rhythm, shop at the market, land a
// smash and start the Grand Prix.
export type QuestStepId = 'bread' | 'deliver' | 'kite' | 'harvest' | 'stage' | 'market' | 'sport' | 'cemetery' | 'race'

export const questSteps = [
  { id: 'bread', place: 'am-thuc' },
  { id: 'deliver', place: 'ba-sau' },
  { id: 'kite', place: 'park' },
  { id: 'harvest', place: 'vuon-rau' },
  { id: 'stage', place: 'san-khau' },
  { id: 'market', place: 'cho' },
  { id: 'sport', place: 'the-thao' },
  { id: 'cemetery', place: 'nghia-trang' },
  { id: 'race', place: 'race' },
] as const satisfies readonly { id: QuestStepId; place: string }[]

export type QuestState = { step: number; done: boolean; day: string }

export function newQuest(day: string): QuestState {
  return { step: 0, done: false, day }
}

export function currentQuestStep(state: QuestState): QuestStepId | undefined {
  return state.done ? undefined : questSteps[state.step]?.id
}

// Advances only when the finished step is the current one; repeat calls are no-ops.
export function advanceQuest(state: QuestState, step: QuestStepId): QuestState {
  if (state.done || questSteps[state.step]?.id !== step) return state
  const next = state.step + 1
  return { ...state, step: next, done: next >= questSteps.length }
}

export function questProgress(state: QuestState): string {
  return questSteps.map((_, index) => index < state.step ? '✓' : '○').join('')
}

// A repeatable daily chain: a new day starts the chain over.
export function resetQuestIfNewDay(state: QuestState, day: string): QuestState {
  return state.day === day ? state : newQuest(day)
}

export function questChipText(state: QuestState, text: Copy = copyFor[defaultLocale]): string {
  if (state.done) return text.city.questDone
  const step = questSteps[state.step]
  return step ? text.city.quests[step.id] : text.city.questIdle
}

// --- People --------------------------------------------------------------
export type NpcId = 'anh-ti' | 'co-ba' | 'may' | 'ba-sau' | 'cu-hung' | 'ong-tu' | 'bin' | 'chi-che' | 'keeper' | 'co-lan' | 'chu-bay' | 'cu-an' | 'cu-tap' | 'cu-che'

export function npcLine(npc: NpcId, turn: number, text: Copy = copyFor[defaultLocale]): string {
  return text.city.npc[npc].lines[Math.abs(Math.floor(turn)) % 2]
}

// Smash practice reuses the fishing timing window.
export function smashTap(progress: number, seed = 0, text: Copy = copyFor[defaultLocale]): { hit: boolean; line: string } {
  const inZone = progress >= fishZone.start && progress <= fishZone.end
  return inZone
    ? { hit: true, line: text.city.smash[Math.abs(Math.floor(seed)) % text.city.smash.length] }
    : { hit: false, line: text.city.smashMiss }
}

// Event-stage rhythm: 8 beats, at most 8 Xu.
export const stageBeats = 8
export const stageMaxReward = 8

export function beatTap(progress: number, hits: number, seed = 0, text: Copy = copyFor[defaultLocale]): { hit: boolean; line: string; reward: number } {
  const inZone = progress >= fishZone.start && progress <= fishZone.end
  if (!inZone) return { hit: false, line: text.city.beatMiss, reward: 0 }
  return {
    hit: true,
    line: text.city.crowd[Math.abs(Math.floor(seed)) % text.city.crowd.length],
    reward: hits < stageMaxReward ? 1 : 0,
  }
}

export function beatFinished(hits: number, text: Copy = copyFor[defaultLocale]): { total: number; text: string } {
  return { total: Math.min(hits, stageMaxReward), text: text.city.beats(hits, stageBeats) }
}

// Allotment harvest reward with a cooldown so it cannot be spam-farmed.
export const vegetableReward = 3
export const harvestCooldownMs = 5_000

export function harvestAllowed(lastAt: number, now: number, cooldownMs = harvestCooldownMs): boolean {
  return now - lastAt >= cooldownMs
}

// --- Stamp book ("Sổ Bình Minh") -----------------------------------------
// One stamp per thing you tried in town. Collecting is idempotent, order is
// fixed so the grid never jumps, and the full-book reward is claimed once.
export const stampsStorageKey = 'badminton-arcade.stamps'
export const stampRewardXu = 50
export const stampIds = ['shop', 'eat', 'visit', 'race', 'flower', 'kite', 'fish', 'wish', 'ghost'] as const
export type StampId = (typeof stampIds)[number]
export type StampBook = { collected: StampId[]; rewarded: boolean }

export function newStampBook(): StampBook {
  return { collected: [], rewarded: false }
}

export function parseStampBook(raw: string | null | undefined): StampBook {
  if (!raw) return newStampBook()
  try {
    const data = JSON.parse(raw) as { collected?: unknown; rewarded?: unknown }
    if (!data || typeof data !== 'object') return newStampBook()
    const picked = new Set(Array.isArray(data.collected) ? data.collected : [])
    return {
      collected: stampIds.filter((id) => picked.has(id)),
      rewarded: data.rewarded === true,
    }
  } catch {
    return newStampBook()
  }
}

export function serializeStampBook(book: StampBook): string {
  return JSON.stringify({ collected: stampIds.filter((id) => book.collected.includes(id)), rewarded: book.rewarded })
}

export function hasStamp(book: StampBook, id: StampId): boolean {
  return book.collected.includes(id)
}

export function collectStamp(book: StampBook, id: StampId): { book: StampBook; added: boolean } {
  if (hasStamp(book, id)) return { book, added: false }
  const picked = new Set<StampId>([...book.collected, id])
  return { book: { ...book, collected: stampIds.filter((item) => picked.has(item)) }, added: true }
}

export function stampsComplete(book: StampBook): boolean {
  return stampIds.every((id) => book.collected.includes(id))
}

// Pays the full-book reward the first time all stamps are present.
export function claimStampReward(book: StampBook): { book: StampBook; xu: number } {
  if (!stampsComplete(book) || book.rewarded) return { book, xu: 0 }
  return { book: { ...book, rewarded: true }, xu: stampRewardXu }
}

// --- Onboarding ----------------------------------------------------------
// The first-run welcome and two coach marks are shown once per browser.
export const onboardedStorageKey = 'badminton-arcade.onboarded'
export type OnboardStep = 'welcome' | 'joystick' | 'pill' | 'done'

export function readOnboardStep(raw: string | null | undefined): OnboardStep {
  return raw === '1' ? 'done' : 'welcome'
}

// --- Shared timing ring --------------------------------------------------
// The green window sits between 55% and 80% of the sweep; the smash and
// stage sessions reuse it.
export const fishZone = { start: 0.55, end: 0.8 }

export function fishRingProgress(elapsedMs: number, durationMs = 1600): number {
  return Math.max(0, Math.min(1, elapsedMs / durationMs))
}

export function randomWish(seed: number, text: Copy = copyFor[defaultLocale]): string {
  return text.city.wishes[Math.abs(Math.floor(seed)) % text.city.wishes.length]
}

export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
