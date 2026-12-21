import type { CatchKind, Fish, FishingRun } from './fishing.hot'

export type AudioTimbre = 'deep' | 'bright' | 'electric' | 'metallic'

export type FishPersonality = {
  readonly style: number
  readonly weight: number
  readonly tug: number
  readonly dive: number
  readonly windup: number
  readonly accent: string
  readonly audioPitch: number
  readonly audioTimbre: AudioTimbre
}

const normalProfiles: Record<'minnow' | 'puffer' | 'gold', FishPersonality> = {
  minnow: { style: 0, weight: 0.22, tug: 0.5, dive: 0.2, windup: 0.3, accent: '#8ef5eb', audioPitch: 1.35, audioTimbre: 'bright' },
  puffer: { style: 1, weight: 0.34, tug: 0.4, dive: 0.45, windup: 0.55, accent: '#ffb284', audioPitch: 1.1, audioTimbre: 'bright' },
  gold: { style: 2, weight: 0.38, tug: 0.85, dive: 0.3, windup: 0.65, accent: '#ffe778', audioPitch: 1.5, audioTimbre: 'metallic' },
}

const giantProfiles: Record<'grouper' | 'balloon' | 'tuna' | 'whale' | 'shark', FishPersonality> = {
  grouper: { style: 4, weight: 0.72, tug: 0.75, dive: 0.85, windup: 0.75, accent: '#79d6e8', audioPitch: 0.78, audioTimbre: 'deep' },
  balloon: { style: 7, weight: 0.64, tug: 0.55, dive: 0.95, windup: 0.9, accent: '#ffba82', audioPitch: 0.95, audioTimbre: 'bright' },
  tuna: { style: 5, weight: 0.74, tug: 1.15, dive: 0.45, windup: 0.85, accent: '#7ff7df', audioPitch: 1.05, audioTimbre: 'bright' },
  whale: { style: 8, weight: 1.0, tug: 0.5, dive: 1.2, windup: 1.15, accent: '#9ec5ff', audioPitch: 0.52, audioTimbre: 'deep' },
  shark: { style: 6, weight: 0.84, tug: 1.05, dive: 0.7, windup: 0.95, accent: '#ff70c8', audioPitch: 0.88, audioTimbre: 'electric' },
}

// 12 route bosses + 2 archived inline bosses + remaining voyage bosses keyed by stage ID.
const stageBossProfiles: Record<number, FishPersonality> = {
  // Route #1 (stage 4): Giant Koi — sweeping S-curves, playful tail whip, warm orange-gold splash
  4: { style: 3, weight: 0.62, tug: 0.92, dive: 0.52, windup: 0.88, accent: '#ff964f', audioPitch: 0.96, audioTimbre: 'bright' },
  // Inline archived (stage 8): Giant Grouper — heavy bottom-dweller dive
  8: { style: 4, weight: 0.78, tug: 0.62, dive: 1.0, windup: 0.78, accent: '#72c5d8', audioPitch: 0.72, audioTimbre: 'deep' },
  // Route #2 (stage 12): River Beast — fast upstream darts, sharp whisker flicks
  12: { style: 5, weight: 0.68, tug: 1.18, dive: 0.4, windup: 0.9, accent: '#62f2d2', audioPitch: 1.08, audioTimbre: 'bright' },
  // Inline archived (stage 16): Disco Shark — rhythmic beat-locked snaps
  16: { style: 6, weight: 0.82, tug: 1.0, dive: 0.65, windup: 0.95, accent: '#ff72d2', audioPitch: 0.9, audioTimbre: 'electric' },
  // Route #3 (stage 20): Mud King (rehook) — heavy mud-burrow lunges, side-to-side thrash
  20: { style: 9, weight: 0.76, tug: 1.1, dive: 0.78, windup: 0.92, accent: '#e7b368', audioPitch: 0.74, audioTimbre: 'deep' },
  // Stage 24: Crown Wrasse — armored reef zig-zag
  24: { style: 10, weight: 0.66, tug: 0.8, dive: 0.9, windup: 0.8, accent: '#ff8f5c', audioPitch: 0.98, audioTimbre: 'metallic' },
  // Stage 28: Moon Jelly — pulsing electric shockwaves
  28: { style: 11, weight: 0.58, tug: 0.45, dive: 0.95, windup: 0.85, accent: '#f3a4ff', audioPitch: 1.24, audioTimbre: 'electric' },
  // Route #4 (stage 32): Leaf Dragon — sinuous kelp-wave sway, sudden turn pulls
  32: { style: 12, weight: 0.64, tug: 1.05, dive: 0.68, windup: 0.82, accent: '#ffe464', audioPitch: 1.06, audioTimbre: 'bright' },
  // Stage 36: Thunder Catfish — lightning burst sprints
  36: { style: 5, weight: 0.72, tug: 1.22, dive: 0.58, windup: 0.95, accent: '#98c4ff', audioPitch: 1.02, audioTimbre: 'electric' },
  // Route #5 (stage 40): Glacier Halibut — flat heavy ice-breaker dives
  40: { style: 13, weight: 0.86, tug: 0.68, dive: 1.15, windup: 0.92, accent: '#b4f1ff', audioPitch: 0.66, audioTimbre: 'metallic' },
  // Stage 44: Ember Lobster — steam-heated claw snaps
  44: { style: 10, weight: 0.74, tug: 0.95, dive: 0.55, windup: 0.88, accent: '#ff704d', audioPitch: 0.86, audioTimbre: 'metallic' },
  // Route #6 (stage 48): Twin Carp (rehook) — mirrored rhythmic arcs
  48: { style: 3, weight: 0.7, tug: 0.95, dive: 0.65, windup: 0.9, accent: '#fc9ec0', audioPitch: 0.94, audioTimbre: 'bright' },
  // Stage 52: Anchor Crab — heavy iron pincer slams
  52: { style: 10, weight: 0.8, tug: 0.82, dive: 0.85, windup: 0.84, accent: '#f79558', audioPitch: 0.7, audioTimbre: 'metallic' },
  // Route #7 (stage 56): Sailfin (rehook) — high-leaping surface glider
  56: { style: 14, weight: 0.72, tug: 1.12, dive: 1.05, windup: 1.0, accent: '#80e6ff', audioPitch: 1.12, audioTimbre: 'bright' },
  // Stage 60: Lantern Maw — abyssal ambush lunges
  60: { style: 11, weight: 0.84, tug: 0.65, dive: 1.1, windup: 0.96, accent: '#6effd8', audioPitch: 0.64, audioTimbre: 'deep' },
  // Route #8 (stage 64): Polar Sturgeon — armored river-tank surges
  64: { style: 13, weight: 0.9, tug: 1.08, dive: 0.75, windup: 0.95, accent: '#ff9b82', audioPitch: 0.6, audioTimbre: 'deep' },
  // Route #9 (stage 68): Celestial Ray (rehook) — wide-wing glides & starfall dives
  68: { style: 14, weight: 0.82, tug: 1.15, dive: 1.12, windup: 1.02, accent: '#ffd25c', audioPitch: 1.14, audioTimbre: 'electric' },
  // Stage 72: Bamboo Catfish — reed-bending side snaps
  72: { style: 9, weight: 0.74, tug: 1.14, dive: 0.55, windup: 0.9, accent: '#c2f562', audioPitch: 0.84, audioTimbre: 'bright' },
  // Route #10 (stage 76): Lunar Koi (rehook) — crescent moon leaps & graceful arcs
  76: { style: 3, weight: 0.76, tug: 0.88, dive: 0.98, windup: 0.95, accent: '#cf9eff', audioPitch: 1.04, audioTimbre: 'bright' },
  // Stage 80: Wreck Guardian — plated hull-ramming charges
  80: { style: 13, weight: 0.88, tug: 0.75, dive: 1.05, windup: 0.94, accent: '#ea9459', audioPitch: 0.65, audioTimbre: 'metallic' },
  // Stage 84: Crystal Eel — coiled whip-like oscillations
  84: { style: 12, weight: 0.72, tug: 1.05, dive: 0.92, windup: 0.9, accent: '#7ceeff', audioPitch: 1.18, audioTimbre: 'metallic' },
  // Stage 88: Thunder Marlin — storm-charged spear lunges
  88: { style: 14, weight: 0.85, tug: 1.24, dive: 0.98, windup: 1.05, accent: '#75c0ff', audioPitch: 0.92, audioTimbre: 'electric' },
  // Route #11 (stage 92): Coral Emperor (rehook) — regal reef sweeps & side-switch dashes
  92: { style: 12, weight: 0.88, tug: 1.04, dive: 0.88, windup: 1.0, accent: '#ff90ce', audioPitch: 0.76, audioTimbre: 'metallic' },
  // Stage 96: Abyss Kraken — tentacle-whip multi-directional pulls
  96: { style: 11, weight: 0.92, tug: 0.9, dive: 1.12, windup: 1.05, accent: '#76ffe0', audioPitch: 0.58, audioTimbre: 'deep' },
  // Route #12 (stage 100): Golden Leviathan (rehook) — colossal golden apex surges & breaches
  100: { style: 15, weight: 1.0, tug: 1.28, dive: 1.18, windup: 1.18, accent: '#ffd354', audioPitch: 0.54, audioTimbre: 'deep' },
  // Stage 104: Magma Coelacanth — thermal vent surges with dorsal heat valves
  104: { style: 16, weight: 0.86, tug: 0.96, dive: 0.72, windup: 0.92, accent: '#ff8f52', audioPitch: 0.68, audioTimbre: 'deep' },
  // Stage 108: Chrono Nautilus — precision stepped clockwork beat snaps
  108: { style: 17, weight: 0.82, tug: 1.04, dive: 0.64, windup: 0.94, accent: '#dfbe8d', audioPitch: 0.96, audioTimbre: 'metallic' },
  // Stage 112: Phantom Manta (rehook) — sweeping mirage glides & wing-tip flex
  112: { style: 18, weight: 0.84, tug: 1.06, dive: 0.98, windup: 0.98, accent: '#9be7ff', audioPitch: 1.08, audioTimbre: 'bright' },
  // Stage 116: Tempest Leviathan (rehook) — armored storm-eye surges & rising sails
  116: { style: 19, weight: 0.94, tug: 1.18, dive: 1.08, windup: 1.06, accent: '#8ad8ff', audioPitch: 0.62, audioTimbre: 'electric' },
  // Stage 120: Astral Kraken (rehook) — tri-plate starlight citadel & fanned tentacle frenzy
  120: { style: 20, weight: 1.0, tug: 1.26, dive: 1.16, windup: 1.15, accent: '#d29bff', audioPitch: 0.52, audioTimbre: 'deep' },
}

const fallbackProfile: FishPersonality = normalProfiles.minnow

export function fishPersonality(run: Pick<FishingRun, 'stage'>, fish?: Pick<Fish, 'kind' | 'species'> | null): FishPersonality {
  if (!fish) return fallbackProfile
  if (run.stage && (fish.kind === 'grouper' || fish.kind === 'tuna' || fish.kind === 'shark')) {
    const boss = stageBossProfiles[run.stage]
    if (boss) return boss
  }
  const kind: CatchKind = fish.kind
  if (kind === 'grouper' || kind === 'balloon' || kind === 'tuna' || kind === 'whale' || kind === 'shark') {
    return giantProfiles[kind]
  }
  if (kind === 'minnow' || kind === 'puffer' || kind === 'gold') {
    return normalProfiles[kind]
  }
  return fallbackProfile
}

export function fishWeight(run: Pick<FishingRun, 'stage' | 'caught' | 'runaway'>, fish?: Pick<Fish, 'kind' | 'species'> | null): number {
  const target = fish ?? run.caught ?? run.runaway
  return fishPersonality(run, target).weight
}

export function fishAudio(run: Pick<FishingRun, 'stage' | 'caught' | 'runaway'>, fish?: Pick<Fish, 'kind' | 'species'> | null) {
  const target = fish ?? run.caught ?? run.runaway
  const profile = fishPersonality(run, target)
  return { weight: profile.weight, pitch: profile.audioPitch, timbre: profile.audioTimbre }
}

export function grantsArcadeProgress(run: Pick<FishingRun, 'stage' | 'voyage' | 'endless'>): boolean {
  return !run.stage && !run.voyage && !run.endless
}

export function bossCelebrationText(stageName: string): string {
  return `${stageName} · Landed!`
}
