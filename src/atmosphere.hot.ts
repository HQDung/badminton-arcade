// Afternoon -> dusk -> starry night stadium transition curve driven by match difficulty (rally streak).
// 0–3 streak: golden late afternoon (0)
// 4–9 streak: rally speed ramps up -> smooth dusk / twilight transition
// 10+ streak: pressure phase (Drive + narrowed timing windows) -> full starry night by streak 18 (1)
export const nightStartStreak = 4
export const nightFullStreak = 18
export const nightTransitionMs = 5200

export function nightTargetForStreak(streak: number) {
  if (!Number.isFinite(streak) || streak < nightStartStreak) return 0
  return Math.min(1, (streak - (nightStartStreak - 1)) / (nightFullStreak - (nightStartStreak - 1)))
}

export function stepNightFactor(current: number, target: number, deltaMs: number, reducedMotion: boolean) {
  if (reducedMotion || deltaMs <= 0) return reducedMotion ? target : current
  const diff = target - current
  if (Math.abs(diff) <= 0.0005) return target
  const maxStep = deltaMs / nightTransitionMs
  return Math.abs(diff) <= maxStep ? target : current + Math.sign(diff) * maxStep
}
