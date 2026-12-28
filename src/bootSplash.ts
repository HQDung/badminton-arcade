// Pure timing rules for the boot splash: which poster and which tip are on
// screen after a given wait. Zero DOM, React or Babylon imports, so Vitest can
// check the schedule without a timer and a late tick can never skip a poster.
// (The water-effect module is splash.ts; this one is the boot screen.)

/** The stage of the boot the splash reports. Both are real milestones. */
export type SplashStage = 'chunk' | 'warm'

export const splashSlides = ['plaza', 'pier', 'court', 'skyline'] as const
export type SplashSlide = (typeof splashSlides)[number]

// Long enough to read a poster. Measured on a 390x844 phone: a 2.1 s boot shows
// one poster, a 9.7 s boot two, and all four only past 15.6 s.
export const splashSlideMs = 5200
export const splashTipMs = 5600

// A clock that went backwards (or a NaN from a mocked clock) shows the first
// poster rather than an undefined one, and an out-of-range index wraps.
export function splashSlideIndex(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0
  return Math.floor(elapsedMs / splashSlideMs) % splashSlides.length
}

export function splashSlideFor(elapsedMs: number): SplashSlide {
  return splashSlides[splashSlideIndex(elapsedMs)]
}

// `tips` is a count, not the list, so a locale with fewer hints cannot index
// past its own copy.
export function splashTipIndex(elapsedMs: number, tips: number): number {
  if (!Number.isFinite(tips) || tips <= 0) return 0
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0
  return Math.floor(elapsedMs / splashTipMs) % tips
}
