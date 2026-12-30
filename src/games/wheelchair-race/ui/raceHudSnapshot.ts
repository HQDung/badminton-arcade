import type { CityRaceHudState } from '../app/cityRace'

export function raceHapticCue(previous: CityRaceHudState | null, live: CityRaceHudState, paused: boolean): boolean {
  if (!previous || paused || live.countdown || live.flyover || live.podium || live.finish) return false
  const driftRelease = /^driftBoost[123]$/.test(live.callout) &&
    (live.callout !== previous.callout || (previous.carveLevel > 0 && live.carveLevel === 0))
  const itemImpact = live.callout === 'itemStruck' && previous.callout !== live.callout
  const edgeImpact = live.edge && !previous.edge && live.speed > 2
  return driftRelease || itemImpact || edgeImpact || (live.rock && !previous.rock)
}

export function snapshotRaceHud(previous: CityRaceHudState | null, live: CityRaceHudState): CityRaceHudState {
  if (previous && sameHud(previous, live)) return previous
  return { ...live, progress: [...live.progress], finish: live.finish && { ...live.finish } }
}

function sameHud(previous: CityRaceHudState, live: CityRaceHudState) {
  for (const key in live) {
    if (key !== 'finish' && key !== 'progress' &&
        !Object.is(previous[key as keyof CityRaceHudState], live[key as keyof CityRaceHudState])) return false
  }
  for (const key in previous) {
    if (previous[key as keyof CityRaceHudState] !== undefined && !(key in live)) return false
  }
  const before = previous.finish, now = live.finish
  return before?.place === now?.place && before?.seconds === now?.seconds && before?.show === now?.show &&
    previous.progress.length === live.progress.length &&
    previous.progress.every((value, i) => value === live.progress[i])
}
