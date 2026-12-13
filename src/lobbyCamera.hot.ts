// Ease into turns and brake near the target. Angles use radians, time uses seconds.
export function tripTurnRate(current: number, target: number, rate: number, dt: number) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  const desired = Math.max(-2.4, Math.min(2.4, delta * 4))
  const next = rate + (desired - rate) * (1 - Math.exp(-14 * dt))
  return dt > 0 && next * delta >= 0 && Math.abs(next * dt) > Math.abs(delta) ? delta / dt : next
}
