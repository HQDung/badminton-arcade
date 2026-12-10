// Pure rules for Binh Minh City: Xu wallet, the "Mot ngay o Binh Minh" quest chain
// and the "So Binh Minh" stamp passport. No Babylon or DOM imports.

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

export function canAfford(wallet: Wallet, price: number): boolean {
  return wallet.xu >= Math.max(0, price)
}

export function spend(wallet: Wallet, price: number): { wallet: Wallet; ok: boolean } {
  const cost = Math.max(0, Math.floor(price))
  if (!canAfford(wallet, cost)) return { wallet, ok: false }
  return { wallet: { xu: wallet.xu - cost }, ok: true }
}

// --- Shops ---------------------------------------------------------------
export type ShopItem = { id: string; name: string; price: number }
export type Owned = Record<string, number>

export const groceryItems: readonly ShopItem[] = [
  { id: 'nuoc-cam', name: 'Nước cam', price: 5 },
  { id: 'banh-mi', name: 'Bánh mì', price: 8 },
  { id: 'grip', name: 'Grip cầu lông', price: 15 },
  { id: 'keo-ba', name: 'Kẹo cho bà', price: 6 },
]

export function buyItem(wallet: Wallet, owned: Owned, item: ShopItem): { wallet: Wallet; owned: Owned; ok: boolean } {
  const paid = spend(wallet, item.price)
  if (!paid.ok) return { wallet, owned, ok: false }
  return { wallet: paid.wallet, owned: { ...owned, [item.id]: (owned[item.id] ?? 0) + 1 }, ok: true }
}

export const anhTiGreetings = [
  'Lại là bạn! Hôm nay mua gì?',
  'Xu Bình Minh tiêu không hết thì để dành nhé.',
  'Cô Ba mới nấu phở, thơm lắm đó.',
]

export type PhoChoice = 'bo' | 'ga' | 'dac-biet'
export const phoMenu: readonly { id: PhoChoice; name: string; price: number; gossip: string }[] = [
  { id: 'bo', name: 'Phở bò', price: 12, gossip: 'Cô Ba: bò hôm nay tươi lắm nghe.' },
  { id: 'ga', name: 'Phở gà', price: 10, gossip: 'Cô Ba: gà thả vườn đó nha.' },
  { id: 'dac-biet', name: 'Phở đặc biệt', price: 15, gossip: 'Cô Ba: ăn đặc biệt là chắc bụng.' },
]

export const cafeMenu: readonly ShopItem[] = [
  { id: 'nuoc', name: 'Nước suối', price: 5 },
  { id: 'ca-phe-sua', name: 'Cà phê sữa', price: 9 },
]

// --- Quest chain ---------------------------------------------------------
export type QuestStepId = 'bread' | 'deliver' | 'flower' | 'race' | 'kite'

export const questSteps = [
  { id: 'bread', title: 'Mua bánh mì ở tạp hoá', place: 'grocery' },
  { id: 'deliver', title: 'Mang bánh cho bà Sáu', place: 'nursing' },
  { id: 'flower', title: 'Hái 1 hoa ở vườn', place: 'garden' },
  { id: 'race', title: 'Xem hoặc đua xe lăn', place: 'race' },
  { id: 'kite', title: 'Thả diều ở công viên', place: 'park' },
] as const satisfies readonly { id: QuestStepId; title: string; place: string }[]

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

// --- Stamp passport ------------------------------------------------------
export type StampId = 'shop' | 'eat' | 'visit' | 'race' | 'flower' | 'park' | 'fish' | 'wish'

export const stampOrder: readonly StampId[] = ['shop', 'eat', 'visit', 'race', 'flower', 'park', 'fish', 'wish']

export const stampLabels: Record<StampId, string> = {
  shop: 'Tạp hoá',
  eat: 'Ăn uống',
  visit: 'Thăm viện',
  race: 'Đua xe',
  flower: 'Vườn hoa',
  park: 'Công viên',
  fish: 'Câu cá',
  wish: 'Ước nguyện',
}

export type Passport = { stamps: StampId[] }

export function createPassport(stamps: StampId[] = []): Passport {
  return { stamps: stampOrder.filter((id) => stamps.includes(id)) }
}

// Idempotent: collecting the same stamp twice keeps one copy.
export function collectStamp(passport: Passport, id: StampId): Passport {
  if (passport.stamps.includes(id)) return passport
  return { stamps: stampOrder.filter((stamp) => stamp === id || passport.stamps.includes(stamp)) }
}

export function hasStamp(passport: Passport, id: StampId): boolean {
  return passport.stamps.includes(id)
}

export function stampCount(passport: Passport): number {
  return passport.stamps.length
}

export function passportComplete(passport: Passport): boolean {
  return stampCount(passport) >= stampOrder.length
}

export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
