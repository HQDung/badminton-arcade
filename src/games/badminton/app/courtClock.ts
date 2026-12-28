// Map render times and input timestamps onto the same clock, excluding hidden time.
export function makeCourtClock() {
  let hiddenAt: number | undefined
  let hiddenTime = 0
  let resumedAt = 0

  return {
    at(timestamp: number) {
      return Math.min(timestamp, hiddenAt ?? timestamp) - hiddenTime
    },
    accepts(timestamp: number) {
      return hiddenAt === undefined && timestamp >= resumedAt
    },
    setHidden(hidden: boolean, now: number) {
      if (hidden) {
        hiddenAt ??= now
      } else if (hiddenAt !== undefined) {
        hiddenTime += now - hiddenAt
        hiddenAt = undefined
        resumedAt = now
      }
    },
  }
}
