export const videoIdPattern = /^[A-Za-z0-9_-]{11}$/
export const maxMusicDuration = 24 * 60 * 60
export const nearRadius = 2
export const maxRadius = 18

export function extractYouTubeVideoId(input: string) {
  const raw = input.trim()
  if (videoIdPattern.test(raw)) return raw
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    const host = url.hostname.replace(/^www\./, '')
    let id: string | null = null
    if (host === 'youtu.be') id = url.pathname.slice(1)
    else if (['youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
      id = url.pathname === '/watch' ? url.searchParams.get('v') :
        url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)\/?$/)?.[1] ?? null
    }
    return id && videoIdPattern.test(id) ? id : null
  } catch { return null }
}

export function parseTimestampSec(input: string) {
  const match = /^(\d+):([0-5]\d)$/.exec(input.trim())
  if (!match) return null
  const seconds = Number(match[1]) * 60 + Number(match[2])
  return Number.isSafeInteger(seconds) ? seconds : null
}

export function formatTimestampSec(sec: number) {
  const whole = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export function validateTrimRange(startSec: number, endSec: number, durationSec: number) {
  return Number.isFinite(durationSec) && startSec >= 0 && endSec <= durationSec && endSec - startSec >= 2
}

function clamp(value: number) {
  return Math.min(1, Math.max(0, value)) || 0
}

export function computeSpatialVolume(distanceMeters: number, djVolume01: number, listenerMaster01: number) {
  const gain = Math.pow(clamp(1 - (distanceMeters - nearRadius) / (maxRadius - nearRadius)), 1.6)
  return Math.round(gain * 100 * clamp(djVolume01) * clamp(listenerMaster01))
}

export function computeLoopOffsetSec(startSec: number, endSec: number, startedAtMs: number, nowMs: number) {
  if (endSec <= startSec) return startSec
  return startSec + Math.max(0, nowMs - startedAtMs) / 1000 % (endSec - startSec)
}

export type MusicPoint = { x: number; y?: number; z: number }

export function distanceTo(a: MusicPoint, b: MusicPoint) {
  return Math.hypot(a.x - b.x, (a.y ?? 0) - (b.y ?? 0), a.z - b.z)
}

export function selectAudibleDjs<T extends MusicPoint & { volume: number; playing: boolean }>(
  listener: MusicPoint, djs: T[], maxActive = 2,
) {
  return djs.filter(dj => dj.playing && computeSpatialVolume(distanceTo(listener, dj), dj.volume / 100, 1) > 0)
    .sort((a, b) => distanceTo(listener, a) - distanceTo(listener, b))
    .slice(0, Math.max(0, maxActive))
}
