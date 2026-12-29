// Per-frame Neon Circuit wheel trails: one ring buffer of world-space contact
// points per rear wheel (six racers x two wheels). Fixed typed arrays and
// module-scope scratch only — nothing inside a function allocates, so the
// frame loop makes no garbage (enforced by hot.test.ts).

// One strip per rear wheel: strip = racer * 2 + side (side 0 = left, 1 = right).
export const TRAIL_STRIPS = 12
export const TRAIL_SAMPLES = 40
// Vertices a strip owns: two (left/right edge) per sample.
export const TRAIL_STRIP_VERTS = TRAIL_SAMPLES * 2

const px = new Float32Array(TRAIL_STRIPS * TRAIL_SAMPLES)
const py = new Float32Array(TRAIL_STRIPS * TRAIL_SAMPLES)
const pz = new Float32Array(TRAIL_STRIPS * TRAIL_SAMPLES)
// Half-width direction (unit right vector on the deck) captured with the point.
const wx = new Float32Array(TRAIL_STRIPS * TRAIL_SAMPLES)
const wy = new Float32Array(TRAIL_STRIPS * TRAIL_SAMPLES)
const wz = new Float32Array(TRAIL_STRIPS * TRAIL_SAMPLES)
const stamp = new Float32Array(TRAIL_STRIPS * TRAIL_SAMPLES)
const cursor = new Int32Array(TRAIL_STRIPS)
const filled = new Int32Array(TRAIL_STRIPS)

// Forget every sample (new race, restart, teleport): the next frame starts a
// fresh pair of trails instead of drawing a straight line across the track.
export function resetTrailSamples() {
  cursor.fill(0)
  filled.fill(0)
}

export function resetTrailStrip(strip: number) {
  if (strip < 0 || strip >= TRAIL_STRIPS) return
  cursor[strip] = 0
  filled[strip] = 0
}

// Record the wheel's contact point for this frame. `rightX/rightZ` is the
// unit lateral direction of the deck for ground trails, including its bank.
export function pushTrailSample(strip: number, x: number, y: number, z: number,
  rightX: number, rightZ: number, now: number, rightY = 0) {
  if (strip < 0 || strip >= TRAIL_STRIPS) return
  let i = cursor[strip] + 1
  if (i >= TRAIL_SAMPLES) i = 0
  cursor[strip] = i
  const at = strip * TRAIL_SAMPLES + i
  px[at] = x
  py[at] = y
  pz[at] = z
  wx[at] = rightX
  wy[at] = rightY
  wz[at] = rightZ
  stamp[at] = now
  if (filled[strip] < TRAIL_SAMPLES) filled[strip] += 1
}

// Write the live samples of one strip into a mesh vertex buffer: newest point
// first (v = 0, opaque head) to oldest (v = 1, faded tail). Samples older than
// `lifeMs` end the strip; every remaining vertex collapses onto the last live
// point (transparent) so the static index buffer never draws a stray triangle.
// Returns the number of live points written.
export function writeTrailStrip(strip: number, now: number, lifeMs: number, halfWidth: number,
  positions: Float32Array, uvs: Float32Array, vertexOffset: number) {
  if (strip < 0 || strip >= TRAIL_STRIPS) return 0
  const base = strip * TRAIL_SAMPLES
  const newest = cursor[strip]
  const count = filled[strip]
  let active = 0
  let lastX = 0
  let lastY = 0
  let lastZ = 0
  let lastWX = 0
  let lastWY = 0
  let lastWZ = 0
  let lastV = 1
  for (let k = 0; k < count; k++) {
    let idx = newest - k
    if (idx < 0) idx += TRAIL_SAMPLES
    const at = base + idx
    const age = now - stamp[at]
    if (!(lifeMs > 0) || age > lifeMs) break
    const v = age / lifeMs
    const x = px[at]
    const y = py[at]
    const z = pz[at]
    const dx = wx[at] * halfWidth
    const dy = wy[at] * halfWidth
    const dz = wz[at] * halfWidth
    const vi = (vertexOffset + k * 2) * 3
    positions[vi] = x + dx
    positions[vi + 1] = y + dy
    positions[vi + 2] = z + dz
    positions[vi + 3] = x - dx
    positions[vi + 4] = y - dy
    positions[vi + 5] = z - dz
    const ui = (vertexOffset + k * 2) * 2
    uvs[ui] = 0
    uvs[ui + 1] = v
    uvs[ui + 2] = 1
    uvs[ui + 3] = v
    lastX = x
    lastY = y
    lastZ = z
    lastWX = dx
    lastWY = dy
    lastWZ = dz
    lastV = v
    active++
  }
  for (let k = active; k < TRAIL_SAMPLES; k++) {
    const vi = (vertexOffset + k * 2) * 3
    positions[vi] = lastX + lastWX
    positions[vi + 1] = lastY + lastWY
    positions[vi + 2] = lastZ + lastWZ
    positions[vi + 3] = lastX - lastWX
    positions[vi + 4] = lastY - lastWY
    positions[vi + 5] = lastZ - lastWZ
    const ui = (vertexOffset + k * 2) * 2
    uvs[ui] = 0
    uvs[ui + 1] = lastV
    uvs[ui + 2] = 1
    uvs[ui + 3] = lastV
  }
  return active
}
