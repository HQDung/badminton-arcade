import { rewardStages, stageNumber } from '../modes/pond/adventure'

export const rods = ['Bamboo Classic', 'Big Crane', 'Grabby Hand', 'Frogzilla', 'Alien Abduction', 'Claw Machine', 'Pirate Cannon', 'Seagull Squadron', 'Hover Carpet'] as const
export const rodCells = [6, 7, 8, 9, 10, 11, 25, 26, 39] as const
// Distinct boss milestones (30 across 120 stages). Star upgrades never count twice.
// Hover Carpet (8) sits at 22 reward stages, between Pirate Cannon (20) and Seagull Squadron (25).
export const rodRequirements = [0, 1, 5, 8, 12, 15, 20, 25, 22] as const

type RodPassiveMeta = {
  readonly id: number
  readonly en: { readonly name: string; readonly short: string; readonly role: string; readonly summary: string }
  readonly vi: { readonly name: string; readonly short: string; readonly role: string; readonly summary: string }
}

const rodPassives: readonly RodPassiveMeta[] = [
  {
    id: 0,
    en: { name: 'Bamboo Classic', short: 'Bamboo', role: 'Balanced', summary: 'Baseline balance · No extra bonus' },
    vi: { name: 'Bamboo Classic', short: 'Cần tre', role: 'Chuẩn', summary: 'Cân bằng chuẩn · Không thưởng thêm' },
  },
  {
    id: 1,
    en: { name: 'Big Crane', short: 'Crane', role: 'Boss Power', summary: '+15% boss pull · −30% line slip' },
    vi: { name: 'Big Crane', short: 'Cần cẩu', role: 'Đấu Boss', summary: '+15% lực kéo Boss · −30% tụt dây' },
  },
  {
    id: 2,
    en: { name: 'Grabby Hand', short: 'Hand', role: 'Precision', summary: '−12% aim sweep speed' },
    vi: { name: 'Grabby Hand', short: 'Tay gắp', role: 'Ngắm chuẩn', summary: 'Kim quét chậm −12%' },
  },
  {
    id: 3,
    en: { name: 'Frogzilla', short: 'Frog', role: 'Tempo', summary: '+18% cast & reel speed' },
    vi: { name: 'Frogzilla', short: 'Cần ếch', role: 'Tốc độ', summary: 'Thả và thu dây nhanh +18%' },
  },
  {
    id: 4,
    en: { name: 'Alien Abduction', short: 'Alien', role: 'Timer Boost', summary: '+25% timed tool & power duration' },
    vi: { name: 'Alien Abduction', short: 'UFO', role: 'Kéo giờ đồ', summary: '+25% thời lượng vật phẩm có giờ' },
  },
  {
    id: 5,
    en: { name: 'Claw Machine', short: 'Claw', role: 'Streak Guard', summary: 'Save 1st miss streak · +6% aim speed' },
    vi: { name: 'Claw Machine', short: 'Máy gắp', role: 'Giữ chuỗi', summary: 'Giữ chuỗi hụt đầu · quét +6%' },
  },
  {
    id: 6,
    en: { name: 'Pirate Cannon', short: 'Cannon', role: 'Armor Breaker', summary: '×0.92 cast speed · Breaks 1 fish armor · −20% Boss slip' },
    vi: { name: 'Pirate Cannon', short: 'Pháo', role: 'Phá giáp', summary: 'Thả ×0,92 · Phá 1 lớp giáp cá · −20% tụt dây Boss' },
  },
  {
    id: 7,
    en: { name: 'Seagull Squadron', short: 'Gulls', role: 'Rescue Dive', summary: 'U-turn scoop on miss (80% pts) · No line' },
    vi: { name: 'Seagull Squadron', short: 'Hải âu', role: 'Quắp bù', summary: 'Hụt ngoặt U vớt 1 cá (80% điểm) · Không dây' },
  },
  {
    id: 8,
    en: { name: 'Hover Carpet', short: 'Carpet', role: 'Aim Hold', summary: 'Hold aim up to 1s to lock direction · Release to dive' },
    vi: { name: 'Hover Carpet', short: 'Thảm bay', role: 'Giữ hướng', summary: 'Giữ để khóa hướng tối đa 1 giây · Nhả để lao xuống' },
  },
] as const

export function rodPassiveInfo(rodId: number, lang: 'en' | 'vi' = 'en') {
  return (rodPassives[rodId] ?? rodPassives[0])[lang]
}
export function rodIndex(value: unknown, count: number) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < rods.length && count >= rodRequirements[value] ? value : 0
}

export function rodProgress(pond: readonly number[], legacyCount = 0) {
  return Math.max(legacyCount, rewardStages.filter(stage => pond[stage - 1]).length)
}

export function gear(count: number, skin = 0) {
  const rodId = rodIndex(skin, count)
  return { count, rodId, rod: rods[rodId], rodCell: rodCells[rodId] }
}
export type Gear = ReturnType<typeof gear>

// Requirements are not sorted by rod id: pick the closest milestone above the count.
export function nextRodIndex(count: number) {
  let best = -1
  let needed = Infinity
  for (let i = 0; i < rodRequirements.length; i++) {
    const req = rodRequirements[i]
    if (req > count && req < needed) {
      needed = req
      best = i
    }
  }
  return best
}

// Grids show rods in unlock order while keeping each rod's own id (saves store ids).
export function rodUnlockOrder() {
  return rods.map((_, i) => i).sort((a, b) => rodRequirements[a] - rodRequirements[b] || a - b)
}

export function nextRod(pond: readonly number[], count: number, lang: 'en' | 'vi' = 'en') {
  const i = nextRodIndex(count)
  if (i < 0) return lang === 'vi' ? 'Đã mở toàn bộ cần Phiêu lưu' : 'All Adventure styles unlocked'
  const needed = rodRequirements[i]
  const remaining = rewardStages.filter(id => !pond[id - 1])
  const unit = lang === 'vi' ? 'màn thưởng' : 'reward stages'
  const base = `${rods[i]} · ${count}/${needed} ${unit}`
  if (!remaining.length) return base
  const target = remaining[Math.min(remaining.length - 1, Math.max(0, needed - 1 - count))]
  const stageNum = stageNumber(target)
  return stageNum > 0 ? `${base} · ${lang === 'vi' ? 'Màn' : 'Stage'} ${stageNum}` : base
}

// Legacy rewards and out-of-order badges must use the same count as gear().
export function rodUnlockStage(pond: readonly number[], count: number, skin: number) {
  const needed = rodRequirements[skin]
  if (needed === undefined || count >= needed) return 0
  const pending = rewardStages.filter(id => !pond[id - 1])
  return pending[Math.min(pending.length - 1, needed - count - 1)] ?? 0
}
