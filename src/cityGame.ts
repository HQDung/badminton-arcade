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

export const marketItems: readonly ShopItem[] = [
  { id: 'cam-sanh', name: 'Cam sành', price: 5 },
  { id: 'xoai', name: 'Xoài', price: 8 },
  { id: 'hoa-cuc', name: 'Hoa cúc', price: 6 },
  { id: 'keo-dua', name: 'Kẹo dừa', price: 12 },
]

export const foodItems: readonly ShopItem[] = [
  { id: 'banh-mi-stall', name: 'Bánh mì', price: 10 },
  { id: 'che', name: 'Chè', price: 8 },
  { id: 'nuoc-mia', name: 'Nước mía', price: 6 },
]

export const marketGreetings = ['Chợ sớm đông vui ghê!', 'Cam sành mới hái đó nha.']
export const foodGreetings = ['Ăn gì chưa cháu?', 'Nước mía mát lắm, uống đi.']
export const foodItemIds: readonly string[] = foodItems.map((item) => item.id)

export const cafeMenu: readonly ShopItem[] = [
  { id: 'nuoc', name: 'Nước suối', price: 5 },
  { id: 'ca-phe-sua', name: 'Cà phê sữa', price: 9 },
]

// --- Quest chain ---------------------------------------------------------
export type QuestStepId = 'bread' | 'deliver' | 'flower' | 'race' | 'kite'

export const questSteps = [
  { id: 'bread', title: 'Mua bánh mì ở tạp hoá', place: 'grocery' },
  { id: 'deliver', title: 'Mang bánh cho bà Sáu', place: 'ba-sau' },
  { id: 'flower', title: 'Ngắm đua ở quảng trường nhỏ', place: 'garden' },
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

// --- People --------------------------------------------------------------
export type NpcId = 'anh-ti' | 'co-ba' | 'may' | 'ba-sau' | 'cu-hung' | 'ong-tu' | 'bin' | 'chi-che' | 'keeper' | 'co-lan' | 'chu-bay'

export type Npc = { id: NpcId; name: string; place: string; lines: readonly [string, string] }

export const npcRoster: readonly Npc[] = [
  { id: 'anh-ti', name: 'Anh Tí', place: 'Tạp hoá', lines: ['Mua gì cũng được, miễn có Xu.', 'Bánh mì mới ra lò đó nha.'] },
  { id: 'co-ba', name: 'Cô Ba', place: 'Quán phở', lines: ['Phở nóng hổi, ăn liền đi.', 'Hôm nay ai cũng khen nước dùng.'] },
  { id: 'may', name: 'Mây', place: 'Cà phê Sóng', lines: ['Ngồi đây ngắm phố cho vui.', 'Cà phê sữa đá đúng gu chưa?'] },
  { id: 'ba-sau', name: 'Bà Sáu', place: 'Viện dưỡng lão', lines: ['Bánh mì thơm quá, cảm ơn cháu.', 'Ngày xưa bà cũng đánh cầu giỏi.'] },
  { id: 'cu-hung', name: 'Cụ Hùng', place: 'Viện dưỡng lão', lines: ['Ngồi đây hóng nắng là đủ vui.', 'Cháu có nghe chuyện ông Tư chưa?'] },
  { id: 'ong-tu', name: 'Ông Tư', place: 'Công viên', lines: ['Chiếu tướng! ... À, cháu né được.', 'Đánh cờ với ông một ván nhé?'] },
  { id: 'bin', name: 'Bin', place: 'Công viên', lines: ['Đá quả bóng giúp em với!', 'Em chạy nhanh nhất xóm đó.'] },
  { id: 'chi-che', name: 'Chị bán chè', place: 'Phố', lines: ['Chè sen mát lắm, ghé ăn nhé.', 'Xe chị đi chậm thôi, theo kịp mà.'] },
  { id: 'keeper', name: 'Anh Tuấn', place: 'Khu thể thao', lines: ['Đập cầu đúng lúc là bay xa lắm.', 'Rảnh thì đấu ping-pong với anh.'] },
  { id: 'co-lan', name: 'Cô Lan', place: 'Khu dân cư', lines: ['Xóm này chiều nào cũng rộn ràng.', 'Ghé nhà cô uống trà nhé.'] },
  { id: 'chu-bay', name: 'Chú Bảy', place: 'Khu dân cư', lines: ['Chú mới sửa lại mái nhà.', 'Con mèo nhà chú lại trốn mất rồi.'] },
]

// Smash practice reuses the fishing timing window.
export const smashLines = ['Đập cầu ngon!', 'Cú đập uy lực!', 'Đúng điểm rơi!']

export function smashTap(progress: number, seed = 0): { hit: boolean; line: string } {
  const inZone = progress >= fishZone.start && progress <= fishZone.end
  return inZone
    ? { hit: true, line: smashLines[Math.abs(Math.floor(seed)) % smashLines.length] }
    : { hit: false, line: 'Hụt rồi, thử lại!' }
}

// Event-stage rhythm: 8 beats, at most 8 Xu.
export const stageBeats = 8
export const stageMaxReward = 8
export const crowdLines = ['Khán giả vỗ tay!', 'Hay quá!', 'Tiếp đi!']

export function beatTap(progress: number, hits: number, seed = 0): { hit: boolean; line: string; reward: number } {
  const inZone = progress >= fishZone.start && progress <= fishZone.end
  if (!inZone) return { hit: false, line: 'Lệch nhịp rồi!', reward: 0 }
  return {
    hit: true,
    line: crowdLines[Math.abs(Math.floor(seed)) % crowdLines.length],
    reward: hits < stageMaxReward ? 1 : 0,
  }
}

export function beatFinished(hits: number): { total: number; text: string } {
  return { total: Math.min(hits, stageMaxReward), text: `${hits}/${stageBeats} nhịp` }
}

// Allotment harvest reward with a cooldown so it cannot be spam-farmed.
export const vegetableReward = 3
export const harvestCooldownMs = 5_000

export function harvestAllowed(lastAt: number, now: number, cooldownMs = harvestCooldownMs): boolean {
  return now - lastAt >= cooldownMs
}

export function npcLine(npc: Npc, turn: number): string {
  return npc.lines[Math.abs(Math.floor(turn)) % 2]
}

// --- Fishing -------------------------------------------------------------
export type FishCatch = { id: string; name: string; line: string; xu: number }

export const fishTable: readonly FishCatch[] = [
  { id: 'ca-loc', name: 'Cá lóc', line: 'Cá lóc to quá, nồi nào chứa!', xu: 5 },
  { id: 'ca-ro', name: 'Cá rô', line: 'Rô đồng chiên giòn hết sảy.', xu: 3 },
  { id: 'ca-chep', name: 'Cá chép', line: 'Chép vàng, may mắn cả năm.', xu: 4 },
  { id: 'tep', name: 'Tép', line: 'Tép nhỏ mà có võ.', xu: 2 },
]

export const shoeGag: FishCatch = { id: 'shoe', name: 'Chiếc giày', line: 'Ơ... giày của ai thế này?', xu: 2 }

// Contracting timing ring: the green window sits between 55% and 80% of the sweep.
export const fishZone = { start: 0.55, end: 0.8 }

export function fishRingProgress(elapsedMs: number, durationMs = 1600): number {
  return Math.max(0, Math.min(1, elapsedMs / durationMs))
}

// Returns the catch, or null when the tap falls outside the green window.
export function fishTap(progress: number, firstCatch: boolean, seed = 0): FishCatch | null {
  if (progress < fishZone.start || progress > fishZone.end) return null
  if (firstCatch) return shoeGag
  return fishTable[Math.abs(Math.floor(seed)) % fishTable.length]
}

export const wishLines = [
  'Ước gì mai trời lại đẹp như hôm nay.',
  'Ước gì cô Ba bớt nói một chút... thôi, cứ nói.',
  'Ước gì mèo Sóng chịu ngồi yên.',
  'Ước gì Xu trong túi tự sinh ra.',
]

export function randomWish(seed: number): string {
  return wishLines[Math.abs(Math.floor(seed)) % wishLines.length]
}

export function questChipText(state: QuestState): string {
  if (state.done) return '🎯 Đã xong Một ngày ở Bình Minh'
  const step = questSteps[state.step]
  return step ? `🎯 ${step.title}` : '🎯 Một ngày ở Bình Minh'
}

// --- Map sheet -----------------------------------------------------------
export type MapZone = 'shop' | 'food' | 'play' | 'nature' | 'sport' | 'home'
export const mapZoneOrder: readonly MapZone[] = ['shop', 'food', 'play', 'nature', 'sport', 'home']
export const mapZoneLabels: Record<MapZone, string> = {
  shop: 'Mua sắm', food: 'Ăn uống', play: 'Vui chơi', nature: 'Thiên nhiên', sport: 'Thể thao', home: 'Khu dân cư',
}
export const npcStopIds: readonly string[] = ['ba-sau', 'ong-tu', 'bin', 'chi-che']

export type MapStopInput = { label: string; tagline: string }
export type MapGroup<T> = { zone: MapZone; label: string; stops: { id: string; stop: T }[] }

// Groups places by zone in a stable order, omitting empty groups and NPC stops.
export function groupStopsForMap<T extends MapStopInput>(
  stops: Record<string, T>,
  zones: Record<string, string>,
): MapGroup<T>[] {
  const groups: MapGroup<T>[] = []
  for (const zone of mapZoneOrder) {
    const entries = Object.entries(stops)
      .filter(([id]) => !npcStopIds.includes(id) && zones[id] === zone)
      .map(([id, stop]) => ({ id, stop }))
    if (entries.length) groups.push({ zone, label: mapZoneLabels[zone], stops: entries })
  }
  return groups
}

// --- Stamp passport ------------------------------------------------------
export type StampId = 'shop' | 'eat' | 'visit' | 'race' | 'flower' | 'park' | 'fish' | 'wish'

export const stampOrder: readonly StampId[] = ['shop', 'eat', 'visit', 'race', 'flower', 'park', 'fish', 'wish']

export const stampLabels: Record<StampId, string> = {
  shop: 'Tạp hoá',
  eat: 'Ăn uống',
  visit: 'Thăm viện',
  race: 'Đua xe',
  flower: 'Quảng trường nhỏ',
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
