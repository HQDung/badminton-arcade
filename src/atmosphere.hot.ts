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

// Advance only on rendered court frames. Cap long gaps after tab switches.
export function stepCourtBreeze(seconds: number, deltaMs: number, paused: boolean) {
  return paused ? seconds : seconds + Math.min(100, Math.max(0, deltaMs)) * 0.001
}

export function courtCloudOffset(seconds: number) {
  return 6 * Math.sin(seconds * 0.055)
}

export type GullPose = { x: number; y: number; z: number; yaw: number; bank: number }

// Two loose chevrons, one around the bowl, the other over the fishing channel.
// The model's beak faces local -Z. Turn along the tangent of the ellipse.
export function gullPose(out: GullPose, seed: number, seconds: number) {
  const coastal = seed >= 5
  const slot = coastal ? seed - 5 : seed
  const row = Math.ceil(slot / 2)
  const side = slot % 2 ? 1 : -1
  const angle = seconds * (coastal ? 0.27 : 0.23) - row * 0.13 + (coastal ? 0.9 : -2.2)
  const rx = (coastal ? 8 : 20) + side * row * 1.5
  const rz = (coastal ? 14 : 17) + side * row * 1.5
  out.x = (coastal ? -47 : 0) + Math.cos(angle) * rx
  out.z = (coastal ? 30 : 12) + Math.sin(angle) * rz
  out.y = (coastal ? 6.2 : 14.8) + row * 0.32 + Math.sin(seconds * 1.4 + seed) * 0.49
  out.yaw = Math.atan2(Math.sin(angle) * rx, -Math.cos(angle) * rz)
  out.bank = 0.18 + 0.12 * Math.sin(angle * 3)
}
