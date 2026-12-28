// Integrate a burst of spin with exponential drag down to a steady skirt roll.
export function flightSpin(ageMs: number, reduced: boolean) {
  if (reduced) return 0
  const seconds = Math.max(0, ageMs) / 1000
  return 12 * seconds - 4.8 * Math.expm1(-seconds / 0.2)
}

export function stepSea(glint: { time: number }, now: number, reduced: boolean) {
  glint.time = reduced ? 0 : (now / 1000) % (Math.PI * 20)
}
