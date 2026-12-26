// How far the camera stands, so that a screen of any shape shows the whole act.
export const actWidth = 6.4
export const actHeight = 6.8

/** Metres from the act; `fov` is the vertical angle in radians. */
export function distanceFor(aspect: number, fov: number, width = actWidth, height = actHeight): number {
  return Math.max(height, width / aspect) / (2 * Math.tan(fov / 2))
}
