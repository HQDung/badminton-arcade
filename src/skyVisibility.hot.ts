export function skyVisible(enabled: boolean, hidden: boolean, raceHidden: boolean): boolean {
  return enabled && !hidden && !raceHidden
}
