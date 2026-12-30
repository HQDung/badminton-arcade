// Enabled only with ?raceDiag=1. Bounded samples stay on this device.
type Sample = { kind: string; at: number; [key: string]: string | number | boolean }
const contextKinds = ['pause', 'visibility', 'focus']
const maxContexts = 240
export function createRaceDiagnostics() {
  const samples: Sample[] = []
  let dropped = 0
  let cursor = 0, draws = 0, steps = 0, lastDraw = 0, intervalCount = 0
  let rawElapsedMs = 0, simSpanMs = 0, cutMs = 0
  // Millisecond buckets, with the final bucket covering intervals of 60 seconds or more.
  const intervals = new Uint32Array(60001)
  const largest: Sample[] = []
  const contexts: Sample[] = []
  const nearGap = (at: number) => largest.some(g => Math.abs(at - g.at) < 1000)
  function record(kind: string, at: number, fields: Omit<Sample, 'kind' | 'at'> = {}) {
    const duration = Number(fields.rawElapsedMs || fields.durationMs || 0)
    if ((kind === 'step' && duration > 250) || ['longtask', 'long-animation-frame', 'raf-gap', 'timer-gap'].includes(kind)) {
      largest.push({ kind, at, ...fields })
      largest.sort((a, b) => Number(b.rawElapsedMs || b.durationMs || 0) - Number(a.rawElapsedMs || a.durationMs || 0))
      if (largest.length > 40) largest.pop()
    }
    if (contextKinds.includes(kind)) {
      contexts.push({ kind, at, ...fields })
      if (contexts.length > maxContexts) {
        const dropIndex = contexts.findIndex(s => !nearGap(s.at))
        contexts.splice(dropIndex >= 0 ? dropIndex : 0, 1)
      }
    }
    if (kind === 'draw') {
      if (draws > 0) { intervals[Math.min(60000, Math.max(0, Math.ceil(at - lastDraw)))]++; intervalCount++ }
      lastDraw = at; draws++
    } else if (kind === 'step') {
      steps++; rawElapsedMs += Number(fields.rawElapsedMs || 0); simSpanMs += Number(fields.simSpanMs || 0); cutMs += Number(fields.cutMs || 0)
    }
    const sample = { kind, at, ...fields }
    if (samples.length < 12000) samples.push(sample)
    else { samples[cursor] = sample; cursor = (cursor + 1) % 12000; dropped++ }
  }
  return {
    record,
    reset() { samples.length = 0; largest.length = 0; contexts.length = 0; dropped = 0; cursor = 0; draws = 0; steps = 0; lastDraw = 0; intervalCount = 0; rawElapsedMs = 0; simSpanMs = 0; cutMs = 0; intervals.fill(0) },
    gaps() {
      const context = contexts.filter(s => nearGap(s.at)).slice(-40)
      return { gaps: largest.map(s => ({ kind: s.kind, at: s.at, durationMs: Number(s.rawElapsedMs || s.durationMs || 0) })), context }
    },
    snapshot() {
      let p95: number | null = null, seen = 0
      const target = Math.ceil(intervalCount * 0.95)
      if (target) for (let i = 0; i < intervals.length; i++) {
        seen += intervals[i]
        if (seen >= target) { p95 = i; break }
      }
      return {
        now: performance.now(), visibility: document.visibilityState,
        hudText: document.querySelector('.gta-race-time')?.textContent ?? null,
        draws, drawIntervalP95Ms: p95,
        steps, rawElapsedMs, simSpanMs, cutMs, dropped,
        samples: cursor ? samples.slice(cursor).concat(samples.slice(0, cursor)) : samples.slice(),
      }
    },
  }
}

export const raceDiagnostics = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('raceDiag') === '1'
  ? createRaceDiagnostics() : null
if (raceDiagnostics) {
  ;(window as Window & { __raceDiag?: typeof raceDiagnostics }).__raceDiag = raceDiagnostics
  document.addEventListener('visibilitychange', () => raceDiagnostics.record('visibility', performance.now(), { state: document.visibilityState }))
}

if (raceDiagnostics) {
  let rafAt = performance.now(), timerAt = rafAt
  const raf = (at: number) => {
    if (at - rafAt > 250) raceDiagnostics.record('raf-gap', at, { durationMs: at - rafAt })
    rafAt = at
    requestAnimationFrame(raf)
  }
  requestAnimationFrame(raf)
  setInterval(() => {
    const now = performance.now()
    if (now - timerAt > 500) raceDiagnostics.record('timer-gap', now, { durationMs: now - timerAt })
    timerAt = now
  }, 200)
  for (const name of ['focus', 'blur'] as const) window.addEventListener(name, () => raceDiagnostics.record('focus', performance.now(), { state: name }))
  for (const type of ['longtask', 'long-animation-frame']) {
    if (!PerformanceObserver.supportedEntryTypes?.includes(type)) continue
    const observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) raceDiagnostics.record(type, entry.startTime + entry.duration, { startMs: entry.startTime, durationMs: entry.duration })
    })
    observer.observe({ type, buffered: true })
  }
}
